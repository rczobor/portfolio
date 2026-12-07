/** The station panel's contents, shared by the build (first paint) and the browser (on pick). */
import { esc, href } from '../render/html.ts'
import { lineById, type Paragraph, type Station } from './network.ts'

export const richText = (paragraph: Paragraph) =>
  paragraph.map((part) => (typeof part === 'string' ? esc(part) : `<strong>${esc(part.b)}</strong>`)).join('')

export const swatch = (line: string) => `<span class="sw" style="--c:var(--l-${line})" aria-hidden="true"></span>`

export function panelHtml(station: Station) {
  const served = station.lines
    .map((id) => {
      const line = lineById(id)
      return `<li>${swatch(id)}<span>${esc(line.name)}</span>${line.years ? ` <span class="muted">${esc(line.years)}</span>` : ''}</li>`
    })
    .join('')
  const { title, body, link } = station.detail
  // Two halves, so the panel can also be set as a strip: name on the left, text on the right.
  return `<div><ul class="panel-lines">${served}</ul>
<h3 class="panel-title" id="panel-title">${esc(title)}</h3></div>
<div><div class="panel-body" id="panel-body">${body.map((p) => `<p>${richText(p)}</p>`).join('')}</div>
${link ? `<p class="panel-link"><a class="link" href="${esc(href(link.target, 'home'))}">${esc(link.label)}</a></p>` : ''}</div>`
}
