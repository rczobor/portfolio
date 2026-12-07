import { cv } from '../content/cv.ts'
import { home } from '../content/home.ts'
import { site } from '../content/site.ts'
import type { PageName } from '../links.ts'
import { A } from './A.tsx'

export function Header({ page }: { page: PageName }) {
  return (
    <header className="site-header page">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <a className="wordmark" href="./">
        {site.name}
      </a>
      <nav aria-label="Site">
        {[...site.nav, site.cv].map((link) => (
          <A key={link.label} target={link.target} page={page}>
            {link.label}
          </A>
        ))}
      </nav>
      {/* Works only with JavaScript, so it hides without it. */}
      <button type="button" className="theme-toggle js-only" data-theme-toggle aria-pressed="false" aria-label="Dark theme">
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
          <circle cx="10" cy="10" r="7.25" />
          <path d="M10 2.75a7.25 7.25 0 0 1 0 14.5z" />
        </svg>
      </button>
    </header>
  )
}

/** The contact section, laid out as a drawing's title block. It closes both pages. */
export function Contact({ page }: { page: PageName }) {
  const { contact } = home
  return (
    <footer id="contact" className="page contact">
      <div className="title-block">
        <div className="title-block__who">
          <p className="title-block__name">{cv.name}</p>
          <p>{cv.title}</p>
        </div>
        <div className="title-block__main">
          <h2>{contact.heading}</h2>
          <a className="title-block__email" href={`mailto:${contact.email}`}>
            {contact.email}
          </a>
        </div>
        <ul className="title-block__links">
          {contact.links.map((link) => (
            <li key={link.label}>
              <A target={link.target} page={page}>
                {link.label}
              </A>
            </li>
          ))}
        </ul>
        <p className="title-block__small">{contact.smallPrint}</p>
      </div>
    </footer>
  )
}
