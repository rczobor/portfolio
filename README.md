# portfolio

Róbert Czobor's personal site. Every page is written to static HTML at build time and reads
in full without JavaScript.

React, TypeScript, [TanStack Start](https://tanstack.com/start) with prerendering, Tailwind
CSS and Vite.

## Run it

Needs Node 26 (`.node-version`) and pnpm (`packageManager` in `package.json`).

    pnpm install
    pnpm dev

The public pages use the Vice design with static maps and need no token. The previous
design stays available under Classic in `/designs/`. Its live maps use Mapbox GL JS
and need a public Mapbox token in `.env.local`:

    VITE_MAPBOX_TOKEN=pk.…

Without one, Classic omits the live career map and keeps its routing demo as a drawing.

The routes on the maps are OpenStreetMap data (© OpenStreetMap contributors), fetched once
and saved in the repository, so the site never calls a routing service:

- `node scripts/fetch-route.ts` saves the hero's route in `src/content/route.json`.
- `node scripts/fetch-demo-routes.ts` saves the case study's two routes, one for each
  vehicle, in `src/content/demo-routes.json`.

The picture shown where a link to the site is shared, `public/social.png`, is a photograph
of the built home page with its controls hidden. After a change to the headline
or the look of the site, draw it again:

    pnpm build && node scripts/draw-social-image.ts

`pnpm lint`, `pnpm typecheck` and `pnpm test` are the quick checks, and `pnpm check` runs
everything. `pnpm test:e2e` builds the site and tests the built files in Chromium, at phone
and desktop sizes, answering the map's requests itself, so it needs no token and never
reaches Mapbox. It needs a browser, installed once and again after a Playwright update:

    pnpm exec playwright install --only-shell chromium

CI runs all of them on every pull request and every push to `main`.

## Deploy

The site is static files on Cloudflare Workers (`wrangler.jsonc`), with no server code.
Cloudflare builds and deploys on every push to `main`.

- Build command: `pnpm build`
- Deploy command: `npx wrangler deploy`
- Build variable: `VITE_MAPBOX_TOKEN`, a public token restricted to the site's addresses

`pnpm build` writes the pages to `dist/client`, which is the only folder deployed. An
address with no page gets `404.html`, and the `_headers` file the build writes lets browsers
keep the files under `/assets` for good, since their names change whenever their contents do.

The site's address is `site.url` in `src/content/site.ts`. Change it there if the site
moves, because link previews and search engines are given addresses in full.
