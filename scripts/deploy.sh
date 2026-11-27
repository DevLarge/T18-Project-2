#!/usr/bin/env bash
# Updates the site on the VM to the newest `main`. Run it on the VM, as your own user,
# from your own checkout:
#
#   ./scripts/deploy.sh
#
# It builds in your checkout and then copies the result to fixed places with sudo, so the
# running site does not depend on any one person's home directory:
#
#   /var/www/html/project2   the built frontend, served by Apache
#   /opt/project2/backend    the backend code, run by the systemd service project2-backend
#   /opt/project2/bin/node   the Node.js binary the service runs with
#   /opt/project2/backend.previous   the backend from before this deploy, used if the new one fails
#   /opt/project2/backups    database backups without the X-Wines ratings, the newest five
#
# The script stops at the first error. Everything is built and checked before the running
# site is touched, so a failing test or an error in the build leaves the site as it was.
# First-time setup of the VM is in docs/vm.md.

set -euo pipefail

# The values can be changed from the shell, which the test in a container uses.
APP_DIR="${APP_DIR:-/opt/project2}"
WEB_DIR="${WEB_DIR:-/var/www/html/project2}"
SERVICE="${SERVICE:-project2-backend}"
SERVICE_USER="${SERVICE_USER:-project2}"
DATABASE="${DATABASE:-vinmonopolet}"
API_URL="${API_URL:-http://127.0.0.1:3001/graphql}"
SITE_URL="${SITE_URL:-http://localhost/project2}"
BRANCH="${BRANCH:-main}"
KEEP_BACKUPS=5
KEEP_OLD_ASSETS_DAYS=14
STAGE=""
REVISION=""

WINE_COUNT_QUERY='{"query":"{ wines(first: 1) { totalCount } }"}'

step() { printf '\n\033[1m== %s\033[0m\n' "$1"; }
fail() {
  printf '\n\033[31mDeploy stopped: %s\033[0m\n' "$1" >&2
  exit 1
}

# Runs a command in the published backend, as the user the service runs as.
as_service() {
  (cd "$APP_DIR/backend" && sudo -u "$SERVICE_USER" env PATH="$APP_DIR/bin:/usr/bin:/bin" "$@")
}

header() { curl -sI "$1" | tr -d '\r' | awk -F': ' -v name="$2" 'tolower($1) == tolower(name) { print $2 }'; }

check_before_start() {
  step "Check before start"
  [ "$(id -u)" -ne 0 ] || fail "run the script as your own user, not as root. It asks for sudo itself."
  for tool in git node npm curl rsync; do
    command -v "$tool" >/dev/null || fail "$tool is not installed. See docs/vm.md."
  done
  local node_major
  node_major="$(node --version | sed 's/^v\([0-9]*\).*/\1/')"
  [ "$node_major" -ge 24 ] || fail "Node.js 24 or newer is needed, this is $(node --version). Run: nvm use 24"

  [ "$(git branch --show-current)" = "$BRANCH" ] || fail "the checkout is not on $BRANCH."
  [ -z "$(git status --porcelain)" ] || fail "the checkout has changes that are not committed. See: git status"

  sudo -v || fail "sudo is needed to publish the files and restart the backend."
  id "$SERVICE_USER" >/dev/null 2>&1 || fail "the user $SERVICE_USER does not exist. See \"First-time setup\" in docs/vm.md."
  sudo test -f "$APP_DIR/backend/.env" || fail "$APP_DIR/backend/.env is missing. See \"First-time setup\" in docs/vm.md."
}

update_checkout() {
  step "Get the newest $BRANCH"
  local script_before
  script_before="$(git rev-parse HEAD:scripts/deploy.sh)"
  git pull --ff-only
  if [ "$(git rev-parse HEAD:scripts/deploy.sh)" != "$script_before" ]; then
    echo "This script was updated. Starting again with the new version."
    exec ./scripts/deploy.sh
  fi
  git log -1 --format='Deploying %h: %s'
}

build() {
  step "Install the packages"
  (cd frontend && npm ci)
  (cd backend && npm ci)

  # The same checks as `npm run check` before a pull request: Prettier, ESLint, TypeScript, the
  # tests with coverage limits, and the frontend build into frontend/dist, which is published
  # below. So code that fails a check never reaches the site, even if it was merged. The
  # Playwright tests are left out, because they need a browser installed on the VM.
  step "Check and build"
  node scripts/check.mjs || fail "a check failed, and its output is above. Nothing is published. Fix it in a new pull request, merge it and run again."
}

# Copies what will be published to a folder on the VM's own disk, as you. The checkout is in
# your NTNU home directory, which is a network drive that root cannot read, so the sudo
# commands below cannot copy from it. They copy from this folder.
stage_files() {
  step "Collect the files to publish"
  STAGE="$(mktemp -d "${TMPDIR:-/var/tmp}/project2-deploy.XXXXXX")"
  trap 'rm -rf "$STAGE"' EXIT
  # .env exists only on the VM, and logs are not part of the code.
  rsync -a --exclude .env --exclude logs backend/ "$STAGE/backend/"
  rsync -a frontend/dist/ "$STAGE/frontend/"
  cp scripts/project2-backend.service "$STAGE/"
  cp "$(command -v node)" "$STAGE/node"
  # Readable for root and for the checks, whatever the permissions were in the checkout.
  chmod -R u+rwX,go+rX "$STAGE"
  chmod 755 "$STAGE"
  REVISION="$(git rev-parse HEAD)"
  echo "Collected $(du -sh "$STAGE" | cut -f1) in $STAGE"
  # Nothing below reads the checkout, so leave it: root cannot stand in it either.
  cd /
}

back_up_database() {
  step "Back up the users' data"
  # Everything except the rows of community_rating: the 21 million X-Wines ratings are 2 GB
  # and can be loaded again (see "Load the dataset" in docs/vm.md). The wines stay in the
  # backup, because the reviews and lists point to them.
  local file
  file="$APP_DIR/backups/$DATABASE-$(date +%F-%H%M%S).dump"
  sudo mkdir -p "$APP_DIR/backups"
  sudo -u postgres pg_dump -Fc --exclude-table-data=community_rating "$DATABASE" |
    sudo tee "$file" >/dev/null
  sudo chmod 600 "$file"
  echo "Saved $file ($(sudo du -h "$file" | cut -f1))"
  # Keep the newest ones. The names sort by date.
  sudo find "$APP_DIR/backups" -name "$DATABASE-*.dump" | sort -r | tail -n "+$((KEEP_BACKUPS + 1))" |
    while read -r old; do sudo rm -f "$old"; done
}

publish_backend() {
  step "Publish the backend"
  sudo mkdir -p "$APP_DIR/backend" "$APP_DIR/bin"
  # A copy of the code that runs now, to go back to if the new code does not start.
  sudo rsync -a --delete --exclude .env "$APP_DIR/backend/" "$APP_DIR/backend.previous/"
  # --delete removes files that are gone from the repository. .env exists only on the VM.
  sudo rsync -a --delete --no-owner --no-group --exclude .env "$STAGE/backend/" "$APP_DIR/backend/"
  sudo install -m 755 "$STAGE/node" "$APP_DIR/bin/node"

  if ! sudo cmp -s "$STAGE/project2-backend.service" "/etc/systemd/system/$SERVICE.service"; then
    sudo install -m 644 "$STAGE/project2-backend.service" "/etc/systemd/system/$SERVICE.service"
    sudo systemctl daemon-reload
    sudo systemctl enable "$SERVICE"
    echo "Installed the systemd service $SERVICE"
  fi

  step "Update the database"
  if ! update_database; then
    # The old process still runs, but a restart would start the new code. Put the code back,
    # so a restart or a crash gives the same backend as before the deploy.
    restore_previous_backend
    fail "the database update failed, and its error is above. The previous backend code is back in place and still runs. Migrations that finished are not undone."
  fi

  step "Restart the backend"
  sudo systemctl restart "$SERVICE"
  if ! wait_for_backend; then
    sudo journalctl -u "$SERVICE" -n 30 --no-pager >&2 || true
    echo "The new backend did not answer within 30 seconds. Going back to the previous code." >&2
    restore_previous_backend
    sudo systemctl restart "$SERVICE"
    if wait_for_backend; then
      fail "the new backend did not start, and its log is above. The previous backend runs again. Migrations that ran are not undone."
    fi
    fail "the new backend did not start, and the previous one did not either. The log is above."
  fi
  echo "The backend answers on $API_URL"
}

# Runs the migrations and makes the demo user. Returns an error at the first step that fails.
update_database() {
  # Safe to run every time: only the migrations that are missing are run.
  as_service node node_modules/node-pg-migrate/bin/node-pg-migrate.js up || return 1
  # The demo user in the README: creates it, or puts it back as it was. It reviews wines, so a
  # new database gets it on the first deploy after the dataset is loaded.
  local wines
  wines="$(sudo -u postgres psql -At -d "$DATABASE" -c 'SELECT count(*) FROM wine')" || return 1
  if [ "$wines" -gt 0 ]; then
    as_service node --import tsx src/scripts/seed-demo-user.ts || return 1
  else
    echo "The database has no wines yet, so the demo user is not made. See \"Load the dataset\" in docs/vm.md."
  fi
}

restore_previous_backend() {
  sudo rsync -a --delete --exclude .env "$APP_DIR/backend.previous/" "$APP_DIR/backend/"
}

# Waits up to 30 seconds for the API to answer.
wait_for_backend() {
  local tries=0
  until curl -sf "$API_URL" -H 'content-type: application/json' -d "$WINE_COUNT_QUERY" >/dev/null; do
    tries=$((tries + 1))
    [ "$tries" -lt 30 ] || return 1
    sleep 1
  done
}

publish_frontend() {
  step "Publish the frontend"
  sudo mkdir -p "$WEB_DIR"
  sudo rsync -a --no-owner --no-group "$STAGE/frontend/" "$WEB_DIR/"
  # Files from earlier builds stay for a while, so a visitor with the old page open can still
  # load the parts of it they have not opened yet. After that they are only using disk space.
  sudo find "$WEB_DIR/assets" -type f -mtime "+$KEEP_OLD_ASSETS_DAYS" -delete
  echo "$REVISION" | sudo tee "$APP_DIR/REVISION" >/dev/null
}

check_site() {
  step "Check the site"
  local status answer asset cache
  status="$(curl -s -o /dev/null -w '%{http_code}' "$SITE_URL/")"
  [ "$status" = 200 ] || fail "$SITE_URL/ answered $status, not 200."
  echo "ok  $SITE_URL/ answers 200"

  answer="$(curl -s "$SITE_URL/graphql" -H 'content-type: application/json' -d "$WINE_COUNT_QUERY")"
  [[ "$answer" =~ \"totalCount\":[0-9]+ ]] || fail "the API through Apache answered: $answer"
  echo "ok  the API through Apache answers: $answer"

  cache="$(header "$SITE_URL/" Cache-Control)"
  [ "$cache" = "no-cache" ] || fail "index.html has Cache-Control \"$cache\", not \"no-cache\". See \"Apache\" in docs/vm.md."
  echo "ok  index.html is sent with no-cache"

  asset="$(curl -s "$SITE_URL/" | grep -o 'assets/index-[^"]*\.js' | head -1)"
  cache="$(header "$SITE_URL/$asset" Cache-Control)"
  [[ "$cache" == *immutable* ]] || fail "$asset has Cache-Control \"$cache\", without \"immutable\". See \"Apache\" in docs/vm.md."
  echo "ok  $asset is sent with $cache"
}

# Everything is in functions and started from the last line, so Bash has read the whole file
# before `git pull` can change it.
main() {
  cd "$(dirname "${BASH_SOURCE[0]}")/.."
  check_before_start
  update_checkout
  build
  stage_files
  back_up_database
  publish_backend
  publish_frontend
  check_site
  printf '\n\033[32mDeployed %s to %s\033[0m\n' "${REVISION:0:7}" "$SITE_URL/"
}

main "$@"
