import { caseStudy } from '../content/case-study.ts'
import { Arrows } from './Text.tsx'

/** The case study's three figures, exactly as written. */
export function Figures() {
  return (
    <ul className="figures">
      {caseStudy.figures.map((item) => (
        <li key={item.figure}>
          <strong>
            <Arrows>{item.figure}</Arrows>
          </strong>
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  )
}
