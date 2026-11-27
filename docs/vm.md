# VM

The site runs on `it2810-18.idi.ntnu.no`, at [/project2/](http://it2810-18.idi.ntnu.no/project2/).
Use the NTNU network or VPN, and connect with your own VM account:

```bash
ssh <username>@it2810-18.idi.ntnu.no
```

| Part     | Where on the VM            | Run by                                 |
| -------- | -------------------------- | -------------------------------------- |
| Frontend | `/var/www/html/project2`   | Apache                                 |
| Backend  | `/opt/project2/backend`    | The systemd service `project2-backend` |
| Database | PostgreSQL, `vinmonopolet` | The systemd service `postgresql`       |
| Backups  | `/opt/project2/backups`    | Written by the deploy script           |

## Deploy

Run this on the VM, as your own user, from your own checkout of the repository:

```bash
cd ~/ntnuhome/T18-Project-2
git switch main
./scripts/deploy.sh
```

The script asks for your `sudo` password once. It stops at the first error, and it builds and checks
everything before it touches the running site, so a failing test or build leaves the site as it was.
It does this:

1. Checks that the checkout is clean and on `main`, and gets the newest `main`.
2. Installs the packages and runs `npm run check`: Prettier, ESLint, TypeScript, the tests with
   coverage limits and the build, for frontend and backend. If a check fails, the script stops and
   nothing is published. The Playwright tests do not run on the VM, because they need a browser.
3. Backs up the database to `/opt/project2/backups` and keeps the newest five backups.
4. Copies the backend to `/opt/project2/backend`, runs the database migrations, and restarts the
   backend. If the new backend does not answer within 30 seconds, the script puts the previous code
   back and starts that. Migrations that ran are not undone.
5. Copies the frontend to `/var/www/html/project2`.
6. Checks that the site answers, that the API answers through Apache, and that the cache headers are right.

Tell the group before you deploy. The site is unavailable for a few seconds while the backend restarts.

Afterwards, look at the site in a private browser window, so no old code is cached. Delete test
users you made:

```bash
sudo -u postgres psql -d vinmonopolet -c "DELETE FROM app_user WHERE username LIKE 'test\_%';"
```

Files from earlier builds stay in `/var/www/html/project2/assets` for 14 days, and are then deleted
by the next deploy. A visitor who has the old page open can then still load the parts of it they
have not opened yet.

### If the script stops

The last line, in red, says what failed. Every step can be repeated, so fix the cause and run the
script again. Where it stopped tells you what state the site is in:

| It stopped at                                                          | The site now                                                                       | Do this                                                               |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Check before start, Get the newest `main`, Check and build, the backup | As before the deploy                                                               | Fix what the message says and run again                               |
| Update the database                                                    | The old backend runs, and its code is back in place. Migrations that finished stay | Fix the migration or the demo user in a new commit, merge, run again  |
| Restart the backend                                                    | The previous backend runs again. The message says so if it does not                | Read the log above the message, fix the code, merge, run again        |
| Publish the frontend, Check the site                                   | The new backend runs. The frontend can be the old or the new one                   | Often the Apache configuration, see [Apache](#apache). Then run again |

If the backend is down and the fix takes time, put the previous backend back by hand:

```bash
sudo rsync -a --delete --exclude .env /opt/project2/backend.previous/ /opt/project2/backend/
sudo systemctl restart project2-backend
```

## Check the services and read the logs

```bash
systemctl status project2-backend apache2 postgresql --no-pager
sudo journalctl -u project2-backend -n 50 --no-pager   # the backend's log; add -f to follow it
sudo cat /opt/project2/REVISION                        # the commit that is deployed
curl -s http://127.0.0.1:3001/graphql -H 'content-type: application/json' -d '{"query":"{ wines(first: 1) { totalCount } }"}'
```

systemd starts the backend when the VM starts, and starts it again if it crashes. Restart it by hand
with `sudo systemctl restart project2-backend`.

## Restore a backup

The backups hold everything except the 21 million X-Wines ratings: accounts, reviews, lists and
wines. Use one if a deploy has damaged the data. Reviews and accounts made after the backup are lost.

```bash
sudo ls -lh /opt/project2/backups
sudo systemctl stop project2-backend
sudo cat /opt/project2/backups/<file>.dump | sudo -u postgres pg_restore --clean --if-exists -d vinmonopolet
```

Then [load the dataset](#load-the-dataset) again to get the ratings back, and run the deploy script.
It runs the migrations that the backup lacks and starts the backend.

## First-time setup

This is done once per VM. Steps 1 to 3 are done once for each person who deploys.

1. **Install the programs:**

   ```bash
   sudo apt update
   sudo apt install apache2 postgresql git curl rsync ca-certificates
   sudo systemctl enable --now apache2 postgresql
   ```

2. **Install Node.js 24** with [nvm](https://github.com/nvm-sh/nvm), as your own user:

   ```bash
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash
   exit                # then connect again, so the shell loads nvm
   nvm install 24
   nvm alias default 24
   ```

3. **Clone the repository** into your home directory:

   ```bash
   mkdir -p ~/ntnuhome && cd ~/ntnuhome
   git clone https://git.ntnu.no/IT2810-H26/T18-Project-2.git
   ```

4. **Create the database** and its user with the Ubuntu steps in [database](database.md).

5. **Create the user that runs the backend**, and give it the database password. The backend reads
   `DATABASE_URL` from `/opt/project2/backend/.env`. This is the only `.env` on the VM:

   ```bash
   sudo useradd --system --home-dir /opt/project2 --shell /usr/sbin/nologin project2
   sudo mkdir -p /opt/project2/backend
   sudo install -m 600 -o project2 -g project2 ~/ntnuhome/T18-Project-2/backend/.env.example /opt/project2/backend/.env
   sudo nano /opt/project2/backend/.env
   ```

   Write `@`, `:`, `/`, `#` and `%` in the password as `%40`, `%3A`, `%2F`, `%23` and `%25`.
   Leave `COOKIE_SECURE` commented out: the VM serves plain HTTP, and login would stop working.
   If nobody knows the password, set a new one with
   `sudo -u postgres psql -c "ALTER ROLE vinmonopolet_app WITH PASSWORD 'new_password';"`.

6. **Configure Apache** as described under [Apache](#apache).

7. **Run the deploy script.** It installs the systemd service, creates the tables, and publishes the
   site. A new database has no wines, so [load the dataset](#load-the-dataset) afterwards.

## Apache

Apache serves the built frontend and forwards `/project2/graphql` to the backend on port 3001.
The backend listens only on `127.0.0.1`, so port 3001 cannot be reached from outside the VM.
The configuration is in `/etc/apache2/conf-available/project2.conf`:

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

After a change, enable it, check the syntax and reload:

```bash
sudo a2enmod proxy proxy_http headers
sudo a2enconf project2
sudo apache2ctl configtest && sudo systemctl reload apache2
```

`FallbackResource` makes deep links such as `/project2/sok` work on reload: the files do not exist
on disk, so Apache serves `index.html` and React Router takes over.

### Cache headers

- **Files in `assets/`** have a hash of their content in the name, such as `index-BL5R2qxO.js`. A
  changed file gets a new name, so the browser can keep each one for a year (`max-age=31536000`)
  and never ask again (`immutable`). A returning visitor then downloads no JavaScript or CSS.
- **`index.html`** always has the same name, and it names the hashed files. `no-cache` lets the
  browser store it, but makes it ask Apache on every visit if it has changed. Without this, a
  visitor could keep an old `index.html` after an update and ask for files that are gone.
- **`FallbackResource disabled`** makes a missing file in `assets/` give `404`. Without it, Apache
  would answer with `index.html`, and the browser would keep that for a year under the missing
  file's name.

The headers do not apply to `/project2/graphql`, because Apache forwards those requests. The deploy
script checks both headers. See Apache's
[mod_headers](https://httpd.apache.org/docs/2.4/mod/mod_headers.html#header) and MDN on
[Cache-Control](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control).

## Load the dataset

The VM uses the Full version of X-Wines (100 646 wines, 21 013 536 ratings), which makes the database
about 2.4 GB. The files are not in the repository. The X-Wines authors share them in a
[Google Drive folder](https://drive.google.com/drive/folders/1LqguJNV-aKh1PuWMVx5ELA61LPfGfuu_),
linked from the [X-Wines repository](https://github.com/rogerioxavier/X-Wines).

1. **Check that the disk has room.** PostgreSQL needs up to 1 GB more than the database while it
   writes. Start only if this shows at least 4 GB free:

   ```bash
   df -h /
   ```

2. **Download the files** into `/tmp`, which is kept in memory and uses no disk space:

   ```bash
   mkdir -p /tmp/xwines-full && cd /tmp/xwines-full
   curl -fL -o wines.csv 'https://drive.usercontent.google.com/download?id=1uEEipmKNxdiKUAhjH-K14JOSQ2BLRFss&export=download&confirm=t'
   curl -fL -o ratings.csv 'https://drive.usercontent.google.com/download?id=15mwSBmGv-FY3-gJzL0wd1grav6CpYw8j&export=download&confirm=t'
   wc -l ratings.csv   # 21013537, including the header
   ```

3. **Import them** as a background service, so the import continues if the SSH connection drops:

   ```bash
   sudo systemd-run --unit=project2-import --uid=project2 --working-directory=/opt/project2/backend /opt/project2/bin/node --import tsx src/scripts/seed-xwines.ts /tmp/xwines-full/wines.csv /tmp/xwines-full/ratings.csv
   sudo journalctl -u project2-import -f
   ```

   It takes about 8 minutes on the VM. The log reports every 500 000 ratings and ends with
   `Updated average ratings`. Until then, the site shows old or missing averages.

4. **Update the query statistics and delete the files:**

   ```bash
   sudo -u postgres psql -d vinmonopolet -c 'VACUUM (ANALYZE) wine' -c 'VACUUM (ANALYZE) community_rating'
   rm -rf /tmp/xwines-full
   ```

The import is safe to run more than once: wines that are already there are updated, and ratings that
are already there are skipped. Reviews and accounts are not touched, and the backend needs no restart.

The same script loads the Slim version (1 007 wines, 150 000 ratings) from the same folder, and the
Test version in `backend/data/xwines-test`. Loading a smaller version does not remove wines that are
already there.
