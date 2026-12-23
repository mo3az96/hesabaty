#!/usr/bin/env bash
# Builds the committed HEAD and releases it over SSH. Used by GitHub Actions; works from a Mac too.
#
#   DEPLOY_HOST=... DEPLOY_USER=... DEPLOY_URL=https://... ./deploy/deploy.sh
#
# Optional: DEPLOY_PORT, DEPLOY_KEY (private key file), DEPLOY_APP (folder under the home directory).
# PACKAGE_ONLY=<folder> builds into that folder and uploads nothing.
set -euo pipefail

app=${DEPLOY_APP:-apps/hesabaty}
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT

echo "== Building $(git -C "$root" rev-parse --short HEAD)"
git -C "$root" archive HEAD backend frontend deploy | tar xf - -C "$build"
(cd "$build/frontend" && npm ci --no-audit --no-fund && npm run build)
(cd "$build/backend" && composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction)

release="$build/backend"
rm -rf "$release/tests" "$release/storage" "$release/phpunit.xml" "$release/phpstan.neon" "$release/pint.json" "$release/.env.example"
cp "$build/deploy/remote.sh" "$build/deploy/env.server.example" "$release/"
[ -f "$release/public/app/index.html" ] || { echo "the frontend was not built" >&2; exit 1; }

if [ -n "${PACKAGE_ONLY:-}" ]; then
    mkdir -p "$PACKAGE_ONLY" && cp -R "$release/." "$PACKAGE_ONLY/"
    echo "== Packaged into $PACKAGE_ONLY"
    exit 0
fi

: "${DEPLOY_HOST:?set DEPLOY_HOST}" "${DEPLOY_USER:?set DEPLOY_USER}" "${DEPLOY_URL:?set DEPLOY_URL}"
target="$DEPLOY_USER@$DEPLOY_HOST"
ssh_args=(-p "${DEPLOY_PORT:-22}" -o BatchMode=yes -o ConnectTimeout=20)
if [ -n "${DEPLOY_KEY:-}" ]; then ssh_args+=(-i "$DEPLOY_KEY" -o IdentitiesOnly=yes); fi
id=$(date -u +%Y%m%d%H%M%S)

# The host does not always answer a new address at once. Nothing has been changed yet, so waiting is safe.
for try in $(seq 1 10); do
    ssh "${ssh_args[@]}" "$target" true && break
    [ "$try" -lt 10 ] || { echo "the server cannot be reached; nothing was changed" >&2; exit 1; }
    echo "no answer from the server ($try), trying again"
    sleep 20
done

echo "== Uploading release $id"
COPYFILE_DISABLE=1 tar czf - -C "$release" . |
    ssh "${ssh_args[@]}" "$target" "mkdir -p $app/releases/$id && tar xzf - -C $app/releases/$id"
ssh "${ssh_args[@]}" "$target" "bash $app/releases/$id/remote.sh $app $id $DEPLOY_URL"
