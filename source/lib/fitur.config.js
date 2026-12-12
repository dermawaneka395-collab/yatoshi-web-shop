// ==== PANEL PTERODACTYL (multi-panel) ====
// ===============================================
//  PENGATURAN FITUR BARU
// ===============================================

export default {
  // ==== PANEL PTERODACTYL (SISTEM OTOMATIS) ====
  pterodactyl: {
    aktif: true,
      domain: 'https://youknowhamji.danzzhost.web.id',
    ptla: 'ptla_Ezr9bhhaB4nSH0GWpBmiw58r0H5sJHPegvc1mnhtwee', // Application API Key
    ptlc: 'ptlc_5j9Q6HKgDtne71DjdAVQ9g3sQzNqmj0CIhSsfraw6Bl',
    // domain: 'https://yatoshi.freyapanel.mbgwowo.web.id',
    // ptla: 'PTLA_API_KEY_LO_DI_SINI', // Application API Key
    // ptlc: 'PTLC_API_KEY_LO_DI_SINI', // Client API Key
    linkGroup: 'https://t.me/+3AABdXyprf8yZWU1', // KHUSUS ADP & OWNER

    // PENGATURAN SERVER OTOMATIS (WAJIB DIISI BIAR GAK ERROR)
    nestId: 1,           // ID Nest (cek di admin panel)
    eggId: 15,           // ID Egg (cek di admin panel)
    allocationId: 1,     // ID Port default (cek di admin panel)
    locationId: 1,       // ID Lokasi server
    dockerImage: 'ghcr.io/parkervcp/yolks:nodejs_18', // Sesuaikan sama egg lo
    startup: 'npm start', // Sesuaikan sama egg lo
    environment: {        // Sesuaikan sama environment egg lo
      // "SERVER_JARFILE": "server.jar"
    },

    paket: [
      { id: '1gb',  nama: '1GB Unlimited',  harga: 100, ram: 1024, disk: 1024, cpu: 100 },
      { id: '2gb',  nama: '2GB Unlimited',  harga: 1000, ram: 2048, disk: 2048, cpu: 100 },
      { id: '3gb',  nama: '3GB Unlimited',  harga: 2000, ram: 3072, disk: 3072, cpu: 100 },
      { id: '4gb',  nama: '4GB Unlimited',  harga: 4000, ram: 4096, disk: 4096, cpu: 100 },
      { id: '5gb',  nama: '5GB Unlimited',  harga: 5000, ram: 5120, disk: 5120, cpu: 100 },
      { id: '6gb',  nama: '6GB Unlimited',  harga: 51000, ram: 6144, disk: 6144, cpu: 100 },
      { id: '7gb',  nama: '7GB Unlimited',  harga: 6000, ram: 7168, disk: 7168, cpu: 100 },
      { id: '8gb',  nama: '8GB Unlimited',  harga: 7000, ram: 8192, disk: 8192, cpu: 100 },
      { id: '9gb',  nama: '9GB Unlimited',  harga: 8000, ram: 9216, disk: 9216, cpu: 100 },
      { id: '10gb', nama: '10GB Unlimited', harga: 9000, ram: 10240, disk: 10240, cpu: 100 },
      { id: 'adp',  nama: 'ADP Partner Panel', harga: 10000 },
      { id: 'owner', nama: 'OWNER Panel', harga: 13000 },
    ],
  },

  // ==== PRODUK YATOSHI ====
  yatoshi: {
    aktif: true,
    produk: [
      {
        id: 'darknaga',
        nama: 'APK Dark Naga Rat X bug',
        linkGroup: 'https://t.me/+ZFG7Wu2IGe02M2Y1',
        paket: [
          { id: 'manen',    nama: 'Access Manen', harga: 5000 },
          { id: 'reseller', nama: 'Reseller',     harga: 6000 },
          { id: 'partner',  nama: 'Partner',      harga: 7000 },
          { id: 'tk',       nama: 'T.K',          harga: 8000 },
          { id: 'owner',    nama: 'Owner',        harga: 10000 },
          { id: 'mode',     nama: 'Mode',         harga: 12000 },
          { id: 'ketua',    nama: 'Ketua',        harga: 50000 },
        ]
      },
      {
        id: 'ptdino',
        nama: 'PT Dino',
        linkGroup: 'https://t.me/+VS3nkrwMIck4Yjk9',
        paket: [
          { id: 'basic', nama: 'PT Basic', harga: 5000 },
          { id: 'vip',   nama: 'PT VIP',   harga: 12000 },
        ]
      },
      {
        id: 'yups',
        nama: 'PT FUNC BLUTZ x OTAX',
        linkGroup: 'https://t.me/+FfbGhSROMHozNmRl',
        paket: [
          { id: 'yups', nama: 'PT FUNC BLUTZ X OTAX', harga: 10000 },
        ]
      },
    ],
  },

  // ==== JASA YATOSHI ====
  jasa: [
    { id: 'j1', nama: 'Jasa Install Panel', harga: 100 },
    { id: 'j2', nama: 'Jasa Buat App Bug & SC Bug / MD', harga: 25000 },
    { id: 'j3', nama: 'Jasa Rename App & SC Bug / MD', harga: 15000 },
    { id: 'j4', nama: 'Jasa Suntik SOSMED' }, // Tanpa harga -> arahkan chat owner
    { id: 'j5', nama: 'Jasa Lainnya' } // Tanpa harga
  ],

  // ==== TELEGRAM STARS ====
  stars: [
    { id: 's1', nama: '50 Stars' },
    { id: 's2', nama: '100 Stars' },
    { id: 's3', nama: '500 Stars' },
    { id: 's4', nama: '1000 Stars' },
    { id: 's5', nama: 'Custom Nominal' }
  ],

  // ==== VIP & MURID ====
  csx: {
    aktif: true,
    produk: [
      // Contoh, silakan isi/ganti sesuai paket aslinya:
      // { id: 'vip1', nama: 'VIP Basic', harga: 5000, linkGroup: 'https://t.me/+xxxxxxxxxxxx' },
      { id: 'murid1', nama: 'murid base', harga: 5000, linkGroup: 'https://t.me/+XaKrfdKCN_FhMzM1' },
      { id: 'murid2', nama: 'Murid Phising x Ransomware', harga: 5000, linkGroup: 'https://t.me/+lGo24bVccBNkNGJl' },
      { id: 'murid1', nama: 'murid bug', harga: 5000, linkGroup: 'https://t.me/+YVk4_xvXa7VhYjQ9' },
      { id: 'murid1', nama: 'clas investas cuan Academy saham & Crypto i', harga: 100000, linkGroup: 'https://t.me/+9wyWeSP4KjVlNTk1' },
    ],
  },

  // ==== LAPORAN NOMOR MERAH (/addsender) ====
  // Teks default ini dipakai kalau user cuma ketik /addsender <nomor> TANPA keterangan.
  // Kalau user nulis keterangan sendiri (/addsender <nomor> <keterangan>), punya user yang dipakai.
  laporMerahDefault: 'WhatsApp / layanan tidak tersedia di nomor ini.',

  // ==== NOTIFIKASI WA & EMAIL (LAPORAN NOMOR MERAH via /addsender) ====
  // Isi bagian ini biar laporan nomor merah otomatis kekirim ke WA & Email kamu,
  // bukan cuma notif internal ke chat Owner. Ini sistem "banding": tiap /addsender
  // otomatis diteruskan ke Email (Gmail SMTP) & WhatsApp (Fonnte) sekaligus,
  // selain notif internal ke chat Owner di Telegram.
  notifLuar: {
    wa: {
      aktif: true, // ganti jadi true kalau token & target sudah diisi
      token: 'nqUSxNW521kMFtNCK7x7', // ambil di https://fonnte.com (Device > Token)
      target: '628xxxxxxxxxx', // nomor WA admin/CS tujuan laporan
    },
    email: {
      aktif: true, // ganti jadi true kalau semua field di bawah sudah diisi
      smtpHost: 'smtp.gmail.com',
      smtpPort: 465,
      smtpUser: 'dermawaneka395@gmail.com',
      smtpPass: 'APP_PASSWORD_GMAIL', // BUKAN password akun biasa, pakai "App Password" Gmail
      to: 'admin@domainkamu.com', // email tujuan laporan
    },
  },

  menuKotak: true,
  backupOtomatis: true,
  jedaBackupMenit: 2,
  backupSetting: true,
  maksCashback: 5000,
  referral: {
    koinPerUndangan: 5,
    koinPer1000: 100,
    syarat: 'join',
    hadiah: [],
  }
};
