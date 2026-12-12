import { caseStudy } from '../content/case-study.ts'
import { home } from '../content/home.ts'
import { site, type TextLink } from '../content/site.ts'

export function TextAnchor({ link, className }: { link: TextLink; className?: string }) {
  const { target, label } = link
  const href = 'href' in target ? target.href : target.to + (target.hash ? '#' + target.hash : '')
  return <a className={className} href={href}>{label}</a>
}

export function Header() {
  return (
    <header className="top">
      <a className="top-name" href="/">{site.name}</a>
      <nav className="top-nav" aria-label="Sections">
        {site.nav.map(link => <TextAnchor key={link.label} className="top-link" link={link} />)}
      </nav>
    </header>
  )
}

export function Contact() {
  const { contact } = home
  return (
    <section className="contact" id="contact" aria-labelledby="contact-heading">
      <h2 id="contact-heading" className="display">{contact.heading}</h2>
      <a className="contact-email" href={`mailto:${contact.email}`}>{contact.email}</a>
      <ul className="contact-links">
        {contact.links.map(link => <li key={link.label}><TextAnchor link={link} /></li>)}
      </ul>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="foot">
      <p>{home.contact.smallPrint}</p>
      <p><TextAnchor link={caseStudy.demo.credit} /></p>
    </footer>
  )
}
