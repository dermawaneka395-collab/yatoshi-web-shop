# Kontrak UI Next.js (production Yatoshi)

Dokumen ini untuk semua agen yang mem-port halaman dari `prototype/` ke Next.js.
Baca dulu, lalu ikuti tanpa mengubah file bersama.

## Stack & lokasi

- Next.js 16 App Router, JavaScript (bukan TypeScript), React 19.
- Root proyek: `/root/webstore`. Halaman ada di `app/`, komponen di `components/`.
- Sumber kebenaran tampilan & perilaku: `/root/webstore/prototype/*.html` + `prototype/assets/`.
- Aset statis (ikon, foto, skrip sistem) tersedia di URL `/assets/...` dari `public/assets/`.
- CSS global sudah dimuat di root layout dari `styles/` (`system.css`, `motion.css`, `app.css`).
  Jangan impor CSS lagi dan jangan ubah file CSS.

## Konvensi rute

Setiap rute punya pembungkus server dan komponen klien:

```
app/<rute>/page.js          -> server component, export metadata, render <Nama />
components/<area>/<Nama>.jsx -> 'use client', seluruh interaksi React
```

Contoh yang sudah ada: `app/masuk/page.js` + `components/masuk/Masuk.jsx`.
Halaman utama (`app/page.js`) boleh server component kalau tidak butuh state.

## Komponen bersama (JANGAN diubah)

- `components/AppShell.jsx` - kerangka rail + topbar + main. Props:
  `title, railLabel, rail (node), foot (node), right, notif, balance, session, children, mainClass`.
- `components/Topbar.jsx` - top bar (menu ponsel, judul, notifikasi, saldo, menu akun).
  Avatar membuka menu; item "Keluar" ada di menu, bukan di avatar.
- `components/Rail.jsx` - rail/drawer.
- `components/Toaster.jsx` - render `<Toaster />` sekali per halaman; panggil
  `toast('pesan')` dari mana saja.
- `lib/client-auth.js` - `AUTH` (login, register, logout, dashboard, order, deposit, berita, ...),
  `api(path, opts)`, `useSession()`, `useGuard(role)`, `readSession()`.
- `lib/format.js` - `rupiah(n)`, `angka(n)`, `statusOrder(st)`, `statusDeposit(st)`.

Kalau helper kurang, buat fungsi lokal di komponenmu. Jangan edit file bersama itu.

## Aturan port

1. Baca file prototipe sampai habis (markup + `<script>` inline) sebelum menulis.
2. Pertahankan kelas CSS, struktur, teks bahasa Indonesia, dan SEMUA fitur.
   Jangan mengubah desain; ini port, bukan redesign.
3. Ganti manipulasi DOM (`getElementById`, `innerHTML`, event listener manual)
   dengan state React, `useState`/`useEffect`/`useRef`, dan JSX.
   `dangerouslySetInnerHTML` hanya boleh untuk potongan SVG statis.
4. Navigasi internal pakai `next/link` (`href="/dashboard"`), bukan `dashboard.html`.
   URL lama: `index.html` -> `/`, `masuk.html` -> `/masuk`, `dashboard.html` -> `/dashboard`,
   `admin.html` -> `/admin`, `berita.html` -> `/berita`, `kebijakan.html` -> `/kebijakan`.
   Anchor seperti `dashboard.html#deposit` -> `/dashboard#deposit`.
5. Data selalu dari API lewat `AUTH`/`api` - jangan pakai `window.YD` (data contoh prototipe)
   untuk halaman yang sudah terhubung API. Halaman berita boleh memakai API `AUTH.berita()`
   dan `AUTH.iklan()`.
6. Semua komponen interaktif diawali `'use client';` di baris pertama.
7. Jangan memakai TypeScript, Tailwind, CSS module baru, atau library baru.
8. Jangan menjalankan `next build`, jangan start server baru. Dev server bersama sudah
   jalan di `http://127.0.0.1:3001` (YATOSHI_BOT=off). Setelah menulis, boleh
   `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3001/<rute>` dan cek
   `/tmp/next-dev.log` untuk error kompilasi. Jangan ubah port atau restart server.
9. Jangan menyentuh `.agent-teams`, database, `source/`, atau halaman milik agen lain.
10. Di akhir, laporkan file yang dibuat/diubah dan fitur yang sudah diport.
