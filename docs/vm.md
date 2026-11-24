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

## `backend/.env` on the VM

The backend reads `DATABASE_URL` from `backend/.env` in the checkout it runs from. Git does not
copy `.env`, so every checkout that starts the backend needs its own. The password is the one for
the database user `vinmonopolet_app` on the VM, not your VM password.

Find the checkout the running backend uses, and so the `.env` that works. The file can be read with
`sudo`, also for the course staff:

```bash
sudo readlink "/proc/$(pgrep -f 'src/server.ts' | head -1)/cwd"   # e.g. /home/<user>/ntnuhome/T18-Project-2/backend
sudo ls -l /home/*/ntnuhome/T18-Project-2/backend/.env
```

To create your own, ask the group for the password, then:

```bash
cd ~/ntnuhome/T18-Project-2/backend
cp .env.example .env
chmod 600 .env
nano .env
```

- Write `@`, `:`, `/`, `#` and `%` in the password as `%40`, `%3A`, `%2F`, `%23` and `%25`.
- Leave `COOKIE_SECURE` commented out. The VM serves plain HTTP, and secure cookies are only sent
  over HTTPS, so login would stop working.

Check the connection. The first line about GSSAPI or Kerberos is harmless; only
`password authentication failed` means the password is wrong:

```bash
psql "$(grep ^DATABASE_URL .env | cut -d= -f2-)" -c "SELECT current_user;"
```

If nobody knows the password, a group member with `sudo` can set a new one. Every other `.env` on
the VM then stops working until it is updated, so tell the group first:

```bash
sudo -u postgres psql -c "ALTER ROLE vinmonopolet_app WITH PASSWORD 'new_password';"
```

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
See who started it and from which checkout, and coordinate with the group if it is another user.
Never stop another user's process without asking:

```bash
pgrep -af 'src/server.ts'
ps -o pid,user,args -p "$(pgrep -f 'src/server.ts' | head -1)"
```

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
curl -s http://127.0.0.1:3001/graphql -H 'content-type: application/json' -d '{"query":"{ me { id } wines(first: 1) { totalCount } }"}'
```

The log should say `Backend listening`. The first `curl` shows HTTP `200` and database information;
`503` means the database query failed, so check the log and `backend/.env`. The second should answer
`{"data":{"me":null,"wines":{"totalCount":…}}}`. An error about a missing table or column means a
migration has not been run (see [Update and restart](#update-and-restart)).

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

Check that the output identifies your Node process and this checkout's `src/server.ts`.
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
    Header set Cache-Control "no-cache"
</Directory>

<Directory /var/www/html/project2/assets>
    FallbackResource disabled
    Header set Cache-Control "public, max-age=31536000, immutable"
</Directory>
```

Enable the configuration and check its syntax:

```bash
sudo a2enmod proxy proxy_http headers
sudo a2enconf project2
sudo apache2ctl configtest
```

### Cache headers

The two `Header` lines tell the browser what it can keep between visits:

- **Files in `assets/`** have a hash of their content in the name, such as `index-BL5R2qxO.js`. A
  changed file gets a new name, so the browser can keep each one for a year (`max-age=31536000`)
  and never ask again (`immutable`). A returning visitor then downloads no JavaScript or CSS.
- **`index.html`** always has the same name, and it names the hashed files. `no-cache` lets the
  browser store it, but makes it ask Apache on every visit if it has changed. Without this, a
  visitor could keep an old `index.html` after an update and ask for files that are gone.

`FallbackResource disabled` makes a missing file in `assets/` give `404`. Without it, Apache would
answer with `index.html` and let the browser keep that answer for a year under the missing file's name.

The headers do not apply to `/project2/graphql`, because Apache forwards those requests and reads
no file from the directories.

After a reload, check the headers. Take a file name from the first command's output for the second:

```bash
curl -s http://localhost/project2/ | grep -o 'assets/index-[^"]*\.js'
curl -sI http://localhost/project2/assets/<file>.js | grep -i cache-control
curl -sI http://localhost/project2/ | grep -i cache-control
curl -sI http://localhost/project2/sok | grep -i cache-control
curl -sI http://localhost/project2/assets/missing.js | head -1
```

The first `Cache-Control` should be `public, max-age=31536000, immutable`, the next two `no-cache`,
and the last line `HTTP/1.1 404 Not Found`. See Apache's
[mod_headers documentation](https://httpd.apache.org/docs/2.4/mod/mod_headers.html#header) and MDN on
[Cache-Control](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control).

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

## Update and restart

Do the backend first: new frontend code expects the new API, so publishing the frontend before the
backend runs the new code gives errors on the site until the backend is back. Tell the group before
you start, and check who runs the backend (see [Start](#start)).

1. **Back up the database.** Migrations change tables, and the backup is the way back.
   `sudo -u postgres` works without the database password. With the Full dataset the dump is
   large, so check that the disk has room for it first:

   ```bash
   df -h ~                                                              # free space
   sudo -u postgres psql -Atc "SELECT pg_size_pretty(pg_database_size('vinmonopolet'));"
   mkdir -p ~/backups
   sudo -u postgres pg_dump -Fc vinmonopolet > ~/backups/vinmonopolet-$(date +%F-%H%M).dump
   ls -lh ~/backups
   ```

   The compressed dump (`-Fc`) is smaller than the database, but plan for it to be a sizeable
   part of it. Delete old dumps in `~/backups` when the update has gone well.

2. **Stop the backend** using [Stop](#stop) above.
3. **Update the checkout** to `main`:

   ```bash
   cd ~/ntnuhome/T18-Project-2
   git status          # clean, on main
   git pull --ff-only
   ```

4. **Install, migrate and start the backend.** The migration is safe to run every time: it only
   runs the migrations that are missing. Without it, the new code asks for tables and columns
   the database does not have yet:

   ```bash
   cd backend
   node --version      # 24 or newer; otherwise `source ~/.bash_profile`
   npm ci
   npm run db:migrate
   npm run db:seed:demo   # the demo user in the README: creates it, or puts it back as it was
   ```

   Then start it with the `nohup` commands in [Start](#start), and run the checks there. Check
   that the API knows the newest fields before you publish the frontend, for example:

   ```bash
   curl -s http://127.0.0.1:3001/graphql -H 'content-type: application/json' -d '{"query":"{ wines(first: 1) { edges { node { myLists } } } }"}'
   ```

   `Cannot query field` means the old backend is still running, or the migration did not run.

5. **Publish the frontend:**

   ```bash
   cd ../frontend
   npm ci
   npm run buildvm
   curl -I http://localhost/project2/
   ```

6. **Check the site** in a private browser window, so no old code is cached: the landing page and
   search show wines, a wine shows its reviews, and you can log in, write a review, reload and
   still be logged in. Delete test users afterwards:

   ```bash
   sudo -u postgres psql -d vinmonopolet -c "DELETE FROM app_user WHERE username LIKE 'test\_%';"
   ```

### Restore a backup

If an update went wrong and the data must go back: stop the backend, restore, check out the
version that matches the backup, and start again. Reviews and accounts created after the backup
are lost.

```bash
sudo -u postgres pg_restore --clean --if-exists -d vinmonopolet ~/backups/<file>.dump
```

## Load the dataset

The VM uses the Full version of X-Wines (100 646 wines, 21 013 536 ratings). It replaced Slim on
17 November 2026. The database is now about 2.4 GB, and the VM had 2.7 GB of disk left afterwards.

The files are not in the repository, and they are not kept on the VM. The X-Wines authors share them
in a [Google Drive folder](https://drive.google.com/drive/folders/1LqguJNV-aKh1PuWMVx5ELA61LPfGfuu_),
linked from the [X-Wines repository](https://github.com/rogerioxavier/X-Wines). The two files are in
its `last` folder: `XWines_Full_100K_wines.csv` (36 MB) and `XWines_Full_21M_ratings.csv` (1.1 GB).

1. **Back up the database** as in step 1 of [Update and restart](#update-and-restart). The import does
   not touch student reviews or user accounts, but the backup is the way back if it goes wrong.
   The backup taken before the switch is `~/vinmonopolet-slim-2026-11-17.dump` in `williasc`'s home.
2. **Check that the disk has room.** The database grows to about 2.4 GB, and PostgreSQL needs up to
   1 GB more while it writes. Start only if `df -h /` shows at least 4 GB free:

   ```bash
   df -h /
   ```

3. **Download the files on the VM** into `/tmp`. `/tmp` is kept in memory, so the files do not use
   disk space, and it is emptied when the VM restarts:

   ```bash
   mkdir -p /tmp/xwines-full && cd /tmp/xwines-full
   curl -fL -o XWines_Full_100K_wines.csv 'https://drive.usercontent.google.com/download?id=1uEEipmKNxdiKUAhjH-K14JOSQ2BLRFss&export=download&confirm=t'
   curl -fL -o XWines_Full_21M_ratings.csv 'https://drive.usercontent.google.com/download?id=15mwSBmGv-FY3-gJzL0wd1grav6CpYw8j&export=download&confirm=t'
   wc -l XWines_Full_21M_ratings.csv   # 21013537, including the header
   ```

4. **Import them** with `nohup`, so the import is not stopped if the SSH connection drops:

   ```bash
   cd ~/ntnuhome/T18-Project-2/backend
   mkdir -p logs
   nohup npx tsx src/scripts/seed-xwines.ts /tmp/xwines-full/XWines_Full_100K_wines.csv /tmp/xwines-full/XWines_Full_21M_ratings.csv >> logs/seed-full.log 2>&1 < /dev/null &
   tail -f logs/seed-full.log
   ```

   The import takes about 8 minutes on the VM: 14 s for the wines, 7.5 minutes for the ratings and
   13 s for the averages. The log reports every 500 000 ratings and ends with `Updated average ratings`.
   Until then, the site shows old or missing averages.

5. **Update the query statistics and delete the files:**

   ```bash
   psql -h localhost -U vinmonopolet_app -d vinmonopolet -c 'VACUUM (ANALYZE) wine' -c 'VACUUM (ANALYZE) community_rating'
   rm -rf /tmp/xwines-full
   ```

The import is safe to run more than once: wines that are already there are updated, not duplicated,
and ratings that are already there are skipped. Student reviews and user accounts are not touched.
The backend does not need a restart.

The same script loads the Slim version (1 007 wines, 150 000 ratings) from
[Kaggle](https://www.kaggle.com/datasets/rogerioxavier/x-wines-slim-version), and the Test version
in `backend/data/xwines-test` (`npm run db:seed:test`), for a smaller local database. Loading Slim
does not remove Full wines that are already there. To go back to Slim on the VM, restore the backup
from before the switch (see [Restore a backup](#restore-a-backup)).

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
