#!/usr/bin/env bash
# Runs on the server, from inside an uploaded release: remote.sh <app folder> <release id> <url>
#
#   <app>/releases/<id>   one folder per deploy, the five newest are kept
#   <app>/shared          .env and storage, kept between deploys and never overwritten
#   <app>/current         link to the live release; the web root is current/public
set -euo pipefail

app=$1 id=$2 url=$3
case $app in /*) ;; *) app="$HOME/$app" ;; esac
release="$app/releases/$id"
shared="$app/shared"
php=${PHP_BIN:-/opt/cpanel/ea-php83/root/usr/bin/php}

fail() { echo "DEPLOY FAILED: $*" >&2; exit 1; }
artisan() { "$php" "$release/artisan" "$@"; }

[ -x "$php" ] || fail "no PHP at $php (set PHP_BIN)"
"$php" -r 'exit(version_compare(PHP_VERSION, "8.3.0", ">=") ? 0 : 1);' || fail "$php is older than PHP 8.3"

mkdir -p "$shared"/storage/{app/private,app/backups,framework/cache/data,framework/sessions,framework/views,logs}
if [ ! -f "$shared/.env" ]; then
    host=${url#*://}
    sed -e "s|__URL__|$url|" -e "s|__HOST__|$host|g" "$release/env.server.example" > "$shared/.env"
    chmod 600 "$shared/.env"
    rm -rf "$release"
    fail "created $shared/.env: fill in the three DB_ values, then deploy again"
fi
for name in DB_DATABASE DB_USERNAME DB_PASSWORD; do
    grep -qE "^$name=.+" "$shared/.env" || fail "$name is empty in $shared/.env"
done

# cPanel records a subdomain's PHP version in the .htaccess of its web root, which every release replaces.
cat >> "$release/public/.htaccess" <<'HTACCESS'

<IfModule mime_module>
  AddHandler application/x-httpd-ea-php83 .php .php8 .phtml
</IfModule>
HTACCESS

rm -rf "$release/storage"
ln -s "$shared/storage" "$release/storage"
ln -sfn "$shared/.env" "$release/.env"
grep -qE '^APP_KEY=.+' "$shared/.env" || artisan key:generate --force

previous=
if [ -L "$app/current" ]; then previous=$(readlink "$app/current"); fi

switch_to() { ln -sfn "$1" "$app/current"; }

if [ -n "$previous" ]; then
    # Whatever goes wrong from here on, the site does not stay in maintenance.
    trap '"$php" "$app/current/artisan" up > /dev/null 2>&1 || true' EXIT
    artisan down --retry=15
    echo "== Backing up the database"
    artisan backup:run --only-db --disable-notifications || fail "the backup failed; nothing was changed"
fi
echo "== Migrating"
artisan migrate --force
# Adds missing accounts and categories; leaves existing ones alone.
artisan db:seed --force
artisan optimize

# cPanel makes a real folder at current/public with the subdomain: move it out of the way once.
if [ -d "$app/current" ] && [ ! -L "$app/current" ]; then mv "$app/current" "$app/placeholder-$id"; fi
switch_to "$release"
artisan up > /dev/null

echo "== Health check"
if ! curl -fsS --retry 5 --retry-delay 3 --retry-all-errors --max-time 20 "$url/api/v1/health" | grep -q '"status":"ok"'; then
    if [ -n "$previous" ]; then
        switch_to "$previous"
        fail "$url is not healthy; returned to $previous (migrations stay applied, the backup from just before them is in shared/storage/app/backups)"
    fi
    fail "$url is not healthy, and there is no earlier release to return to"
fi

ls -1 "$app/releases" | sort -r | tail -n +6 | while read -r old; do rm -rf "${app:?}/releases/$old"; done
echo "== Live: $url ($id)"
