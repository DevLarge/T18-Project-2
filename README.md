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
| Testing | 507 frontend tests, 214 backend tests and 153 end-to-end tests. 98 % line coverage in the frontend | [Testing](docs/testing.md) |
| Checks and deploy | `npm run check` before every pull request, and again in the deploy script on the VM | [Workflow](docs/workflow.md), [VM](docs/vm.md) |
| Use of AI | Which tools we used, how we check what they make, and what we learned | [Use of AI](docs/ai.md) |
| What is left | Further work, known issues and the ideas we chose not to build | [Further work](docs/further-work.md) |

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
| [Manual testing](docs/manual-testing.md) | How to test login, reviews, wine lists and the demo user by hand |
| [Workflow](docs/workflow.md) | Issues, branches, reviews, `npm run check` and our conventions |
| [Use of AI](docs/ai.md) | Tools, how we check AI-written code, an example and what we learned |
| [Setup](docs/setup.md) and [database](docs/database.md) | Local installation, `.env` and PostgreSQL on macOS, Windows and Ubuntu |
| [VM](docs/vm.md) | The deploy script, first-time setup, Apache, backups and loading the dataset |
| [Further work](docs/further-work.md) | What we would do next, known issues and the issues we closed without building |
| [Tasks](docs/tasks.md) and [requirements](docs/requirements.md) | The task list with sketches, and the course requirements |
