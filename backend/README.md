# Backend

Requires Node.js 24 or newer and PostgreSQL running on localhost, port 5432.

## PostgreSQL on macOS

```bash
brew install postgresql@18
brew services start postgresql@18
```

Create the application user and database once. Choose a password when prompted:

```bash
/opt/homebrew/opt/postgresql@18/bin/createuser --pwprompt vinmonopolet_app
/opt/homebrew/opt/postgresql@18/bin/createdb --owner=vinmonopolet_app vinmonopolet
```

On Intel Macs, replace `/opt/homebrew` with `/usr/local`.

## Run

From `backend/`:

```bash
npm ci
cp .env.example .env
```

Replace `change_me` in `.env` with the database user's password. URL-encode any
special characters in the password. Keep `.env` private; Git ignores it.
If `.env` already exists, use it directly.

```bash
npm start
```

The backend verifies the database connection before listening on port 3001.
It exits with an error if the connection fails.
Open http://localhost:3001/ to see the database name, connected user, and database
server time as plain text. Each request queries PostgreSQL.

On Linux, create the same user and database using the PostgreSQL administrator
account and set the credentials in that machine's `.env`.
