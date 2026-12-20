#!/usr/bin/env bash
# Server-side deploy for Quoteasily. Runs on the VPS as `deploy` (invoked by GitHub Actions over SSH,
# or manually: bash scripts/deploy.sh [git-ref]). Same pattern as the other sites on this VPS.
#
# Two pm2 processes: quoteasily-web (marketing, Next 16 standalone, :3020) and
# quoteasily-app (SaaS, Next 15 standalone, :3021). nginx proxies to them.
# Safety: single-run lock, build verification, health checks, automatic rollback to the previous
# commit + previous builds on any failure. Never touches .env.production or the uploads folder.
set -Eeuo pipefail

APP_NAME="quoteasily"
APP_DIR="${APP_DIR:-$HOME/apps/quoteasily}"
WEB_PORT="${WEB_PORT:-3020}"
APP_PORT="${APP_PORT:-3021}"
BRANCH="${BRANCH:-main}"
TARGET_REF="${1:-origin/$BRANCH}"
WEB_HEALTH="http://127.0.0.1:${WEB_PORT}/"
APP_HEALTH="http://127.0.0.1:${APP_PORT}/api/health" # also pings MongoDB
HEALTH_RETRIES=30
LOCK_FILE="/tmp/${APP_NAME}-deploy.lock"
WEB="$APP_DIR"
APP="$APP_DIR/apps/app"

log()  { printf '\n[%s] %s\n' "$(date '+%H:%M:%S')" "$*"; }
fail() { printf '\nERROR: %s\n' "$*" >&2; }

# Non-login SSH shells often lack node/pm2 on PATH (nvm)
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
# shellcheck disable=SC1091
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh" >/dev/null 2>&1
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
for bin in git node npm corepack pm2 curl flock; do
  command -v "$bin" >/dev/null 2>&1 || { fail "Missing required command: $bin"; exit 1; }
done

# Only one deploy at a time
exec 9>"$LOCK_FILE"
flock -n 9 || { fail "Another deploy is already running"; exit 1; }

cd "$APP_DIR"
[ -d .git ] || { fail "$APP_DIR is not a git checkout"; exit 1; }
[ -f .env.production ] || { fail "Missing $APP_DIR/.env.production"; exit 1; }
grep -q '^AUTH_SECRET=.\+' .env.production || { fail "AUTH_SECRET is empty in .env.production"; exit 1; }
if grep -q '^DEV_FALLBACKS=.\+' .env.production; then fail "DEV_FALLBACKS must not be set in production"; exit 1; fi

PREV_SHA="$(git rev-parse HEAD)"
ROLLBACK_READY=0
DEPLOY_OK=0

health_check() { # url [expected-body-fragment]
  local i
  for i in $(seq 1 "$HEALTH_RETRIES"); do
    if body="$(curl --fail --silent --max-time 5 "$1" 2>/dev/null)" && [[ -z "${2:-}" || "$body" == *"$2"* ]]; then
      return 0
    fi
    sleep 2
  done
  curl --silent --max-time 5 "$1" | head -c 300 || true
  return 1
}

healthy() { health_check "$WEB_HEALTH" && health_check "$APP_HEALTH" '"ok":true'; }

install_deps() {
  (cd "$WEB" && npm ci --no-audit --no-fund)
  (cd "$APP" && corepack pnpm install --frozen-lockfile)
}

rollback() {
  fail "Deploy failed: rolling back to ${PREV_SHA:0:7}"
  git reset --hard "$PREV_SHA" || true
  if [ "$ROLLBACK_READY" = 1 ]; then
    for d in "$WEB" "$APP"; do
      [ -d "$d/.next.bak" ] && rm -rf "$d/.next" && mv "$d/.next.bak" "$d/.next"
    done
  fi
  install_deps || true
  pm2 startOrReload ecosystem.config.cjs --update-env || true
  if healthy; then
    fail "Rolled back; the previous version is serving again."
  else
    fail "Rollback health check FAILED: manual intervention needed."
    pm2 logs "$APP_NAME-web" --lines 40 --nostream || true
    pm2 logs "$APP_NAME-app" --lines 40 --nostream || true
  fi
}

on_exit() {
  local code=$?
  if [ "$DEPLOY_OK" != 1 ] && [ "$code" -ne 0 ]; then
    rollback
  fi
  exit "$code"
}
trap on_exit EXIT

# Standalone output has no static assets; copy them next to server.js.
# Copy contents (src/.) so an existing standalone/public isn't nested as public/public.
finish_standalone() {
  test -f "$1/.next/standalone/server.js" || { fail "Build produced no $1/.next/standalone/server.js"; exit 1; }
  mkdir -p "$1/.next/standalone/.next/static" "$1/.next/standalone/public"
  cp -a "$1/.next/static/." "$1/.next/standalone/.next/static/"
  [ ! -d "$1/public" ] || cp -a "$1/public/." "$1/.next/standalone/public/"
}

log "Fetching $TARGET_REF (current: ${PREV_SHA:0:7})"
git fetch --prune origin
git reset --hard "$TARGET_REF"
NEW_SHA="$(git rev-parse HEAD)"

if [ "$NEW_SHA" = "$PREV_SHA" ] && [ -f "$APP/.next/standalone/server.js" ] && pm2 describe "$APP_NAME-app" >/dev/null 2>&1 && [ "${FORCE:-0}" != 1 ]; then
  log "Already at ${NEW_SHA:0:7} and running: nothing to do (FORCE=1 to redeploy)"
  DEPLOY_OK=1
  exit 0
fi

log "Backing up current builds"
for d in "$WEB" "$APP"; do
  rm -rf "$d/.next.bak"
  [ -d "$d/.next" ] && cp -a "$d/.next" "$d/.next.bak"
done
ROLLBACK_READY=1

log "Installing dependencies (web: npm, app: pnpm)"
install_deps

log "Building marketing site"
(cd "$WEB" && npm run build)
finish_standalone "$WEB"

log "Building app"
# NEXT_PUBLIC_* are baked in at build time, so the build needs the production env.
(cd "$APP" && set -a && . "$APP_DIR/.env.production" && set +a && corepack pnpm build)
finish_standalone "$APP"

log "Reloading PM2 ($APP_NAME-web :$WEB_PORT, $APP_NAME-app :$APP_PORT)"
pm2 startOrReload ecosystem.config.cjs --update-env

log "Health checks"
healthy || {
  pm2 logs "$APP_NAME-web" --lines 40 --nostream || true
  pm2 logs "$APP_NAME-app" --lines 40 --nostream || true
  exit 1
}

pm2 save
rm -rf "$WEB/.next.bak" "$APP/.next.bak"
DEPLOY_OK=1
log "Deployed ${NEW_SHA:0:7} (previous ${PREV_SHA:0:7})"
