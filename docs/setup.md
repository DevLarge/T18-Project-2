# Setup

Requires Git, Node.js 24 or newer, and access to the repository.
Run these steps on each development machine. Git copies code, not databases or `.env` files.

On Windows, install Git for Windows and Node.js 24 or newer, then open PowerShell.
The Git and npm commands below also work in PowerShell.
If PowerShell blocks `npm.ps1`, use `npm.cmd` instead of `npm` in each command.

## Get the code

```bash
git clone https://git.ntnu.no/IT2810-H26/T18-Project-2.git
cd T18-Project-2
npm ci --prefix backend
npm ci --prefix frontend
```

## Configure the database

Follow [database](database.md) to install PostgreSQL and create `vinmonopolet`
with the user `vinmonopolet_app`.

For a new checkout, copy the example. On macOS or Linux:

```bash
cp backend/.env.example backend/.env
```

On Windows, use PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
notepad backend/.env
```

If `backend/.env` already exists, edit it directly. Set your own database password:

```env
DATABASE_URL=postgresql://vinmonopolet_app:YOUR_PASSWORD@localhost:5432/vinmonopolet
```

The URL contains `postgresql://USER:PASSWORD@HOST:PORT/DATABASE`.
URL-encode special characters such as `@`, `:`, `/`, `#`, and `%` in the password.
`localhost` means PostgreSQL runs on the same machine as the backend.

Each machine has its own password and `.env`. Keep real credentials out of Git,
including `.env.example`. The database module loads `backend/.env` using its own
file location, including when you run `node backend/server.js` from the project
folder. Existing shell environment variables take priority over the file.

## Create tables and test data

From `backend/`, create the tables and load the X-Wines test data:

```bash
npm run db:migrate
npm run db:seed:test
```

Both commands are safe to run again. See [API](api.md).

The database tables are created by migrations in `backend/migrations/`.
`npm run db:migrate` runs the migrations that have not been run yet, so run it after every `git pull`.

To change the database, create a new migration instead of editing an old one:

    npm run db:migrate:create -- add-something

Write the SQL under `-- Up Migration`, and how to undo it under `-- Down Migration`.
Never edit a migration that is already merged, because it has already run on other databases.

## Run

From the project folder, start the backend:

```bash
cd backend
npm run dev
```

In a second terminal, from the project folder:

```bash
cd frontend
npm run dev
```

Open the frontend at [localhost:5173](http://localhost:5173/).
Open [localhost:3001](http://localhost:3001/) to check the backend's database connection.
Open [localhost:3001/graphql](http://localhost:3001/graphql) to try GraphQL queries.
It shows the database name, user, and server time. A failed query returns HTTP 503.
The frontend requests `/api/hello`. Vite forwards that request to the backend's `/` endpoint during local development.

To update an existing checkout, stop the development servers and run these commands from the project folder:

```bash
git pull --ff-only
npm ci --prefix backend
npm ci --prefix frontend
```

Restart both servers. Keep your existing `.env` and database.
