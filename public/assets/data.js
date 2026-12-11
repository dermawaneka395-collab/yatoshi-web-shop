// data.js - the prototype's sample data.
// It follows the shape of the backup's database.json (users, orders, deposits) and the store's
// settings (servers, services, deposit ranges, panel packages). The summary figures in `rekap`
// are counted from the backup; the table rows are anonymised samples for the demo screens.
window.YD = {
  brand: 'Yatoshi',
  owner: '@yatoshi',
  channel: '@informasinokosyatoshi',
  channelUrl: 'https://t.me/informasinokosyatoshi',
  markup: 500,
  deposit: { min: 1000, max: 5000000, pilihan: [5000, 10000, 20000, 50000] },

  servers: [
    { id: '1', nama: 'Server 1', aktif: true },
    { id: '2', nama: 'Server 2', aktif: true },
    { id: '3', nama: 'Server 3', aktif: true },
    { id: '4', nama: 'Server 4', aktif: true },
    { id: '5', nama: 'Server 5', aktif: true },
    { id: '6', nama: 'Server 6', aktif: true },
    { id: '7', nama: 'Server 7', aktif: true },
    { id: '8', nama: 'Server 8 · WA Siap Pakai', aktif: true }
  ],

  countries: [
    { kode: 'ID', nama: 'Indonesia' },
    { kode: 'MY', nama: 'Malaysia' },
    { kode: 'PH', nama: 'Filipina' },
    { kode: 'VN', nama: 'Vietnam' },
    { kode: 'TH', nama: 'Thailand' },
    { kode: 'BR', nama: 'Brasil' }
  ],

  services: [
    { id: 'whatsapp', nama: 'WhatsApp', icon: 'assets/icons/whatsapp.svg', cost: 3000 },
    { id: 'telegram', nama: 'Telegram', icon: 'assets/icons/telegram.svg', cost: 1500 },
    { id: 'shopee', nama: 'Shopee', icon: 'assets/icons/shopee.svg', cost: 4000 },
    { id: 'gojek', nama: 'Gojek', icon: 'assets/icons/gojek.svg', cost: 2500 },
    { id: 'tiktok', nama: 'TikTok', icon: 'assets/icons/tiktok.svg', cost: 1800 }
  ],

  panel: [
    { id: '1gb', nama: '1GB Unlimited', harga: 100, ram: 1024 },
    { id: '2gb', nama: '2GB Unlimited', harga: 1000, ram: 2048 },
    { id: '3gb', nama: '3GB Unlimited', harga: 2000, ram: 3072 },
    { id: '5gb', nama: '5GB Unlimited', harga: 5000, ram: 5120 },
    { id: '10gb', nama: '10GB Unlimited', harga: 9000, ram: 10240 },
    { id: 'adp', nama: 'ADP Partner Panel', harga: 10000 },
    { id: 'owner', nama: 'OWNER Panel', harga: 13000 }
  ],

  produk: [
    { id: 'darknaga', nama: 'APK Dark Naga Rat X', paket: [{ id: 'manen', nama: 'Access Manen', harga: 5000 }, { id: 'reseller', nama: 'Reseller', harga: 6000 }, { id: 'owner', nama: 'Owner', harga: 10000 }] }
  ],

  // the news and the ad slots shown on berita.html, the dashboard and the admin panel.
  // Sample content for the prototype: dates and figures are illustrative, not from the backup.
  news: [
    { id: 'N-108', tanggal: '08 Des 2026', jenis: 'Pembaruan', judul: 'Server 8 kini siap pakai untuk WhatsApp', ringkas: 'Nomor WhatsApp dari Server 8 langsung bisa dipakai tanpa menunggu antrean. Pilih Server 8 di halaman beli, lalu pilih WhatsApp.', status: 'terbit', penting: true },
    { id: 'N-107', tanggal: '06 Des 2026', jenis: 'Jaringan', judul: 'Deposit QRIS kembali normal', ringkas: 'Gangguan singkat pada penyedia QRIS sudah selesai. Saldo masuk otomatis seperti biasa, tidak ada deposit yang hilang.', status: 'terbit' },
    { id: 'N-106', tanggal: '03 Des 2026', jenis: 'Harga', judul: 'Harga Telegram turun jadi Rp 2.000', ringkas: 'Potongan harga berlaku untuk semua server selama stok tersedia. Harga di ringkasan order selalu menunjukkan harga terbaru.', status: 'terbit' },
    { id: 'N-105', tanggal: '01 Des 2026', jenis: 'Promo', judul: 'Bonus deposit pertama Rp 2.000', ringkas: 'Deposit pertama minimal Rp 10.000 dapat tambahan saldo Rp 2.000. Berlaku sampai 31 Desember untuk akun baru.', status: 'terbit', penting: true }
  ],

  ads: [
    { id: 'AD-21', nama: 'Bonus deposit pertama', isi: 'Deposit pertama minimal Rp 10.000, saldo bertambah Rp 2.000.', pemasang: 'Yatoshi', slot: 'Dasbor & Berita', tayang: '1-31 Des', status: 'aktif', klik: 128, cta: 'Isi saldo', href: 'dashboard.html#deposit' },
    { id: 'AD-20', nama: 'Panel hosting mulai Rp 1.000', isi: 'Paket 1GB sampai 10GB untuk bot, panel dan website.', pemasang: 'Yatoshi Panel', slot: 'Berita', tayang: '1-31 Des', status: 'aktif', klik: 64, cta: 'Lihat paket', href: 'index.html#harga' },
    { id: 'AD-19', nama: 'Diskon WhatsApp 10%', isi: 'Potongan untuk pembelian nomor WhatsApp selama stok tersedia.', pemasang: 'Yatoshi', slot: 'Dasbor', tayang: '20-31 Des', status: 'jeda', klik: 0, cta: 'Beli nomor', href: 'dashboard.html#beli' }
  ],

  // counted from data/database.json in the backup (8 Des 2026):
  // 154 users, 155 orders (25 success, 107 canceled, 23 expired), 56 deposits (28 paid, 28 expired)
  rekap: {
    pengguna: 154,
    order: 155, orderSukses: 25, orderBatal: 107, orderKedaluwarsa: 23, orderNilai: 391244,
    deposit: 56, depositMasuk: 378121, depositLunas: 28, depositKedaluwarsa: 28,
    belanja: 132158,
    backup: '2026-12-08'
  },

  // anonymised sample rows for the tables
  orders: [
    { id: 'YT-2041', user: 'Rina A.', service: 'whatsapp', country: 'Indonesia', server: '4', harga: 3500, status: 'success', waktu: '08 Des 09:12' },
    { id: 'YT-2040', user: 'Budi S.', service: 'telegram', country: 'Malaysia', server: '2', harga: 2000, status: 'waiting', waktu: '08 Des 09:08' },
    { id: 'YT-2039', user: 'Sari W.', service: 'shopee', country: 'Indonesia', server: '1', harga: 4500, status: 'success', waktu: '08 Des 08:55' },
    { id: 'YT-2038', user: 'Rina A.', service: 'gojek', country: 'Indonesia', server: '3', harga: 3000, status: 'expired', waktu: '08 Des 08:40' },
    { id: 'YT-2037', user: 'Dimas P.', service: 'tiktok', country: 'Filipina', server: '5', harga: 2300, status: 'canceled', waktu: '08 Des 08:31' },
    { id: 'YT-2036', user: 'Nia K.', service: 'whatsapp', country: 'Vietnam', server: '6', harga: 3500, status: 'success', waktu: '08 Des 08:10' },
    { id: 'YT-2035', user: 'Joko H.', service: 'telegram', country: 'Thailand', server: '7', harga: 2000, status: 'canceled', waktu: '08 Des 07:58' },
    { id: 'YT-2034', user: 'Sari W.', service: 'shopee', country: 'Brasil', server: '2', harga: 4500, status: 'expired', waktu: '08 Des 07:44' },
    { id: 'YT-2033', user: 'Rian M.', service: 'whatsapp', country: 'Indonesia', server: '8', harga: 3500, status: 'success', waktu: '08 Des 07:20' },
    { id: 'YT-2032', user: 'Budi S.', service: 'gojek', country: 'Indonesia', server: '4', harga: 3000, status: 'success', waktu: '08 Des 06:58' }
  ],

  deposits: [
    { id: 'INV82DD', user: 'Rina A.', amount: 10000, total: 10023, status: 'paid', waktu: '08 Des 08:02' },
    { id: 'INV82DC', user: 'Budi S.', amount: 5000, total: 5012, status: 'paid', waktu: '08 Des 07:41' },
    { id: 'INV82DB', user: 'Sari W.', amount: 20000, total: 20045, status: 'expired', waktu: '07 Des 22:10' },
    { id: 'INV82DA', user: 'Dimas P.', amount: 50000, total: 50031, status: 'paid', waktu: '07 Des 20:33' },
    { id: 'INV82D9', user: 'Nia K.', amount: 5000, total: 5008, status: 'expired', waktu: '07 Des 19:02' }
  ],

  users: [
    { id: '•••434', nama: 'Rina A.', saldo: 24500, order: 12, gabung: '14 Nov 2026', status: 'aktif' },
    { id: '•••325', nama: 'Budi S.', saldo: 8000, order: 7, gabung: '18 Nov 2026', status: 'aktif' },
    { id: '•••143', nama: 'Sari W.', saldo: 61000, order: 21, gabung: '02 Sep 2026', status: 'aktif' },
    { id: '•••064', nama: 'Dimas P.', saldo: 1500, order: 3, gabung: '05 Des 2026', status: 'baru' },
    { id: '•••788', nama: 'Nia K.', saldo: 0, order: 1, gabung: '06 Des 2026', status: 'baru' },
    { id: '•••477', nama: 'Joko H.', saldo: 12000, order: 9, gabung: '30 Okt 2026', status: 'aktif' },
    { id: '•••017', nama: 'Rian M.', saldo: 3000, order: 5, gabung: '21 Nov 2026', status: 'diblokir' },
    { id: '•••823', nama: 'Tari L.', saldo: 42000, order: 17, gabung: '09 Okt 2026', status: 'aktif' }
  ]
};
