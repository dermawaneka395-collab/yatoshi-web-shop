#!/data/data/com.termux/files/usr/bin/bash
# Jalankan: bash termux.sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || pkg install -y nodejs-lts || exit 1
command -v termux-wake-lock >/dev/null && termux-wake-lock
trap 'echo "Bot dihentikan."; exit 0' INT TERM
while true; do
  node index.js
  echo "Bot berhenti, mulai lagi dalam 5 detik. Tekan CTRL+C untuk keluar."
  sleep 5
done
