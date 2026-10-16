# VM quick reference

Run these commands on the VM. Use the NTNU network or VPN for SSH access.

## Install

```bash
sudo apt update
sudo apt install apache2 postgresql postgresql-contrib git curl ca-certificates
sudo systemctl enable --now apache2 postgresql
```

## Node and nvm

Install nvm as your normal user:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash
```

For Bash, run this block once to load nvm on future SSH logins:

```bash
cat >> ~/.bash_profile <<'EOF'
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
EOF
source ~/.bash_profile
nvm install 24
nvm alias default 24
node --version
npm --version
```

## Services, ports and logs

```bash
systemctl status apache2 postgresql --no-pager
systemctl list-units --type=service --state=running --no-pager
ss -ltnp                         # TCP ports (sudo shows all process details)
pgrep -af 'node|npm'             # Node processes
sudo journalctl -u apache2 -n 30 --no-pager
```

Use `sudo systemctl start`, `stop` or `restart`, followed by the service name.

## PostgreSQL

```bash
pg_isready                      # Check database availability
sudo -u postgres psql           # Open the database console
```

In `psql`: `\l` lists databases. `\q` exits. Keep PostgreSQL on localhost, port `5432`.

## Build and publish

Clone the repository into your home directory with its SSH URL. Configure Git authentication separately from your VM login.

Set `base: '/project2/'` in `frontend/vite.config.ts`. From the repository directory:

```bash
git pull --ff-only
cd frontend
npm ci
npm run build
sudo mkdir -p /var/www/html/project2
sudo cp -a dist/. /var/www/html/project2/
curl -I http://localhost/project2/
```

Open <http://it2810-18.idi.ntnu.no/project2/>. Run the backend as a separate service so it survives SSH logout.
