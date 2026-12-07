import { home } from '../content/home.ts'
import type { PageName } from '../links.ts'
import { Link } from './Text.tsx'

export function Contact({ from }: { from: PageName }) {
  const { contact } = home
  return (
    <section className="tile contact" id="contact">
      <h2 className="label">{contact.heading}</h2>
      <a className="email" href={`mailto:${contact.email}`}>
        {contact.email}
      </a>
      <ul className="contact-links">
        {contact.links.map((link) => (
          <li key={link.label}>
            <Link link={link} from={from} className="button" />
          </li>
        ))}
      </ul>
      <p className="soft">{contact.smallPrint}</p>
    </section>
  )
}
