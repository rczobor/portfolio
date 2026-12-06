import { home } from '../content/home.ts'
import { A } from './A.tsx'
import { CONDENSED, SECTION, TITLE } from './layout.ts'

/**
 * How to get in touch, at the foot of every page: a box filled with ink, so its ground is
 * the other theme's, and its links are marked in the route colour of that theme.
 */
export function ContactFooter() {
  const { contact } = home
  return (
    <footer
      id="contact"
      className={`${SECTION} flex flex-col gap-0.5 bg-ink pt-8 pb-10 text-ground wide:pt-16 wide:pb-20 [&_:focus-visible]:outline-ground [&_a]:decoration-accent-inverse [&_a:hover]:text-accent-inverse`}
    >
      <h2 className={`${TITLE} mb-2 text-[33px] leading-none wide:text-[47px]`}>{contact.heading}</h2>
      <a href={`mailto:${contact.email}`} className="inline-flex min-h-12 items-center self-start text-xl font-semibold">
        {contact.email}
      </a>
      <ul className="flex flex-col md:flex-row md:gap-x-8">
        {contact.links.map((link) => (
          <li key={link.label}>
            <A target={link.target} className="inline-flex min-h-11 items-center text-[17px]">
              {link.label}
            </A>
          </li>
        ))}
      </ul>
      <p className={`${CONDENSED} mt-5 text-lg leading-[1.3] text-ground/80`}>{contact.smallPrint}</p>
    </footer>
  )
}
