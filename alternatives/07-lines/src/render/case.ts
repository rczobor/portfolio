/** The case study's markup, written at build time. The vehicle switch works without scripts. */
import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'
import { home } from '../content/home.ts'
import { footer, header } from './chrome.ts'
import { MAP_HEIGHT, MAP_WIDTH, renderDemoMap } from './demo-map.ts'
import { renderEditor } from './editor.ts'
import { esc, href, link } from './html.ts'

const cs = caseStudy

/** The page's sections, which the strip beside them lists as its stations. */
const sections = [
  { id: 'problem', title: cs.problem.heading },
  { id: 'built', title: cs.built.heading },
  { id: 'demo', title: cs.demo.heading },
  { id: 'decisions', title: cs.decisions.heading },
  { id: 'bug', title: cs.bug.heading },
]

function rail() {
  return `<nav class="rail" aria-label="${esc(cs.headline)}">
<ol>${sections.map((s) => `<li><a href="#${s.id}" data-section="${s.id}"><span class="rail-mark" aria-hidden="true"></span>${esc(s.title)}</a></li>`).join('')}</ol>
</nav>`
}

function figures() {
  return `<ol class="figures">${cs.figures
    .map((f) => `<li><p class="figure-value">${esc(f.figure)}</p><p class="figure-label">${esc(f.label)}</p></li>`)
    .join('')}</ol>`
}

function facts() {
  return `<dl class="facts">${cs.facts.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>`
}

function demo() {
  const { demo } = cs
  const options = plans
    .map(
      (plan, i) => `<label class="vehicle vehicle--${plan.id}"><input type="radio" name="vehicle" value="${plan.id}" id="v-${plan.id}"${i === 0 ? ' checked' : ''}><span class="vehicle-sw" aria-hidden="true"></span>${esc(plan.button)}</label>`,
    )
    .join('')
  const readouts = plans
    .map(
      (plan) => `<dl class="readout readout--${plan.id}">
<div><dt>${esc(demo.readouts.distance)}</dt><dd>${esc(plan.distance)}</dd></div>
<div><dt>${esc(demo.readouts.time)}</dt><dd>${esc(plan.time)}</dd></div>
<div><dt>${esc(demo.bridge.name)}</dt><dd class="readout-bridge">${esc(plan.bridge)}</dd></div>
</dl>`,
    )
    .join('')
  return `<div class="demo" style="--map-ratio:${(MAP_WIDTH / MAP_HEIGHT).toFixed(4)}">
<div class="demo-map-frame">${renderDemoMap()}</div>
<div class="demo-side">
<fieldset class="vehicles"><legend>${esc(demo.vehicleLabel)}</legend>${options}</fieldset>
<div class="readouts" aria-live="polite">${readouts}</div>
<p class="credit"><a href="${esc(href(demo.credit.target, 'case'))}">${esc(demo.credit.label)}</a></p>
</div>
</div>`
}

function decisions() {
  return `<ul class="decisions">${cs.decisions.items
    .map((d) => `<li><h3>${esc(d.title)}</h3><p>${esc(d.text)}</p></li>`)
    .join('')}</ul>`
}

const section = (id: string, title: string, body: string) =>
  `<section class="cs-section" id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h">${esc(title)}</h2>${body}</section>`

export function renderCaseStudy() {
  const bug = `<p>${esc(cs.bug.before)}<a class="link" href="${esc(href(cs.bug.link.target, 'case'))}">${esc(cs.bug.link.label)}</a>${esc(cs.bug.after)}</p>`
  return `${header('case')}
<main id="main" class="cs">
<div class="cs-intro">
<p class="cs-back">${link(cs.back, 'case')}</p>
<h1 class="cs-h">${esc(cs.headline)}</h1>
<p class="cs-lede">${esc(cs.introduction)}</p>
</div>
<div class="cs-summary">${figures()}${facts()}</div>
<div class="cs-body">
${rail()}
<div class="cs-sections">
${section('problem', cs.problem.heading, `<p>${esc(cs.problem.text)}</p>`)}
${section('built', cs.built.heading, `<p>${esc(cs.built.text)}</p>${renderEditor()}`)}
${section('demo', cs.demo.heading, `<p>${esc(cs.demo.text)}</p>${demo()}`)}
${section('decisions', cs.decisions.heading, decisions())}
${section('bug', cs.bug.heading, bug)}
<nav class="cs-next" aria-label="${esc(home.work.label)}">${cs.footer.map((l) => link(l, 'case', 'btn')).join('')}</nav>
</div>
</div>
</main>
${footer(home.contact.smallPrint)}`
}
