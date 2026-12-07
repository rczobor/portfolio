// Writes the page's HTML into dist/index.html, so it reads in full with JavaScript off and
// paints text before any script has run. `pnpm build` runs this last.
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { render } = (await import(pathToFileURL(join(root, '.ssr/entry-server.js')).href)) as {
  render(): { app: string; head: string }
}
const page = join(root, 'dist/index.html')
const { app, head } = render()
const html = readFileSync(page, 'utf8')
if (!html.includes('<!--app-->') || !html.includes('<!--boot-->')) throw new Error('index.html lost its placeholders')
// A function as the replacement: the page's text may hold `$`, which a string replacement would read as a pattern.
writeFileSync(page, html.replace('<!--boot-->', () => head).replace('<!--app-->', () => app))
rmSync(join(root, '.ssr'), { recursive: true })
console.log(`dist/index.html ${(app.length / 1024).toFixed(0)} KB of HTML`)
