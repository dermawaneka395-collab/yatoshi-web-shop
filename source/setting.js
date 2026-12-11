// ===============================================
//  PENGATURAN BOT TELEGRAM ORDER NOMOR OTP
//  Isi semua bagian bertanda ISI_ lalu simpan.
// ===============================================
export default {
  botName: 'Toko OTP Yatoshi shop',
  welcome: 'Beli nomor OTP murah, otomatis 24 jam.',
  helpText: 'Ada kendala order, deposit, atau OTP tidak masuk? Hubungi admin.',
  adminWa: '', // contoh: '6281234567890' (tampil di menu Bantuan)

  telegram: {
    token: '9037925360:AAHF9i1YzQrdURcR9NPfatWMXAku6iOomVE',
  },

  // ID Telegram pemilik (bisa lebih dari satu). Lihat ID Anda lewat @userinfobot
  owners: ['1860958797'],

  // Web OTP: API key dari menu Profil / Dokumentasi API di web OTP
  otp: {
    baseUrl: 'https://www.ditznesia.com',
    apikey: '5a39d9db5bdd999e9cd8d6b8e70c4b9a',
  },

  // Dipay: API key dari menu Integrasi & Akun di Dipay
  dipay: {
    baseUrl: 'https://www.dipayuk.com',
    apikey: 'dp_99d28a696845ef89add95af87339a5da9c3ae3929008a04a',
  },

  // Untung tetap per nomor (Rp). Harga jual = harga web OTP + markup
  markup: 500,

  deposit: {
    // Batas & nominal cepat deposit. Owner bisa mengubahnya sendiri dari
    // Panel Admin (menu Pengaturan) tanpa edit file ini — nilai di sini cuma
    // nilai awal. Batas atas mengikuti batas penyedia QRIS (Dipay)
    // Rp 9.500.000, jadi maksimum 9.000.000 supaya aman.
    min: 10000,
    max: 9000000,
    pilihan: [25000, 50000, 100000, 250000, 500000, 1000000],
  },

  // Kirim peringatan ke pemilik bila saldo web OTP di bawah nominal ini (0 = mati). Dicek tiap 10 menit.
  peringatanSaldoWeb: 50000,

  // Backup otomatis file data ke chat pemilik setiap hari pada jam ini (WIB, 0-23)
  backup: {
    aktif: true,
    jam: 0,
  },

  // Server yang dijual. aktif:false untuk menyembunyikan.
  // tanpaNegara:true = langsung ke daftar layanan (server 8)
  servers: [
    { id: '1', nama: 'Server 1', aktif: true },
    { id: '2', nama: 'Server 2', aktif: true },
    { id: '3', nama: 'Server 3', aktif: true },
    { id: '4', nama: 'Server 4', aktif: true, negaraDefault: 'id' },
    { id: '5', nama: 'Server 5', aktif: true },
    { id: '6', nama: 'Server 6', aktif: true },
    { id: '7', nama: 'Server 7', aktif: true },
    { id: '8', nama: 'Server 8 · WA Siap Pakai', aktif: false, tanpaNegara: true, negaraDefault: 'ID' },
  ],

  // Tunnel publik (cloudflared) supaya situs bisa diakses dari internet.
  // token    : token tunnel dari dash.cloudflare.com > Zero Trust > Networks >
  //            Tunnels > pilih tunnel > Configure > salin dari perintah
  //            `cloudflared service install eyJ...` (diawali "eyJ", panjang).
  //            JANGAN isi dengan ID tunnel, URL, atau API key.
  // hostname : domain yang sudah dirutekan ke tunnel itu (Public Hostname)
  // Token kosong/salah = otomatis quick tunnel trycloudflare (URL berubah tiap
  // start), server tetap jalan.
  // Bisa juga diisi lewat environment CLOUDFLARE_TUNNEL_TOKEN atau file
  // ~/.cloudflared/yatoshi-tunnel.token / .hostname (environment menang).
  tunnel: {
    token: 'eyJhIjoiY2YyNjlmODk4YzRjMTZhZGE1Y2Q0MzUzYzhlODk4OTkiLCJ0IjoiYzEzNTE5MDctMWQ0MS00ZDMzLTgzN2MtNjc1ZTkxYjg0N2JlIiwicyI6IlpXTmxaVE14TldZdE1HWTNNeTAwTnpabUxXRmlOR0V0Wm1GaFpqUmxPREprTlRrMSJ9',
    hostname: 'nokos.ternakmail.web.id',
  },

  // Port web. Di panel hosting (mis. Pterodactyl) port alokasi panel
  // (SERVER_PORT) selalu menang; `npm start -- 9090` juga menimpa ini.
  server: {
    port: 8080,
  },

  // Layanan yang ditampilkan paling atas
  layananPopuler: ['whatsapp', 'telegram', 'shopee', 'gojek', 'tiktok'],

  // Jeda cek OTP & pembayaran (detik)
  cekSetiapDetik: 5,
};
