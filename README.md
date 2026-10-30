# Kork & Krone

A student project for IT2810 Web Development at NTNU. The goal is a searchable
Vinmonopolet catalog with filters, sorting, and product reviews.

Web application: [Kork & Krone](http://it2810-18.idi.ntnu.no/project2/)
(NTNU network or VPN required).

The project has a React/TypeScript frontend and a GraphQL backend (Apollo Server,
TypeScript) on PostgreSQL. The catalog uses the X-Wines dataset. See [API](docs/api.md).

## Get started

Install Node.js 24 or newer. Follow [setup](docs/setup.md) to clone the project,
create a local database, and configure `backend/.env`.

From the project folder, start the backend:

```bash
cd backend
npm start
```

In another terminal, from the project folder, start the frontend:

```bash
cd frontend
npm run dev
```

## Access

- VM: [it2810-18.idi.ntnu.no/project2/](http://it2810-18.idi.ntnu.no/project2/).
- Local frontend: [localhost:5173](http://localhost:5173/).
- Local backend: [localhost:3001](http://localhost:3001/). Shows database information as plain text.

Use the NTNU network or VPN to access the VM.

## Deployment

Follow the [VM guide](docs/vm.md) to publish the frontend with `npm run buildvm`,
configure Apache, and start or stop the backend with `nohup`.
Run frontend npm commands from `frontend/`.

## Documentation

- [Setup](docs/setup.md): Git, dependencies, `.env`, and local startup.
- [Database](docs/database.md): PostgreSQL on macOS, Windows, and Ubuntu, plus a connection check.
- [VM](docs/vm.md): Server setup, frontend deployment, backend start/stop, and logs.
- [Tasks](docs/tasks.md): Project scope, requirements, and sketches.
- [Workflow](docs/workflow.md): Branches, reviews, and checks.
- [API](docs/api.md): GraphQL queries, test data, and the X-Wines citation.
