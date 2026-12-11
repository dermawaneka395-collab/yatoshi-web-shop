#!/usr/bin/env bash
# Setup penuh Yatoshi: cukup `npm start`.
#
#   npm start              -> setup + build (jika perlu) + jalankan production
#   npm start -- --no-run  -> setup saja (tanpa menjalankan server)
#   npm start -- --install -> paksa npm install
#   npm start -- --force-build -> paksa build ulang
#   npm start -- 9090      -> port lain (default 8080 / $WEB_PORT)
#
# Yang dikerjakan (idempoten, aman diulang):
#   1. Cek Node.js/npm.
#   2. npm install bila node_modules belum ada / package-lock berubah.
#   3. Tunnel Cloudflare bernama (auto-install cloudflared lokal, token dari
#      /root/.cloudflared/yatoshi-tunnel.token; tanpa token memakai quick tunnel).
#   4. Build Next.js bila .next belum ada atau ada sumber yang lebih baru.
#   5. Jalankan production lewat run-production.sh (server + bot + webhook Telegram).
set -euo pipefail
cd "$(dirname "$0")"

# Baca konfigurasi dari source/setting.js (tidak menimpa env/argumen).
cfg() {
  command -v node >/dev/null 2>&1 || return 0
  [ -f scripts/config-value.mjs ] || return 0
  node scripts/config-value.mjs "$1" 2>/dev/null || true
}

PORT="${WEB_PORT:-${SERVER_PORT:-}}"
RUN=1
FORCE_BUILD=0
FORCE_INSTALL=0

for arg in "$@"; do
  case "$arg" in
    --no-run|--setup-only) RUN=0 ;;
    --force-build) FORCE_BUILD=1 ;;
    --install) FORCE_INSTALL=1 ;;
    -h|--help) sed -n '2,20p' "$0"; exit 0 ;;
    [0-9]*) PORT="$arg" ;;
    *) echo "argumen tidak dikenal: $arg (lihat: npm start -- --help)" >&2; exit 2 ;;
  esac
done

PORT="${PORT:-$(cfg server.port)}"
PORT="${PORT:-8080}"

step() { printf '\n== %s ==\n' "$*"; }

step "1/5 Memeriksa Node.js"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js tidak ditemukan. Install Node.js 20+ lalu jalankan ulang." >&2
  exit 1
fi
echo "node $(node -v)   npm $(npm -v)"

step "2/5 Dependensi npm"
NEED_INSTALL=0
if [ ! -d node_modules ]; then NEED_INSTALL=1; fi
if [ ! -x node_modules/.bin/next ]; then NEED_INSTALL=1; fi
if [ "$FORCE_INSTALL" = 1 ]; then NEED_INSTALL=1; fi
if [ -f package-lock.json ] && [ -f node_modules/.package-lock.json ] \
   && [ package-lock.json -nt node_modules/.package-lock.json ]; then
  NEED_INSTALL=1
fi
if [ "$NEED_INSTALL" = 1 ]; then
  npm install
else
  echo "node_modules sudah siap (pakai --install untuk memaksa)."
fi

step "3/5 Tunnel Cloudflare"
TOKEN_FILE="${TOKEN_FILE:-${HOME}/.cloudflared/yatoshi-tunnel.token}"
HOSTNAME_FILE="${HOSTNAME_FILE:-${HOME}/.cloudflared/yatoshi-tunnel.hostname}"
CFG_HOSTNAME="$(cfg tunnel.hostname)"
if [ -z "${CLOUDFLARE_TUNNEL_TOKEN:-}" ] && [ ! -f "$TOKEN_FILE" ]; then
  export CLOUDFLARE_TUNNEL_TOKEN="$(cfg tunnel.token)"
  if [ -n "$CLOUDFLARE_TUNNEL_TOKEN" ]; then
    echo "Token tunnel dibaca dari source/setting.js (tunnel.token)."
  fi
fi
UNIT=/etc/systemd/system/yatoshi-tunnel.service
if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ] || [ -f "$TOKEN_FILE" ]; then
  if [ -f "$UNIT" ] && command -v systemctl >/dev/null 2>&1; then
    systemctl enable yatoshi-tunnel >/dev/null 2>&1 || true
    systemctl start yatoshi-tunnel >/dev/null 2>&1 || true
  fi
  if ! systemctl is-active --quiet yatoshi-tunnel 2>/dev/null; then
    echo "Service systemd tidak aktif; menjalankan tunnel lewat skrip..."
    # Kegagalan tunnel TIDAK boleh mematikan server: di panel, proses yang
    # keluar dianggap crash. Gagal -> run-production.sh memakai quick tunnel.
    if ! TUNNEL_ORIGIN="http://127.0.0.1:${PORT}" bash scripts/cloudflared-tunnel.sh start; then
      echo "PERINGATAN: tunnel bernama gagal; production akan memakai quick tunnel." >&2
      export YATOSHI_SKIP_NAMED_TUNNEL=1
    fi
  fi
  HOSTNAME_PUBLIK="$(cat "$HOSTNAME_FILE" 2>/dev/null || true)"
  if [ -z "$HOSTNAME_PUBLIK" ]; then
    HOSTNAME_PUBLIK="$CFG_HOSTNAME"
  fi
  if [ -z "$HOSTNAME_PUBLIK" ]; then
    HOSTNAME_PUBLIK="$(grep -o '"hostname":"[^"]*"' /tmp/yatoshi-named-tunnel.log 2>/dev/null | head -1 | cut -d'"' -f4 || true)"
  fi
  if [ -n "$HOSTNAME_PUBLIK" ]; then
    echo "Tunnel aktif: https://${HOSTNAME_PUBLIK}"
  else
    echo "PERINGATAN: hostname tunnel belum diketahui; isi $HOSTNAME_FILE" >&2
  fi
else
  echo "Token tunnel belum ada: production akan memakai quick tunnel trycloudflare."
fi

step "4/5 Build Next.js"
NEED_BUILD="$FORCE_BUILD"
if [ ! -f .next/BUILD_ID ]; then
  NEED_BUILD=1
elif [ "$NEED_BUILD" != 1 ]; then
  WATCH=()
  for p in app components lib styles public next.config.mjs package.json; do
    if [ -e "$p" ]; then WATCH+=("$p"); fi
  done
  if [ "${#WATCH[@]}" -gt 0 ]; then
    NEWER="$(find "${WATCH[@]}" -newer .next/BUILD_ID -type f -print -quit 2>/dev/null || true)"
    if [ -n "$NEWER" ]; then
      echo "Sumber lebih baru dari build: $NEWER"
      NEED_BUILD=1
    fi
  fi
fi
if [ "$NEED_BUILD" = 1 ]; then
  npm run build
else
  echo "Build masih terbaru (pakai --force-build untuk build ulang)."
fi

if [ "$RUN" = 1 ]; then
  step "5/5 Menjalankan production (port ${PORT})"
  exec bash run-production.sh "$PORT"
else
  step "5/5 Selesai (--no-run)"
  echo "Setup siap. Jalankan: npm start"
fi
