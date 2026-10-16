# VM

Use the NTNU network or VPN. Connect with your own VM account:

```bash
ssh <username>@it2810-18.idi.ntnu.no
```

On Windows, run this command in PowerShell. Replace `<username>` with your VM username.
If `ssh` is missing, install OpenSSH Client through Windows Optional Features.
See [Microsoft's instructions](https://learn.microsoft.com/en-us/windows-server/administration/OpenSSH/openssh-overview).
After connecting, run the Linux commands below on the VM.

## Install

Run these commands on the VM:

```bash
sudo apt update
sudo apt install apache2 postgresql git curl ca-certificates
sudo systemctl enable --now apache2 postgresql
```

Install nvm as your normal user:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash
```

For Bash, add this block to `~/.bash_profile` once:

```bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
```

Load nvm and install Node.js:

```bash
source ~/.bash_profile
nvm install 24
nvm alias default 24
```

Follow [setup](setup.md) to clone the project and create `backend/.env`.
Use the Ubuntu steps in [database](database.md) to create the database and user once.
Git access uses your repository credentials, separately from your VM account.

## Publish the frontend

Set `base: '/project2/'` in the object passed to `defineConfig` in `frontend/vite.config.ts`.
From the project folder:

```bash
git pull --ff-only
cd frontend
npm ci
npm run build
sudo mkdir -p /var/www/html/project2
sudo cp -a dist/. /var/www/html/project2/
curl -I http://localhost/project2/
```

Open [the application](http://it2810-18.idi.ntnu.no/project2/).
To show the database greeting, configure Apache to forward `/api/hello` to
`http://127.0.0.1:3001/`. Vite's proxy only applies during local development.

## Backend

From the project folder:

```bash
cd backend
npm ci
npm start
```

From another VM terminal, check the database response:

```bash
curl http://localhost:3001/
```

The backend needs a separate service, such as systemd, to stay available after logout.
Service setup is not included here. Keep PostgreSQL on localhost, port `5432`.

## Check services and logs

```bash
systemctl status apache2 postgresql --no-pager
ss -ltnp
pgrep -af 'node|npm'
sudo journalctl -u apache2 -n 30 --no-pager
pg_isready -h localhost -p 5432
sudo -u postgres psql
```

Use `sudo systemctl start`, `stop`, or `restart`, followed by the service name.
In `psql`, use `\l` to list databases and `\q` to exit.
