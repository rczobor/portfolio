// A development aid: opens the built site in a headless browser, optionally acts on it,
// and saves one picture. Server and browser share a process, as the sandbox requires.
//
//   node scripts/peek.mjs <name> [--w 1440] [--h 1000] [--theme light] [--hash '#v1/…'] [--reduced] [--touch]
//        [--do 'key:Space' --do 'wait:900' --do 'wheel:400,300,-240' --do 'drag:700,500,300,400' --do 'click:selector' --do 'eval:js']
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { extname, join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const name = args[0]
const opt = (flag, fallback) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback)
const many = (flag) => args.flatMap((a, i) => (a === flag ? [args[i + 1]] : []))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.json': 'application/json' }
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname
  try {
    const file = join(root, 'dist', path === '/' ? 'index.html' : path)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(await readFile(file))
  } catch {
    res.writeHead(404).end('not found')
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch()
const width = Number(opt('--w', 1440))
const touch = args.includes('--touch')
const context = await browser.newContext({
  viewport: { width, height: Number(opt('--h', width <= 480 ? 844 : width <= 1100 ? 800 : 1000)) },
  colorScheme: opt('--theme', 'light'),
  reducedMotion: args.includes('--reduced') ? 'reduce' : 'no-preference',
  hasTouch: touch,
  isMobile: touch,
  javaScriptEnabled: !args.includes('--nojs'),
})
const page = await context.newPage()
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log(`[${m.type()}]`, m.text().slice(0, 400)))
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)))
page.on('requestfailed', (r) => console.log('[failed]', r.url()))
if (opt('--store', '')) await context.addInitScript((pairs) => { for (const pair of pairs.split(',')) { const [k, v] = pair.split('='); localStorage.setItem(k, v) } }, opt('--store', ''))
await page.goto(origin + '/' + opt('--hash', ''), { waitUntil: 'load' })
await page.waitForTimeout(700)
for (const step of many('--do')) {
  const [verb, ...rest] = step.split(':')
  const value = rest.join(':')
  if (verb === 'key') await page.keyboard.press(value)
  else if (verb === 'wait') await page.waitForTimeout(Number(value))
  else if (verb === 'click') await page.click(value)
  else if (verb === 'wheel') {
    const [x, y, dy, dx = 0, ctrl] = value.split(',')
    await page.mouse.move(Number(x), Number(y))
    if (ctrl) await page.keyboard.down('Control')
    await page.mouse.wheel(Number(dx), Number(dy))
    if (ctrl) await page.keyboard.up('Control')
  } else if (verb === 'drag') {
    const [x0, y0, x1, y1] = value.split(',').map(Number)
    await page.mouse.move(x0, y0)
    await page.mouse.down()
    await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 })
    await page.mouse.move(x1, y1, { steps: 4 })
    await page.mouse.up()
  } else if (verb === 'eval') console.log('eval:', JSON.stringify(await page.evaluate(value)))
  else if (verb === 'pinch' || verb === 'swipe') {
    // Real touch input through the browser's debugging protocol: pinch:x,y,fromSpread,toSpread or swipe:x0,y0,x1,y1
    const cdp = await context.newCDPSession(page)
    const [a, b, c, d] = value.split(',').map(Number)
    const points = (t) => (verb === 'pinch' ? [{ x: a - (c + (d - c) * t) / 2, y: b, id: 1 }, { x: a + (c + (d - c) * t) / 2, y: b, id: 2 }] : [{ x: a + (c - a) * t, y: b + (d - b) * t, id: 1 }])
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(0) })
    for (let i = 1; i <= 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(i / 8) })
      await page.waitForTimeout(16)
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else if (verb === 'scroll') await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Number(value))
}
await page.waitForTimeout(Number(opt('--settle', 500)))
const out = join(root, 'shots-dev')
await mkdir(out, { recursive: true })
await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 78, fullPage: args.includes('--full') })
console.log(`${name}: ${page.url().replace(origin, '')}`)
await browser.close()
server.close()
