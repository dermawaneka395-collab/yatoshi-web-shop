# Struktur Fitur Yatoshi shop id (web)

Panduan singkat: file mana yang diisi/diubah untuk setiap fitur.

## 1. Yang diatur lewat Panel admin (tanpa ubah kode)
Masuk ke /admin → menu **Situs & Analytics**:
- **Google Analytics**: isi ID `G-XXXXXXX`. Kosongkan untuk mematikan.
- **Banner promo**: aktifkan, isi judul dan teks di bawah banner. Tampil di dashboard, berita, dan halaman masuk.
- **Musik**: izinkan musik dan isi sumber (`/assets/musik.mp3` atau link `https://`). User tetap memilih on/off sendiri.
- **Kontak & info**: owner, channel Telegram, link Telegram, TikTok, Instagram, nomor WA. Tampil di menu Info Yatoshi.
- **Nokos Web 1/2/3**: nama dan deskripsi.
- **Paket Hostinger**: daftar JSON, berisi nama, harga, deskripsi, dan link `https://`.

## 2. Yang diatur di kode (sekali saja)
| Keperluan | File |
|---|---|
| Nama toko, token bot, owner, markup, deposit | `source/setting.js` |
| Judul, teks, dan gambar banner default | `public/assets/banner.jpg` (ganti file ini) |
| Musik default | `public/assets/musik.mp3` (ganti file ini) |
| Nilai default situs (musik, banner, Nokos Web) | `SITUS_BAWAAN` di `source/lib/webapi.js` |
| Batas laju API (login 20/menit, API umum 240/menit) | `kenaBatas` di `source/lib/webapi.js` |
| Header keamanan dan CSP | `next.config.mjs` |
| Menu sidebar kiri | `MENU_SIDEBAR` di `components/RailMenu.jsx` |
| Menu bawah (ponsel) | `ITEM` di `components/BottomNav.jsx` |
| Aturan point & challenge (teks) | `POINT_ATURAN` di `components/layanan/Layanan.jsx` |
| Tema hitam & putih | `styles/app.css` (blok `data-tema`) |

## 3. Peta halaman
| URL | File |
|---|---|
| /dashboard (Beli, Deposit, Riwayat) | `components/dashboard/Dashboard.jsx` |
| /layanan/nokos-web-1, -2, -3 | `components/layanan/Layanan.jsx` |
| /layanan/ssm | `components/layanan/Layanan.jsx` (segera hadir) |
| /layanan/hostinger | `components/layanan/Layanan.jsx` |
| /layanan/point | `components/layanan/Layanan.jsx` (segera hadir) |
| /info | `components/info/Info.jsx` |
| /profil (nama, tema, musik, keluar) | `components/profil/Profil.jsx` |
| /berita | `components/berita/Berita.jsx` |
| /masuk | `components/masuk/Masuk.jsx` |
| /admin | `components/admin/Admin.jsx` (view Situs: `components/admin/Situs.jsx`) |

## 4. Komponen bersama
- `components/AppShell.jsx`: kerangka halaman. Prop `pengguna` mengaktifkan sapaan, modal nama, musik, dan menu bawah. Prop `banner` menampilkan banner.
- `components/Banner.jsx`, `components/Musik.jsx`, `components/Analitik.jsx`, `components/NamaModal.jsx`, `components/Sapaan.jsx`.
- `lib/situs.js`: hook `useSitus` (data situs) dan `useAkun` (data akun).

## 5. Backend (API)
Semua logika ada di `source/lib/webapi.js`. Rute baru:
- `GET /api/situs` (publik): data situs untuk web.
- `POST /api/admin/situs` (admin): simpan situs.
- `POST /api/profil` (login): ubah nama.
- `GET /api/auth/me` sekarang wajib login.

## 6. Yang belum (butuh data atau keputusan)
- Stok nomor real-time per Nokos Web (butuh endpoint provider).
- SSM (butuh endpoint dari ditznesia).
- Sistem point yang tercatat otomatis (dasar aturannya sudah ada di halaman Point).
- Tutorial order berbasis AI (butuh API key).
- Login admin dengan Gmail (butuh Google OAuth client ID dan secret).
- Buy Gmail: tidak akan dibuat (lihat percakapan).

## 7. SSM & Topup Game (ditznesia)
Set environment variable di server (JANGAN tulis key di kode atau di chat):
- `DITZNESIA_API_KEY` (wajib): API key ditznesia. Rotasi key yang sudah pernah terlihat di screenshot.
- `DITZNESIA_BASE` (opsional): default `https://www.ditznesia.com/api/dev`.
- `LAYANAN_MARKUP_PERSEN` (opsional): default `20`. Harga jual = harga provider + persen ini.

Kode: `source/lib/layanan-lain.js` (logika saldo, refund, dan panggilan provider). Halaman: `components/layanan/Ssm.jsx` dan `components/layanan/Topup.jsx`.

Aturan saldo:
- Saldo dipotong dulu, lalu order dikirim. Provider menolak → saldo dikembalikan otomatis.
- Koneksi putus saat order dikirim → status `cek`, saldo TIDAK dikembalikan otomatis. Cek manual ke provider sebelum mengembalikan.
- Refund dari status provider (canceled, refunded) hanya sekali per order.

Catatan: order SSM dan topup tercatat di `D.layananLain`, belum tampil di panel admin Order.

## 8. Login admin (tanpa Telegram)
Halaman: `/admin/masuk`. Dua cara masuk:

**A. Google (Gmail)**, untuk semua orang:
- Gmail yang ada di `ADMIN_EMAILS` masuk ke Panel admin.
- Gmail lain masuk ke dashboard user. Akun dibuat otomatis kalau belum ada, dan kalau emailnya sudah terdaftar, akun itu yang dipakai.
- Buat OAuth Client di Google Cloud Console (tipe Web application). Redirect URI: `https://<domain>/api/auth/google/callback`.
- Set env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_URL` (contoh `https://nokos.ternakmail.web.id`), dan `ADMIN_EMAILS` (daftar Gmail admin, dipisah koma).
- Email Google harus sudah diverifikasi.
- Tombol login Google ada di halaman `/masuk` dan `/admin/masuk`. Callback ada di `/masuk/google`, yang mengarahkan admin ke `/admin` dan user ke `/dashboard`.

**B. Email dan sandi khusus**
- Buat hash sandi: `node scripts/buat-sandi-admin.mjs "sandi-minimal-12-karakter"`
- Salin hasilnya ke env `ADMIN_SANDI_HASH`, dan isi `ADMIN_EMAILS` dengan email admin.
- Sandi asli tidak disimpan di mana pun.

Restart server setelah mengubah env.

## 9. Sitemap & robots (SEO)
- `app/sitemap.js` → `/sitemap.xml`. Berisi semua halaman kecuali admin, `/tes`, dan `/masuk/google`. Halaman baru ditambahkan di daftar `HALAMAN`.
- `app/robots.js` → `/robots.txt`. Memblokir `/api/`, `/tes`, dan `/masuk/google`. Admin tidak ditulis di sini, supaya lokasinya tidak diumumkan. Admin diberi header `X-Robots-Tag: noindex` di `next.config.mjs`.
- Keduanya memakai `APP_URL`, jadi pastikan `APP_URL` sudah benar sebelum deploy.
- Setelah deploy, daftarkan `https://domainmu/sitemap.xml` di Google Search Console.

## 10. Daftar admin lewat file
- File: `admin-emails.txt` di folder utama. Satu email per baris, baris yang diawali `#` diabaikan.
- Gmail di file ini masuk ke panel admin saat login Google atau sandi.
- `ADMIN_EMAILS` di environment tetap dibaca, dan kedua sumber digabung.
- Setelah mengubah file, commit, push, dan deploy ulang. Pastikan repo tetap private.

## 11. Login nomor HP (WhatsApp / SMS)
- Halaman `/masuk`, tab **Nomor HP** (tautan langsung: `/masuk#hp`).
- Pengguna isi nomor, pilih WhatsApp atau SMS, lalu memasukkan kode 6 digit. Akun dibuat otomatis kalau nomor belum terdaftar (kunci akun: `wa_<nomor>`).
- Env: `FONNTE_TOKEN` (WhatsApp, fonnte.com) dan/atau `ZENZIVA_USERKEY` + `ZENZIVA_PASSKEY` (SMS, zenziva.id). Saluran yang kuncinya kosong otomatis disembunyikan di halaman masuk.
- Keamanan: kode disimpan sebagai hash, berlaku 5 menit, sekali pakai, maksimal 5 salah ketik per kode, jeda 60 detik dan maksimal 5 kode/jam per nomor, maksimal 10 permintaan/jam per IP.
- Kode: `source/lib/webapi.js` (`mintaKodeTelepon`, `verifikasiTelepon`), klien di `lib/client-auth.js`, tampilan di `components/masuk/Masuk.jsx`.
- Catatan SMS: panggilan API Zenziva memakai endpoint reguler. Cocokkan dengan dokumentasi akun Zenziva kamu sebelum dipakai.

## 12. Ubah saldo lewat username / ID / email / nomor HP
- Bot (owner): `/addsaldo @username 10000`, `/kurangsaldo @username 10000`, `/cekuser @username`. Rujukan bisa @username Telegram, ID, email akun web, atau nomor HP.
- Panel admin → Pengguna → kartu **Ubah saldo cepat** (akun website dan akun bot sama-sama bisa).
- Pencarian ada di `cariUser` (`source/lib/core.js`). Nama kembar ditolak dan diminta pakai ID.

## 13. Bot Telegram (webhook otomatis)
- Kalau `TG_WEBHOOK_URL` kosong tapi `APP_URL` berawalan `https://`, bot memakai webhook `APP_URL/tg/webhook`.
- Penjaga tiap 3 menit: webhook hilang dipasang ulang; kalau Telegram gagal mengantar update, bot pindah ke long-polling.
- Bot diam setelah deploy biasanya karena dua instance memakai token yang sama (log: `409`). Pastikan hanya satu proses yang jalan.

## 14. Ikon situs (profil di Google)
- File di `public/`: `favicon.ico`, `icon-48/96/192/512.png`, `apple-touch-icon.png`. Diatur di `app/layout.js` dan `app/manifest.js`.
- `public/robots.txt` lama (`Disallow: /`) dihapus. Robots dibuat `app/robots.js`.
- Ikon di Google butuh beberapa hari sampai minggu setelah dicrawl ulang. Minta indeks ulang di Search Console.

## 15. SSM memakai Fayu Pedia
- Halaman `/layanan/ssm` sekarang mengambil katalog dan mengirim order ke Fayu Pedia (`source/lib/layanan-lain.js`). Topup game dan OTP WhatsApp tetap ditznesia.
- Env: `FAYUPEDIA_API_ID` dan `FAYUPEDIA_API_KEY` (opsional `FAYUPEDIA_BASE`, default `https://fayupedia.id/api`).
- Platform diambil dari kata pertama kategori ("Instagram Followers" -> Instagram). Hanya layanan tipe `default` (target + jumlah) yang tampil.
- Harga jual = harga Fayu per 1.000 + `LAYANAN_MARKUP_PERSEN` (default 20).
- Saldo dipotong dulu. Ditolak Fayu -> saldo kembali. Koneksi putus -> status `cek`, saldo tidak dikembalikan otomatis. Status `canceled/refunded/failed` -> refund penuh; `partial` -> refund sebesar bagian yang tidak terkirim.
- Order SSM lama (ditznesia) tetap tampil di riwayat tapi statusnya tidak diperbarui lagi.
- Saldo Fayu habis -> order gagal dan log server mencatat `SALDO PROVIDER KURANG`.

## 16. Suntik Sosmed di bot Telegram (Fayu Pedia)
- Menu utama bot punya tombol **📣 SUNTIK SOSMED**. Kode: `source/lib/sosmed.js`, disambungkan di `source/lib/core.js`.
- Memakai env yang sama dengan web: `FAYUPEDIA_API_ID`, `FAYUPEDIA_API_KEY`, `LAYANAN_MARKUP_PERSEN`. Kalau kosong, menu menampilkan "belum diaktifkan".
- Endpoint: `POST https://fayupedia.id/api/{services,order,status,balance}` (form-urlencoded, `api_id` + `api_key`).
- Status dibaca dari `order_status`. Ditolak provider -> saldo kembali dan owner diberi tahu bila penyebabnya saldo Fayu kurang. `canceled/failed/refunded` -> refund penuh, `partial` -> refund bagian yang tidak terkirim. Pemantau jalan tiap 60 detik.
- Perintah owner: `/smm saldo` (cek saldo Fayu), `/smm order`, `/smm sukses KODE`, `/smm gagal KODE`, `/smm refresh`.
