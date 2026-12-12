import { site } from '../content/site.ts'

/**
 * A page's title and description, for the browser, for search engines and for the preview
 * shown where a link to it is shared. `path` is the page's address on this site.
 */
export function pageHead({ title, description, path, preview }: {
  title: string
  description: string
  path: string
  preview?: boolean
}) {
  const url = site.url + path
  const { socialImage } = site
  return {
    meta: [
      { title },
      ...(preview
        ? [{ name: 'robots', content: 'noindex' }]
        : [{ name: 'color-scheme', content: 'dark' }, { name: 'theme-color', content: '#110d23' }]),
      { name: 'description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { property: 'og:image', content: site.url + socialImage.path },
      { property: 'og:image:width', content: String(socialImage.width) },
      { property: 'og:image:height', content: String(socialImage.height) },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [{ rel: 'canonical', href: url }],
  }
}
