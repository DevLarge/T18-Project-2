# Kork & Krone

**Last updated:** 30 October 2026
**Submission:** 3 (first complete prototype, beta)
**Status:** In progress. See [Status for submission 3](#status-for-submission-3).

<!--
HOW TO MAINTAIN THIS FILE
- Update "Last updated" in every pull request that changes this file.
- Update the status table and "Plan ahead" when a feature is merged.
- Comments like this one are guidance for us. They are not shown on git.ntnu.no.
  Delete a comment when the section it describes is filled in.
-->

Kork & Krone is a wine review site for students, inspired by Vivino. It is a group project in IT2810 Web Development at NTNU (group T18).

Students can search, filter and sort a catalogue of wines. Each wine shows two ratings side by side: the community rating from the X-Wines dataset and the rating from other students. Students give their own verdict as a die roll from 1 to 6.

- **Application:** [it2810-18.idi.ntnu.no/project2/](http://it2810-18.idi.ntnu.no/project2/). Requires the NTNU network or VPN.
- **GraphQL API:** `/project2/graphql` on the VM, `localhost:3001/graphql` locally.

## Contents

1. [Status for submission 3](#status-for-submission-3)
2. [Get started](#get-started)
3. [Features](#features)
4. [Architecture and technology choices](#architecture-and-technology-choices)
5. [Data](#data)
6. [Accessibility](#accessibility)
7. [Sustainability](#sustainability)
8. [Testing](#testing)
9. [Code quality and conventions](#code-quality-and-conventions)
10. [Use of AI](#use-of-ai)
11. [Plan ahead](#plan-ahead)
12. [Further documentation](#further-documentation)

---

## Status for submission 3

Submission 3 should be the first complete prototype, with search, browsing, sorting and filtering. Due to conflicting schedules and an unexpected need for an API/dataset switch, we are behind where we would want to be. The table shows where each part stands. We continue to work gradually as one does, so reviewers may have different experiences, as well as see changes that are not yet documented, all depending on when the review is made. 

| Area | Status | Note |
|---|---|---|
| Landing page | Done | Uses mock data. Not connected to the backend yet |
| GraphQL API: search, filter, sort, pagination | Done | Queries `wines`, `wine` and `filterOptions` |
| Database schema and X-Wines Test import | Done | 100 wines and 1 000 ratings |
| Frontend deployed on the VM | Done | Deep links such as `/project2/sok` work on reload |
| Backend running on the VM | Currently not running | `/project2/graphql` returns 503 |
| Apollo Client in the frontend | Next | |
| Search page with results | Next | Placeholder page at `/sok` |
| Filtering and sorting in the user interface | Planned | Already supported by the API |
| Wine detail page | Planned | Placeholder page at `/vin/:id` |
| Student reviews (stored in the database) | Planned | |
| Larger dataset on the VM | Planned | |
| Continuous integration (CI) | Not yet started | |

<!--
Update the backend row when it runs on the VM: "Done. Try it in Apollo Sandbox at /project2/graphql".
If a row changes status, change the note too. A reviewer should understand the row without reading the code.
-->

### What we want feedback on

Although the project is currently a bit behind schedule, we would still like relevant feedback on what is implemented and planned.

Some suggested options are design and accessibility of the website, API design found in docs/api.md, architectural and technological choices, implemented and planned features and sustainability.


## Get started

Requires Node.js 24 or newer and PostgreSQL. See [setup](docs/setup.md) and [database](docs/database.md) for details.

```bash
git clone https://git.ntnu.no/IT2810-H26/T18-Project-2.git
cd T18-Project-2
npm ci --prefix backend
npm ci --prefix frontend
cp backend/.env.example backend/.env    # then set your database password
npm run db:schema --prefix backend
npm run db:seed:test --prefix backend
```

Start the backend and the frontend in two terminals:

```bash
cd backend && npm run dev     # http://localhost:3001/graphql
cd frontend && npm run dev    # http://localhost:5173/project2/
```

The frontend can run without the backend for now, because the landing page uses mock data.

To deploy on the VM, see the [VM guide](docs/vm.md).

## Features

This section describes what users can do. "Backend" means the API supports the feature. "UI" means it is visible on the site.

| Feature | Backend | UI | Description |
|---|---|---|---|
| Search | Done | Planned | Ignores case and accents. Matches name, winery, region and grapes |
| Filtering | Done | Planned | Type, country, grapes, food pairing, minimum rating and alcohol range. Shows the number of wines for each option |
| Sorting | Done | Planned | Top rated, most rated, name and alcohol. Always sorts the whole result, not only the loaded page |
| Pagination | Done | Planned | Cursor-based. The user loads more results with a button, not with infinite scroll |
| Search state in the URL | Not needed | Done | `?q=&type=&land=&drue=&mat=&sort=`. Survives reloads and works with the back button |
| Wine detail page | Done (`wine(id)`) | Planned | Name, winery, region, grapes, alcohol, food pairing, both ratings, and the latest student reviews |
| Student reviews | Planned | Planned | Die roll from 1 to 6 and an optional comment, stored in PostgreSQL, the new rating is shown at once without a reload (Apollo cache update) |
| Wishlist ("Vil prøve") | Planned | Done, stored in the browser | Moves to the backend when users and reviews are in place |
| User | Planned | Planned | Login or anonymous ID stored in browser |


## Architecture and technology choices

```
Browser (React)
   |  GraphQL over HTTP (Apollo Client)
   v
Apache on the VM: serves the built frontend and forwards /project2/graphql
   |
   v
Apollo Server on Express (Node.js, TypeScript)
   |  SQL (pg)
   v
PostgreSQL with pg_trgm
```

Each row explains what we chose, why, and what else we considered. Added as the group makes a new choice.

| Area | Choice | Why | Alternatives considered |
|---|---|---|---|
| Frontend | React 19, TypeScript, Vite | Required by the course. Vite gives fast builds and splits code per page | – |
| Routing | React Router | Search state lives in the URL, so it can be shared and survives reloads | Keeping state only in React |
| State management | Apollo Client cache (planned) and URL parameters | Server data is kept in the Apollo cache. User choices are kept in the URL. Nothing is left that needs a global store | Redux, Zustand |
| Styling | CSS Modules and design tokens in `styles/tokens.css` | No runtime cost and no extra dependency. Tokens make dark mode and consistent colours easy | Tailwind, styled-components |
| API | GraphQL with Apollo Server on Express | Required by the course. The client asks only for the fields it shows, which saves data | REST |
| Database | PostgreSQL with the `pg_trgm` extension | Fast text search with `ILIKE` also on many rows. Already available on the VM | MongoDB, SQLite |
| Pagination | Cursor-based | Stable when sorting. No duplicates or gaps when new data is added | Offset-based |
| Search, filtering and sorting | In the database | Scales to large datasets. The frontend never loads the whole catalogue | Filtering in the browser |
| Testing | Vitest, React Testing Library, Playwright, axe | Vitest shares configuration with Vite. Playwright tests real browsers, also on mobile | Jest, Cypress |
| Deployment | Apache serves static files, the backend runs with `nohup` | Matches the course VM | systemd service (possible improvement) |

<!--
When Apollo Client is added, add a row for any new choice, for example code generation of GraphQL types (graphql-codegen) versus types written by hand.
-->

See [API](docs/api.md) for the schema and example queries.

## Data

We use the [X-Wines](https://github.com/rogerioxavier/X-Wines) dataset. It is released under CC0 (public domain). It contains 100 646 wines and about 21 million real ratings, with grapes, alcohol content, country, region and food pairing.

**Why not Vinmonopolet?** We first planned to use the Vinmonopolet API. The open API only provides product ID, name and date of change. That is too little for filtering and sorting. The import script in `scripts/` is kept for a possible later feature.

| Version | Wines | Ratings | Used for |
|---|---|---|---|
| Test | 100 | 1 000 | Local development and automated tests |
| Slim | 1 007 | 150 000 | Planned for the VM |
| Full | 100 646 | about 21 million | Planned for load testing and to show that the solution scales |

The VM and local development currently use the Test version. We plan to load Slim on the VM, because it gives
enough wines to make search, filters and pagination meaningful, and it imports quickly.

We plan to use Full locally to show that the solution scales. Search, filtering, sorting and pagination run in
PostgreSQL with indexes (a trigram index for text search and B-tree and GIN indexes for sorting and filters),
so the frontend never loads more than one page of results. When Full is loaded, we will add the import time,
the database size and the measured search time (with `EXPLAIN ANALYZE`) here. 

This is subject to change as needed.

Citation: de Azambuja, R.X.; Morais, A.J.; Filipe, V. X-Wines: A Wine Dataset for Recommender Systems and Machine Learning. *Big Data Cogn. Comput.* 2023, 7, 20. https://doi.org/10.3390/bdcc7010020

## Accessibility

Our goal is WCAG 2.1 level AA. We design for users with reduced vision, hearing, motor skills and cognition.

### Implemented

- Semantic HTML: landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page, lists for groups of cards, and `<article>` for each wine card. We try to use `div` and `span` only for layout. See [conventions](#code-quality-and-conventions).
- A skip link to the main content, and visible focus on all interactive elements.
- After navigation, focus moves to the page's `h1`. Screen reader users then hear that the page has changed.
- Ratings are always shown as text, for example "4,6 av 5 · 23 dommer". The die has a text alternative for screen readers.
- Loading states are announced in a live region. Errors use `role="alert"` and have a "Prøv igjen" button.
- Click targets are at least 44 × 44 px.
- Animations respect `prefers-reduced-motion`.
- No horizontal scrolling at 320 px width (WCAG 1.4.10, reflow).
- Text contrast is at least 4.9:1 in both light and dark mode.
- `lang="nb"` and a separate page title for each page.

### How we check it

- vitest-axe on components and pages.
- Playwright with axe-core against WCAG 2.1 A and AA, on desktop and mobile.
- An automated test for reflow at 320 px.
- Manual testing with only the keyboard.



### Some known gaps

- The search page, filters and detail page are not built yet, so they are not tested.
- We have not tested with a screen reader yet.
- eslint-plugin-jsx-a11y is not set up yet.
- The filter panel on mobile will need a dialog with correct focus handling. This is planned.

## Sustainability

We follow the principle from the course: measure, set a budget and show the numbers.

### Design choices

- SVG bottle illustrations instead of product photos. One small reusable component replaces thousands of images.
- System fonts. The site downloads no web fonts.
- Dark mode via `prefers-color-scheme`. This uses less energy on OLED screens.
- A "Last inn flere" button instead of infinite scrolling. Data is only loaded when the user asks for it.

### Technical choices

- Code splitting per page with `React.lazy`. The landing page does not load the code for search and the detail page.
- The landing page is designed to load all its data in one GraphQL query, with only the fields it shows.
- Search, filtering, sorting and pagination run in the database. A page returns at most 50 wines.

**Planned:**
- Debounce on the search field (about 300 ms), so we do not send a request for every key press.
- The Apollo cache, so we do not fetch the same data twice.
- Compression (gzip or Brotli) and cache headers in Apache.

### Budget and measurements

| Metric | Budget | Measured | Date | How we measure |
|---|---|---|---|---|
| JavaScript on the landing page (gzip) | Less than 150 kB | 93,43 kB | 30 Oct 2026 | Sum of the gzip sizes from `npm run build` for the files the landing page loads |
| Data transferred when loading the landing page | Less than 300 kB | Not measured yet | | Chrome DevTools, Network tab, cache disabled, on the VM |
| Data transferred in a fixed search scenario | Less than 500 kB | Not measured yet | | Same method. Needs the search page |
| Lighthouse (mobile) | Performance at least 90, accessibility 100 | Performance 39, accessibility 100, best practices 100, SEO 100 | 30 Oct 2026 | Lighthouse in Chrome DevTools, incognito, against the VM |
| CO2 per visit | Not decided | Not measured yet | | CO2.js (Sustainable Web Design model) with the transferred bytes |

The search scenario is: open the landing page, search for "riesling", filter on red wine, and load one more page of results.
Lighthouse performance is low mainly because Apache does not compress files or set cache headers yet,
and because the test was run over VPN. These are the "before" numbers. We will measure again after enabling compression.

## Testing

| Level | Tools | What we test | Number of tests |
|---|---|---|---|
| Unit and components (frontend) | Vitest, React Testing Library, user-event, vitest-axe | URL parameters, formatting, data hooks, components, the landing page, loading, empty and error states, and axe on each component | 53 |
| Unit (backend) | Vitest | Parsing of X-Wines CSV files, and building SQL for search, filtering and sorting | 2 test files |
| End-to-end | Playwright with axe-core, desktop and mobile | Search from the landing page, keyboard use, reflow at 320 px, and no axe violations (WCAG 2.1 AA) | 10 (5 tests in 2 browser projects) |
| API | Not set up yet | Resolvers against a test database: search, filtering, sorting and pagination | Planned |

Counted on 30 October 2026.

**Coverage (frontend, 30 October 2026):** lines 84.78 %, branches 60.16 %, functions 80.82 %, statements 71.05 %.

Vitest enforces a minimum of 80 % for lines, functions and statements and 75 % for branches (`vitest.config.ts`).
The coverage run currently fails these limits. The main reasons are hooks without their own tests
(for example `useWishlist`) and placeholder pages for search and wine details that will be replaced.
We will add the missing tests before raising the limits further, and we do not lower the limits to make the run pass.

We leave out `main.tsx`, test files, test helpers and mock data, because they contain no application logic.
Run `npm run test:coverage` in `frontend/` to see the full report.

### Run the tests

```bash
cd frontend
npm run test:run
npm run e2e        # first time: npx playwright install chromium

cd ../backend
npm test
```

## Code quality and conventions

### Workflow

- One issue per task and one branch per issue. Changes go through a pull request.
- Make tests and preferably update documentation as you go.
- Another group member must review every pull request (`.github/CODEOWNERS`).
- Before a pull request, run lint, Prettier, type checking, tests and build. See [workflow](docs/workflow.md).

### Tools

- ESLint with TypeScript and React Hooks rules, and Prettier for formatting.
- Strict TypeScript in both frontend and backend.

<!--
When added, write: "eslint-plugin-jsx-a11y checks accessibility rules in JSX."
When CI is set up, write what it runs, for example: "CI runs lint, type checking, tests with coverage and build on every pull request."
If git.ntnu.no has no CI runners, write that, and describe the alternative (for example husky with lint-staged before each commit).
-->

### Code structure

```
frontend/src/
  app/           routes and the app shell
  components/    shared components (layout/ and ui/)
  features/      one folder per feature: landing/, search/, ...
  hooks/         shared React hooks
  lib/           pure functions and types
  styles/        design tokens and global CSS
backend/src/
  schema.ts      GraphQL schema
  resolvers.ts   GraphQL resolvers
  wine-query.ts  builds the SQL for search, filtering and sorting
  scripts/       database schema and import of X-Wines
```

### Language

- English for everything in code and on git: names, comments, tests, commits, pull requests and documentation.
- Norwegian (bokmål) for everything users see or hear: text in the interface, error messages, `aria-label`, `alt` text and page titles.
- Numbers and dates are formatted with `Intl` and the `nb-NO` locale.

### Semantic HTML

- We always try to use the semantic element that exists for the purpose: `button`, `a`, `label`, `fieldset`, `ul`, `article`, `time` and so on.
- `div` and `span` are only used for layout. If we use them where a semantic element could fit, a code comment should explain why.

<!--
Consider moving the full rules into docs/conventions.md (language rules and the table of semantic replacements), and link to it here.
Then group members and reviewers find them in the repository.
-->

## Use of AI

We use AI tools as a sparring partner and as a code assistant. AI-generated code goes through the same review as other code, and we run and test it before it is merged.
Claude and ChatGPT are the main models used. The usecases for the AI tools are as follows: 
- Help with planning and structuring
- Generate specified code for specified functionality
- Help with testing and fail searching
- Help with reviewing 
- Help with proper documentation 
- Help with keeping us in line with project guidelines


## Plan ahead

### Next: complete the beta

1. [ ] Add Apollo Client to the frontend, with the endpoint `${import.meta.env.BASE_URL}graphql`.
2. [ ] Search page: search field with debounce, list of results, number of hits, "Last inn flere", and empty and error states.
3. [ ] Filter panel with counts from `filterOptions`, and sorting. All choices stored in the URL.
4. [ ] Connect the landing page to the backend.
5. [ ] Wine detail page.
6. [ ] Start the backend on the VM and load the dataset.

### Then: towards the next submission

- [ ] Student reviews: GraphQL mutation, database table, validation, and the new rating shown at once.
- [ ] Wishlist stored in the backend.
- [ ] Larger dataset on the VM, and a load test with the full dataset.
- [ ] CI, an enforced coverage threshold, and eslint-plugin-jsx-a11y.
- [ ] Measure sustainability and fill in the budget table.
- [ ] Screen reader test and a written reflection on the use of AI.

### Some known issues

- The backend is not running on the VM, so `/project2/graphql` returns 503.
- The landing page uses mock data. Its query (`LANDING_QUERY`) asks for a `landing` field that the backend does not have yet. The group must decide whether to add that field or build the landing page from the existing queries.
- Some documents in `docs/` still describe the old Vinmonopolet plan and the old test endpoint `/api/hello`. They will be updated.
- Frontend test coverage is below our enforced limits (statements 71.05 %, branches 60.16 %). Tests for `useWishlist` and the remaining components are planned.

<!--
Remove known issues as they are fixed.
-->

## Further documentation

- [Setup](docs/setup.md): Git, dependencies, `.env` and local start
- [Database](docs/database.md): PostgreSQL on macOS, Windows and Ubuntu
- [VM](docs/vm.md): deployment, Apache and running the backend with `nohup`
- [API](docs/api.md): GraphQL queries, test data and the X-Wines citation
- [Workflow](docs/workflow.md): branches, reviews and checks
- [Tasks](docs/tasks.md): requirements and sketches