#!/usr/bin/env bash
# Menjalankan Cloudflare Tunnel bernama (mode token) untuk Yatoshi.
#
#   scripts/cloudflared-tunnel.sh start|stop|restart|status|logs
#
# - Otomatis meng-install cloudflared bila belum ada, secara LOKAL di proyek
#   (node_modules/.bin, tanpa `npm install -g`).
# - Token dibaca dari $CLOUDFLARE_TUNNEL_TOKEN atau /root/.cloudflared/yatoshi-tunnel.token
#   (file token berizin 600; jangan pernah menaruh token di repo).
# - Origin lokal default http://127.0.0.1:8080 (ubah dengan $TUNNEL_ORIGIN).
# - Hostname publik diatur lewat route di dashboard Cloudflare; tunnel ini hanya
#   menjalankan prosesnya dan menerima konfigurasi ingress dari edge.
# - Opsi dikirim lewat variabel lingkungan TUNNEL_TOKEN/TUNNEL_URL/TUNNEL_PIDFILE
#   karena posisi flag CLI berbeda-beda antar subperintah.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOKEN_FILE="${TOKEN_FILE:-/root/.cloudflared/yatoshi-tunnel.token}"
ORIGIN="${TUNNEL_ORIGIN:-http://127.0.0.1:8080}"
LOG="${TUNNEL_LOG:-/tmp/yatoshi-named-tunnel.log}"
PIDFILE="${TUNNEL_PIDFILE:-/tmp/yatoshi-named-tunnel.pid}"

log() { printf '[tunnel] %s\n' "$*"; }

find_cloudflared() {
  local candidate
  # Utamakan instalasi lokal proyek (npm install cloudflared, tanpa -g).
  for candidate in "$ROOT/node_modules/.bin/cloudflared" "$ROOT/node_modules/cloudflared/bin/cloudflared"; do
    if [ -x "$candidate" ]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done
  if command -v cloudflared >/dev/null 2>&1; then
    command -v cloudflared
    return 0
  fi
  for candidate in "$HOME/.local/bin/cloudflared" "/usr/local/bin/cloudflared"; do
    if [ -x "$candidate" ]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done
  if command -v npm >/dev/null 2>&1; then
    local global
    global="$(npm root -g 2>/dev/null)/cloudflared/bin/cloudflared"
    if [ -x "$global" ]; then
      printf '%s\n' "$global"
      return 0
    fi
  fi
  return 1
}

install_cloudflared() {
  if ! command -v npm >/dev/null 2>&1; then
    log "npm tidak ditemukan; tidak bisa meng-install cloudflared"
    return 1
  fi
  # Lokal di proyek, bukan global (-g): binary masuk node_modules/.bin.
  log "meng-install cloudflared secara lokal (npm install cloudflared)..."
  ( cd "$ROOT" && npm install --no-save --no-audit --no-fund cloudflared >/dev/null )
}

ensure_cloudflared() {
  if ! BIN="$(find_cloudflared)"; then
    install_cloudflared || { log "gagal meng-install cloudflared"; return 1; }
    BIN="$(find_cloudflared)" || { log "gagal menyiapkan cloudflared"; return 1; }
  fi
  local ver
  ver="$("$BIN" --version 2>/dev/null | head -1 || true)"
  log "cloudflared: $BIN ${ver:+($ver)}"
}

read_token() {
  local token=""
  if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
    token="$CLOUDFLARE_TUNNEL_TOKEN"
  elif [ -f "$TOKEN_FILE" ]; then
    token="$(tr -d '\r\n' < "$TOKEN_FILE")"
  else
    log "token tidak ditemukan: set CLOUDFLARE_TUNNEL_TOKEN atau isi $TOKEN_FILE" >&2
    return 1
  fi
  if ! token_looks_valid "$token"; then
    {
      log "token tunnel tidak valid (cloudflared akan menolaknya)."
      log "Token yang benar diawali 'eyJ...' dan berasal dari Zero Trust > Networks >"
      log "Tunnels > pilih tunnel > Configure > perintah 'cloudflared service install ...'."
      log "Jangan isi dengan ID tunnel, URL, atau API key. Periksa: source/setting.js"
      log "(tunnel.token), $TOKEN_FILE, atau env CLOUDFLARE_TUNNEL_TOKEN."
    } >&2
    return 1
  fi
  printf '%s' "$token"
}

# Token tunnel = base64url dari JSON {"a":..,"t":..,"s":..}. Cek bentuknya lebih
# dulu supaya pesan errornya jelas, bukan "Provided Tunnel token is not valid".
token_looks_valid() {
  local t="$1"
  [ "${#t}" -ge 60 ] || return 1
  case "$t" in eyJ*) ;; *) return 1 ;; esac
  printf '%s' "$t" | grep -Eq '^[A-Za-z0-9_-]+=*$' || return 1
  if command -v node >/dev/null 2>&1; then
    node -e '
      try {
        const j = JSON.parse(Buffer.from(String(process.argv[1]).split(".")[0], "base64url").toString("utf8"))
        process.exit(j && j.a && j.t && j.s ? 0 : 1)
      } catch { process.exit(1) }
    ' "$t"
    return
  fi
  return 0
}

running() {
  [ -f "$PIDFILE" ] || return 1
  local p
  p="$(cat "$PIDFILE" 2>/dev/null)" || return 1
  [ -n "$p" ] && kill -0 "$p" 2>/dev/null || return 1
  # PID bisa didaur ulang; pastikan prosesnya memang cloudflared.
  if [ -r "/proc/$p/cmdline" ]; then
    grep -qa cloudflared "/proc/$p/cmdline" || return 1
  fi
  return 0
}

start() {
  ensure_cloudflared || return 1
  if running; then
    log "sudah berjalan (pid $(cat "$PIDFILE"))"
    return 0
  fi
  local token
  if ! token="$(read_token)"; then
    log "tunnel tidak dijalankan: token tidak ada/tidak valid (lihat pesan di atas)."
    return 1
  fi
  : > "$LOG"
  log "menjalankan tunnel: origin $ORIGIN"
  if command -v setsid >/dev/null 2>&1; then
    TUNNEL_TOKEN="$token" \
    TUNNEL_URL="$ORIGIN" \
    TUNNEL_PIDFILE="$PIDFILE" \
      setsid "$BIN" --no-autoupdate tunnel run >>"$LOG" 2>&1 < /dev/null &
  else
    TUNNEL_TOKEN="$token" \
    TUNNEL_URL="$ORIGIN" \
    TUNNEL_PIDFILE="$PIDFILE" \
      "$BIN" --no-autoupdate tunnel run >>"$LOG" 2>&1 < /dev/null &
  fi
  local _
  for _ in $(seq 1 20); do
    if grep -q 'Registered tunnel connection' "$LOG" 2>/dev/null; then
      log "tunnel tersambung"
      return 0
    fi
    if grep -qiE 'error|failed|Incorrect Usage' "$LOG" 2>/dev/null; then
      tail -5 "$LOG"
      return 1
    fi
    sleep 1
  done
  log "tunnel belum melaporkan koneksi; cek $LOG"
  tail -5 "$LOG"
  return 1
}

stop() {
  if running; then
    kill "$(cat "$PIDFILE")" 2>/dev/null || true
    rm -f "$PIDFILE"
    log "dihentikan"
  else
    log "tidak berjalan"
    rm -f "$PIDFILE"
  fi
}

status() {
  if running; then
    log "berjalan (pid $(cat "$PIDFILE"))"
  else
    log "tidak berjalan"
  fi
  if [ -f "$LOG" ]; then
    grep -E 'Registered tunnel connection|Updated to new configuration' "$LOG" | tail -3 || true
  fi
}

case "${1:-start}" in
  run)
    # Foreground untuk supervisor (systemd/PM2): biarkan supervisor yang mengawasi.
    ensure_cloudflared || exit 1
    if ! TOKEN="$(read_token)"; then
      log "tunnel tidak dijalankan: token tidak ada/tidak valid (lihat pesan di atas)."
      exit 1
    fi
    TUNNEL_TOKEN="$TOKEN" TUNNEL_URL="$ORIGIN" \
      exec "$BIN" --no-autoupdate tunnel run
  ;;
  start) start ;;
  install) ensure_cloudflared ;;
  bin)
    # Cetak path binary saja (log instalasi ke stderr) untuk skrip lain.
    if ! find_cloudflared; then
      install_cloudflared >&2
      find_cloudflared
    fi
    ;;
  stop) stop ;;
  restart) stop; sleep 1; start ;;
  status) status ;;
  logs) tail -n "${2:-40}" "$LOG" ;;
  *) echo "pemakaian: $0 {start|run|install|stop|restart|status|logs}"; exit 2 ;;
esac
