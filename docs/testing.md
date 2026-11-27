# Testing

| Level | Tools | What we test | Number of tests |
|---|---|---|---|
| Unit and components (frontend) | Vitest, React Testing Library, user-event, vitest-axe | URL parameters, formatting, mapping of API data, data hooks, components, the landing page, the wine page with reviews, the list buttons, «Min side», the list pages, the reviews page and «Endre topp 4», the colour theme, the search shortcuts, the cache rules for the lists, an expired session, loading, empty and error states, and axe on each component | 591 in 71 files |
| Unit (backend) | Vitest | Parsing of X-Wines CSV files, building SQL for search, filtering and sorting and for the search in a user's reviews, review validation, and passwords, sessions and rate limiting | 260 in 23 files. 181 run without a database; the 79 others, in 7 files, need a test database |
| End-to-end | Playwright with axe-core, desktop and mobile | Landing, search and detail pages with a stubbed API: one request per page load, debounce, search, filters, sorting, load more, reload, back button, from search to wine and back, the filter dialog on mobile, no hits, wine not found, API errors, keyboard use, reflow at 320 px, the wine lists (also after a reload, with login on the way, and the move of an old list), «Min side» from login to logout with the top 4 chosen with the keyboard, click targets of at least 44 × 44 px and visible focus on the main pages, the colour theme (also after a reload, and with axe in dark mode), and no axe violations (WCAG 2.1 AA) | 142 in 11 files, desktop and mobile together: 134 run, and 8 are skipped because they only apply to one screen size, such as the filter dialog on mobile |
| API | Vitest with Apollo Server (`executeOperation`) | Login, reviews, wine lists, the top 4 and the demo user through real GraphQL requests, with a fake browser per user that keeps the cookie. The review tests run against a separate test database (`TEST_DATABASE_URL`), see [API](api.md#database-tests) | Part of the backend count above |
| End-to-end with the backend | Playwright, desktop | The same pages against the real backend and a PostgreSQL test database (`TEST_DATABASE_URL`), with nothing stubbed: search, filter, sorting and «Last inn flere» on the 100 test wines, a new user with login, logout and a wrong password, a review from search to «Min side», a favourite that follows the user to another browser, and two users who review the same wine. See [API](api.md#end-to-end-tests-with-the-backend) | 11 in 5 files |

Counted on 27 November 2026. The backend tests that need a database are skipped without `TEST_DATABASE_URL`.

**Coverage (27 November 2026).** The [test report](test-report.md) has the numbers per folder. `npm run test:report` from the repository root writes it again. The README shows the colour-coded reports as two screenshots (`docs/images/coverage-frontend.png` and `coverage-backend.png`), taken from the HTML reports that `npm run test:coverage` writes in each package.

| | Lines | Branches | Functions | Statements |
|---|---|---|---|---|
| Frontend | 99.7 % | 93.2 % | 98.9 % | 96.7 % |
| Backend, with the test database | 99.7 % | 98.5 % | 98.9 % | 99.5 % |

Earlier the same day the frontend had 98.32 % of the lines and 87.1 % of the branches, and the backend was not measured. We added 84 frontend tests and 46 backend tests for what was not tested:

- **Frontend:** loading and errors on «Min side», the top 4 editor with the keyboard, the safe return address after login, a second click while a request is on its way, a failed «Last inn flere» and its retry, and the hooks and helpers that had no test of their own.
- **Backend:** the wine queries through the API, and the error paths: a wine that does not exist, an account that is deleted after the session was checked, and other database errors passed on unchanged. Also the edge cases of the CSV parser, the cookies, the rate limiter and the SQL builder.

**What is still not covered.** In the backend, 5 branches: start-up code, and fallbacks we cannot reach without faking the database driver. In the frontend, most of what is left is not in our code. The app is built with React Compiler, which adds a check around each value it caches, and the coverage counts each check as a branch. Some of the new tests render a component again with one changed prop and reach these, which also catches content that does not update. We stopped where a test would no longer check anything a user can notice. The frontend branch number also moves a few tenths of a per cent from run to run, because some branches depend on timing.

The backend numbers need `TEST_DATABASE_URL`. Without it, the tests against PostgreSQL are skipped and the code that talks to the database is not run. Run `npm run test:coverage` in `backend/` with the variable set to see the full report.

**Slow tests.** The end-to-end tests could time out, because a `vite build` emptied the folder their
server read from. That is found and fixed, see
[Slow or timed-out end-to-end tests](#slow-or-timed-out-end-to-end-tests). One other failure is not
explained: on 27 November, a component test in `WinePage.test.tsx` (Vitest) failed once during a full
run, and passed three times in a row on its own. Run the file on its own, for example
`npx vitest run src/features/wine/WinePage.test.tsx`, before treating such a failure as a bug
([#148](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/148)).

Vitest enforces a minimum of 80 % for lines, functions and statements and 75 % for branches (`vitest.config.ts`).
We will add the missing tests before raising the limits further, and we do not lower the limits to make the run pass.

We leave out `main.tsx`, test files, test helpers and mock data, because they contain no application logic.
Run `npm run test:coverage` in `frontend/` to see the full report. It prints a link to an HTML report in `frontend/coverage/`, coloured green at 100 %, yellow from 80 %, orange below 80 % and red at 0 %.

## Run the tests

```bash
cd frontend
npm run test:run
npm run e2e        # first time: npx playwright install chromium
npm run e2e:api    # against the real backend; needs TEST_DATABASE_URL, see docs/api.md

cd ../backend
npm test
```

## Slow or timed-out end-to-end tests

The axe scan is the slowest single step in the end-to-end tests: 0.2–0.8 s per scan, also with 16 workers or with every CPU core busy. No test takes more than about 6 s under that load. A test that hits the 30 s timeout is stuck, not slow, so a higher timeout or `test.slow()` only hides the problem.

- Each axe scan runs after a web-first assertion that the page shows what the test expects (for example `toHaveText` on the list), so axe scans the finished page and never waits for it.
- The tests build into their own folder (`node_modules/.cache/e2e-dist`) and start their own server on port 4175, which is never reused. `vite preview` reads the files from disk on every request, so a `vite build` into `dist/` while the tests ran (the Build step of `npm run check`, or a second check in the same folder) used to empty the folder for a moment. A page loaded in that moment got no app, and a random test timed out (issue #148).
- `actionTimeout` and `navigationTimeout` are 10 s (`playwright.config.ts`), so a stuck step fails at that step with its name, instead of as «Test timeout of 30000ms exceeded».

If a test times out: read which step it stopped at in the error or in `npx playwright show-report`. Then run it alone with `npx playwright test e2e/<file>.spec.ts:<line> --project=<desktop|mobil> --repeat-each=20`. If it only fails together with other tests, look for something they share (a server, a folder, a port) before you blame the load.
