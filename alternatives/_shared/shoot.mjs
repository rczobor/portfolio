// Photographs a built site and reports what a reviewer would catch first.
//
//   node alternatives/_shared/shoot.mjs <folder with index.html> [options]
//
//   --out <dir>        where the pictures go (default: <folder>/../shots)
//   --pages /,/x.html  pages to open (default: /)
//   --widths 1440,390  window widths (default: 1440,390). Heights: 390→844, others→1000 (1030→800)
//   --themes light,dark  colour schemes to emulate (default: light,dark)
//   --scroll 0,0.5,1   scroll positions to photograph, as a share of the page (default: 0,0.33,0.66,1)
//   --full             also save one picture of the whole page
//   --nojs             also photograph the whole page with JavaScript off (widest and narrowest width)
//   --reduced          emulate prefers-reduced-motion for every picture
//   --wait 1500        milliseconds to wait after load and after each scroll
//   --click "<selector>"  click this before photographing (repeatable)
//   --keys "ArrowRight,Enter"  press these keys before photographing
//
// Everything runs in one process (server and browser), which the sandbox needs.
// WebGL is drawn in software here, so it is slow; judge frame rate on a real GPU.
import { createServer } from 'node:http'
import { readFile, mkdir, stat } from 'node:fs/promises'
import { extname, join, resolve, normalize } from 'node:path'
import { chromium } from '@playwright/test'

const args = process.argv.slice(2)
const root = resolve(args[0] ?? '.')
const many = (name) => args.flatMap((a, i) => (a === name ? [args[i + 1]] : []))
const opt = (name, fallback) => many(name)[0] ?? fallback
const flag = (name) => args.includes(name)
const list = (name, fallback) => opt(name, fallback).split(',').map((s) => s.trim()).filter(Boolean)

const out = resolve(opt('--out', join(root, '..', 'shots')))
const pages = list('--pages', '/')
const widths = list('--widths', '1440,390').map(Number)
const themes = list('--themes', 'light,dark')
const scrolls = list('--scroll', '0,0.33,0.66,1').map(Number)
const wait = Number(opt('--wait', '1500'))
const heightFor = (w) => (w <= 480 ? 844 : w <= 1100 ? 800 : 1000)

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.pdf': 'application/pdf',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.txt': 'text/plain', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
}

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
  const candidates = [path, path + '.html', join(path, 'index.html')].map((p) => join(root, p))
  for (const file of candidates) {
    if (!file.startsWith(root)) break
    try {
      if (!(await stat(file)).isFile()) continue
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
      res.end(await readFile(file))
      return
    } catch {}
  }
  res.writeHead(404, { 'content-type': 'text/plain' })
  res.end('not found')
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`
await mkdir(out, { recursive: true })

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
})
const problems = []
const saved = []
const slug = (page) => (page === '/' ? 'home' : page.replace(/^\/|\.html$/g, '').replace(/[^\w-]+/g, '-'))

async function open(context, path, label) {
  const page = await context.newPage()
  page.on('console', (m) => m.type() === 'error' && problems.push(`${label}: console error: ${m.text().slice(0, 300)}`))
  page.on('pageerror', (e) => problems.push(`${label}: uncaught error: ${String(e).slice(0, 300)}`))
  page.on('requestfailed', (r) => problems.push(`${label}: request failed: ${r.url()}`))
  page.on('request', (r) => {
    const url = r.url()
    if (!url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:')) problems.push(`${label}: THIRD-PARTY REQUEST (not allowed): ${url}`)
  })
  page.on('response', (r) => r.status() >= 400 && problems.push(`${label}: ${r.status()} ${r.url()}`))
  await page.goto(origin + path, { waitUntil: 'load' })
  await page.waitForTimeout(wait)
  return page
}

for (const path of pages) {
  for (const width of widths) {
    for (const theme of themes) {
      const label = `${slug(path)}-${width}-${theme}`
      const context = await browser.newContext({
        viewport: { width, height: heightFor(width) },
        colorScheme: theme,
        reducedMotion: flag('--reduced') ? 'reduce' : 'no-preference',
        hasTouch: width <= 480,
        isMobile: width <= 480,
      })
      const page = await open(context, path, label)
      for (const selector of many('--click')) await page.click(selector).then(() => page.waitForTimeout(wait))
      for (const key of opt('--keys', '').split(',').filter(Boolean)) await page.keyboard.press(key).then(() => page.waitForTimeout(300))
      const info = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        h1: document.querySelectorAll('h1').length,
        height: document.documentElement.scrollHeight,
        webgl2: !!document.createElement('canvas').getContext('webgl2'),
        title: document.title,
      }))
      if (info.overflow > 1) problems.push(`${label}: page is ${info.overflow}px wider than the window (sideways scroll)`)
      if (info.h1 !== 1) problems.push(`${label}: ${info.h1} h1 elements (want exactly 1)`)
      for (const share of scrolls) {
        await page.evaluate((s) => window.scrollTo({ top: (document.documentElement.scrollHeight - window.innerHeight) * s, behavior: 'instant' }), share)
        await page.waitForTimeout(share === 0 ? 0 : wait)
        const file = join(out, `${label}-${String(Math.round(share * 100)).padStart(3, '0')}.jpg`)
        await page.screenshot({ path: file, type: 'jpeg', quality: 72 })
        saved.push(file)
      }
      if (flag('--full')) {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
        const file = join(out, `${label}-full.jpg`)
        await page.screenshot({ path: file, type: 'jpeg', quality: 60, fullPage: true })
        saved.push(file)
      }
      console.log(`${label}: page height ${info.height}px, webgl2 ${info.webgl2}, title "${info.title}"`)
      await context.close()
    }
  }
  if (flag('--nojs')) {
    for (const width of [Math.max(...widths), Math.min(...widths)]) {
      const label = `${slug(path)}-${width}-nojs`
      const context = await browser.newContext({ viewport: { width, height: heightFor(width) }, javaScriptEnabled: false })
      const page = await open(context, path, label)
      const text = await page.evaluate(() => document.body.innerText.length)
      const file = join(out, `${label}-full.jpg`)
      await page.screenshot({ path: file, type: 'jpeg', quality: 60, fullPage: true })
      saved.push(file)
      console.log(`${label}: ${text} characters of visible text with JavaScript off`)
      if (text < 1500) problems.push(`${label}: only ${text} characters readable with JavaScript off`)
      await context.close()
    }
  }
}

await browser.close()
server.close()
console.log(`\n${saved.length} pictures in ${out}`)
console.log(problems.length ? `\n${problems.length} problem(s):\n- ${[...new Set(problems)].join('\n- ')}` : '\nNo problems found.')
