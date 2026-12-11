#!/usr/bin/env bash
# Production Yatoshi: Next.js (halaman + API) + bot Telegram dalam satu proses.
#
#   bash /root/webstore/run-production.sh [PORT]
#
# Yang terjadi:
#   1. Instance lama di port itu (Next + tunnel) dihentikan.
#   2. Tunnel publik ke port itu: tunnel bernama (token) bila tersedia,
#      kalau tidak quick tunnel trycloudflare.
#   3. `next start` dijalankan; instrumentation.js menyalakan bot Telegram.
#   4. Telegram diarahkan ke webhook di URL itu (bukan long-polling), supaya
#      tidak bentrok dengan instance bot lain yang mungkin jalan di server lain.
#
# PENTING: hanya boleh satu instance. Jalankan skrip ini, jangan `next start`
# manual di waktu yang sama.
set -euo pipefail

# Panel seperti Pterodactyl mengisi SERVER_PORT; port alokasi itu yang dipakai.
ROOT="$(cd "$(dirname "$0")" && pwd)"
. "$ROOT/scripts/proc.sh"

# Baca konfigurasi dari source/setting.js (tidak menimpa env/argumen).
cfg() {
  command -v node >/dev/null 2>&1 || return 0
  [ -f "$ROOT/scripts/config-value.mjs" ] || return 0
  node "$ROOT/scripts/config-value.mjs" "$1" 2>/dev/null || true
}

PORT="${1:-${WEB_PORT:-${SERVER_PORT:-}}}"
PORT="${PORT:-$(cfg server.port)}"
PORT="${PORT:-8080}"
LOG_APP="${APP_LOG:-/tmp/yatoshi-app.log}"
LOG_TUN="${TUNNEL_LOG:-/tmp/yatoshi-tunnel.log}"
PIDFILE="${APP_PIDFILE:-/tmp/yatoshi-app.pid}"
DEMO_URL_FILE="${DEMO_URL_FILE:-$ROOT/DEMO-URL.txt}"
SECRET="${TG_WEBHOOK_SECRET:-yatoshi-webhook-secret}"

# Panel mematikan server bila proses utama keluar, jadi proses harus tetap
# foreground di sana. Terdeteksi otomatis dari variabel SERVER_* milik panel;
# bisa dipaksa dengan RUN_FOREGROUND=1 / 0.
FOREGROUND="${RUN_FOREGROUND:-}"
if [ -z "$FOREGROUND" ]; then
  if [ -n "${SERVER_PORT:-}" ] || [ -n "${SERVER_MEMORY:-}" ]; then FOREGROUND=1; else FOREGROUND=0; fi
fi

# --- hentikan instance lama (lewat PID file, lalu yang memegang port) ---
if [ -f "$PIDFILE" ]; then
  for p in $(cat "$PIDFILE" 2>/dev/null); do
    kill -- -"$p" 2>/dev/null || kill "$p" 2>/dev/null || true
  done
  rm -f "$PIDFILE"
fi
for p in $(ss -lntp 2>/dev/null | grep ":${PORT} " | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u); do
  kill "$p" 2>/dev/null || true
done
for p in $(pids_matching "cloudflared tunnel --url http://127.0.0.1:${PORT}"); do
  kill "$p" 2>/dev/null || true
done
# entry lama (node index.js) kalau masih ada
for p in $(pids_matching "node index.js"); do
  kill "$p" 2>/dev/null || true
done
sleep 2
if ss -lnt 2>/dev/null | grep -q ":${PORT} "; then
  echo "Port ${PORT} masih dipakai proses lain. Stop dulu, lalu jalankan ulang." >&2
  ss -lntp 2>/dev/null | grep ":${PORT} " >&2
  exit 1
fi

# --- tunnel dulu, supaya URL publik ada sebelum webhook dipasang ---
# Tunnel bernama (token) dipakai bila tersedia; kalau tidak, jatuh ke quick tunnel.
TOKEN_FILE="${TOKEN_FILE:-${HOME}/.cloudflared/yatoshi-tunnel.token}"
HOSTNAME_FILE="${HOSTNAME_FILE:-${HOME}/.cloudflared/yatoshi-tunnel.hostname}"
CFG_HOSTNAME="$(cfg tunnel.hostname)"
if [ -z "${CLOUDFLARE_TUNNEL_TOKEN:-}" ] && [ ! -f "$TOKEN_FILE" ]; then
  export CLOUDFLARE_TUNNEL_TOKEN="$(cfg tunnel.token)"
  if [ -n "$CLOUDFLARE_TUNNEL_TOKEN" ]; then
    echo "Token tunnel dibaca dari source/setting.js"
  fi
fi
# Kegagalan tunnel bernama TIDAK boleh mematikan server: di panel, proses yang
# keluar dianggap crash. Token salah/kadaluarsa -> fallback ke quick tunnel.
USE_NAMED=0
if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ] || [ -f "$TOKEN_FILE" ]; then
  if [ "${YATOSHI_SKIP_NAMED_TUNNEL:-0}" = "1" ]; then
    echo "Tunnel bernama gagal di setup; memakai quick tunnel." >&2
  elif command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet yatoshi-tunnel 2>/dev/null; then
    echo "Tunnel bernama sudah berjalan lewat systemd (yatoshi-tunnel)."
    TUN_PID=""
    USE_NAMED=1
  elif TUNNEL_ORIGIN="http://127.0.0.1:${PORT}" bash "$ROOT/scripts/cloudflared-tunnel.sh" start; then
    TUN_PID="$(cat /tmp/yatoshi-named-tunnel.pid 2>/dev/null || true)"
    USE_NAMED=1
  else
    echo "Tunnel bernama gagal dinyalakan; beralih ke quick tunnel." >&2
    CLOUDFLARE_TUNNEL_TOKEN=""
  fi
  if [ "$USE_NAMED" = 1 ]; then
    HOSTNAME_PUBLIK="$(cat "$HOSTNAME_FILE" 2>/dev/null || true)"
    if [ -z "$HOSTNAME_PUBLIK" ]; then
      HOSTNAME_PUBLIK="$CFG_HOSTNAME"
    fi
    if [ -z "$HOSTNAME_PUBLIK" ]; then
      HOSTNAME_PUBLIK="$(grep -o '"hostname":"[^"]*"' /tmp/yatoshi-named-tunnel.log | head -1 | cut -d'"' -f4 || true)"
    fi
    if [ -z "$HOSTNAME_PUBLIK" ]; then
      echo "Hostname tunnel bernama belum diketahui (isi $HOSTNAME_FILE); memakai quick tunnel." >&2
      USE_NAMED=0
    else
      URL="https://${HOSTNAME_PUBLIK}"
      echo "URL publik (tunnel bernama): $URL"
    fi
  fi
fi
if [ "$USE_NAMED" != 1 ]; then
  : >"$LOG_TUN"
  # Panel/container bisa tanpa `setsid`, dan cloudflared instalasi lokal
  # (node_modules/.bin) mungkin tidak ada di PATH; keduanya diatasi di sini.
  CF_BIN="$(bash "$ROOT/scripts/cloudflared-tunnel.sh" bin 2>/dev/null || true)"
  if [ -z "$CF_BIN" ]; then CF_BIN=cloudflared; fi
  if command -v setsid >/dev/null 2>&1; then
    setsid "$CF_BIN" tunnel --url "http://127.0.0.1:${PORT}" --no-autoupdate >"$LOG_TUN" 2>&1 < /dev/null &
  else
    "$CF_BIN" tunnel --url "http://127.0.0.1:${PORT}" --no-autoupdate >"$LOG_TUN" 2>&1 < /dev/null &
  fi
  TUN_PID=$!
  URL=""
  for _ in $(seq 1 40); do
    URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$LOG_TUN" | head -1 || true)
    [ -n "$URL" ] && break
    sleep 1
  done
  if [ -z "$URL" ]; then
    echo "Gagal membuat tunnel. Cek $LOG_TUN" >&2
    exit 1
  fi
  echo "URL publik: $URL"

  echo "Menunggu DNS tunnel bisa di-resolve..."
  RESOLVED=0
  for _ in $(seq 1 60); do
    if getent hosts "$(printf '%s' "$URL" | sed 's#https://##')" >/dev/null 2>&1; then
      RESOLVED=1
      break
    fi
    sleep 2
  done
  [ "$RESOLVED" -eq 1 ] && echo "DNS siap." || echo "DNS belum propagate; webhook akan retry di belakang." >&2
fi

# --- server Next production (bot ikut menyala dari instrumentation.js) ---
: >"$LOG_APP"
cd "$ROOT"
if [ "$FOREGROUND" = "1" ]; then
  # Tanpa setsid supaya PID yang dicatat adalah proses Next itu sendiri dan
  # sinyal berhenti dari panel diteruskan ke proses yang sama.
  TG_WEBHOOK_URL="$URL/tg/webhook" \
  TG_WEBHOOK_SECRET="$SECRET" \
  "$ROOT/node_modules/.bin/next" start -p "$PORT" >"$LOG_APP" 2>&1 &
else
  TG_WEBHOOK_URL="$URL/tg/webhook" \
  TG_WEBHOOK_SECRET="$SECRET" \
  setsid "$ROOT/node_modules/.bin/next" start -p "$PORT" >"$LOG_APP" 2>&1 < /dev/null &
fi
APP_PID=$!
echo "$APP_PID $TUN_PID" >"$PIDFILE"

# tunggu server menjawab & webhook terpasang
READY=0
for _ in $(seq 1 60); do
  if curl -s -o /dev/null --max-time 2 "http://127.0.0.1:${PORT}/masuk"; then READY=1; break; fi
  if grep -q "Error\|error:" "$LOG_APP" 2>/dev/null; then cat "$LOG_APP"; exit 1; fi
  sleep 1
done
[ "$READY" -eq 1 ] || { echo "Server tidak menjawab di port ${PORT}." >&2; tail -20 "$LOG_APP" >&2; exit 1; }

WEBHOOK_OK=0
if [ "${YATOSHI_BOT:-on}" = "off" ]; then
  echo "Bot Telegram dimatikan (YATOSHI_BOT=off); menunggu webhook dilewati."
else
  for _ in $(seq 1 60); do
    if grep -q "webhook aktif" "$LOG_APP" 2>/dev/null; then WEBHOOK_OK=1; break; fi
    if grep -q "gagal start\|Error:" "$LOG_APP" 2>/dev/null; then cat "$LOG_APP"; exit 1; fi
    sleep 1
  done
fi

if [ "$WEBHOOK_OK" -ne 1 ]; then
  echo "Webhook belum terpasang. Bot mungkin jalan di long-polling (bisa bentrok 409)." >&2
  tail -5 "$LOG_APP" >&2
fi

cat >"$DEMO_URL_FILE" <<EOF
Website Yatoshi (Next.js production + bot Telegram)
URL publik: $URL
Lokal:      http://127.0.0.1:${PORT}
Server:     next start (halaman + API) + bot Telegram (instrumentation.js) + cloudflared quick tunnel
Bot:        @orderrrnokosssyatoshigcr_botbot (mode $([ "$WEBHOOK_OK" = 1 ] && echo webhook || echo long-polling))
Tunnel:     $([ -n "${HOSTNAME_PUBLIK:-}" ] && echo "bernama (token) via $HOSTNAME_PUBLIK" || echo "quick tunnel trycloudflare; URL berubah tiap dijalankan ulang")
Stop:       bash $ROOT/stop-app.sh
EOF

echo "Siap: $URL"
echo "Log app: $LOG_APP   Log tunnel: $LOG_TUN"

if [ "$FOREGROUND" = "1" ]; then
  echo "Mode foreground (panel): menunggu proses server; SIGTERM untuk berhenti."
  trap 'kill "$APP_PID" 2>/dev/null || true' TERM INT
  wait "$APP_PID" || true
fi
