/** The home page's markup, written at build time: the full content reads without JavaScript. */
import { cv } from '../content/cv.ts'
import { home, stops } from '../content/home.ts'
import { CASE_STUDY, site } from '../content/site.ts'
import { DEFAULT_STATION, lineById, lines, stations, type LineId, type Paragraph } from '../diagram/network.ts'
import { panelHtml, richText, swatch } from '../diagram/panel.ts'
import { renderNetwork } from '../diagram/render.ts'
import { esc, href, link } from './html.ts'
import { footer, header } from './chrome.ts'

const station = (id: string) => {
  const found = stations.find((s) => s.id === id)
  if (!found) throw new Error(`No station ${id}`)
  return found
}

const paragraphs = (body: Paragraph[]) => body.map((p) => `<p>${richText(p)}</p>`).join('')

/** One stop on the strip: its tick, its name, and the approved text beside it. */
function stripItem(id: string) {
  const s = station(id)
  const body = s.doc ?? s.detail.body
  const name = s.label.text.join(' ')
  const linkHtml = s.detail.link && s.kind !== 'end' ? `<p>${link(s.detail.link, 'home')}</p>` : ''
  return `<li class="strip-stop${s.lines.length > 1 ? ' strip-stop--ring' : ''}" id="s-${id}">
<h4 class="strip-name">${esc(name)}</h4>${paragraphs(body)}${linkHtml}</li>`
}

type Group = {
  line: LineId
  /** The station that stands for the whole job, whose id the diagram links to. */
  head: string
  title: string
  years: string
  text?: string
  link?: { label: string; target: Parameters<typeof href>[0] }
  items: string[]
}

const [geStop, brStop, tescoStop] = stops
const clinics = cv.experience.find((e) => e.id === 'clinics')
if (!clinics) throw new Error('No clinics entry')

/** Newest first: the strip is read from the present back to 2016. */
type Change = { change: string; top: LineId; bottom: LineId }
const groups: (Group | Change)[] = [
  {
    line: 'tesco',
    head: 'tesco-now',
    title: tescoStop.title,
    years: tescoStop.years,
    text: tescoStop.text,
    link: tescoStop.link,
    items: ['tesco-speed', 'tesco-conflict', 'tesco-maplibre', 'tesco-april', 'tesco-ui', 'tesco-platform'],
  },
  { change: 'y2023', top: 'tesco', bottom: 'br' },
  {
    line: 'br',
    head: 'br-head',
    title: brStop.title,
    years: brStop.years,
    text: brStop.text,
    link: brStop.link,
    items: ['br-vp', 'br-team', 'br-tools', 'br-react', 'br-core', 'br-screener'],
  },
  { change: 'y2019', top: 'br', bottom: 'ge' },
  {
    line: 'ge',
    head: 'ge-start',
    title: geStop.title,
    years: geStop.years,
    text: geStop.text,
    link: geStop.link,
    items: ['ge-junior', 'ge-salesforce', 'ge-field'],
  },
  {
    line: 'clinics',
    head: 'clinics-now',
    title: `${clinics.company} · ${clinics.role}`,
    years: clinics.years,
    items: ['clinics-network', 'clinics-archive'],
  },
]

function stripGroup(group: Group) {
  return `<li class="strip-group" style="--c:var(--l-${group.line})" id="s-${group.head}">
<div class="strip-head">
<h3 class="strip-title">${esc(group.title)}</h3>
<p class="strip-years">${esc(group.years)}</p>
${group.text ? `<p class="strip-text">${esc(group.text)}</p>` : ''}
${group.link ? `<p>${link({ label: group.link.label, target: group.link.target }, 'home')}</p>` : ''}
</div>
<ol class="strip-stops">${group.items.map(stripItem).join('')}</ol>
</li>`
}

function stripChange({ change: id, top, bottom }: Change) {
  const s = station(id)
  const served = s.lines
    .map((lineId) => {
      const line = lineById(lineId)
      return `<li>${swatch(lineId)}${esc(line.name)} <span class="muted">${esc(line.years ?? '')}</span></li>`
    })
    .join('')
  return `<li class="strip-change" id="s-${id}" style="--c-top:var(--l-${top});--c-bottom:var(--l-${bottom})"><h3 class="strip-year">${esc(s.label.text[0])}</h3><ul class="strip-served">${served}</ul></li>`
}

function career() {
  const items = groups.map((g) => ('change' in g ? stripChange(g) : stripGroup(g))).join('\n')
  return `<section class="doc-section" id="career" aria-labelledby="career-h">
<h2 class="doc-h" id="career-h">Career</h2>
<ol class="strip">${items}</ol>
</section>`
}

const WORK_LINE: Record<string, LineId> = { '01': 'tesco', '02': 'br', '03': 'br' }

function work() {
  const items = home.work.items
    .map(
      (item) => `<li class="entry" style="--c:var(--l-${WORK_LINE[item.number]})">
<p class="entry-num">${esc(item.number)}</p>
<div class="entry-main"><h3 class="entry-title">${esc(item.title)}</h3><p class="entry-meta">${esc(item.role)}</p></div>
<div class="entry-text"><p>${esc(item.text)}</p><p>${link(item.link, 'home')}</p></div>
</li>`,
    )
    .join('')
  return `<section class="doc-section" id="work" aria-labelledby="work-h">
<h2 class="doc-h" id="work-h">${esc(home.work.label)}</h2>
<ol class="entries">${items}</ol>
</section>`
}

const PROJECT_ID: Record<string, string> = {
  Kártyavár: 'project-kartyavar',
  'Calorie Counter': 'project-calorie',
  Pitlane: 'project-pitlane',
}

function projects() {
  const items = home.projects.items
    .map(
      (item) => `<li class="entry entry--project" id="s-${PROJECT_ID[item.title]}" style="--c:var(--l-projects)">
<div class="entry-main"><h3 class="entry-title">${esc(item.title)}</h3><p class="entry-meta">${esc(item.stack)}</p></div>
<div class="entry-text"><p>${esc(item.text)}</p><p>${link(item.link, 'home')}</p></div>
</li>`,
    )
    .join('')
  return `<section class="doc-section" id="projects" aria-labelledby="projects-h">
<h2 class="doc-h" id="projects-h">${esc(home.projects.label)}</h2>
<ul class="entries">${items}</ul>
</section>`
}

function contact() {
  const { contact } = home
  return `<section class="doc-section contact" id="contact" aria-labelledby="contact-h">
<h2 class="doc-h" id="contact-h">${esc(contact.heading)}</h2>
<div class="contact-body">
<p class="contact-email"><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></p>
<ul class="contact-links">${contact.links.map((l) => `<li>${link(l, 'home')}</li>`).join('')}</ul>
</div>
</section>`
}

function key() {
  return `<ul class="key" aria-label="Key">${lines
    .map((line) => `<li>${swatch(line.id)}<span>${esc(line.name)}</span>${line.years ? ` <span class="muted">${esc(line.years)}</span>` : ''}</li>`)
    .join('')}</ul>`
}

function hero() {
  const { hero } = home
  return `<section class="hero" aria-labelledby="hero-h">
<div class="title-block">
<p class="hero-label">${esc(hero.label)}</p>
<h1 class="hero-h" id="hero-h">${esc(hero.headline)}</h1>
<div class="hero-aside">
<p class="hero-p">${esc(hero.paragraph)}</p>
<p class="hero-ctas">${link(hero.primary, 'home', 'btn btn--primary')}${link(hero.secondary, 'home', 'btn')}</p>
</div>
</div>
<figure class="network">
<div class="frame" id="frame">
${renderNetwork()}
<aside class="panel" id="panel" aria-labelledby="panel-title">${panelHtml(station(DEFAULT_STATION))}</aside>
<div class="zoom js-only" role="group" aria-label="Zoom">
<button type="button" class="zoom-btn" data-zoom="in" aria-label="Zoom in">+</button>
<button type="button" class="zoom-btn" data-zoom="out" aria-label="Zoom out">−</button>
<button type="button" class="zoom-btn zoom-reset" data-zoom="reset" aria-label="Reset view">1:1</button>
</div>
</div>
<figcaption class="legend">${key()}<p class="hint js-only" aria-hidden="true"><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> follow the lines</p></figcaption>
</figure>
</section>`
}

export function renderHome() {
  return `${header('home')}
<main id="main">
${hero()}
<div class="doc">
${career()}
${work()}
${projects()}
${contact()}
</div>
</main>
${footer(home.contact.smallPrint)}`
}

export const homeHead = {
  title: home.title,
  description: home.description,
  caseStudy: href(CASE_STUDY, 'home'),
  name: site.name,
}
