import type { PageName } from '../links.ts'
import { address, isDownload } from '../links.ts'
import type { TextLink } from '../content/site.ts'

/**
 * Copy that may hold an arrow. The character stays in the text, exactly as approved; the
 * stylesheet draws the site's own arrow over it, because neither typeface has one.
 * In a link's label the arrow is ornament, so a screen reader skips it.
 */
export function Arrows({ children, ornament = false }: { children: string; ornament?: boolean }) {
  return children.split(/([→←])/).map((part, index) =>
    part === '→' || part === '←' ? (
      <span key={index} className={part === '→' ? 'arrow' : 'arrow arrow-back'} aria-hidden={ornament || undefined}>
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/** One of the content's links. `stretch` makes the whole tile around it the target. */
export function Link({ link, from, className }: { link: TextLink; from: PageName; className?: string }) {
  return (
    <a href={address(link.target, from)} className={className} download={isDownload(link.target) || undefined}>
      <Arrows ornament>{link.label}</Arrows>
    </a>
  )
}
