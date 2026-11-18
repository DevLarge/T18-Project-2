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

Each user needs their own nvm installation. Check the selected Node.js version:

```bash
node --version
npm --version
```

Keep the repository in your home directory, outside Apache's document root.
If you already cloned it into `~/ntnuhome/T18-Project-2`, use that checkout.
Otherwise, clone it once:

```bash
mkdir -p ~/ntnuhome
cd ~/ntnuhome
git clone https://git.ntnu.no/IT2810-H26/T18-Project-2.git
```

Git access uses your repository credentials, separately from your VM account.
For an SSH clone URL, configure your VM account's SSH key for git.ntnu.no.

Follow [setup](setup.md) to configure `backend/.env`.
Use the Ubuntu steps in [database](database.md) to create the database and user once.

## Publish the frontend

Run on the VM from the checkout's `frontend/` directory:

```bash
cd ~/ntnuhome/T18-Project-2
git pull --ff-only
cd frontend
npm ci
npm run buildvm
curl -I http://localhost/project2/
```

`npm run buildvm` builds with the `/project2/` base path, creates
`/var/www/html/project2` if needed, and copies the contents of `frontend/dist` there.
The copy runs only after a successful build.
Run this command as your normal VM user.
`sudo` may prompt for your password when publishing the files.

The `dist/.` source copies the files directly into `project2`, including hidden files.
It avoids an extra `project2/dist` directory on repeated deployments.
Old files absent from the new build remain in the destination.

Open [the application](http://it2810-18.idi.ntnu.no/project2/).
A successful HTTP check returns `200 OK`.
Apache serves the frontend after logout. You do not need `nohup` for the frontend.

## Backend with nohup

The backend listens on port `3001`.
Configure PostgreSQL and `backend/.env` using the setup guides above before starting the backend.
Keep PostgreSQL on localhost, port `5432`. Keep credentials out of Git.

### Start

Use your normal VM account. Check whether port `3001` already has a listener:

```bash
ss -ltnp 'sport = :3001'
```

If a backend already uses the port, stop it before starting another instance.
Coordinate with the group if another user owns the process.

Start the backend from its directory:

```bash
cd ~/ntnuhome/T18-Project-2/backend
npm ci
mkdir -p logs
nohup node --import tsx src/server.ts >> logs/backend.log 2>&1 < /dev/null &
echo $! > logs/backend.pid
```

`nohup` lets the process continue after SSH logout. The `&` starts it in the background.
The command appends output and errors to `logs/backend.log`.
It saves the Node process ID in `logs/backend.pid`.
The repository ignores `logs` directories.

Check that the backend started:

```bash
ps -p "$(cat logs/backend.pid)" -o pid,user,args
tail -n 50 logs/backend.log
curl -i http://127.0.0.1:3001/
```

For the database greeting backend, expect HTTP `200` and database information.
HTTP `503` means the database query failed. Check the log and database configuration.

Follow the log with:

```bash
tail -f logs/backend.log
```

Press **Ctrl+C** to stop following the log. The backend continues to run.

### Stop

After reconnecting, use the same VM account and checkout that started the backend:

```bash
cd ~/ntnuhome/T18-Project-2/backend
backend_pid=$(cat logs/backend.pid)
ps -p "$backend_pid" -o pid,user,args
```

Check that the output identifies your Node process and this checkout's `server.js`.
Then stop that process:

```bash
kill -TERM "$backend_pid"
```

Confirm that the process exited and port `3001` is free:

```bash
ps -p "$backend_pid" -o pid,user,args
ss -ltnp 'sport = :3001'
```

An absent process produces no process row. An unused port produces no listener row.
A saved PID can become stale after a crash or reboot.
If it identifies another process, do not use it. Find the backend with `ss` first.

For a foreground backend started with `npm start`, press **Ctrl+C** in its terminal to stop it.
`nohup` does not restart the backend after a crash or VM reboot.
Start it again with the commands above. Use systemd if automatic restarts are needed.

## Apache configuration

Apache serves the built frontend and forwards GraphQL requests to the backend.
The frontend asks for `/project2/graphql`, and Apache passes that on to the backend on port 3001.

`FallbackResource` makes deep links such as `/project2/sok` work on reload: the files do not
exist on disk, so Apache serves `index.html` and React Router takes over.

Configure this once, after starting the backend:

```bash
sudo nano /etc/apache2/conf-available/project2.conf
```

The file should contain:

```apache
ProxyPass "/project2/graphql" "http://127.0.0.1:3001/graphql"
ProxyPassReverse "/project2/graphql" "http://127.0.0.1:3001/graphql"

<Directory /var/www/html/project2>
    FallbackResource /project2/index.html
</Directory>
```

Enable the configuration and check its syntax:

```bash
sudo a2enmod proxy proxy_http
sudo a2enconf project2
sudo apache2ctl configtest
```

If the check reports `Syntax OK`, reload Apache and try a query:

```bash
sudo systemctl reload apache2
curl -s -X POST http://localhost/project2/graphql -H 'Content-Type: application/json' -d '{"query":"{ wines(first: 1) { totalCount } }"}'
```

Expect a number of wines back. A `503` means Apache is running but cannot reach the backend,
so check that the backend process is still up.

The file on the VM also has an older `ProxyPass "/api/hello"` from the first submission.
It does nothing now and can be removed the next time the configuration is touched.
See Apache's [reverse proxy documentation](https://httpd.apache.org/docs/2.4/mod/mod_proxy.html#examples).
ProxyPass "/project2/graphql" "http://127.0.0.1:3001/graphql"
ProxyPassReverse "/project2/graphql" "http://127.0.0.1:3001/graphql"

## Update and restart

1. Stop the backend using the instructions above.
2. Update the checkout and publish the frontend:

   ```bash
   cd ~/ntnuhome/T18-Project-2
   git pull --ff-only
   cd frontend
   npm ci
   npm run buildvm
   curl -I http://localhost/project2/
   ```

3. Install the backend dependencies and start it using the `nohup` instructions above.
4. Check the backend log, API response, and application in the browser.

## Load the Full dataset

The VM uses the Full version of X-Wines (100 646 wines, 21 013 536 ratings), loaded on 17 November 2026.
The files are not in the repository. The X-Wines authors share them in a
[Google Drive folder](https://drive.google.com/drive/folders/1LqguJNV-aKh1PuWMVx5ELA61LPfGfuu_),
linked from the [X-Wines repository](https://github.com/rogerioxavier/X-Wines). The two files are in
its `last` folder: `XWines_Full_100K_wines.csv` (36 MB) and `XWines_Full_21M_ratings.csv` (1.1 GB).

The database grows to about 2.4 GB. Check that `df -h /` shows at least 4 GB free before you start.

1. Back up the database first. The VM has no backup, and student reviews and user accounts cannot be downloaded again:

   ```bash
   sudo -u postgres pg_dump -Fc vinmonopolet > ~/vinmonopolet-$(date +%F).dump
   ```

2. Download the files on the VM into `/tmp`. `/tmp` is kept in memory, so the files do not use disk space,
   and it is emptied when the VM restarts:

   ```bash
   mkdir -p /tmp/xwines-full && cd /tmp/xwines-full
   curl -fL -o XWines_Full_100K_wines.csv 'https://drive.usercontent.google.com/download?id=1uEEipmKNxdiKUAhjH-K14JOSQ2BLRFss&export=download&confirm=t'
   curl -fL -o XWines_Full_21M_ratings.csv 'https://drive.usercontent.google.com/download?id=15mwSBmGv-FY3-gJzL0wd1grav6CpYw8j&export=download&confirm=t'
   wc -l XWines_Full_21M_ratings.csv
   ```

   The ratings file has 21 013 537 lines, including the header.

3. Import them with `nohup`, so the import continues if SSH disconnects. It takes about 8 minutes:

   ```bash
   cd ~/ntnuhome/T18-Project-2/backend
   mkdir -p logs
   nohup npx tsx src/scripts/seed-xwines.ts /tmp/xwines-full/XWines_Full_100K_wines.csv /tmp/xwines-full/XWines_Full_21M_ratings.csv >> logs/seed-full.log 2>&1 < /dev/null &
   tail -f logs/seed-full.log
   ```

   The log reports progress every 500 000 ratings and ends with `Updated average ratings`.
   Until then, the site shows old or missing averages.

4. Update the query statistics, then delete the files:

   ```bash
   psql -h localhost -U vinmonopolet_app -d vinmonopolet -c 'VACUUM (ANALYZE) wine' -c 'VACUUM (ANALYZE) community_rating'
   rm -rf /tmp/xwines-full
   ```

The import is safe to run more than once. Existing wines are updated and existing ratings are skipped.
Student reviews and user accounts are not touched. The backend does not need a restart.

To load the Slim version instead, use the same script with the Slim files from
[Kaggle](https://www.kaggle.com/datasets/rogerioxavier/x-wines-slim-version). Slim does not remove
Full wines that are already in the database. To go back to Slim, restore a backup taken before the
Full import. Reviews and accounts created after the backup are lost:

```bash
sudo -u postgres pg_restore --clean --if-exists -d vinmonopolet ~/vinmonopolet-<date>.dump
```

## Command reference

- [GNU nohup manual](https://www.gnu.org/software/coreutils/manual/html_node/nohup-invocation.html)
- [Bash background commands](https://www.gnu.org/software/bash/manual/html_node/Lists.html)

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
