import { defineConfig, devices } from '@playwright/test'

// Not `vite preview`'s usual port, so a preview left running is never tested by mistake.
const URL = 'http://localhost:4174'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: URL, trace: 'retain-on-failure' },
  // A live map starts in software WebGL here, which on a busy machine can take longer than
  // the usual 5 s to show.
  expect: { timeout: 15_000 },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
  webServer: {
    command: `pnpm build && pnpm exec vite preview --config e2e/static-server.config.ts --port 4174 --strictPort`,
    url: URL,
    // A made-up token, so the build includes the live map. The tests answer its requests
    // themselves (see e2e/site.spec.ts) and never reach Mapbox.
    env: { VITE_MAPBOX_TOKEN: 'pk.e2e' },
  },
})
