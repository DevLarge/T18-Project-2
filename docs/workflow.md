# Workflow

Create one issue per task and one branch per issue. Submit changes through a pull request.
Another team member must review and merge the pull request and close the issue.
Co-authorship does not prevent that person from merging.

Use branch prefixes such as `feature-`, `fix-`, `docs-`, `test-`, or `chore-`.

Before a pull request, run the frontend checks from the project folder:

```bash
cd frontend
npm run format
npm run lint
npm run format:check
npm test -- --run
npm run build
```

Check the backend manually with `npm start` from `backend/`.
Open [localhost:3001](http://localhost:3001/) and confirm it returns database information.
The backend does not have automated tests yet.

Keep documentation current and record AI assistance during development.
Submit personal time logs and contribution summaries in Canvas.
