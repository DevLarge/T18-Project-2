# Frontend

The React app for Kork & Krone. See the [main README](../README.md) for what it does and how it is built.

Start PostgreSQL and the backend using the [setup guide](../docs/setup.md).
Then, from `frontend/`, run:

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. Vite forwards `/project2/graphql` to the backend at
`http://localhost:3001/graphql`.

To build and publish on the VM, run `./scripts/deploy.sh` from the repository root on the VM.
It builds for `/project2/` and uses `sudo` to copy the output into `/var/www/html/project2`.
See the [VM guide](../docs/vm.md).
