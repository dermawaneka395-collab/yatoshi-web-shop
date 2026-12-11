#!/data/data/com.termux/files/usr/bin/bash
# Salin ke ~/.termux/boot/ (butuh aplikasi Termux:Boot). Folder bot dianggap ~/bot
termux-wake-lock
nohup bash "$HOME/bot/termux.sh" >> "$HOME/bot/bot.log" 2>&1 &
