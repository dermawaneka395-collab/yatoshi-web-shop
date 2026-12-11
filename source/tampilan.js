// ===============================================
//  PENGATURAN TAMPILAN MENU
//  setting.js tidak perlu diubah.
// ===============================================
export default {
  owner: '@yatoshReallll', // username pemilik, tampil di menu

  // Gambar menu: file di folder bot, atau link https. Kosongkan '' bila tidak mau.
  banner: 'assets/banner.jpg',

  // Musik saat /start: file mp3 di folder bot, atau link https. Kosongkan '' bila tidak mau.
  musik: 'assets/musik.mp3',
  judulMusik: 'Welcome',

  // Animasi saat /start
  animasi: true,
  jedaAnimasiMs: 400,

  // Bot memberi reaksi ke pesan pengguna. Kosongkan [] bila tidak mau.
  reaksi: ['🔥', '🎉', '🤩', '⚡', '👍', '😎'],

  // Link tombol TESTIMONI, contoh 'https://t.me/namachannel'. Kosong = tombol disembunyikan.
  testimoni: 'https://t.me/informasiyatoshishop',

  // ---------- Channel ----------
  // Username channel, contoh '@yatoshiinfo'. Bot WAJIB jadi admin channel. Kosong = fitur mati.
  channel: '@informasiyatoshishop',
  // Link undangan. Hanya perlu untuk channel privat (channel diisi ID -100xxxx).
  channelLink: '',
  wajibJoin: true, // pengguna harus join channel sebelum memakai bot
  sensorNama: true, // true: @yat••• | false: @yatoshi (tampil penuh)
  jedaStartMenit: 60, // notif /start dari orang yang sama paling cepat tiap sekian menit
};
