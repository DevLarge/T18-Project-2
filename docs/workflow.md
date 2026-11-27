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

- Every step runs, even after a failure. Steps a package lacks show as «not set up».
- The output ends with a summary, the coverage numbers and a link to the report.
- Coverage report: `frontend/coverage/index.html`. 100 % green, 80–99 % yellow, 1–79 % orange, 0 % red.

## Conventions

- **Language:** English in code, commits, PRs and docs. Norwegian (bokmål) in everything users see.
- **Docs:** update README and `docs/` in the same PR as the change.
- **AI:** allowed. AI-written code goes through the same checks and review, and the pull request says how we used it. See [Use of AI](../README.md#use-of-ai).
- **Personal:** time logs and contribution summaries go in Canvas/Blackboard, never in git.
