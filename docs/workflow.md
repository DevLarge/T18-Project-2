# Workflow

## From task to `main`

1. **Issue:** one per task, with a goal, tasks and «done when».
2. **Branch:** one per issue, named `<issue>-<short-name>`, e.g. `33-reviews`.
3. **Commits:** small, in English, [Conventional Commits](https://www.conventionalcommits.org/) with the issue number:
   `feat(search): add filter chips (#35)`.
4. **Check:** `npm run check` passes (see below).
5. **Pull request:** links the issue (`Closes #33`), says what was tested and how, and ends with one line on AI use:
   `AI: Claude Code wrote the first fix and the test. We changed the card layout.` or `AI: none`.
6. **Review:** another group member reviews (`.github/CODEOWNERS`), merges and closes the issue.
   Co-authorship does not stop that person from merging.

## Before a pull request

Run from the repository root:

| Command                  | Does                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `npm run check`          | Prettier, ESLint, TypeScript, tests with coverage and build, for `frontend/` and `backend/` |
| `npm run check -- --fix` | Runs Prettier and ESLint fixes first                                                        |
| `npm run check -- --e2e` | Also runs the Playwright tests, and those against the real backend if `TEST_DATABASE_URL` is set |
| `npm run test:report` | Runs the unit tests of both packages with coverage and writes [docs/test-report.md](test-report.md). Set `TEST_DATABASE_URL` first, so the backend tests that need PostgreSQL count |

- Every step runs, even after a failure. Steps a package lacks show as «not set up».
- The output ends with a summary, the coverage numbers and a link to the report.
- Coverage report: `frontend/coverage/index.html`. 100 % green, 80–99 % yellow, 1–79 % orange, 0 % red.

## Conventions

- **Language:** English in code, commits, PRs and docs. Norwegian (bokmål) in everything users see.
- **Docs:** update `docs/` in the same PR as the change. The README stays short and links to the documents.
- **AI:** allowed. AI-written code goes through the same checks and review, and the pull request says how we used it. See [Use of AI](ai.md).
- **Personal:** time logs go in Canvas/Blackboard, never in git. A short summary of what each member did is in [Contributions](contributions.md).

## Tools

- ESLint and Prettier in both frontend and backend, with the same settings. The frontend also has the React Hooks rules.
- Strict TypeScript in both frontend and backend. Both use TypeScript 6, because typescript-eslint does not support TypeScript 7 yet.
- No CI server: git.ntnu.no has no runner for us, and we chose not to run one ourselves. Instead, `npm run check` runs on our own machines before every pull request, and the reviewer runs it too. The deploy script (`scripts/deploy.sh`) runs the same checks on the VM, on the `main` it is about to publish, and stops before it touches the site if one fails. Only the Playwright tests are left out there, because they need a browser on the VM.

## Language

- English for everything in code and on git: names, comments, tests, commits, pull requests and documentation.
- Norwegian (bokmål) for everything users see or hear: text in the interface, error messages, `aria-label`, `alt` text and page titles.
- Numbers and dates are formatted with `Intl` and the `nb-NO` locale.

## Semantic HTML

- We always try to use the semantic element that exists for the purpose: `button`, `a`, `label`, `fieldset`, `ul`, `article`, `time` and so on.
- `div` and `span` are only used for layout. If we use them where a semantic element could fit, a code comment should explain why.
