import { defineConfig, devices } from '@playwright/test';

/*
 * The end-to-end tests in e2e-api/ use the real backend and a real PostgreSQL database, so a
 * click in the browser goes all the way to the database and back. The tests in e2e/ stub the
 * API instead (playwright.config.ts).
 *
 * They need TEST_DATABASE_URL, the same test database as the backend's *.db.test.ts files
 * (see «Database tests» in docs/api.md). Without it the tests are skipped.
 *
 * Playwright starts its own backend and its own frontend on ports that the dev servers do not
 * use. It never reuses a server that is already running, so the tests can not end up in the
 * database in backend/.env.
 */
const BACKEND_PORT = 3101;
const FRONTEND_PORT = 4174;
const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;
const testDatabase = process.env.TEST_DATABASE_URL;

export default defineConfig({
  testDir: './e2e-api',
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}/project2/`,
  },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }],
  webServer: testDatabase
    ? [
        {
          // Creates the tables, loads the 100 test wines and removes the users from earlier
          // runs. Every step is safe to repeat.
          command:
            'npm run db:migrate && npm run db:seed:test && npm run db:e2e:clean && npm start',
          cwd: '../backend',
          env: { DATABASE_URL: testDatabase, PORT: String(BACKEND_PORT) },
          url: `${BACKEND_URL}/`,
          reuseExistingServer: false,
        },
        {
          command: `npm run build && npm run preview -- --port ${FRONTEND_PORT} --strictPort`,
          env: { BACKEND_URL },
          url: `http://localhost:${FRONTEND_PORT}/project2/`,
          reuseExistingServer: false,
        },
      ]
    : undefined,
});
