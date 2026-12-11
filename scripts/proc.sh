#!/usr/bin/env bash
# Pemindaian proses tanpa `ps` (container/panel sering tidak menyediakannya).
# Dipakai oleh run-production.sh dan stop-app.sh.

# Cetak PID yang command line-nya mengandung pola tertentu.
pids_matching() {
  local pattern="$1" pid cmd
  [ -d /proc ] || return 0
  for pid in /proc/[0-9]*; do
    [ -r "$pid/cmdline" ] || continue
    cmd="$(tr '\0' ' ' <"$pid/cmdline" 2>/dev/null)" || continue
    case "$cmd" in
      *"$pattern"*) printf '%s\n' "${pid#/proc/}" ;;
    esac
  done
}
