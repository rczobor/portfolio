import { createFileRoute } from '@tanstack/react-router'
import { demoMap } from '../../../alternatives/01-night-drive/src/generated/maps.ts'
import { Contact, Footer, Header, TextAnchor } from '../../components/Vice.tsx'
import { caseStudy } from '../../content/case-study.ts'
import { plans } from '../../content/demo-routes.ts'
import { CASE_STUDY } from '../../content/site.ts'
import { pageHead } from '../-page-head.ts'

export const Route = createFileRoute('/work/tesco-routing-platform')({
  head: () => pageHead({ title: caseStudy.title, description: caseStudy.description, path: CASE_STUDY.to }),
  component: CaseStudy,
})

const { built, demo, problem, decisions, bug } = caseStudy

const editor = (
  <figure className="editor">
    <svg viewBox="0 0 720 460" role="img" aria-label="Illustration of the map editor with an avoid area, a speed zone and a selected road">
      <defs>
        <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line className="editor-hatch" x1="0" y1="0" x2="0" y2="9" />
        </pattern>
        <clipPath id="editor-frame"><rect width="720" height="460" rx="6" /></clipPath>
      </defs>
      <g clipPath="url(#editor-frame)">
        <rect className="editor-map" width="720" height="460" />
        <g className="editor-streets">
          <path d="M-10 96 180 78 400 110 560 80 730 92" />
          <path d="M-10 290 150 276 330 306 520 290 730 318" />
          <path d="M-10 412 190 428 400 400 540 424" />
          <path d="M96 -10 110 180 78 470" />
          <path d="M270 -10 286 160 258 350 280 470" />
          <path d="M470 -10 452 130 492 300 470 470" />
          <path d="M180 78 228 182 286 160M330 306 360 226 452 130M150 276 228 182" />
        </g>
        <path className="editor-main" d="M-10 186 110 182 228 182 360 226 492 300 590 356 540 424 556 470" />
        <path className="editor-selected-case" d="M228 182 360 226 492 300" />
        <path className="editor-selected" d="M228 182 360 226 492 300" />
        <g className="editor-handles">
          <rect x="222" y="176" width="12" height="12" />
          <rect x="354" y="220" width="12" height="12" />
          <rect x="486" y="294" width="12" height="12" />
        </g>
        <path className="editor-avoid" d="M52 316 214 334 244 420 132 448 40 404Z" />
        <text className="editor-label" x="56" y="304">{built.figure.avoidArea}</text>
        <g transform="translate(322 142)">
          <circle className="editor-sign" r="24" />
          <text className="editor-sign-text" y="8" textAnchor="middle">{built.figure.speedLimit}</text>
        </g>
        <g className="editor-panel-group" transform="translate(446 26)">
          <rect className="editor-panel" width="250" height="166" rx="4" />
          <text className="editor-panel-title" x="20" y="42">{built.figure.panel.title}</text>
          <line className="editor-rule" x1="20" x2="230" y1="60" y2="60" />
          <text className="editor-panel-key" x="20" y="96">{built.figure.panel.limit[0]}</text>
          <text className="editor-panel-value" x="230" y="96" textAnchor="end">{built.figure.panel.limit[1]}</text>
          <circle className="editor-dot" cx="25" cy="133" r="5" />
          <text className="editor-panel-status" x="40" y="138">{built.figure.panel.status}</text>
        </g>
      </g>
    </svg>
    <figcaption>{built.figure.caption}</figcaption>
  </figure>
)

// The vehicle radios switch both the visible route and its readouts, even without JavaScript.
function RoutingDemo() {
  const { width, height, bridge, trip } = demoMap
  const routes: Record<string, string> = demoMap.routes
  return (
    <section className="part part--demo" aria-labelledby="demo-heading">
      <div className="demo">
        <div className="demo-side">
          <h2 id="demo-heading" className="part-heading">{demo.heading}</h2>
          <p>{demo.text}</p>
          <fieldset className="demo-vehicles">
            <legend>{demo.vehicleLabel}</legend>
            {plans.map((plan, index) => (
              <label key={plan.id} className="demo-vehicle">
                <input type="radio" name="vehicle" value={plan.id} defaultChecked={index === 0} />
                <span>{plan.button}</span>
              </label>
            ))}
          </fieldset>
          {plans.map(plan => (
            <dl key={plan.id} className="demo-readouts" data-vehicle={plan.id}>
              <div><dt>{demo.readouts.distance}</dt><dd>{plan.distance}</dd></div>
              <div><dt>{demo.readouts.time}</dt><dd>{plan.time}</dd></div>
              <div><dt>{demo.bridge.name}</dt><dd className="demo-verdict">{plan.bridge}</dd></div>
            </dl>
          ))}
        </div>
        <figure className="demo-figure">
          <div className="demo-map" style={{ aspectRatio: `${width}/${height}` }}>
            <div className="demo-streets">
              <div className="demo-water" />
              <div className="demo-roads" />
            </div>
            <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={demo.description}>
              {plans.map(plan => (
                <path key={plan.id} className="demo-route" data-vehicle={plan.id} pathLength="1" d={routes[plan.id]} />
              ))}
              <path className="demo-bridge" d={`M${bridge.from.x} ${bridge.from.y}L${bridge.to.x} ${bridge.to.y}`} />
              <g className="demo-limit" transform={`translate(${(bridge.from.x + bridge.to.x) / 2} ${bridge.from.y - 52})`}>
                <g className="demo-pin">
                  <circle r="24" />
                  <text y="7" textAnchor="middle">{demo.bridge.limit}</text>
                  <text className="demo-limit-name" x="34" y="7">{demo.bridge.name}</text>
                </g>
              </g>
              {trip.map(end => (
                <g key={end.label} className="demo-end" transform={`translate(${end.x} ${end.y})`}>
                  <g className="demo-pin">
                    <circle r="17" />
                    <text y="7" textAnchor="middle">{end.label}</text>
                  </g>
                </g>
              ))}
            </svg>
          </div>
          <figcaption><TextAnchor link={demo.credit} /></figcaption>
        </figure>
      </div>
    </section>
  )
}

function CaseStudy() {
  return (
    <>
      <Header />
      <main className="study" id="main">
        <header className="study-head">
          <p className="study-back"><TextAnchor link={caseStudy.footer[0]} className="quiet-link" /></p>
          <h1 className="headline">{caseStudy.headline}</h1>
          <p className="lead">{caseStudy.introduction}</p>
        </header>
        <ul className="figures">
          {caseStudy.figures.map(item => <li key={item.label}><strong>{item.figure}</strong> <span>{item.label}</span></li>)}
        </ul>
        <dl className="facts">
          {caseStudy.facts.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
        </dl>
        {[problem, built].map(part => (
          <section className="part" key={part.heading}>
            <h2 className="part-heading">{part.heading}</h2>
            <div className="part-body"><p>{part.text}</p></div>
          </section>
        ))}
        {editor}
        <RoutingDemo />
        <section className="part">
          <h2 className="part-heading">{decisions.heading}</h2>
          <ul className="decisions">
            {decisions.items.map(item => <li key={item.title}><h3>{item.title}</h3><p>{item.text}</p></li>)}
          </ul>
        </section>
        <section className="part">
          <h2 className="part-heading">{bug.heading}</h2>
          <div className="part-body"><p>{bug.before}<TextAnchor link={bug.link} />{bug.after}</p></div>
        </section>
        <nav className="study-next" aria-label="More work">
          {caseStudy.footer.map(link => <TextAnchor key={link.label} link={link} className="quiet-link" />)}
        </nav>
        <Contact />
      </main>
      <Footer />
    </>
  )
}
