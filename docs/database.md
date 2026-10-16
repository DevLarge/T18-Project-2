# Database

PostgreSQL runs on `localhost:5432`. Create the user and database once per machine.

## macOS

Install through Homebrew and add PostgreSQL commands to the current terminal:

```bash
brew install postgresql@18
brew services start postgresql@18
export PATH="$(brew --prefix postgresql@18)/bin:$PATH"
createuser --pwprompt vinmonopolet_app
createdb --owner=vinmonopolet_app vinmonopolet
```

Choose a database password when prompted. The Homebrew service starts again at login.
Run the `export PATH` command in each new terminal that needs PostgreSQL commands.

## Windows

1. Download PostgreSQL 18 from the [Windows installer page](https://www.postgresql.org/download/windows/).
2. Include PostgreSQL Server and Command Line Tools. Keep port `5432` and choose a password for `postgres`.
3. Open PowerShell and run:

```powershell
$env:Path = "C:\Program Files\PostgreSQL\18\bin;$env:Path"
createuser -h localhost -p 5432 -U postgres --pwprompt vinmonopolet_app
createdb -h localhost -p 5432 -U postgres --owner=vinmonopolet_app vinmonopolet
```

The new-role prompt asks for your application password. Enter it twice.
`Password for user postgres` asks for the password chosen during installation.
Use the application password in `.env`.

Adjust the path if you installed another version or location.
Run the `$env:Path` command in each new PowerShell terminal that needs PostgreSQL commands.
The installer runs PostgreSQL as a Windows service. See the [installer guide](https://www.enterprisedb.com/docs/supported-open-source/postgresql/installing/windows/).

## Ubuntu

```bash
sudo apt update
sudo apt install postgresql
sudo systemctl enable --now postgresql
sudo -u postgres createuser --pwprompt vinmonopolet_app
sudo -u postgres createdb --owner=vinmonopolet_app vinmonopolet
```

The `sudo` prompt asks for your Linux login password.
The new-role prompt asks for the database password. Enter it twice.

## Connect

Set the database password in `backend/.env` as described in [setup](setup.md).
Check the connection with:

```bash
psql -h localhost -p 5432 -U vinmonopolet_app -d vinmonopolet
```

Run `SELECT current_database(), current_user;` in `psql`. Use `\q` to exit.
The user owns `vinmonopolet` and does not need administrator privileges.
A new database is empty. Git does not copy tables or data.

To connect to the VM database from your computer, keep this tunnel open in another terminal:

```bash
ssh -N -L 5433:localhost:5432 <username>@it2810-18.idi.ntnu.no
```

Use the VM database credentials and port `5433` in your local `.env` for this connection.
On Windows, run `ssh` in PowerShell. See [VM access](vm.md) if the command is missing.
Keep PostgreSQL on the VM bound to localhost.
