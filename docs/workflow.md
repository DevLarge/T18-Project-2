# Workflow

## From task to `main`

1. **Issue:** one per task, with a goal, tasks and «done when».
2. **Branch:** one per issue, named `<issue>-<short-name>`, e.g. `33-reviews`.
3. **Commits:** small, in English, [Conventional Commits](https://www.conventionalcommits.org/) with the issue number:
   `feat(search): add filter chips (#35)`.
4. **Check:** `npm run check` passes (see below).
5. **Pull request:** links the issue (`Closes #33`) and says what was tested and how.
6. **Review:** another group member reviews (`.github/CODEOWNERS`), merges and closes the issue.
   Co-authorship does not stop that person from merging.

## Before a pull request

Run from the repository root:

| Command                  | Does                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `npm run check`          | Prettier, ESLint, TypeScript, tests with coverage and build, for `frontend/` and `backend/` |
| `npm run check -- --fix` | Runs Prettier and ESLint fixes first                                                        |
| `npm run check -- --e2e` | Also runs the Playwright tests                                                              |

- Every step runs, even after a failure. Steps a package lacks show as «not set up».
- The output ends with a summary, the coverage numbers and a link to the report.
- Coverage report: `frontend/coverage/index.html`. 100 % green, 80–99 % yellow, 1–79 % orange, 0 % red.

## CI

`.github/workflows/check.yml` runs `npm run check` on every pull request and push to `main`, and uploads the coverage report.

git.ntnu.no has no shared runners, so it needs a self-hosted runner on the VM with the label `t18`. One-time setup (needs repo admin):

1. git.ntnu.no: **Settings → Actions → Runners → New self-hosted runner** (Linux x64).
2. On the VM, as a user without sudo, so PR code can't change the server:

   ```bash
   sudo adduser --disabled-password --gecos "" github-runner
   sudo -iu github-runner
   # download commands from the runner page, then:
   ./config.sh --url https://git.ntnu.no/IT2810-H26/T18-Project-2 --token <TOKEN> --name it2810-18 --labels t18
   exit
   cd /home/github-runner/actions-runner && sudo ./svc.sh install github-runner && sudo ./svc.sh start
   ```

3. The runner shows «Idle» under **Settings → Actions → Runners**. Until then, runs wait as «Queued».

## Conventions

- **Language:** English in code, commits, PRs and docs. Norwegian (bokmål) in everything users see.
- **Docs:** update README and `docs/` in the same PR as the change.
- **AI:** allowed. AI-written code goes through the same checks and review, and we record how we used it.
- **Personal:** time logs and contribution summaries go in Canvas/Blackboard, never in git.
