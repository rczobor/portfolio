// The case study: one long page, with a drawing of the editor and the routing demo.
import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'
import { demoMap } from '../generated/maps.ts'
import { anchor, html, href, type Html } from './html.ts'
import { contact, foot, topBar } from './shell.ts'

const { built, demo, problem, decisions, bug } = caseStudy
const routeOf: Record<string, string> = demoMap.routes

/** A drawing of the editor. Every word in it comes from `built.figure`. */
const editor = html`
  <figure class="editor">
    <svg viewBox="0 0 720 460" role="img" aria-label="${built.figure.caption}">
      <defs>
        <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line class="editor-hatch" x1="0" y1="0" x2="0" y2="9" />
        </pattern>
        <clipPath id="editor-frame"><rect width="720" height="460" rx="6" /></clipPath>
      </defs>
      <g clip-path="url(#editor-frame)">
        <rect class="editor-map" width="720" height="460" />
        <g class="editor-streets">
          <path d="M-10 96 180 78 400 110 560 80 730 92" />
          <path d="M-10 290 150 276 330 306 520 290 730 318" />
          <path d="M-10 412 190 428 400 400 540 424" />
          <path d="M96 -10 110 180 78 470" />
          <path d="M270 -10 286 160 258 350 280 470" />
          <path d="M470 -10 452 130 492 300 470 470" />
          <path d="M180 78 228 182 286 160M330 306 360 226 452 130M150 276 228 182" />
        </g>
        <path class="editor-main" d="M-10 186 110 182 228 182 360 226 492 300 590 356 540 424 556 470" />
        <path class="editor-selected-case" d="M228 182 360 226 492 300" />
        <path class="editor-selected" d="M228 182 360 226 492 300" />
        <g class="editor-handles">
          <rect x="222" y="176" width="12" height="12" />
          <rect x="354" y="220" width="12" height="12" />
          <rect x="486" y="294" width="12" height="12" />
        </g>
        <path class="editor-avoid" d="M52 316 214 334 244 420 132 448 40 404Z" />
        <text class="editor-label" x="56" y="304">${built.figure.avoidArea}</text>
        <g transform="translate(322 142)">
          <circle class="editor-sign" r="24" />
          <text class="editor-sign-text" y="8" text-anchor="middle">${built.figure.speedLimit}</text>
        </g>
        <g class="editor-panel-group" transform="translate(446 26)">
          <rect class="editor-panel" width="250" height="166" rx="4" />
          <text class="editor-panel-title" x="20" y="42">${built.figure.panel.title}</text>
          <line class="editor-rule" x1="20" x2="230" y1="60" y2="60" />
          <text class="editor-panel-key" x="20" y="96">${built.figure.panel.limit[0]}</text>
          <text class="editor-panel-value" x="230" y="96" text-anchor="end">${built.figure.panel.limit[1]}</text>
          <circle class="editor-dot" cx="25" cy="133" r="5" />
          <text class="editor-panel-status" x="40" y="138">${built.figure.panel.status}</text>
        </g>
      </g>
    </svg>
    <figcaption>${built.figure.caption}</figcaption>
  </figure>
`

/** The demo works without a script: the two radio buttons choose which route and read-outs show. */
const routing = html`
  <div class="demo">
    <div class="demo-side">
      <h2 id="demo-heading" class="part-heading">${demo.heading}</h2>
      <p>${demo.text}</p>
      <fieldset class="demo-vehicles">
        <legend>${demo.vehicleLabel}</legend>
        ${plans.map(
          (plan, i) => html`
            <label class="demo-vehicle">
              <input type="radio" name="vehicle" value="${plan.id}"${i === 0 ? html` checked` : ''} />
              <span>${plan.button}</span>
            </label>
          `,
        )}
      </fieldset>
      ${plans.map(
        (plan) => html`
          <dl class="demo-readouts" data-vehicle="${plan.id}">
            <div><dt>${demo.readouts.distance}</dt><dd>${plan.distance}</dd></div>
            <div><dt>${demo.readouts.time}</dt><dd>${plan.time}</dd></div>
            <div><dt>${demo.bridge.name}</dt><dd class="demo-verdict">${plan.bridge}</dd></div>
          </dl>
        `,
      )}
    </div>
    <figure class="demo-figure">
      <div class="demo-map" style="aspect-ratio:${demoMap.width}/${demoMap.height}">
        <div class="demo-streets">
          <div class="demo-water"></div>
          <div class="demo-roads"></div>
        </div>
        <svg viewBox="0 0 ${demoMap.width} ${demoMap.height}" role="img" aria-label="${demo.description}">
          ${plans.map((plan) => html`<path class="demo-route" data-vehicle="${plan.id}" pathLength="1" d="${routeOf[plan.id]}" />`)}
          <path class="demo-bridge" d="M${demoMap.bridge.from.x} ${demoMap.bridge.from.y}L${demoMap.bridge.to.x} ${demoMap.bridge.to.y}" />
          <g class="demo-limit" transform="translate(${(demoMap.bridge.from.x + demoMap.bridge.to.x) / 2} ${demoMap.bridge.from.y - 52})">
            <g class="demo-pin">
              <circle r="24" />
              <text y="7" text-anchor="middle">${demo.bridge.limit}</text>
              <text class="demo-limit-name" x="34" y="7">${demo.bridge.name}</text>
            </g>
          </g>
          ${demoMap.trip.map(
            (end) => html`
              <g class="demo-end" transform="translate(${end.x} ${end.y})">
                <g class="demo-pin">
                  <circle r="17" />
                  <text y="7" text-anchor="middle">${end.label}</text>
                </g>
              </g>
            `,
          )}
        </svg>
      </div>
      <figcaption>${anchor(demo.credit)}</figcaption>
    </figure>
  </div>
`

const part = (id: string, heading: string, body: Html) => html`
  <section class="part" aria-labelledby="${id}-heading">
    <h2 id="${id}-heading" class="part-heading">${heading}</h2>
    <div class="part-body">${body}</div>
  </section>
`

export const caseStudyPage = {
  title: caseStudy.title,
  description: caseStudy.description,
  body: html`
    ${topBar}
    <main class="study" id="content">
      <header class="study-head">
        <p class="study-back">${anchor(caseStudy.footer[0], 'quiet-link')}</p>
        <h1 class="headline">${caseStudy.headline}</h1>
        <p class="lead">${caseStudy.introduction}</p>
      </header>

      <ul class="figures">
        ${caseStudy.figures.map((item) => html`<li><strong>${item.figure}</strong> <span>${item.label}</span></li>`)}
      </ul>

      <dl class="facts">
        ${caseStudy.facts.map((fact) => html`<div><dt>${fact.label}</dt><dd>${fact.value}</dd></div>`)}
      </dl>

      ${part('problem', problem.heading, html`<p>${problem.text}</p>`)}
      ${part('built', built.heading, html`<p>${built.text}</p>`)}
      ${editor}

      <section class="part part--demo" aria-labelledby="demo-heading">${routing}</section>

      ${part(
        'decisions',
        decisions.heading,
        html`<ul class="decisions">
          ${decisions.items.map((item) => html`<li><h3>${item.title}</h3><p>${item.text}</p></li>`)}
        </ul>`,
      )}
      ${part('bug', bug.heading, html`<p>${bug.before}<a href="${href(bug.link.target)}">${bug.link.label}</a>${bug.after}</p>`)}

      <nav class="study-next" aria-label="More work">
        ${caseStudy.footer.map((link) => anchor(link, 'quiet-link'))}
      </nav>
      ${contact}
    </main>
    ${foot}
  `.markup,
}
