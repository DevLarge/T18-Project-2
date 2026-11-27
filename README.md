# Kork & Krone

**Final submission:** 27 November 2026. IT2810 Web Development at NTNU, group T18.

Kork & Krone is a wine review site for students, inspired by Vivino. Students search, filter and sort
a catalogue of 100 646 wines. Each wine shows one average of all ratings, from the X-Wines dataset
and from other students, and students give their own verdict in half stars.

- **Application:** [it2810-18.idi.ntnu.no/project2/](http://it2810-18.idi.ntnu.no/project2/). Requires the NTNU network or VPN.
- **GraphQL API:** `/project2/graphql` on the VM, `localhost:3001/graphql` locally.
- **Demo user:** press «Logg inn som demobruker» on `/konto`. See [Demo user](#demo-user).

The app is in Norwegian, because its users are Norwegian students. The code and the documentation
are in English.

## What is built

Every requirement for project 2 is met, and the site on the VM runs the same version as `main`.

| Area | In short | Read more |
|---|---|---|
| Search, filters and sorting | Search with suggestions, six filters with counts, four sort orders and «Last inn flere». All of it runs in the database, on the whole result | [Features](docs/features.md) |
| Wine page and reviews | Facts, food pairing, the shared average and its distribution. Logged-in students give 0.5 to 5 stars and an optional comment | [Features](docs/features.md) |
| Accounts, lists and «Min side» | Favourites with a top 4, «Vil prøve», «Har prøvd» and the user's own reviews, stored per user | [Features](docs/features.md), [API](docs/api.md) |
| Technology | React, TypeScript and Apollo Client. Apollo Server on Node.js. PostgreSQL | [Architecture](docs/architecture.md) |
| Data | X-Wines, Full version: 100 646 wines and 21 013 536 ratings on the VM | [Data](docs/data.md) |
| Accessibility | WCAG 2.1 AA, checked with axe, the keyboard and VoiceOver | [Accessibility](docs/accessibility.md) |
| Sustainability | Budgets and measured numbers for bytes, Lighthouse and CO2 per visit | [Sustainability](docs/sustainability.md) |
| Testing | 591 frontend tests, 260 backend tests and 153 end-to-end tests. 99 % line coverage and 93 % branch coverage in the frontend, 99 % and 98 % in the backend | [Testing](docs/testing.md), [test report](docs/test-report.md) |
| Checks and deploy | `npm run check` before every pull request, and again in the deploy script on the VM | [Workflow](docs/workflow.md), [VM](docs/vm.md) |
| Use of AI | Which tools we used, how we check what they make, and what we learned | [Use of AI](docs/ai.md) |
| What is left | Further work, known issues and the ideas we chose not to build | [Further work](docs/further-work.md) |

## Main choices

Each choice is explained in full, with the alternatives we considered, in [Architecture](docs/architecture.md).

- **Search, filters and sorting run in PostgreSQL, on the whole result.** A trigram index (`pg_trgm`)
  makes text search fast, and the rating average is stored on each wine, so no query counts 21 million
  ratings. Filtering in the browser would only work on what is already loaded.
- **GraphQL with Apollo, and no global store.** The client asks only for the fields it shows. The Apollo
  cache keeps server data by id, so a new review or a heart on a card shows everywhere at once. User
  choices (search, filters, sort order) live in the URL, so a reload, a shared link and the back button
  all give the same result. Redux would have duplicated what the cache and the URL already hold.
- **«Last inn flere» instead of infinite scroll.** Data is only loaded when the user asks for it, the
  footer stays reachable, and focus moves to the first new wine, so keyboard and screen reader users
  keep their place.
- **Accessibility built in, not added after.** Native elements where they exist: radio buttons for the
  half stars, a `<dialog>` for the filters on mobile, toggle buttons for the lists. Loading and errors
  are announced in live regions, and axe runs in both the component tests and the end-to-end tests.
  See [Accessibility](docs/accessibility.md).
- **Sustainability through design.** No photos and no web fonts: the bottles and drawings are SVG in the
  code. Code is split per page, built files are cached for a year, and we measure bytes, Lighthouse and
  CO2 against a budget. See [Sustainability](docs/sustainability.md).
- **A demo user for graders.** One click on `/konto` logs in, and wrong passwords never lock it, so
  every feature can be tried without registering.

## Test coverage

The unit, component and API tests cover 99 % of the lines in both the frontend and the backend, and 93 % and 98 % of the branches. Green is 100 %, and yellow is 80 % or more. The [test report](docs/test-report.md) has the same numbers as text, and [Testing](docs/testing.md) says what the tests check.

![Coverage report for the frontend: 96.7 % of the statements, 93.17 % of the branches, 98.88 % of the functions and 99.74 % of the lines, with one row per folder. Every folder is at 80 % or more.](docs/images/coverage-frontend.png)

![Coverage report for the backend: 99.54 % of the statements, 98.54 % of the branches, 98.85 % of the functions and 99.65 % of the lines, with one row per folder.](docs/images/coverage-backend.png)

## Get started

Requires Node.js 24 or newer and PostgreSQL. See [setup](docs/setup.md) and [database](docs/database.md) for details.

```bash
git clone https://git.ntnu.no/IT2810-H26/T18-Project-2.git
cd T18-Project-2
npm ci --prefix backend
npm ci --prefix frontend
cp backend/.env.example backend/.env    # then set your database password
npm run db:migrate --prefix backend
npm run db:seed:test --prefix backend
npm run db:seed:demo --prefix backend   # the demo user below
```

Start the backend and the frontend in two terminals:

```bash
cd backend && npm run dev     # http://localhost:3001/graphql
cd frontend && npm run dev    # http://localhost:5173/project2/
```

Run every check (Prettier, ESLint, TypeScript, the tests and the build) with `npm run check` from
the repository root. To deploy on the VM, run `./scripts/deploy.sh` there. See the [VM guide](docs/vm.md).

### Demo user

To try the features that need login without registering, go to `/konto` and press
**«Logg inn som demobruker»**. No username or password is needed. You can also log in with:

| Username | Password |
|---|---|
| `demo` | `kork-og-krone` |

The user has favourites with a top 4, wines on «Vil prøve» and «Har prøvd», and some reviews. It exists
on the VM, and locally after `npm run db:seed:demo`. Wrong passwords never lock it, so nobody can lock
the graders out.

Everyone with the link can log in as `demo` and change its lists and reviews, so do not store
anything private on it. If someone has left it in a strange state, run `npm run db:seed:demo` in
`backend/` (on the VM too). See [the demo user in the API](docs/api.md#demo-user).

Searching and reading reviews never require login.

## Documentation

| Document | What it holds |
|---|---|
| [Status and features](docs/features.md) | What is built, and what each feature does for the user |
| [Architecture](docs/architecture.md) | Every technology choice with its reason and the alternatives, state management and the code structure |
| [Data](docs/data.md) | The X-Wines dataset, why we chose it, and the load test with 21 million ratings |
| [API](docs/api.md) | GraphQL queries, user accounts, reviews, wine lists, the demo user and the database tests |
| [Accessibility](docs/accessibility.md) | What we built for WCAG 2.1 AA, how we check it, and the known gaps |
| [Screen reader testing](docs/screen-reader.md) | What we found and fixed, with the [VoiceOver report](docs/voiceover-report.md) |
| [Sustainability](docs/sustainability.md) | Design and technical choices, the budget and the measurements |
| [Testing](docs/testing.md) | The test levels, the counts, the coverage and how to run the tests |
| [Test report](docs/test-report.md) | The last test run: how many tests passed, and the line and branch coverage for the frontend and the backend |
| [Manual testing](docs/manual-testing.md) | How to test login, reviews, wine lists and the demo user by hand |
| [Workflow](docs/workflow.md) | Issues, branches, reviews, `npm run check` and our conventions |
| [Use of AI](docs/ai.md) | Tools, how we check AI-written code, an example and what we learned |
| [Contributions](docs/contributions.md) | How the group worked, and what each member built and reviewed |
| [Setup](docs/setup.md) and [database](docs/database.md) | Local installation, `.env` and PostgreSQL on macOS, Windows and Ubuntu |
| [VM](docs/vm.md) | The deploy script, first-time setup, Apache, backups and loading the dataset |
| [Further work](docs/further-work.md) | What we would do next, known issues and the issues we closed without building |
| [Tasks](docs/tasks.md) and [requirements](docs/requirements.md) | The task list with sketches, and the course requirements |
