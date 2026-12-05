// The site has no server: this runs only during the build, which asks it for each page and
// saves the answers as files.
//
// Its one job is the 404 page. The build asks for `/404`, an address with no route, to get
// the page the router shows for an unknown address, and saves it as 404.html. The answer
// comes with status 404, which the build would refuse to save, so it is passed on as 200.
// The host sends that file, with status 404, for every address that has no page.

import handler, { createServerEntry } from '@tanstack/react-start/server-entry'

const NOT_FOUND_PAGE = '/404'

export default createServerEntry({
  async fetch(request) {
    const response = await handler.fetch(request)
    if (new URL(request.url).pathname !== NOT_FOUND_PAGE || response.status !== 404) return response
    return new Response(response.body, { headers: response.headers })
  },
})
