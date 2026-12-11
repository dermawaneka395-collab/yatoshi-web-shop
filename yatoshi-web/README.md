# Yatoshi — Website + Bot Telegram

Toko nomor OTP: **website Next.js (App Router)** dan **bot Telegram** berjalan di
satu proses dan menulis satu database JSON yang sama.

```
pengguna ─┬─► bot Telegram  (source/lib/bot.js, dinyalakan instrumentation.js)
          └─► Next.js       (app/ + /api/[...path] + /tg/webhook)
                   │
                   ▼
     source/data/database.json   ← satu-satunya sumber data
```

Logika toko ada di `source/lib/core.js` (order, OTP, deposit, katalog) dan
`source/lib/webapi.js` (auth, endpoint API, validasi), dipakai bersama oleh
website dan bot.

---

## 1. Kebutuhan

| Kebutuhan | Keterangan |
|---|---|
| Node.js 20+ | proyek ini diuji dengan Node 24 (`node -v`) |
| npm | ikut Node.js |
| cloudflared | **tidak perlu di-install manual** — `scripts/cloudflared-tunnel.sh` meng-install-nya lewat `npm install -g cloudflared` |
| systemd (opsional) | agar tunnel Cloudflare hidup otomatis saat boot: `yatoshi-tunnel.service` |
| Akses root (opsional) | hanya untuk unit systemd; tanpa root tunnel tetap jalan sebagai proses biasa (cocok untuk panel/Pterodactyl) |

Tidak ada `npm install` manual yang wajib: `setup.sh` mengurus dependensi.

---

## 2. Mulai cepat

```bash
cd /root/webstore
npm start
```

`npm start` menjalankan `setup.sh`: dependensi → tunnel → build (bila perlu) →
server production + bot Telegram + webhook. Setelah muncul `Siap: https://<hostname>`,
server tetap berjalan di latar belakang (di-`setsid`), dan perintahnya selesai.

Opsi tambahan (lewat `--`):

| Perintah | Efek |
|---|---|
| `npm start` | setup + build bila perlu + jalankan production |
| `npm start -- --no-run` | setup + build saja, tanpa menjalankan server |
| `npm start -- --install` | paksa `npm install` |
| `npm start -- --force-build` | paksa build ulang |
| `npm start -- 9090` | port lain (default `8080` atau `$WEB_PORT`) |
| `npm start -- --help` | bantuan |
| `npm stop` | hentikan server + bot (dan lepas webhook Telegram) |

Setiap `npm start` **menggantikan instance lama** di port yang sama — jangan
menjalankan dua instance bersamaan (dua proses akan berebut menulis database dan
memicu error 409 dari Telegram).

### Apa yang dilakukan `setup.sh`

1. **Cek Node.js/npm.**
2. **Dependensi** — `npm install` hanya bila `node_modules` belum ada, `next`
   hilang, `package-lock.json` berubah, atau `--install`.
3. **Tunnel Cloudflare** — menyalakan tunnel bernama bila token tersedia
   (`systemctl enable --now yatoshi-tunnel`, atau `scripts/cloudflared-tunnel.sh`
   bila tanpa systemd). Tanpa token, otomatis memakai **quick tunnel** trycloudflare.
4. **Build Next.js** — hanya bila `.next` belum ada atau ada sumber lebih baru
   dari `.next/BUILD_ID`.
5. **Jalankan production** lewat `run-production.sh`: `next start` + bot Telegram
   + webhook Telegram dipasang ke `https://<hostname>/tg/webhook`.

Semua langkah idempoten (aman diulang).

---

## 3. Konfigurasi

### 3.1 `source/setting.js` (pengaturan utama)

Isi nilai yang bertanda `ISI_`:

| Kunci | Isi |
|---|---|
| `telegram.token` | token bot dari [@BotFather](https://t.me/BotFather) |
| `owners` | ID Telegram pemilik (admin panel admin). Lihat ID lewat @userinfobot |
| `otp.baseUrl`, `otp.apikey` | API key web OTP (menu Profil/Dokumentasi API) |
| `dipay.baseUrl`, `dipay.apikey` | API key Dipay (menu Integrasi & Akun) |
| `markup` | untung tetap per nomor (Rp); harga jual = harga web OTP + markup |
| `deposit` | batas & nominal cepat deposit (bisa diubah dari Panel Admin) |
| `servers` | daftar server yang dijual (`aktif: false` untuk sembunyikan) |
| `tunnel.token`, `tunnel.hostname` | token & hostname tunnel Cloudflare (kosong = quick tunnel) |
| `server.port` | port web (di panel, `SERVER_PORT` dari panel tetap menang) |
| `backup` | backup otomatis database ke chat pemilik (jam WIB) |

> File ini berisi rahasia. Jangan commit/dibagikan; `.env` tidak dipakai proyek ini.

### 3.2 Tunnel Cloudflare (tunnel bernama)

Token & hostname bisa ditaruh di salah satu tempat (urutan prioritas):

1. Environment: `CLOUDFLARE_TUNNEL_TOKEN` / `HOSTNAME_PUBLIK`
2. File `~/.cloudflared/yatoshi-tunnel.token` dan `.hostname`
3. `source/setting.js`: `tunnel: { token, hostname }`

| File / variabel | Fungsi |
|---|---|
| `source/setting.js` → `tunnel.token` | token tunnel (paling mudah diedit dari panel) |
| `~/.cloudflared/yatoshi-tunnel.token` | token tunnel (`chmod 600`), atau env `CLOUDFLARE_TUNNEL_TOKEN` |
| `~/.cloudflared/yatoshi-tunnel.hostname` | hostname publik, mis. `nokos.ternakmail.web.id` |
| `/etc/systemd/system/yatoshi-tunnel.service` | service auto-run tunnel (opsional, butuh root) |
| `scripts/cloudflared-tunnel.sh` | `install / start / run / stop / restart / status / logs` |

Skrip bash membaca nilai dari `setting.js` lewat
`node scripts/config-value.mjs tunnel.token` (juga `server.port`), jadi cukup
isi di setting.js lalu `npm start`.

**Bentuk token yang benar**: diawali `eyJ` dan panjang (base64 dari JSON
`{"a":...,"t":...,"s":...}`). Ambil dari dashboard: **Zero Trust → Networks →
Tunnels → pilih tunnel → Configure → salin token dari perintah
`cloudflared service install eyJ...`**. Jangan isi dengan ID tunnel, URL, atau
API key. Token diperiksa dulu; bila salah, sistem menuliskan peringatan jelas
dan **otomatis memakai quick tunnel** supaya server tetap jalan (di panel,
proses yang keluar dianggap crash).

Hostname publik diatur di dashboard Cloudflare: **Zero Trust → Networks →
Tunnels → pilih tunnel → Public Hostname**, service `http://localhost:8080`
(atau port yang dipakai). Tunnel hanya membawa konfigurasi itu dari edge.

```bash
systemctl status yatoshi-tunnel
journalctl -u yatoshi-tunnel -f
scripts/cloudflared-tunnel.sh status
```

### 3.3 Variabel lingkungan (opsional)

| Variabel | Dipakai oleh | Arti |
|---|---|---|
| `WEB_PORT` | skrip | port server (default `server.port` di setting.js, lalu 8080; `SERVER_PORT` panel menang) |
| `YATOSHI_BOT=off` | `instrumentation.js` | matikan bot (untuk pengembangan) |
| `TG_WEBHOOK_URL` | bot | URL webhook; diisi otomatis oleh `run-production.sh` |
| `TG_WEBHOOK_SECRET` | bot + route | header `X-Telegram-Bot-Api-Secret-Token` yang wajib cocok |
| `NEXT_DIST_DIR` | build | direktori build alternatif |

---

## 4. Menjalankan & menghentikan

```bash
npm start        # setup + build + jalankan production (menggantikan instance lama)
npm stop         # hentikan server, bot, tunnel quick, dan lepas webhook
```

Log:

| File | Isi |
|---|---|
| `/tmp/yatoshi-app.log` | output server Next + bot + status webhook |
| `/tmp/yatoshi-tunnel.log` | log quick tunnel (bila tanpa token) |
| `/tmp/yatoshi-named-tunnel.log` | log tunnel bernama |
| `DEMO-URL.txt` | URL publik terakhir, status bot/tunnel |

Untuk melihat server sebagai proses yang persisten, jalankan `npm start` di
terminal/tmux/systemd. `run-production.sh` melepas proses dengan `setsid`,
jadi server tetap hidup setelah perintah selesai.

### 4.1 Menjalankan di Pterodactyl (panel hosting)

Bisa. Pakai egg **Node.js Generic** (bukan egg khusus bot), lalu:

| Pengaturan panel | Nilai |
|---|---|
| Startup command | `npm start` |
| Environment | `SERVER_PORT` sudah diisi egg secara otomatis; `setup.sh`/`run-production.sh` memakai port alokasi itu (fallback 8080) |
| Alokasi port | port yang dirutekan Cloudflare (mis. 8080) harus sama dengan port alokasi |
| RAM | minimal ~512 MB (build Next.js butuh lebih; 1 GB aman) |
| Disk | ~1,5 GB (`node_modules` + build + data) |

Yang otomatis menyesuaikan dengan panel:

- **Foreground.** `run-production.sh` mendeteksi variabel panel (`SERVER_PORT` /
  `SERVER_MEMORY`) lalu menjalankan server tanpa `setsid` dan menunggu di
  foreground, karena Pterodactyl mematikan server bila proses utama keluar.
  Paksa manual dengan `RUN_FOREGROUND=1` atau `0`.
- **Tanpa systemd.** Panel tidak punya systemd; tunnel dijalankan sebagai proses
  biasa (`scripts/cloudflared-tunnel.sh start`), atau quick tunnel bila tidak
  ada token.
- **Non-root.** Token/hostname dibaca dari `~/.cloudflared/` (bukan `/root`), dan
  cloudflared di-install lewat npm.
- **Tanpa `ps`.** Pembersihan proses lama memakai `/proc` (`scripts/proc.sh`),
  jadi tetap jalan di container yang tidak menyediakan `ps`.
- **Token di setting.js.** Isi `tunnel.token` dan `tunnel.hostname` di
  `source/setting.js` bila tidak mau memakai file `~/.cloudflared/`.
- **Port panel.** Pakai port alokasi panel; jangan hardcode 8080.

Catatan: proses latar (`next start`) ikut mati saat server panel dihentikan;
data tetap tersimpan di `source/` (persisten di volume panel).

---

## 5. Bot Telegram & webhook

- Bot dinyalakan `instrumentation.js` saat server Next start.
- Webhook dipasang ke `https://<hostname>/tg/webhook` dengan secret header.
  Route hanya menerima POST yang headernya cocok; selain itu **403**.
- Tanpa `TG_WEBHOOK_URL`, bot memakai long-polling.

Cek status webhook:

```bash
TOKEN=$(grep -oP "token:\s*'\K[^']+" source/setting.js | head -1)
curl -s "https://api.telegram.org/bot${TOKEN}/getWebhookInfo"
```

Harus muncul `"pending_update_count": 0` dan `last_error_message` kosong. Kalau
bot tidak merespons, cek `/tmp/yatoshi-app.log` dan pastikan URL webhook tidak
basi (ganti nama hostname/port → jalankan `npm start` lagi).

---

## 6. Login & Panel Admin

| Cara | Keterangan |
|---|---|
| Email + sandi | akun web yang terdaftar (sandi di-hash SHA-256 + salt) |
| Telegram | buka `t.me/<bot>?start=web_<token>` dari halaman masuk; bot mengirim OTP, kode diinput di website |

User Telegram memakai `user_id` Telegram sebagai identitas, jadi saldo dan order
sama di bot dan website. **Admin = akun Telegram pemilik** yang ada di
`setting.owners` (hanya bisa masuk lewat login Telegram).

---

## 7. Database & backup

| Path | Isi |
|---|---|
| `source/data/database.json` | seluruh data (user, order, deposit, setelan) |
| `source/data/database.json.bak-webapi` | cadangan otomatis lapisan API |
| `source/data/database.sebelum-hapus-demo-*.json` | arsip database sebelum akun demo dihapus |

- Backup otomatis harian ke chat pemilik bila `setting.backup.aktif`.
- Restore: hentikan server (`npm stop`), salin file cadangan menjadi
  `source/data/database.json`, lalu `npm start`.
- Jangan mengedit database saat server berjalan.

---

## 8. Pengembangan

```bash
YATOSHI_BOT=off npm run dev     # http://localhost:3000, bot dimatikan
```

Bot dimatikan supaya tidak bentrok dengan production. `next.config.mjs` juga
berisi redirect `/dashboard2` → `/dashboard`.

---

## 9. Pengujian

Server production harus hidup:

```bash
NEXT_URL=http://127.0.0.1:8080 node tests/live-next.mjs   # E2E: masuk, order, deposit, admin, Telegram, berita, ponsel
node tests/masuk-check.mjs                               # halaman masuk saja
```

`tests/ux-pass.mjs` dan `tests/ux-sections.mjs` mengambil tangkapan layar ke
`tests/shots/` (butuh Chrome headless + CDP).

---

## 10. Struktur proyek

| Path | Isi |
|---|---|
| `app/` | rute Next.js: `/`, `/masuk`, `/dashboard`, `/admin`, `/berita`, `/kebijakan`, `/api/[...path]`, `/tg/webhook` |
| `components/` | komponen React (halaman, topbar, rail, panel admin) |
| `lib/backend.js` | singleton backend (core + web API + bot) untuk proses Next |
| `lib/web-bridge.js` | jembatan Web Request → antarmuka `req/res` Node |
| `lib/client-auth.js` | klien API dan sesi browser |
| `source/` | mesin toko, bot Telegram, database JSON |
| `scripts/cloudflared-tunnel.sh` | runner tunnel Cloudflare (auto-install via npm) |
| `setup.sh` | bootstrap (dipanggil `npm start`) |
| `run-production.sh` | menjalankan server + bot + webhook |
| `stop-app.sh` | menghentikan semuanya |
| `tests/` | uji E2E dan tangkapan layar |
| `prototype/` | halaman HTML lama, hanya referensi desain |
| `.arsip/` | komponen/halaman yang diarsipkan (tidak dipakai build) |

---

## 11. Pemecahan masalah

| Gejala | Penyebab & solusi |
|---|---|
| `Port 8080 masih dipakai proses lain` | ada instance lama; jalankan `npm stop` lalu `npm start` |
| Bot tidak membalas | cek `/tmp/yatoshi-app.log`; pastikan webhook di `/tg/webhook` (bukan path lain) dan URL-nya masih benar |
| Error 409 dari Telegram | dua instance bot aktif (mis. long-polling + webhook); hentikan salah satu |
| `Hostname tunnel bernama belum diketahui` | isi `~/.cloudflared/yatoshi-tunnel.hostname` atau tambahkan Public Hostname di dashboard |
| Situs 502/1033 dari Cloudflare | origin mati: pastikan `next start` jalan di port yang dirutekan, atau `systemctl restart yatoshi-tunnel` |
| Build gagal | `npm start -- --force-build` untuk build ulang; baca pesan error Next.js |
| Login demo tidak ada | akun demo sudah dihapus; daftar akun baru atau login Telegram pemilik |

Untuk kebutuhan Next.js versi ini, baca panduannya di
`node_modules/next/dist/docs/` sebelum mengubah kode (lihat `AGENTS.md`).
