#!/usr/bin/env bash
# Hentikan website Yatoshi + bot Telegram yang jalan.
#   bash stop-app.sh [PORT]
set -uo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
. "$ROOT/scripts/proc.sh"

cfg() {
  command -v node >/dev/null 2>&1 || return 0
  [ -f "$ROOT/scripts/config-value.mjs" ] || return 0
  node "$ROOT/scripts/config-value.mjs" "$1" 2>/dev/null || true
}

PIDFILE="${APP_PIDFILE:-/tmp/yatoshi-app.pid}"
PORT="${1:-${WEB_PORT:-${SERVER_PORT:-}}}"
PORT="${PORT:-$(cfg server.port)}"
PORT="${PORT:-8080}"

if [ -f "$PIDFILE" ]; then
  for p in $(cat "$PIDFILE" 2>/dev/null); do kill "$p" 2>/dev/null || true; done
  rm -f "$PIDFILE"
fi
# proses yang memegang port (next start / server lama)
for p in $(ss -lntp 2>/dev/null | grep ":${PORT} " | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u); do
  kill "$p" 2>/dev/null || true
done
for p in $(pids_matching "cloudflared tunnel --url http://127.0.0.1:${PORT}"); do
  kill "$p" 2>/dev/null || true
done
sleep 2

# lepaskan webhook Telegram supaya bot tidak mengirim update ke URL mati
TOKEN="$(cfg telegram.token)"
if [ -n "$TOKEN" ]; then
  curl -s -m 15 -X POST "https://api.telegram.org/bot${TOKEN}/deleteWebhook" >/dev/null 2>&1 || true
fi

echo "Stopped."
