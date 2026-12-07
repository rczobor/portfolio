// Last build step: writes the app's HTML and its first-paint script into dist/index.html.
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { html, head, firstPaint } = await import(pathToFileURL(join(root, '.ssr/prerender.js')).href)
const file = join(root, 'dist/index.html')
const page = readFileSync(file, 'utf8')
for (const mark of ['<!--head-->', '/*first-paint*/', '<!--app-->']) if (!page.includes(mark)) throw new Error(`index.html has no ${mark}`)
// Functions as replacements, so a `$` in the content is not read as a pattern.
writeFileSync(file, page.replace('<!--head-->', () => head).replace('/*first-paint*/', () => firstPaint).replace('<!--app-->', () => html))
rmSync(join(root, '.ssr'), { recursive: true })
console.log(`prerendered ${(html.length / 1024).toFixed(0)} kB of HTML`)
