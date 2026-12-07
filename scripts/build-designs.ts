// Adds the alternative designs under review to the built site, as the last step of
// `pnpm build`:
//
//   dist/client/designs/            a bar to switch between the designs, and a frame showing one
//   dist/client/designs/<address>/  each design's own built files, copied from alternatives/
//
// Each design is a separate project that is built on its own (`pnpm build` in its folder);
// this only copies what is already built, so those built folders are committed while the
// review lasts. No page here is linked from the site, and every one asks search engines to
// leave it out.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { site } from '../src/content/site.ts'

/** In the order the bar shows them. `address` is the folder under /designs/. */
const DESIGNS = [
  { folder: '02-relief', name: 'Relief', address: 'relief' },
  { folder: '01-night-drive', name: 'Night drive', address: 'night-drive' },
  { folder: '07-lines', name: 'Lines', address: 'lines' },
  { folder: '10-layers', name: 'Layers', address: 'layers' },
  { folder: '03-editor', name: 'Editor', address: 'editor' },
  { folder: '11-canvas', name: 'Canvas', address: 'canvas' },
  { folder: '13-bento', name: 'Bento', address: 'bento' },
]
/**
 * The site as it is today, at its own address and not the copy built beside the designs:
 * a preview address is built without a map token, so that copy would show no map.
 */
const CURRENT = { name: 'Current', address: 'current', href: `${site.url}/` }

const ALTERNATIVES = join(import.meta.dirname, '../alternatives')
const BUILT = join(import.meta.dirname, '../dist/client')
const OUTPUT = join(BUILT, 'designs')
const NO_INDEX = '<meta name="robots" content="noindex">'

if (!existsSync(join(BUILT, 'index.html'))) throw new Error('The site is not built. Run `vite build` first.')

rmSync(OUTPUT, { recursive: true, force: true })
mkdirSync(OUTPUT, { recursive: true })

for (const { folder, address } of DESIGNS) {
  const source = join(ALTERNATIVES, folder, 'dist')
  if (!existsSync(join(source, 'index.html'))) {
    throw new Error(`${folder} is not built: alternatives/${folder}/dist/index.html is missing. Run \`pnpm build\` in alternatives/${folder}.`)
  }
  const copy = join(OUTPUT, address)
  cpSync(source, copy, { recursive: true })
  for (const file of readdirSync(copy, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.html')) continue
    const page = readFileSync(join(copy, file), 'utf8')
    const marked = page.replace(/<head[^>]*>/i, (head) => head + NO_INDEX)
    if (marked === page) throw new Error(`${folder}: ${file} has no <head> to mark as not for search engines.`)
    writeFileSync(join(copy, file), marked)
  }
}

const choices = [...DESIGNS.map(({ name, address }) => ({ name, address, href: `${address}/` })), CURRENT]
const first = choices[0]

// Without scripts the frame is hidden and the bar is a row of plain links to each design.
// With them, a link sets the address's hash, and the frame follows the hash, so back and
// forward move between designs. The frame's page is replaced, not navigated, so that each
// switch is one step back and not two.
const shell = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${NO_INDEX}
<title>Designs</title>
<style>
:root { color-scheme: light dark; font: 14px/1 system-ui, sans-serif; }
html, body { height: 100%; margin: 0; }
body { display: flex; flex-direction: column; height: 100dvh; background: Canvas; color: CanvasText; }
nav { display: flex; flex: none; align-items: center; overflow-x: auto; white-space: nowrap; border-bottom: 1px solid color-mix(in srgb, CanvasText 20%, Canvas); }
h1 { margin: 0; padding: 0 12px 0 16px; font-size: inherit; font-weight: 600; }
a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; color: inherit; text-decoration: none; opacity: 0.7; }
a:hover, a[aria-current] { opacity: 1; }
a[aria-current] { font-weight: 600; box-shadow: inset 0 -2px CanvasText; }
a:focus-visible { outline: 2px solid Highlight; outline-offset: -2px; opacity: 1; }
#own { margin-left: auto; padding-right: 16px; text-decoration: underline; text-underline-offset: 3px; }
iframe { flex: 1; min-height: 0; width: 100%; border: 0; }
</style>
<noscript><style>iframe, #own { display: none; } nav { flex-wrap: wrap; }</style></noscript>
</head>
<body>
<nav aria-labelledby="label">
<h1 id="label">Designs</h1>
${choices.map(({ name, address, href }) => `<a href="${href}" data-design="${address}">${name}</a>`).join('\n')}
<a id="own" href="${first.href}">Open on its own</a>
</nav>
<iframe title="${first.name}"></iframe>
<script>
const links = [...document.querySelectorAll('a[data-design]')]
const frame = document.querySelector('iframe')
const own = document.getElementById('own')
function show() {
  const chosen = links.find((link) => link.dataset.design === location.hash.slice(1)) ?? links[0]
  for (const link of links) link.removeAttribute('aria-current')
  chosen.setAttribute('aria-current', 'true')
  chosen.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  frame.title = chosen.textContent
  own.href = chosen.href
  frame.contentWindow.location.replace(chosen.href)
}
for (const link of links) {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    location.hash = link.dataset.design
  })
}
addEventListener('hashchange', show)
show()
</script>
</body>
</html>
`
writeFileSync(join(OUTPUT, 'index.html'), shell)
console.log(`designs: ${DESIGNS.length} copied to dist/client/designs, with the bar at /designs/`)
