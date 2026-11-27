import { defineConfig, devices } from '@playwright/test';

/*
 * The server the tests use has its own build folder and its own port, and is never reused.
 * `vite preview` reads the files from disk on every request, so a `vite build` into the same
 * folder while the tests run (the Build step of `npm run check`, a second check in the same
 * folder, or `npm run build` by hand) empties it for a moment. A page loaded then gets no app,
 * and the test waits until its timeout (issue #148). The folder is under node_modules/.cache,
 * so Git, ESLint and Prettier leave it alone.
 */
const PORT = 4175;
const OUT_DIR = 'node_modules/.cache/e2e-dist';

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: `http://localhost:${PORT}/project2/`,
    // Without these, a step that hangs (a click on a button that never comes, a page that
    // never loads) waits for the whole test timeout and is reported only as «Test timeout of
    // 30000ms exceeded». With them it fails at that step and names it. A step takes under
    // 1 s even under heavy load (the slowest whole test about 6 s), so 10 s is far above
    // what a working test needs.
    actionTimeout: 10_000,
    navigationTimeout: 10_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobil', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run build -- --outDir ${OUT_DIR} && npm run preview -- --outDir ${OUT_DIR} --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/project2/`,
    reuseExistingServer: false,
  },
});
