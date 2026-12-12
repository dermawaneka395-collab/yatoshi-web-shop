/// Inti bot order nomor OTP: data, katalog, order, deposit QRIS Dipay, pemantau OTP. Dipakai adapter Telegram / WhatsApp.
import fs from 'fs';
import path from 'path';
import { buatFitur } from './fitur.js';
import { buatRuang } from './ruang.js';
import { buatSiotp } from './siotp.js';
import server2Cfg from './server2.js';
import server3Cfg from './server3.js';
import { buatPrem, JENIS } from './prem.js';
import { buatGmail } from './gmail.js';
import { buatSiap } from './siap.js';
import { buatShopee } from './shopee.js';
import { buatOtpwa } from './otpwa.js';
import { buatSosmed } from './sosmed.js';
import BENEFIT from './benefit.js';
import SPEK from './spek.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const now = () => Date.now();
const clean = (s) => String(s ?? '').replace(/[*_`~]/g, '').trim();

class Store {
  constructor(file) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.d = { users: {}, orders: {}, deposits: {}, meta: {} };
    if (fs.existsSync(file)) {
      try {
        this.d = { ...this.d, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
      } catch (e) {
        fs.copyFileSync(file, file + '.rusak-' + now());
        console.error('[db] file data rusak, dibuat ulang (salinan disimpan):', e.message);
      }
    }
    this.t = null;
    const flush = () => this.flush();
    process.on('exit', flush);
    for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { flush(); process.exit(0); });
  }
  save() {
    clearTimeout(this.t);
    this.t = setTimeout(() => this.flush(), 300);
  }
  flush() {
    clearTimeout(this.t);
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.d));
    fs.renameSync(tmp, this.file);
  }
}

function pesanApi(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.map(pesanApi).filter(Boolean).join(', ');
  if (typeof v === 'object') return Object.values(v).map(pesanApi).filter(Boolean).join(', ');
  return String(v);
}

async function http(url, opt = {}, timeout = 30000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeout);
  try {
    const r = await fetch(url, { ...opt, signal: ac.signal });
    const txt = await r.text();
    let j;
    try { j = JSON.parse(txt); } catch { throw new Error('Respon server tidak valid (HTTP ' + r.status + ')'); }
    if (!r.ok) {
      const e = new Error(pesanApi(j.detail) || pesanApi(j.error) || pesanApi(j.message) || 'HTTP ' + r.status);
      e.status = r.status;
      throw e;
    }
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Server tidak merespons, coba lagi');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

export function createCore({ setting, tampilan, opsi, kebijakan, root, dataFile, notify, sendFile, platform }) {
  const S = setting;
  const T = tampilan || {};
  const F = opsi || {};
  let fitur = null;
  let ruang = null;
  let siotp = null;
  let produkDigital = [];
  let gmail = null;
  let siap = null;
  let shopee = null;
  let otpwa = null;
  let sosmed = null;
  const db = new Store(dataFile);
  const D = db.d;
  D.meta = D.meta || {};
  // Folder tempat file ZIP SC Premium disimpan. Upload file .zip ke folder ini
  // (lewat panel file manager / FTP / sejenisnya), lalu daftarkan nama filenya
  // lewat perintah /addsc. Bot akan mengirim file ini langsung ke pembeli.
  const scDir = path.join(root || path.dirname(path.dirname(dataFile)), 'sc_premium');
  try { fs.mkdirSync(scDir, { recursive: true }); } catch (e) { console.error('[sc_premium] gagal bikin folder:', e.message); }
  const otpBase = S.otp.baseUrl.replace(/\/+$/, '');
  const dpBase = S.dipay.baseUrl.replace(/\/+$/, '');
  // Untung per nomor bisa diubah owner lewat Panel Admin, jadi dibaca saat
  // runtime (dari database), bukan dikunci saat process start.
  const markup = () => Math.max(0, Math.round(Number(D.meta.setelan?.markup ?? S.markup) || 0));
  const PER = platform === 'wa' ? 6 : 10;
  const CPER = platform === 'wa' ? 6 : 12;
  const locks = new Map();
  const cache = new Map();
  const sessions = new Map();

  const otp = (p, q = {}) => {
    const ord = q.id && D.orders[q.id];
    if (ord?.api === 'r2') return ruang.panggil(p, ord);
    if (ord?.api === 'r3') return siotp.panggil(p, ord);
    return http(otpBase + '/api/dev/' + p + '?' + new URLSearchParams({ apikey: S.otp.apikey, ...q }));
  };
  const dipay = {
    create: (amount, ref, note) => http(dpBase + '/api/invoices', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.dipay.apikey }, body: JSON.stringify({ amount, ref, note }) }),
    status: (id) => http(dpBase + '/api/status?' + new URLSearchParams({ id, apikey: S.dipay.apikey })),
  };

  const lock = (key, fn) => {
    const prev = locks.get(key) || Promise.resolve();
    const run = prev.then(fn, fn);
    locks.set(key, run.catch(() => {}));
    return run;
  };
  const cached = async (key, ttl, fn) => {
    const c = cache.get(key);
    if (c && c.exp > now()) return c.v;
    const v = await fn();
    cache.set(key, { v, exp: now() + ttl });
    return v;
  };

  const isOwner = (uid) => (S.owners || []).map(String).includes(String(uid));
  const user = (uid, name) => {
    let u = D.users[uid];
    if (!u) {
      u = D.users[uid] = { id: String(uid), name: clean(name).slice(0, 40), balance: 0, joined: now(), spent: 0 };
      db.save();
      if (!isOwner(uid)) fitur?.jadwalBackup('pengguna baru');
    } else if (name && clean(name) && u.name !== clean(name).slice(0, 40)) {
      u.name = clean(name).slice(0, 40);
      db.save();
    }
    return u;
  };
  const sess = (uid, v) => {
    if (v !== undefined) sessions.set(uid, v);
    return sessions.get(uid) || {};
  };
  const addBal = (uid, n) => {
    D.users[uid].balance = Math.max(0, Math.round(D.users[uid].balance + n));
    db.save();
    return D.users[uid].balance;
  };
  const servers = () => (S.servers || []).filter((s) => s.aktif !== false);
  const srv = (id) => servers().find((s) => String(s.id) === String(id));
  // Nama negara untuk satu kode negara (dipakai oleh order web).
  const countryName = async (sv, code) => {
    const s = srv(sv);
    if (s?.tanpaNegara) return s.negaraDefault || 'Indonesia';
    try {
      const list = await countryList(sv);
      const c = list.find((x) => String(x.code) === String(code));
      return clean(`${c?.flag || ''} ${c?.name || code}`);
    } catch {
      return String(code);
    }
  };
  const warna = (label) => (/^(✅|🛒|💳|👛)/u.test(label) ? 'success' : /^(❌|🗑|🛠)/u.test(label) ? 'danger' : 'primary');
  const B = (label, id, style) => ({ label, id, style: style || warna(label) });
  const home = [B('🏠 Menu', 'm', 'danger')];

// ==== Fungsi Tembak API Pterodactyl ====
const pteroApi = async (path, method = 'GET', body = null) => {
  const res = await fetch(F.pterodactyl.domain + '/api/application/' + path, {
    method,
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + F.pterodactyl.ptla
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.errors?.[0]?.detail || 'Gagal API Pterodactyl');
  return data;
};


  // ==== Helper benefit & spek (file terpisah) ====
  const getBenefit = (jenis, ...ids) => ids.reduce((o, k) => (o == null ? o : o[k]), BENEFIT?.[jenis]) || [];
  const getSpek = (jenis, ...ids) => ids.reduce((o, k) => (o == null ? o : o[k]), SPEK?.[jenis]) || {};
  const spekTxt = (s = {}) => {
    const label = { ram: '🧠 RAM', cpu: '⚙️ CPU', disk: '💾 Disk', slot: '👥 Slot', backup: '📦 Backup', lokasi: '🌍 Lokasi', device: '📱 Device', garansi: '🛡️ Garansi', support: '💬 Support' };
    const isi = Object.entries(s).map(([k, v]) => `${label[k] || '• ' + k}: *${v}*`);
    return isi.length ? isi.join('\n') : '_Tidak ada spesifikasi._';
  };
  const benefitTxt = (arr) => (Array.isArray(arr) ? arr : []).map((b) => '✅ ' + b).join('\n') || '_Belum ada benefit._';

const notifOwnerBeli = (uid, judul, nama, harga, kode, link, domain = '') => {
  const u = D.users[uid] || {};
  const siapa = u.username ? '@' + u.username : clean(u.name) || 'Pengguna';
  for (const o of S.owners || []) {
    notify(String(o), {
      text: `🛒 *${judul}*\n\n👤 User: ${siapa}\n🆔 ID: \`${uid}\`\n📦 Produk: *${nama}*\n💵 Harga: *${rp(harga)}*\n🧾 Kode: \`${kode}\`${domain ? `\n🌐 Domain: ${domain}` : ''}\n🔗 Link group: ${link}\n🕒 ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
    }).catch(() => {});
  }
};
const kirimLink = (uid, nama, harga, link, benefit = [], domain = '') => ({
  text: `✅ *Pembelian Berhasil!*\n\n📦 Produk: *${nama}*\n💵 Harga: ${rp(harga)}${domain ? `\n🌐 Domain panel: ${domain}` : ''}\n\n🎁 *Benefit:*\n${benefitTxt(benefit)}\n\n🔗 *Link Group:*\n${link}\n\n_Silakan join group di atas. Bukti pembelian sudah dikirim ke owner._\n\nSaldo sekarang: *${rp(D.users[uid].balance)}*`,
  buttons: [[{ label: '🔗 Buka Group', url: link, style: 'success' }, ...(domain ? [{ label: '🌐 Buka Panel', url: domain, style: 'primary' }] : []), ...home]],
});

  
  // ---------- Notifikasi channel ----------
  const sensor = (s) => (T.sensorNama === false ? s : s.slice(0, 3) + '•••');
  const maskId = (id) => String(id).slice(0, 3) + '•••' + String(id).slice(-2);
  const maskNum = (n) => { const x = String(n || ''); return x.length > 7 ? x.slice(0, 4) + '••••' + x.slice(-3) : '••••'; };
  let antre = Promise.resolve();
  const kabar = (judul, uid, baris = []) => {
    if (!T.channel) return;
    const u = D.users[uid] || {};
    const siapa = u.username ? '`@' + sensor(u.username) + '`' : sensor(clean(u.name) || 'Pengguna');
    const waktu = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' });
    const text = [`*${judul}*`, '', `👤 User: ${siapa}`, `🆔 ID: \`${maskId(uid)}\``, ...baris, `🕒 ${waktu} WIB`].join('\n');
    const buttons = T.botUsername ? [[{ label: '🤖 Order di Bot', url: 'https://t.me/' + T.botUsername, style: 'primary' }]] : [];
    antre = antre.then(() => notify(T.channel, { text, buttons })).catch((e) => console.error('[channel]', e.message)).then(() => sleep(3000));
  };
  let sandbox = false;
  const modeUji = () => sandbox || /^dps_/.test(S.dipay.apikey);
  const seen = (uid, name, username) => {
    const u = user(uid, name);
    if ((u.username || '') !== (username || '')) { u.username = username || ''; db.save(); }
  };
  const started = (uid) => {
    const u = D.users[uid];
    if (!u || !T.channel) return;
    if (u.startPost && now() - u.startPost < (Number(T.jedaStartMenit) || 60) * 60000) return;
    kabar(u.startPost ? '🚀 PENGGUNA MEMBUKA BOT' : '🎉 PENGGUNA BARU', uid);
    u.startPost = now();
    db.save();
  };

  // ---------- Tampilan ----------
  const uptime = () => {
    const s = Math.floor(process.uptime());
    return `${Math.floor(s / 86400)}h ${Math.floor(s / 3600) % 24}j ${Math.floor(s / 60) % 60}m`;
  };
  const linkUrl = (x) => (!x ? '' : /^https?:\/\//.test(x) ? x : /^@\w+$/.test(x) ? 'https://t.me/' + x.slice(1) : '');
  const h = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const tabel = (rows) => `<table bordered striped>${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>`;
  const checklist = (items) => `<p>${items.map((x) => '✅ ' + h(x)).join('<br/>')}</p>`;
  const HAL_MENU = 3;
  const menuKotak = (u, welcome, page) => `<h3>✨ ${h(clean(S.botName).toUpperCase())} ✨</h3>`
    + (welcome ? `<p>👋 Halo <b>${h(u.name || 'Kak')}</b>, selamat datang!</p>` : '')
    + (D.meta.maint ? `<blockquote>🛠️ <b>Order sedang maintenance.</b> ${h(clean(D.meta.maintMsg).slice(0, 300))}</blockquote>` : '')
    + tabel([['👛 Saldo', `<b>${rp(u.balance)}</b>`], ['🪙 Koin', String(u.koin || 0)], ['🆔 ID', `<code>${h(u.id)}</code>`], ['⏱️ Uptime', uptime()], ...(T.owner ? [['👑 Owner', h(T.owner)]] : [])])
    + tabel([['📱 Nokos', 'OTP otomatis'], ['🎮 Top Up', 'Game'], ['💎 Premium', 'Aplikasi'], ['🎟️ Voucher', 'Kode digital'], ['🧾 Tagihan', 'Token &amp; PPOB'], ['📧 Gmail', 'Akun siap pakai'], ['💳 Deposit', 'QRIS'], ['🎁 Bonus', 'Promo &amp; Referral']])
    + checklist(['Order & OTP otomatis 24 jam', 'Deposit QRIS real-time, saldo langsung masuk', 'Semua transaksi tercatat & aman'])
    + `<blockquote>Tekan salah satu tombol di bawah untuk mulai. 👇</blockquote>`
    + `<footer>Silakan pilih menu di bawah 👇 (hal ${page + 1}/${HAL_MENU})</footer>`;
  const menu = (uid, welcome, page = 0) => {
    const u = D.users[uid];
    page = Math.max(0, Math.min(page, HAL_MENU - 1));
    const link = (label, x) => (linkUrl(x) ? [{ label, url: linkUrl(x), style: 'danger' }] : []);
    const testi = link('⭐ TESTIMONI', T.testimoni);
    const info = [...link('📢 CHANNEL', T.channelLink || T.channel), ...testi.filter((t) => t.url !== linkUrl(T.channelLink || T.channel))];
    const rows = page === 0 ? [
  [B('🌐 NOKOS WEB 1', 'buy', 'primary'), B('🌐 NOKOS WEB 2', 'n2:0', 'success')],
  [B('🖥️ PANEL PTERO', 'ptr', 'primary'), B('📦 PRODUK YATOSHI', 'yto', 'primary')],
  [B('🛍️ VIP & MURID', 'csx', 'success'), B('🤖 PROMPT AI', 'prompt', 'success')],
  [B('🛠️ JASA YATOSHI', 'jasa', 'primary'), B('⭐ TELEGRAM STARS', 'stars', 'primary')],
  [B('📣 SUNTIK SOSMED', 'sm:k:0', 'primary')],
  [B('🎮 TOP UP GAME', 'tg:0', 'primary'), B('💎 APP PREMIUM', 'pm:0', 'primary')],
  [B('📦 PESANAN APP', 'pmh', 'primary'), B('📧 BUY GMAIL', 'gm', 'primary')],
  [B('📦 PESANAN GMAIL', 'gmh', 'primary'), B('🎟️ VOUCHER', 'vo:0', 'primary')],
  [B('🧾 TAGIHAN & TOKEN', 'gh:0', 'primary'), B('💳 DEPOSIT', 'dep', 'success')],
  [B('💰 SALDO SAYA', 'bal', 'success'), B('➡️ Menu Lainnya', 'm:1', 'danger')],
] : page === 1 ? [
  [B('📲 NOMOR SIAP PAKAI', 'nk', 'primary'), B('📦 PESANAN SIAP PAKAI', 'nkh', 'primary')],
  [B('🛠️ BANTUAN NOMOR MERAH / OTP', 'nkbantuan', 'danger')],
  [B('🛍️ SHOPEE SIAP PAKAI', 'sp', 'primary'), B('📦 PESANAN SHOPEE', 'sph', 'primary')],
  [B('💬 OTP VIA WA', 'ow:0', 'primary'), B('📦 PESANAN OTP WA', 'owh', 'primary')],
  [B('📜 SC PREMIUM', 'sc', 'success')],
  [B('⬅️ Kembali', 'm:0', 'danger'), B('➡️ Menu Lainnya', 'm:2', 'danger')],
] : [
      [B('📋 ORDER AKTIF', 'act', 'primary'), B('🧾 RIWAYAT TOP UP', 'th', 'primary')],
      [B('🎁 KODE PROMO', 'pr', 'success'), B('👥 REFERRAL', 'rf', 'success')],
      [B('🏆 LEADERBOARD', 'lb', 'primary'), B('❤️ FAVORIT', 'fav', 'primary')],
      [B('🆔 CEK ID', 'cid', 'primary'), B('📜 KEBIJAKAN', 'kb', 'primary')],
      [B('🆘 LAPOR ADMIN', 'cs', 'danger'), ...info],
      [...info.slice(1), B('❓ BANTUAN', 'help', 'danger')],
      ...(isOwner(uid) ? [[B('⚙️ DEVELOPER MENU', 'own', 'danger')]] : []),
      [B('⬅️ Menu Awal', 'm:0', 'danger')],
    ];
    return {
      text: `✨ *${clean(S.botName).toUpperCase()}* ✨\n\n`
        + (welcome ? `👋 Halo *${u.name || 'Kak'}*, selamat datang!\n\n` : '')
        + `${T.sambutan || '📱 Nomor OTP otomatis\n🎮 Top up game favoritmu\n💳 Isi saldo via QRIS, buka 24 jam'}\n\n`
        + (D.meta.maint ? `🛠️ *Order sedang maintenance*\n${clean(D.meta.maintMsg).slice(0, 300) || 'Pembelian nomor ditutup sementara.'}\n_Deposit & cek OTP tetap bisa._\n\n` : '')
        + `${T.owner ? `👑 Owner: ${T.owner}\n` : ''}⏱️ Uptime: ${uptime()}\n👛 Saldo: *${rp(u.balance)}*\n🆔 ID: \`${u.id}\`\n\n_Silakan pilih menu (hal ${page + 1}/${HAL_MENU}):_`,
      buttons: rows,
      banner: true,
      rich: menuKotak(u, welcome, page),
    };
  };
  const myId = (uid) => ({ text: `🆔 *ID Telegram Anda*\n\n\`${uid}\`\n\nNama: ${D.users[uid].name || '-'}\n_Tekan ID untuk menyalin._`, buttons: [home] });

  const help = () => ({
    text: `❓ *Bantuan ${S.botName}*\n\n${S.helpText || 'Ada kendala order, deposit, atau OTP tidak masuk? Hubungi admin.'}${S.adminWa ? `\n\n📞 Admin: wa.me/${String(S.adminWa).replace(/\D/g, '').replace(/^0/, '62')}` : ''}\n\n_Cara order: Beli Nomor → pilih server → negara → layanan → Beli. OTP dikirim otomatis ke chat ini._\n_Nomor/WA tidak tersedia (merah)? Tunggu ±5 menit, kalau masih merah lapor: \`/addsender <nomor>\`_${platform === 'wa' ? '\n\n_Perintah: menu · cari <nama layanan> · saldo · deposit <nominal> · addsender <nomor>_' : '\n\n_Perintah: /start menu · /cari nama layanan · /saldo · /deposit nominal · /addsender nomor_'}`,
    buttons: [home],
  });

  const maintScreen = () => ({ text: `🛠️ *Order sedang maintenance*\n${clean(D.meta.maintMsg) || 'Pembelian nomor ditutup sementara, silakan coba lagi nanti.'}\n\n_Deposit, saldo, dan cek OTP tetap bisa dipakai._`, buttons: [home] });

  const serverList = () => {
    if (D.meta.maint) return maintScreen();
    const rows = [];
    const list = servers();
    for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2).map((s) => B('📡 ' + s.nama, 's:' + s.id + ':0')));
    if (ruang.aktif) rows.push([B('🛰️ ' + ruang.nama, 'n2:0', 'success')]);
    if (siotp.aktif) rows.push([B('🌐 ' + siotp.nama, 'n3:0', 'success')]);
    rows.push(home);
    return { text: '🛒 *Beli Nomor (Web 1)*\nPilih server:', buttons: rows };
  };

  const countryList = async (sv) => {
    const list = await cached('c:' + sv, 600000, () => otp('countries', { server: sv }));
    const def = String(srv(sv)?.negaraDefault ?? (sv === '4' ? 'id' : '6'));
    return [...list].sort((a, b) => (b.code === def) - (a.code === def));
  };

  const countries = async (uid, sv, page, q = '') => {
    const s = srv(sv);
    if (!s) throw new Error('Server tidak tersedia');
    if (s.tanpaNegara) return loadServices(uid, sv, s.negaraDefault || 'ID');
    let all = await countryList(sv);
    if (q) all = all.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) || String(c.code).toLowerCase() === q.toLowerCase());
    sess(uid, { mode: 'country', sv, q });
    if (!all.length) return { text: `🔍 Negara "*${clean(q)}*" tidak ditemukan. Ketik nama negara lain:`, buttons: [[B('🌍 Semua Negara', 's:' + sv + ':0')], [B('⬅️ Server', 'buy'), ...home]] };
    const pages = Math.ceil(all.length / CPER);
    page = Math.max(0, Math.min(page, pages - 1));
    const rows = [];
    const slice = all.slice(page * CPER, page * CPER + CPER);
    for (let i = 0; i < slice.length; i += 2) rows.push(slice.slice(i, i + 2).map((c) => B(clean(`${c.flag || ''} ${c.name}`), 'c:' + sv + ':' + c.code)));
    const nav = [];
    if (page > 0) nav.push(B('⬅️ Sebelumnya', (q ? 'cq:' : 's:') + sv + ':' + (page - 1)));
    if (page < pages - 1) nav.push(B('Berikutnya ➡️', (q ? 'cq:' : 's:') + sv + ':' + (page + 1)));
    if (nav.length) rows.push(nav);
    rows.push([B('⬅️ Server', 'buy'), ...home]);
    return { text: `🌍 *${s.nama}*${q ? `\n🔍 Cari: *${clean(q)}*` : ''}\nPilih negara (hal ${page + 1}/${pages}).\n_Ketik nama negara untuk mencari, contoh: indonesia_`, buttons: rows };
  };

  const loadServices = async (uid, sv, country) => {
    const s = srv(sv);
    if (!s) throw new Error('Server tidak tersedia');
    const raw = await otp('services', { server: sv, country });
    const top = (S.layananPopuler || []).map((x) => String(x).toLowerCase());
    const rank = (n) => {
      n = n.toLowerCase();
      const i = top.findIndex((t) => n === t);
      if (i >= 0) return i * 2;
      const j = top.findIndex((t) => n.includes(t));
      return j >= 0 ? j * 2 + 1 : 999;
    };
    const items = raw.filter((it) => Number(it.count ?? 1) > 0 && Number(it.price) > 0).map((it) => ({
      p: String(it.produk), n: clean(it.service_name) || String(it.produk), o: it.provider != null ? String(it.provider) : '', price: Number(it.price), sell: Number(it.price) + markup(), cnt: Number(it.count || 0),
    })).sort((a, b) => rank(a.n) - rank(b.n) || a.n.localeCompare(b.n));
    let cn = s.nama;
    if (!s.tanpaNegara) {
      const c = (await countryList(sv)).find((x) => String(x.code) === String(country));
      cn = clean(`${c?.flag || ''} ${c?.name || country}`);
    }
    sess(uid, { mode: 'svc', sv, c: String(country), cn, items, q: '' });
    return services(uid, 0, '');
  };

  const services = (uid, page, q) => {
    const st = sess(uid);
    if (st.mode !== 'svc' || !st.items) throw new Error('Sesi habis, pilih ulang server');
    if (!st.items.length) return { text: 'Layanan kosong / stok habis untuk negara ini.', buttons: [[B('⬅️ Negara', 's:' + st.sv + ':0'), ...home]] };
    st.q = q;
    sess(uid, st);
    const idx = st.items.map((it, i) => (!q || it.n.toLowerCase().includes(q.toLowerCase()) ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return { text: `🔍 Layanan "*${clean(q)}*" tidak ditemukan. Ketik nama lain atau pilih:`, buttons: [[B('📃 Semua Layanan', 'va')], [B('⬅️ Negara', 's:' + st.sv + ':0'), ...home]] };
    const pages = Math.ceil(idx.length / PER);
    page = Math.max(0, Math.min(page, pages - 1));
    const rows = idx.slice(page * PER, page * PER + PER).map((i) => [B(`${st.items[i].n} · ${rp(st.items[i].sell)}`, 'v:' + i)]);
    const nav = [];
    if (page > 0) nav.push(B('⬅️ Sebelumnya', 'vp:' + (page - 1)));
    if (page < pages - 1) nav.push(B('Berikutnya ➡️', 'vp:' + (page + 1)));
    if (nav.length) rows.push(nav);
    rows.push(q ? [B('🔍 Cari Lagi', 'q'), B('📃 Semua Layanan', 'va')] : [B('🔍 Cari Layanan', 'q')]);
    rows.push([B('⬅️ Negara', 's:' + st.sv + ':0'), ...home]);
    return { text: `📱 *${srv(st.sv)?.nama || 'Server ' + st.sv} · ${st.cn}*${q ? `\n🔍 Cari: *${clean(q)}*` : ''}\nPilih layanan (hal ${page + 1}/${pages}, ${idx.length} layanan).\n_Ketik nama layanan untuk mencari, contoh: whatsapp_`, buttons: rows };
  };

  const item = (uid, i) => {
    const st = sess(uid);
    if (st.mode !== 'svc' || !st.items?.[i]) throw new Error('Sesi habis, pilih ulang layanan');
    return [st, st.items[i]];
  };

  const detail = (uid, i) => {
    const [st, it] = item(uid, i);
    const fav = (D.users[uid].favs || []).some((f) => f.sv === st.sv && f.cc === st.c && f.p === it.p && f.o === it.o);
    return {
      text: `🧾 *Konfirmasi Order*\n\nLayanan: *${it.n}*\nServer: ${srv(st.sv)?.nama || st.sv}\nNegara: ${st.cn}\nStok: ${it.cnt.toLocaleString('id-ID')}\nHarga: *${rp(it.sell)}*\n\nSaldo Anda: ${rp(D.users[uid].balance)}`,
      buttons: [[B('✅ Beli ' + rp(it.sell), 'b:' + i)], [fav ? B('⭐ Sudah di Favorit', 'fav') : B('⭐ Simpan Favorit', 'fv:' + i)], [B('⬅️ Kembali', 'vp:0'), ...home]],
    };
  };
  
// ---------- Favorit & beli lagi ----------
const short = (s) => (s.length > 18 ? s.slice(0, 17) + '…' : s);
const eh = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const favAdd = (uid, i) => {
  const [st, it] = item(uid, i);
  const u = D.users[uid];
  u.favs = (u.favs || []).filter((f) => !(f.sv === st.sv && f.cc === st.c && f.p === it.p && f.o === it.o));
  if (u.favs.length >= 10) return { alert: 'Favorit penuh (maks 10). Hapus salah satu dulu.', screen: favList(uid) };
  u.favs.push({ sv: st.sv, cc: st.c, cn: st.cn, p: it.p, o: it.o, n: it.n });
  db.save();
  return { alert: '⭐ Disimpan ke Favorit', screen: detail(uid, i) };
};
const favList = (uid) => {
  const f = D.users[uid].favs || [];
  if (!f.length) return { text: '⭐ *Favorit*\n\nBelum ada layanan favorit.\n_Buka layanan lalu tekan ⭐ Simpan Favorit._', buttons: [[B('🛒 Beli Nomor', 'buy'), ...home]] };
  return {
    text: '⭐ *Favorit*\nPilih layanan untuk beli (harga terbaru dicek dulu):\n\n' + f.map((x, k) => `${k + 1}. ${x.n} · ${x.cn} · ${srv(x.sv)?.nama || 'Server ' + x.sv}`).join('\n'),
    buttons: [...f.map((x, k) => [B(`🛒 ${short(x.n)} ${short(x.cn)}`, 'fb:' + k), B('🗑️ Hapus', 'fd:' + k)]), home],
  };
};
const findSame = async (uid, sv, cc, p, o) => {
  if (!srv(sv)) throw new Error('Server ini sudah tidak dijual');
  await loadServices(uid, sv, cc);
  const i = (sess(uid).items || []).findIndex((x) => x.p === p && x.o === (o || ''));
  if (i < 0) throw new Error('Layanan ini sedang kosong / stok habis');
  return i;
};
const favOpen = async (uid, k) => {
  if (D.meta.maint) return maintScreen();
  const f = (D.users[uid].favs || [])[k];
  if (!f) throw new Error('Favorit tidak ditemukan');
  return detail(uid, await findSame(uid, f.sv, f.cc, f.p, f.o));
};
const favDel = (uid, k) => {
  const u = D.users[uid];
  if (!(u.favs || [])[k]) throw new Error('Favorit tidak ditemukan');
  u.favs.splice(k, 1);
  db.save();
  return { alert: 'Favorit dihapus', screen: favList(uid) };
};
const buyAgain = async (uid, id) => {
  if (D.meta.maint) return maintScreen();
  const o = myOrder(uid, id);
  if (!o.p) throw new Error('Order lama, silakan pilih ulang lewat Beli Nomor');
  return buy(uid, await findSame(uid, o.server, o.cc, o.p, o.o));
};

const statusLabel = (o) => (o.resendWaiting ? '📨 Menunggu SMS Baru' : { pending: '⏳ Menunggu OTP', success: '✅ Berhasil', canceled: '❌ Dibatalkan', expired: '⌛ Kadaluarsa' }[o.status] || o.status);
const orderText = (o) => `📲 *${o.service}*\nNomor: \`${o.number || '-'}\`\nHarga: ${rp(o.price)}\nStatus: *${statusLabel(o)}*`
  + (o.otp ? `\n\n🔑 OTP${o.resendWaiting ? ' terakhir' : ''}: \`${o.otp}\`` : '')
  + (o.refunded ? `\n\n💰 Saldo ${rp(o.price)} sudah dikembalikan.` : '')
  + (o.status === 'pending' && o.waReady ? '\n\n📲 *Cara pakai:* masukkan nomor di WhatsApp resmi sampai layar *"Gunakan ponsel lain"* (kode 6 digit), lalu tekan *🔑 Minta Kode* (maks 5 menit setelah beli).' : '')
  + (o.status === 'pending' && !o.waReady ? '\n\n_OTP dikirim otomatis ke chat ini begitu masuk._' : '')
  + (o.resendWaiting ? '\n\n_Resend dikirim. OTP baru dikirim otomatis begitu masuk._' : '');
const orderRich = (o) => `<h3>📲 ${eh(o.service)}</h3>`
  + `<table bordered striped><tr><td>📞 Nomor</td><td><code>${eh(o.number || '-')}</code></td></tr>`
  + `<tr><td>💵 Harga</td><td>${eh(rp(o.price))}</td></tr>`
  + `<tr><td>📶 Status</td><td>${eh(statusLabel(o))}</td></tr>`
  + (o.otp ? `<tr><td>🔑 Kode OTP${o.resendWaiting ? ' (terakhir)' : ''}</td><td><code>${eh(o.otp)}</code></td></tr>` : '')
  + `</table>`
  + (o.refunded ? `<blockquote>💰 Saldo ${eh(rp(o.price))} sudah dikembalikan.</blockquote>` : '')
  + (o.status === 'pending' && o.waReady ? '<blockquote>📲 <b>Cara pakai:</b> masukkan nomor di WhatsApp resmi sampai layar "Gunakan ponsel lain" (kode 6 digit), lalu tekan 🔑 Minta Kode (maks 5 menit setelah beli).</blockquote>' : '')
  + (o.status === 'pending' && !o.waReady ? '<p><i>OTP dikirim otomatis ke chat ini begitu masuk.</i></p>' : '')
  + (o.resendWaiting ? '<p><i>Resend dikirim. OTP baru dikirim otomatis begitu masuk.</i></p>' : '');
const orderKb = (o) => {
  const again = o.p ? [[B('🔁 Beli Lagi ' + short(o.service), 'ba:' + o.id)]] : [];
  if (o.status === 'pending') return [...(o.waReady ? [[B('🔑 Minta Kode', 'w:' + o.id)]] : []), [B('🔄 Cek OTP', 'k:' + o.id), B('❌ Batalkan', 'x:' + o.id)], home];
  if (o.status === 'success') return [...(o.canResend ? [[B('🔁 Resend OTP', 'r:' + o.id)]] : o.resendWaiting ? [[B('🔄 Cek OTP Baru', 'k:' + o.id)]] : []), ...again, [B('🛒 Beli Lain', 'buy'), ...home]];
  return [...again, [B('🛒 Beli Lain', 'buy'), ...home]];
};
const orderScreen = (o) => ({ text: orderText(o), rich: orderRich(o), buttons: orderKb(o) });

const myOrder = (uid, id) => {
  const o = D.orders[id];
  if (!o || o.user !== String(uid)) throw new Error('Order tidak ditemukan');
  return o;
};

const apply = (o, r) => {
  if (['canceled', 'expired'].includes(o.status) || (o.status === 'success' && r.status === 'pending')) return false;
  const prev = o.status;
  const sudahRefund = !!o.refunded;
  const before = JSON.stringify([o.status, o.otp, o.resendWaiting]);
  if (r.number) o.number = String(r.number);
  const otpVal = r.otp && r.otp !== 'Waiting' ? String(r.otp) : '';
  if (otpVal) o.otp = otpVal;
  o.status = ['pending', 'success', 'canceled', 'expired'].includes(r.status) ? r.status : o.status;
  o.resendWaiting = !!r.resend_waiting;
  o.canResend = !!r.can_resend;
  o.waReady = !!r.wa_ready;
  if (r.expires_at_ms) o.expires = Number(r.expires_at_ms);
  if (['canceled', 'expired'].includes(o.status) && !o.refunded && !o.otp) {
    o.refunded = true;
    addBal(o.user, o.price);
    D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - o.price);
  }
  db.save();
  const info = [`📱 Layanan: ${o.service}`, `🌍 ${o.country}`, `📞 Nomor: \`${maskNum(o.number)}\``];
  if (prev !== 'success' && o.status === 'success') kabar('✅ OTP BERHASIL DITERIMA', o.user, info);
  if (!sudahRefund && o.refunded) kabar('↩️ ORDER BATAL, SALDO KEMBALI', o.user, [...info, `💰 Refund: ${rp(o.price)}`]);
  if (o.status === 'success' && o.otp) fitur.cashback(o);
  return before !== JSON.stringify([o.status, o.otp, o.resendWaiting]);
};

const buy = (uid, i) => lock('u:' + uid, async () => {
  if (D.meta.maint) return maintScreen();
  if (!fitur.sudahSetuju(uid)) return fitur.kebijakan(uid);
  const [st, it] = item(uid, i);
  const u = D.users[uid];
  if (u.balance < it.sell) {
    return { text: `⚠️ *Saldo tidak cukup*\nHarga: ${rp(it.sell)}\nSaldo: ${rp(u.balance)}\n\nSilakan deposit dulu.`, buttons: [[B('💳 Deposit', 'dep')], [B('⬅️ Kembali', 'v:' + i), ...home]] };
  }
  addBal(uid, -it.sell);
  let r;
  try {
    r = await otp('order', { server: st.sv, country: st.c, produk: it.p, ...(it.o ? { provider: it.o } : {}) });
  } catch (e) {
    addBal(uid, it.sell);
    const msg = String(e.message);
    if (/saldo|balance/i.test(msg)) {
      alertOwners(`⚠️ Order pembeli gagal karena saldo akun web OTP kurang.\nLayanan: ${it.n} (${rp(it.price)})\nSegera isi saldo web OTP.`);
      return { text: '⚠️ Layanan sedang gangguan, saldo Anda tidak terpotong. Silakan coba beberapa saat lagi atau hubungi admin.', buttons: [home] };
    }
    return { text: `⚠️ Order gagal: ${clean(msg)}\nSaldo Anda tidak terpotong.`, buttons: [[B('⬅️ Kembali', 'va'), ...home]] };
  }
  const o = D.orders[r.id] = { id: String(r.id), user: String(uid), service: it.n, server: st.sv, cc: st.c, p: it.p, o: it.o, country: st.cn, price: it.sell, cost: Number(r.price || it.price), status: 'pending', created: now(), otp: '' };
  u.spent = (u.spent || 0) + it.sell;
  if (r.number) o.number = String(r.number);
  kabar('🛒 PEMBELIAN NOMOR', o.user, [`📱 Layanan: ${o.service}`, `🌍 ${o.country}`, `📞 Nomor: \`${maskNum(o.number)}\``, `💵 Harga: ${rp(o.price)}`]);
  fitur.jadwalBackup('pembelian nomor');
  apply(o, r);
  return orderScreen(o);
});

const check = async (uid, id) => {
  const o = myOrder(uid, id);
  if (['pending', 'success'].includes(o.status)) apply(o, await otp('status', { id }));
  if (o.status === 'pending') return { alert: 'Belum ada SMS masuk, tunggu sebentar.', screen: orderScreen(o) };
  if (o.resendWaiting) return { alert: 'Belum ada SMS baru, tunggu sebentar.', screen: orderScreen(o) };
  return { screen: orderScreen(o) };
};

// FIX CANCEL: try-catch + fallback cek status
const cancel = (uid, id) => lock('o:' + id, async () => {
  const o = myOrder(uid, id);
  if (o.status !== 'pending') return { alert: 'Order tidak bisa dibatalkan', screen: orderScreen(o) };
  let r;
  try {
    r = await otp('cancel', { id });
  } catch (e) {
    try {
      const st = await otp('status', { id });
      apply(o, st);
      if (['canceled', 'expired'].includes(o.status)) return { alert: 'Order sudah dibatalkan', screen: orderScreen(o) };
      if (o.status === 'success') return { alert: 'Order sudah sukses, tidak bisa dibatalkan', screen: orderScreen(o) };
    } catch (e2) {
      console.error('[cancel] cek status gagal:', e2.message);
    }
    return { alert: `Gagal batalkan: ${clean(e.message)}`, screen: orderScreen(o) };
  }
  apply(o, { ...r, status: r.status || 'canceled' });
  if (o.status === 'pending') apply(o, await otp('status', { id }));
  return { alert: o.refunded ? 'Order dibatalkan, saldo dikembalikan' : 'Permintaan batal dikirim', screen: orderScreen(o) };
});

const resend = async (uid, id) => {
  const o = myOrder(uid, id);
  apply(o, await otp('resend', { id }));
  return { alert: 'Resend dikirim, tunggu SMS baru', screen: orderScreen(o) };
};

const reqCode = async (uid, id) => {
  const o = myOrder(uid, id);
  apply(o, await otp('request-code', { id }));
  return { alert: 'Kode diminta, tunggu ±3 menit', screen: orderScreen(o) };
};

const active = (uid) => {
  const list = Object.values(D.orders).filter((o) => o.user === String(uid) && (o.status === 'pending' || o.resendWaiting)).sort((a, b) => b.created - a.created).slice(0, 10);
  if (!list.length) return { text: '📋 Tidak ada order aktif.', buttons: [[B('🛒 Beli Nomor', 'buy'), ...home]] };
  return { text: '📋 *Order Aktif*\n\n' + list.map((o, i) => `${i + 1}. ${o.service} · \`${o.number}\` · ${statusLabel(o)}`).join('\n'), buttons: [...list.map((o) => [B(`🔎 ${o.service.slice(0, 20)} ${String(o.number).slice(-4)}`, 'o:' + o.id)]), home] };
};

const balance = (uid) => {
  const u = D.users[uid];
  const ord = Object.values(D.orders).filter((o) => o.user === String(uid)).sort((a, b) => b.created - a.created).slice(0, 8);
  const dep = Object.values(D.deposits).filter((d) => d.user === String(uid)).sort((a, b) => b.created - a.created).slice(0, 5);
  const dt = (t) => new Date(t).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return {
    text: `👛 *Saldo: ${rp(u.balance)}*\n🆔 ID: \`${u.id}\`\nTotal belanja: ${rp(u.spent || 0)}\n\n*Order terakhir:*\n${ord.length ? ord.map((o) => `• ${dt(o.created)} ${o.service} ${rp(o.price)} · ${statusLabel(o)}${o.otp ? ' · OTP ' + o.otp : ''}`).join('\n') : '-'}\n\n*Deposit terakhir:*\n${dep.length ? dep.map((d) => `• ${dt(d.created)} ${rp(d.amount)} · ${{ pending: '⏳ Menunggu', paid: '✅ Berhasil', expired: '⌛ Kadaluarsa' }[d.status] || d.status}`).join('\n') : '-'}`,
    buttons: [[B('💳 Deposit', 'dep'), ...home]],
  };
};

// ---------- Deposit QRIS Dipay ----------
// Penyedia QRIS (Dipay) membatasi jumlah invoice yang MENUNGGU pembayaran untuk
// satu nominal yang sama. Kalau quota nominal itu habis, provider membalas:
// "Antrean pembayaran untuk nominal ini penuh". Karena itu, saat nominal bulat
// ditolak, kita coba nominal yang sedikit berbeda (tambah Rp 1..99) supaya
// user tetap bisa isi saldo. Saldo yang masuk tetap nominal yang dia pilih:
// selisih pennies hanya menutup antrean, dan itu transparan di layar.
const depoAntre = () => Math.max(0, Math.round(Number(D.meta.setelan?.deposit?.maksAntre) || 60));

const depSet = () => {
  const d = D.meta.setelan?.deposit || {};
  const min = Math.max(1, Math.round(Number(d.min ?? S.deposit?.min) || 10000));
  const max = Math.max(min, Math.round(Number(d.max ?? S.deposit?.max) || 9000000));
  const bawaan = S.deposit?.pilihan || [25000, 50000, 100000, 250000, 500000, 1000000];
  const sumber = Array.isArray(d.pilihan) && d.pilihan.length ? d.pilihan : bawaan;
  let pilihan = [...new Set(sumber.map((n) => Math.round(Number(n) || 0)).filter((n) => n > 0))]
    .filter((n) => n >= min && n <= max).sort((a, b) => a - b);
  if (!pilihan.length) pilihan = [min];
  // Batas jumlah tagihan yang boleh menunggu pembayaran sekaligus. Bawaan 5:
  // cukup untuk user yang salah pilih nominal, tapi tidak mengunci terlalu lama.
  const maks = Math.max(1, Math.round(Number(d.maksPending ?? S.deposit?.maksPending) || 5));
  return { min, max, pilihan, maks };
};
const depMin = () => depSet().min;
const depMax = () => depSet().max;
// ---------- Kebijakan Order (wajib setuju sebelum beli nomor) ----------
// Teks ini bebas kamu edit sendiri sesuai kebutuhan toko kamu.
const kebijakanOrder = (uid, target) => ({
  text: `📜 *Kebijakan Order & Peraturan*\n\n`
    + `Sebelum lanjut order, baca dulu ketentuan di bawah ini:\n\n`
    + `1️⃣ Saldo langsung terpotong saat order dibuat, baik nomor/OTP berhasil maupun tidak terpakai.\n`
    + `2️⃣ Nomor bisa saja berstatus *merah* (WhatsApp/layanan tidak tersedia) karena kondisi dari provider, bukan kesalahan sistem — kalau ini terjadi, lapor lewat \`/addsender\`.\n`
    + `3️⃣ OTP bisa mengalami *delay* beberapa menit tergantung jaringan operator & layanan tujuan.\n`
    + `4️⃣ Nomor hanya berlaku untuk 1x pemakaian sesuai layanan yang dipilih, dan hangus setelah waktu order habis.\n`
    + `5️⃣ Dilarang memakai nomor untuk aktivitas ilegal/penipuan atau melanggar ketentuan pihak ketiga (WhatsApp, Telegram, dll). Pelanggaran akan diblokir tanpa pemberitahuan.\n`
    + `6️⃣ Refund hanya berlaku untuk kasus yang terbukti kesalahan sistem, bukan kesalahan input dari pembeli.\n\n`
    + `⚠️ *Dengan menekan "Ya, Saya Setuju" di bawah, kamu menyatakan sudah membaca, memahami, dan SIAP menerima seluruh risiko yang mungkin terjadi selama proses order.*`,
  buttons: [
    [B('✅ Ya, Saya Setuju & Lanjutkan', 'ordok:' + target, 'success')],
    [B('❌ Batal', 'm:0', 'danger')],
  ],
});

const depMenu = (uid) => {
  sess(uid, { mode: 'dep' });
  const pre = depSet().pilihan;
  const rows = [];
  for (let i = 0; i < pre.length; i += 2) rows.push(pre.slice(i, i + 2).map((n) => B(rp(n), 'd:' + n)));
  rows.push(home);
  return { text: `💳 *Deposit Saldo (QRIS)*\nMinimal ${rp(depMin())}, maksimal ${rp(depMax())}.\n\nPilih nominal atau *ketik nominal lain*, contoh: 250000`, buttons: rows };
};

// ---------- Bantuan Nomor Merah / OTP Delay ----------
const nkBantuanMenu = () => ({
  text: `🛠️ *Bantuan Nomor Siap Pakai*\n\nLagi ada kendala apa?`,
  buttons: [
    [B('🔴 Nomor / WA Tidak Tersedia', 'nktut1')],
    [B('⏳ OTP Delay / Belum Masuk', 'nktut2')],
    [B('🚨 Lapor Nomor Merah Sekarang', 'nklapor', 'danger')],
    [B('⬅️ Kembali', 'nk'), ...home],
  ],
});

const tutWaMerah = () => ({
  text: `🛠️ *Tutorial: Nomor / WhatsApp Tidak Tersedia*\n\n`
    + `Kalau nomor yang kamu beli statusnya *merah* / muncul "WhatsApp tidak tersedia saat ini, tunggu 5 menit lagi":\n\n`
    + `1️⃣ *Tunggu dulu ±5 menit.* Ini wajar dari sisi provider, nomor kadang butuh waktu untuk "siap" dipakai WhatsApp.\n`
    + `2️⃣ *Jangan buru-buru beli nomor baru* sebelum nomor lama expired, biar kuota/saldo kamu nggak kepake percuma.\n`
    + `3️⃣ Kalau sudah lewat 5 menit dan masih merah juga, laporkan dengan command:\n   \`/addsender 628xxxxxxxxxx\`\n   (ganti dengan nomor yang bermasalah)\n`
    + `4️⃣ Laporan otomatis masuk ke admin lengkap dengan kode laporan, jadi nggak perlu DM manual.\n`
    + `5️⃣ Admin akan cek & proses — kalau nomornya memang bermasalah dari provider, biasanya diganti/di-refund.\n\n`
    + `_Catatan: ini kendala umum dari sisi provider nomor, bukan dari saldo/akun kamu._`,
  buttons: [[B('🚨 Lapor Nomor Merah Sekarang', 'nklapor', 'danger')], [B('⬅️ Kembali', 'nkbantuan'), ...home]],
});

const tutOtpDelay = () => ({
  text: `⏳ *Tutorial: OTP Delay / Belum Masuk*\n\n`
    + `Kalau OTP belum masuk ke chat setelah beli nomor:\n\n`
    + `1️⃣ *Tunggu minimal 2-3 menit*, SMS/OTP butuh waktu diteruskan provider, apalagi pas jam ramai.\n`
    + `2️⃣ *Cek status order* di menu "📋 Order Aktif" / "📦 Pesanan Siap Pakai" — kalau masih "menunggu", berarti belum timeout.\n`
    + `3️⃣ *Jangan batalkan manual* sebelum waktu order habis, biar nggak kehilangan kesempatan OTP masuk.\n`
    + `4️⃣ Kalau order sudah expired dan OTP tetap tidak masuk tapi saldo belum kembali, lapor ke admin dengan:\n   \`/lapor <kode order>\`\n`
    + `5️⃣ Kalau nomornya sendiri yang bermasalah (bukan cuma delay), lapor pakai \`/addsender <nomor>\` juga.\n\n`
    + `_Rata-rata OTP masuk dalam 30-90 detik. Delay lebih lama biasanya karena jaringan operator, bukan dari bot._`,
  buttons: [[B('⬅️ Kembali', 'nkbantuan'), ...home]],
});

const addSender = (uid, inputRaw) => {
  // Format: /addsender <nomor> [alasan/custom text bebas dari user]
  // Kalau user gak nulis alasan, dipake teks default (bisa diubah di bawah, F.laporMerahDefault).
  const input = String(inputRaw || '').trim();
  const sp = input.indexOf(' ');
  const nomorStr = sp === -1 ? input : input.slice(0, sp);
  const alasanUser = sp === -1 ? '' : input.slice(sp + 1).trim().slice(0, 500);
  const nomor = nomorStr.replace(/[^\d+]/g, '');
  if (!/^\+?\d{8,15}$/.test(nomor)) {
    return { text: `⚠️ Format nomor tidak valid.\nGunakan: \`/addsender 628xxxxxxxxxx [alasan]\`\n\nContoh: \`/addsender 6281234567890 WhatsApp tidak bisa daftar\``, buttons: [[B('⬅️ Kembali', 'nkbantuan'), ...home]] };
  }
  const alasan = alasanUser || clean(F.laporMerahDefault || 'WhatsApp / layanan tidak tersedia di nomor ini.');
  sess(uid, {});
  const u = D.users[uid];
  const waktu = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' });
  const kode = 'RED-' + now().toString(36).toUpperCase();
  D.meta.laporMerah = D.meta.laporMerah || [];
  const report = { uid, nomor, waktu, kode, status: null, alasan };
  D.meta.laporMerah.push(report);
  db.save();
  alertOwners(
    `🚨 *LAPORAN NOMOR MERAH*\n\n👤 User: ${u?.name || uid}\n🆔 ID: \`${uid}\`\n📱 Nomor: \`${nomor}\`\n🧾 Kode: \`${kode}\`\n🕒 Waktu: ${waktu} WIB\n📝 Keterangan: ${clean(alasan)}\n\n_Pilih salah satu tindakan di bawah._`,
    [[B('✅ Fix Nomor', 'redfix:' + kode, 'success'), B('❌ Batalkan', 'redbatal:' + kode, 'danger')]]
  );
  kirimNotifLuar(report).catch((e) => console.error('[kirimNotifLuar] gagal:', e.message));
  return {
    text: `✅ *Laporan Terkirim!*\n\n📱 Nomor: \`${nomor}\`\n🧾 Kode Laporan: \`${kode}\`\n📝 Keterangan: ${clean(alasan)}\n\n📢 Laporan nomor merah / WhatsApp tidak tersedia sudah diteruskan ke admin.\n⏳ Mohon tunggu *±5 menit*, admin akan cek & proses.\n\n_Kalau dalam 10 menit belum ada perubahan, hubungi admin langsung lewat menu Bantuan._`,
    buttons: [home],
  };
};

const deposit = (uid, n) => lock('d:' + uid, async () => {
  n = Math.round(Number(n));
  if (!(n >= depMin() && n <= depMax())) return { text: `⚠️ Nominal deposit ${rp(depMin())} sampai ${rp(depMax())}.`, buttons: [[B('💳 Deposit', 'dep'), ...home]] };
  const open = Object.values(D.deposits).filter((d) => d.user === String(uid) && d.status === 'pending' && now() < d.expires);
  if (open.length >= depSet().maks) return { text: `⚠️ Masih ada ${depSet().maks} deposit menunggu pembayaran. Bayar atau batalkan dulu sebelum membuat tagihan baru.`, buttons: [...open.map((d) => [B('🔄 Cek ' + rp(d.amount), 'dc:' + d.id)]), home] };
  sess(uid, {});
  // Kalau provider bilang antrean untuk nominal ini penuh, coba nominal yang
  // sedikit berbeda supaya user tetap bisa isi saldo (lihat depoAntre).
  const maks = depoAntre();
  let inv = null;
  let dibayar = n;
  for (let i = 0; i <= maks; i++) {
    const coba = n + i;
    if (coba > depMax()) break;
    try {
      const r = await dipay.create(coba, `${platform}-${String(uid).replace(/\W/g, '').slice(-20)}-${now().toString(36)}`, `Deposit ${S.botName}`);
      if (r.status === 'paid') throw new Error('Tagihan sudah dibayar');
      inv = r;
      dibayar = coba;
      break;
    } catch (e) {
      if (/antrean/i.test(String(e.message || ''))) continue;
      throw e;
    }
  }
  if (!inv) return { text: '⚠️ Antrean pembayaran sedang penuh untuk semua nominal. Coba lagi sebentar atau pakai nominal lain.', buttons: [[B('💳 Deposit', 'dep'), ...home]] };
  D.deposits[inv.id] = { id: String(inv.id), user: String(uid), amount: n, total: Number(inv.total), dibayar, status: 'pending', created: now(), expires: Date.parse(inv.expires_at) || now() + 1800000 };
  db.save();
  return depScreen(D.deposits[inv.id], inv);
});

const depScreen = (d, inv) => ({
  photo: inv?.qris_image,
  text: `💳 *Tagihan Deposit*\nID: \`${d.id}\`\nSaldo masuk: *${rp(d.amount)}*\nTotal bayar: *${rp(d.total)}*\n_Bayar tepat ${rp(d.total)} (termasuk kode unik)._\nBerlaku sampai: ${new Date(d.expires).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB${inv?.pay_url ? `\n\n🔗 Halaman bayar: ${inv.pay_url}` : ''}\n\nScan QRIS dengan e-wallet / m-banking. Saldo masuk otomatis setelah bayar.`,
  buttons: [[B('🔄 Cek Pembayaran', 'dc:' + d.id)], home],
});

const depApply = (d, inv) => {
  // Status "cancelled" (user membatalkan tagihan) TETAP boleh jadi "paid":
  // tagihan di sisi penyedia masih hidup, dan user tetap boleh membayar QRIS
  // yang sudah terlanjur ia scan. Kalau dibayar, saldonya harus masuk.
  if (!['pending', 'cancelled'].includes(d.status)) return false;
  if (inv.status === 'paid') {
    const sebelumnya = d.status;
    d.status = 'paid';
    d.paidAt = now();
    addBal(d.user, d.amount);
    db.save();
    fitur.jadwalBackup('deposit');
    if (!modeUji()) fitur.depositMasuk(d.user);
    if (!modeUji()) kabar('💳 DEPOSIT BERHASIL', d.user, [`💰 Nominal: *${rp(d.amount)}*`, `🧾 Tagihan: \`${d.id.slice(0, 6)}•••\``]);
    return sebelumnya !== 'paid';
  }
  if (inv.status === 'expired') {
    if (d.status === 'pending') { d.status = 'expired'; db.save(); }
    return false;
  }
  return false;
};
const depDone = (d) => d.status === 'paid'
  ? { text: `✅ *Deposit Berhasil*\n${rp(d.amount)} sudah masuk.\nSaldo sekarang: *${rp(D.users[d.user].balance)}*`, buttons: [[B('🛒 Beli Nomor', 'buy'), ...home]] }
  : { text: `⌛ Tagihan deposit ${rp(d.amount)} (\`${d.id}\`) kadaluarsa. Buat deposit baru bila ingin mengisi saldo.`, buttons: [[B('💳 Deposit Lagi', 'dep'), ...home]] };

const depCheck = (uid, id) => lock('dep:' + id, async () => {
  const d = D.deposits[id];
  if (!d || d.user !== String(uid)) throw new Error('Deposit tidak ditemukan');
  if (d.status === 'pending' && depApply(d, await dipay.status(id))) return { screen: depDone(d) };
  if (d.status !== 'pending') return { screen: depDone(d) };
  return { alert: 'Belum dibayar. Scan QRIS lalu tunggu sebentar.' };
});

// ---------- Top Up Game ----------
D.topups = D.topups || {};
const tpUntung = () => Math.max(0, Math.round(Number(T.untungTopup ?? 500) || 0));
const tpGames = () => cached('tp:games', 600000, async () => {
  const r = await otp('tp-games');
  if (!Array.isArray(r)) throw new Error('Daftar game tidak tersedia');
  return r;
});
const tpProducts = async (game) => {
  const r = await otp('tp-products', { game });
  if (!Array.isArray(r)) throw new Error('Daftar produk tidak tersedia');
  return r.filter((x) => x.game === game && Number(x.price) > 0)
    .map((x) => ({ code: String(x.code), n: clean(x.name), price: Number(x.price), sell: Number(x.price) + tpUntung(), zone: !!x.need_zone, cek: !!x.check_name }))
    .sort((a, b) => a.price - b.price);
};
const pager = (page, pages, pre) => [...(page > 0 ? [B('⬅️ Sebelumnya', pre + (page - 1))] : []), ...(page < pages - 1 ? [B('Berikutnya ➡️', pre + (page + 1))] : [])];

const tpGameList = async (uid, page = 0, q = '') => {
  if (D.meta.maint) return maintScreen();
  const all = await tpGames();
  const top = ['Mobile Legends', 'Free Fire', 'Pubg Mobile', 'Roblox', 'Valorant', 'Genshin Impact'];
  const rank = (g) => { const i = top.indexOf(g.game); return i < 0 ? 99 : i; };
  const list = all.filter((g) => !q || g.game.toLowerCase().includes(q.toLowerCase())).sort((a, b) => rank(a) - rank(b) || a.game.localeCompare(b.game));
  const pages = Math.max(1, Math.ceil(list.length / CPER));
  page = Math.max(0, Math.min(page, pages - 1));
  sess(uid, { mode: 'tgames', q, games: list.map((g) => g.game) });
  const rows = [];
  for (let i = page * CPER; i < Math.min(list.length, (page + 1) * CPER); i += 2) rows.push(list.slice(i, Math.min(i + 2, (page + 1) * CPER)).map((g, k) => B('🎮 ' + g.game, 'tp:' + (i + k))));
  const nav = pager(page, pages, 'tg:');
  if (nav.length) rows.push(nav);
  if (q) rows.push([B('📃 Semua Game', 'tga')]);
  rows.push([B('🧾 Riwayat Top Up', 'th'), ...home]);
  return { text: `🎮 *Top Up Game*${q ? `\n🔍 Cari: *${clean(q)}*` : ''}\n${list.length ? `Pilih game (hal ${page + 1}/${pages}).` : 'Game tidak ditemukan.'}\n_Ketik nama game untuk mencari, contoh: free fire_`, buttons: rows };
};

const tpProductList = (uid, page = 0, q) => {
  const st = sess(uid);
  if (!st.items) throw new Error('Sesi habis, pilih ulang game');
  if (q !== undefined) st.q = q;
  st.mode = 'tprods';
  sess(uid, st);
  const idx = st.items.map((x, i) => (!st.q || x.n.toLowerCase().includes(st.q.toLowerCase()) ? i : -1)).filter((i) => i >= 0);
  const pages = Math.max(1, Math.ceil(idx.length / PER));
  page = Math.max(0, Math.min(page, pages - 1));
  const rows = idx.slice(page * PER, (page + 1) * PER).map((i) => [B(`${rp(st.items[i].sell)} · ${st.items[i].n}`, 'tv:' + i, 'primary')]);
  const nav = pager(page, pages, 'tl:');
  if (nav.length) rows.push(nav);
  if (st.q) rows.push([B('📃 Semua Produk', 'tla')]);
  rows.push([B('⬅️ Daftar Game', 'tg:0'), ...home]);
  return { text: `🎮 *${st.game}*${st.q ? `\n🔍 Cari: *${clean(st.q)}*` : ''}\n${idx.length ? `Pilih produk (hal ${page + 1}/${pages}, ${idx.length} produk).` : 'Produk tidak ditemukan / stok kosong.'}\n_Ketik untuk mencari, contoh: weekly_`, buttons: rows };
};
const tpOpen = async (uid, k) => {
  if (D.meta.maint) return maintScreen();
  const game = sess(uid).games?.[k];
  if (!game) throw new Error('Sesi habis, buka ulang menu Top Up');
  sess(uid, { mode: 'tprods', game, q: '', items: await tpProducts(game) });
  return tpProductList(uid, 0);
};
const tpAsk = (uid, i) => {
  const st = sess(uid);
  const it = st.items?.[i];
  if (!it) throw new Error('Sesi habis, pilih ulang produk');
  sess(uid, { ...st, mode: 'ttarget', it, pending: null });
  return { text: `🧾 *${it.n}*\nGame: ${st.game}\nHarga: *${rp(it.sell)}*\n\n✍️ ${it.zone ? 'Ketik *ID dan Zone* dipisah spasi.\nContoh: `12345678 1234`' : 'Ketik *ID / username tujuan*.\nContoh: `12345678`'}`, buttons: [[B('⬅️ Produk', 'tl:0'), ...home]] };
};
const tpTarget = async (uid, text) => {
  const st = sess(uid);
  const it = st.it;
  const part = text.split(/[\s()|,]+/).filter(Boolean);
  const [target, zone = ''] = part;
  if (part.length !== (it.zone ? 2 : 1) || !/^[\w.#@-]{3,40}$/.test(target) || (zone && !/^[\w-]{1,20}$/.test(zone))) {
    return { text: `⚠️ Format salah. ${it.zone ? 'Contoh: `12345678 1234`' : 'Contoh: `12345678`'}`, buttons: [[B('⬅️ Produk', 'tl:0'), ...home]] };
  }
  let nama = '';
  if (it.cek) {
    try {
      const r = await otp('tp-check', { code: it.code, target, ...(zone ? { zone } : {}) });
      const x = r?.name || r?.nickname || r?.username || r?.customer_name || r?.data?.name;
      if (typeof x === 'string') nama = `\nNama akun: *${clean(x)}*`;
    } catch (e) {
      nama = `\n⚠️ Cek nama: ${clean(e.message)}`;
    }
  }
  const tok = now().toString(36);
  sess(uid, { ...st, pending: { tok, game: st.game, it, target, zone } });
  return { text: `🔎 *Periksa Pesanan*\n\nGame: ${st.game}\nProduk: *${it.n}*\nID: \`${target}\`${zone ? `\nZone: \`${zone}\`` : ''}${nama}\nHarga: *${rp(it.sell)}*\nSaldo Anda: ${rp(D.users[uid].balance)}\n\n_Pastikan ID benar. Pesanan yang sudah diproses tidak bisa dibatalkan._`, buttons: [[B('✅ Beli ' + rp(it.sell), 'tb:' + tok)], [B('⬅️ Produk', 'tl:0'), ...home]] };
};

const tpLabel = (o) => ({ sending: '⏳ Dikirim', processing: '⏳ Diproses', unknown: '🕵️ Dicek admin', success: '✅ Berhasil', failed: '❌ Gagal' }[o.status] || o.status);
const tpText = (o) => `🎮 *${o.game}*\n${o.name}\nID: \`${o.target}\`${o.zone ? ` (\`${o.zone}\`)` : ''}\nHarga: ${rp(o.price)}\nStatus: *${tpLabel(o)}*\nKode: \`${o.id}\``
  + (o.data ? `\n\n📄 \`${String(o.data).replace(/`/g, '')}\`` : '')
  + (o.status === 'failed' ? `\n\n💰 Saldo ${rp(o.price)} sudah dikembalikan.` : '')
  + (o.status === 'processing' ? '\n\n_Hasilnya dikirim otomatis ke chat ini._' : '')
  + (o.status === 'unknown' ? '\n\n_Saldo ditahan sampai admin memastikan status pesanan._' : '');
const tpScreen = (o) => ({ text: tpText(o), buttons: [[B('🔄 Cek Status', 'to:' + o.id)], [B('🎮 Top Up Lagi', 'tg:0'), ...home]] });
const tpInfo = (o) => [`🎮 ${o.game}`, `📦 ${o.name}`, `🎯 ID: \`${maskNum(o.target)}\``, `💵 Harga: ${rp(o.price)}`];

const tpFinish = (o, status) => {
  if (['success', 'failed'].includes(o.status)) return false;
  o.status = status;
  o.done = now();
  if (status === 'failed') {
    addBal(o.user, o.price);
    D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - o.price);
  }
  db.save();
  if (status === 'success') fitur.cashback(o);
  fitur.jadwalBackup('status top up');
  kabar(status === 'success' ? '✅ TOP UP BERHASIL' : '↩️ TOP UP GAGAL, SALDO KEMBALI', o.user, tpInfo(o));
  notify(o.user, tpScreen(o)).catch(() => {});
  return true;
};
const tpApply = (o, r) => {
  if (['success', 'failed'].includes(o.status)) return;
  if (r.data) o.data = typeof r.data === 'string' ? r.data : JSON.stringify(r.data);
  const s = String(r.status || '').toLowerCase();
  if (['success', 'sukses', 'completed'].includes(s)) tpFinish(o, 'success');
  else if (['failed', 'gagal', 'error', 'canceled', 'cancelled', 'refunded', 'refund', 'expired'].includes(s)) tpFinish(o, 'failed');
  else db.save();
};
const tpHold = (o, why) => {
  o.status = 'unknown';
  db.flush();
  alertOwners(`🕵️ *Top up perlu dicek manual*\nKode: \`${o.id}\`\nUser: ${o.user}\n${o.game} · ${o.name}\nID: \`${o.target}\` ${o.zone}\nHarga: ${rp(o.price)}\nSebab: ${clean(why)}\n\nCek riwayat di web Ditz, lalu kirim:\n\`/tpsukses ${o.id}\` bila masuk\n\`/tpgagal ${o.id}\` bila tidak (saldo dikembalikan)`);
};

const tpBuy = (uid, tok) => lock('u:' + uid, async () => {
  if (D.meta.maint) return maintScreen();
  if (!fitur.sudahSetuju(uid)) return fitur.kebijakan(uid);
  const st = sess(uid);
  const p = st.pending;
  if (!p || p.tok !== tok) throw new Error('Pesanan sudah diproses atau kedaluwarsa. Cek Riwayat Top Up.');
  st.pending = null;
  sess(uid, st);
  const it = (await tpProducts(p.game)).find((x) => x.code === p.it.code);
  if (!it) throw new Error('Produk sedang kosong, saldo tidak terpotong');
  if (it.sell !== p.it.sell) return { text: `⚠️ Harga berubah menjadi *${rp(it.sell)}*. Saldo tidak terpotong, silakan pilih ulang.`, buttons: [[B('🎮 Top Up', 'tg:0'), ...home]] };
  const u = D.users[uid];
  if (u.balance < it.sell) return { text: `⚠️ *Saldo tidak cukup*\nHarga: ${rp(it.sell)}\nSaldo: ${rp(u.balance)}`, buttons: [[B('💳 Deposit', 'dep')], home] };
  addBal(uid, -it.sell);
  u.spent = (u.spent || 0) + it.sell;
  const o = { id: 'T' + now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), user: String(uid), game: p.game, name: it.n, code: it.code, target: p.target, zone: p.zone, price: it.sell, cost: it.price, status: 'sending', created: now() };
  D.topups[o.id] = o;
  db.flush();
  let r;
  try {
    r = await otp('tp-order', { code: o.code, target: o.target, ...(o.zone ? { zone: o.zone } : {}) });
  } catch (e) {
    if (e.status >= 400 && e.status < 500) {
      tpFinishQuiet(o);
      if (/saldo|balance/i.test(e.message)) {
        alertOwners(`⚠️ Top up gagal karena saldo akun Ditz kurang (${it.n}, ${rp(it.price)}). Segera isi saldo.`);
        return { text: '⚠️ Layanan sedang gangguan, saldo Anda tidak terpotong.', buttons: [home] };
      }
      return { text: `⚠️ Order gagal: ${clean(e.message)}\nSaldo Anda tidak terpotong.`, buttons: [[B('🎮 Top Up', 'tg:0'), ...home]] };
    }
    tpHold(o, e.message);
    return tpScreen(o);
  }
  if (!r?.id) {
    tpHold(o, 'respons tanpa ID: ' + JSON.stringify(r).slice(0, 150));
    return tpScreen(o);
  }
  o.remote = String(r.id);
  o.status = 'processing';
  if (Number(r.price) > 0) o.cost = Number(r.price);
  db.flush();
  kabar('🛒 PESANAN TOP UP', o.user, tpInfo(o));
  fitur.jadwalBackup('pesanan top up');
  tpApply(o, r);
  return tpScreen(o);
});
const tpFinishQuiet = (o) => {
  o.status = 'failed';
  addBal(o.user, o.price);
  D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - o.price);
  db.flush();
};

let tpBusy = false;
const tpWatch = async () => {
  const open = Object.values(D.topups).filter((o) => o.status === 'processing');
  if (tpBusy || !open.length) return;
  tpBusy = true;
  try {
    const list = await otp('tp-orders', { limit: 100 });
    if (!Array.isArray(list)) return;
    const map = new Map(list.map((x) => [String(x.id), x]));
    for (const o of open) {
      const r = map.get(o.remote);
      if (r) tpApply(o, r);
      if (o.status === 'processing' && !o.warned && now() - o.created > 2 * 3600000) {
        o.warned = true;
        db.save();
        alertOwners(`⏰ Top up \`${o.id}\` sudah 2 jam belum selesai. Cek di web Ditz. Bila perlu: \`/tpsukses ${o.id}\` atau \`/tpgagal ${o.id}\``);
      }
    }
  } finally {
    tpBusy = false;
  }
};
const tpMine = (uid, id) => {
  const o = D.topups[id];
  if (!o || o.user !== String(uid)) throw new Error('Pesanan tidak ditemukan');
  return o;
};
const tpCheck = async (uid, id) => {
  const o = tpMine(uid, id);
  if (o.status === 'processing') await tpWatch();
  return { screen: tpScreen(o), alert: o.status === 'processing' ? 'Masih diproses, tunggu sebentar.' : undefined };
};
const tpHistory = (uid) => {
  const list = Object.values(D.topups).filter((o) => o.user === String(uid)).sort((a, b) => b.created - a.created).slice(0, 8);
  return { text: '🧾 *Riwayat Top Up*\n\n' + (list.length ? list.map((o, i) => `${i + 1}. ${o.game} · ${o.name} · ${tpLabel(o)}`).join('\n') : 'Belum ada pesanan.'), buttons: [...list.map((o) => [B(`🔎 ${o.name.slice(0, 30)}`, 'to:' + o.id)]), [B('🎮 Top Up', 'tg:0'), ...home]] };
};

// ---------- Pemilik ----------
const alertOwners = (text, buttons) => {
  for (const o of S.owners || []) notify(String(o), { text, ...(buttons ? { buttons } : {}) }).catch(() => {});
};

// ---------- Kirim Notifikasi Laporan Nomor Merah ke WA & Email Eksternal ----------
// ISI SENDIRI di sini. Fungsi ini dipanggil OTOMATIS tiap ada laporan nomor
// merah baru lewat /addsender, dengan data: { uid, nomor, waktu, kode }.
// Selalu bungkus kode kirim WA/email kamu dengan try/catch di DALAM fungsi ini
// (atau biarkan reject, sudah di-catch di tempat pemanggilannya) supaya kalau
// WA/email gagal terkirim, laporan tetap jalan normal lewat alertOwners()
// (notifikasi internal bot) sebagai fallback yang sudah pasti jalan.
//
// Kredensial diisi di fitur.config.js, bagian `notifLuar` (bukan di sini),
// supaya gampang diganti tanpa utak-atik logic. Lihat contoh di fitur.config.js.
const kirimNotifLuar = async (report) => {
  const N = F.notifLuar || {};
  const pesan = `🚨 LAPORAN NOMOR MERAH\nNomor: ${report.nomor}\nKode: ${report.kode}\nWaktu: ${report.waktu} WIB${report.alasan ? `\nKeterangan: ${report.alasan}` : ''}`;

  // ---- 1. WhatsApp via Fonnte ----
  if (N.wa?.aktif && N.wa?.token && N.wa?.target) {
    try {
      const res = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: { Authorization: N.wa.token, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ target: N.wa.target, message: pesan }),
      });
      const j = await res.json().catch(() => ({}));
      if (j && j.status === false) console.error('[kirimNotifLuar][WA] gagal:', JSON.stringify(j));
    } catch (e) {
      console.error('[kirimNotifLuar][WA] error:', e.message);
    }
  }

  // ---- 2. Email via SMTP (nodemailer) ----
  if (N.email?.aktif && N.email?.smtpUser && N.email?.smtpPass && N.email?.to) {
    try {
      const { default: nodemailer } = await import('nodemailer');
      const transporter = nodemailer.createTransport({
        host: N.email.smtpHost || 'smtp.gmail.com',
        port: N.email.smtpPort || 465,
        secure: (N.email.smtpPort || 465) === 465,
        auth: { user: N.email.smtpUser, pass: N.email.smtpPass },
      });
      await transporter.sendMail({
        from: N.email.smtpUser,
        to: N.email.to,
        subject: '🚨 Laporan Nomor Merah - ' + report.kode,
        text: pesan,
      });
    } catch (e) {
      console.error('[kirimNotifLuar][Email] gagal (cek apakah paket "nodemailer" sudah ter-install, atau App Password salah):', e.message);
    }
  }
};
const ownPanel = async (uid) => {
  if (!isOwner(uid)) throw new Error('Menu khusus pemilik');
  let web = '-';
  try { web = rp((await otp('profile')).balance); } catch (e) { web = 'gagal cek (' + clean(e.message) + ')'; }
  const us = Object.values(D.users);
  const day = now() - 86400000;
  const od = Object.values(D.orders).filter((o) => o.created > day && o.status === 'success');
  const dp = Object.values(D.deposits).filter((d) => d.status === 'paid' && d.paidAt > day);
  const pf = platform === 'wa' ? '' : '/';
  return {
    text: `👑 *Panel Pemilik*\n\nSaldo web OTP: *${web}*\nPengguna: ${us.length}\nTotal saldo pengguna: ${rp(us.reduce((a, u) => a + u.balance, 0))}\nOrder: ${D.meta.maint ? '🛠️ MAINTENANCE' : '✅ Buka'}\nBackup terakhir: ${D.meta.lastBackup || '-'}\n\n*24 jam terakhir:*\nOrder sukses: ${od.length}\nOmzet: ${rp(od.reduce((a, o) => a + o.price, 0))}\nUntung: ${rp(od.reduce((a, o) => a + o.price - o.cost, 0))}\nDeposit masuk: ${rp(dp.reduce((a, d) => a + d.amount, 0))}\n\n*Perintah:*\n${pf}addsaldo @USERNAME/ID/EMAIL/NOHP NOMINAL\n${pf}kurangsaldo @USERNAME/ID/EMAIL/NOHP NOMINAL\n${pf}cekuser @USERNAME/ID\n${pf}refund ID_ORDER\n${pf}bc PESAN (kirim ke semua pengguna)\n${pf}promote PESAN (kirim ke channel + semua pengguna, bisa juga kirim file .txt dengan caption /promote)\n${pf}maintenance on PESAN / ${pf}maintenance off\n${pf}backup (kirim file data sekarang)\n\n_Produk Prompt AI / SC Premium BARU otomatis dipromosikan ke channel + semua pengguna._\n\n*🤖 Prompt AI:*\n${pf}addprompt Nama | Harga | Detail | Isi Prompt\n${pf}listprompt\n${pf}delprompt Nama\n\n*📜 SC Premium:*\n_Cara 1 (auto, gak perlu upload manual):_ kirim file .zip langsung ke chat ini dengan caption \`${pf}addsc Nama | Harga | Detail\`\n_Cara 2 (manual):_ upload .zip ke folder sc_premium, baru \`${pf}addsc Nama | Harga | Detail | nama_file.zip\`\n${pf}listsc\n${pf}delsc Nama`,
    buttons: [[B(D.meta.maint ? '✅ Buka Order' : '🛠️ Maintenance', D.meta.maint ? 'mt:off' : 'mt:on')], [B('📣 Broadcast', 'bcm', 'primary'), B('🎟️ Promo', 'opr', 'primary')], [B('🆘 Tiket', 'otk', 'primary'), B('💾 Backup Sekarang', 'bk')], [B('🔄 Muat Ulang', 'own')], home],
  };
};

const setMaint = (uid, on, msg = '') => {
  if (!isOwner(uid)) throw new Error('Menu khusus pemilik');
  D.meta.maint = on;
  D.meta.maintMsg = on ? clean(msg).slice(0, 300) : '';
  db.save();
  return on ? '🛠️ Maintenance AKTIF. Pembelian nomor ditutup, deposit & cek OTP tetap jalan.' : '✅ Maintenance dimatikan, order dibuka kembali.';
};

const wibNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
};
const backup = (to) => fitur.backup(to, 'manual / harian');

// Backup tambahan: kirim ulang semua file di folder sc_premium (termasuk subfolder)
// ke owner, biar kalau panel mati / pindah server, file SC Premium-nya masih ada
// (bisa diupload ulang ke folder sc_premium di server baru). Database (saldo, user,
// prompt AI, dll) sendiri sudah ikut ke-backup lewat fitur.backup() di atas karena
// semuanya disimpan di satu dataFile yang sama (D.custom.prompt, D.custom.sc, dst).
const daftarFileRekursif = (dir) => {
  let hasil = [];
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return hasil; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) hasil = hasil.concat(daftarFileRekursif(full));
    else hasil.push(full);
  }
  return hasil;
};
const backupScFiles = async (to) => {
  const files = daftarFileRekursif(scDir);
  if (!files.length) return 0;
  let terkirim = 0;
  for (const owner of to || []) {
    for (const f of files) {
      try {
        await sendFile(owner, f, path.basename(f), '📦 Backup SC Premium: ' + path.relative(scDir, f));
        terkirim++;
      } catch (e) {
        console.error('[backupScFiles] gagal kirim', f, 'ke', owner, ':', e.message);
      }
    }
  }
  return terkirim;
};
const autoBackup = async () => {
  if (S.backup?.aktif === false || !(S.owners || []).length) return;
  const { day, hour } = wibNow();
  if (hour !== Math.max(0, Math.min(23, Number(S.backup?.jam ?? 0))) || D.meta.lastBackup === day) return;
  D.meta.lastBackup = day;
  db.save();
  await backup(S.owners);
  await backupScFiles(S.owners);
};
const checkWeb = async () => {
  const min = Number(S.peringatanSaldoWeb) || 0;
  if (min <= 0) return;
  const bal = Number((await otp('profile')).balance);
  if (bal < min && !D.meta.lowAlert) {
    D.meta.lowAlert = true;
    db.save();
    alertOwners(`⚠️ *Saldo web OTP menipis*\nSisa: *${rp(bal)}* (batas peringatan ${rp(min)}).\nSegera isi saldo web OTP agar order pembeli tidak gagal.`);
  } else if (bal >= min && D.meta.lowAlert) {
    D.meta.lowAlert = false;
    db.save();
  }
};

// Cari akun lewat rujukan apa saja: ID Telegram / ID web, @username Telegram, email akun web,
// nomor HP (akun login WhatsApp/SMS), atau nama persis. Dipakai /addsaldo di bot dan panel admin web.
// Hasil: { id, user } kalau tepat satu akun, atau { error } (termasuk bila nama kembar).
const cariUser = (rujukan) => {
  const ref = String(rujukan || '').trim();
  if (!ref) return { error: 'Tulis username, ID, email, atau nomor HP pengguna.' };
  const low = ref.replace(/^@/, '').toLowerCase();
  if (D.users[ref]) return { id: ref, user: D.users[ref] };
  const lewat = (arr) => {
    const ids = [...new Set(arr)].filter((id) => D.users[id]);
    if (ids.length === 1) return { id: ids[0], user: D.users[ids[0]] };
    if (ids.length > 1) return { error: `Ada ${ids.length} akun yang cocok dengan "${ref}". Pakai ID-nya: ${ids.slice(0, 5).join(', ')}` };
    return null;
  };
  // 1. username Telegram
  let hit = lewat(Object.values(D.users).filter((u) => (u.username || '').toLowerCase() === low).map((u) => String(u.id)));
  if (hit) return hit;
  // 2. email akun web
  const akun = D.webAccounts || {};
  if (akun[low] && akun[low].uid) { hit = lewat([String(akun[low].uid)]); if (hit) return hit; }
  // 3. nomor HP (08xx / 628xx / +628xx)
  const digit = ref.replace(/\D/g, '');
  if (digit.length >= 9) {
    const no = digit.startsWith('0') ? '62' + digit.slice(1) : digit;
    hit = lewat(Object.values(akun).filter((a) => a && a.telepon === no).map((a) => String(a.uid)));
    if (hit) return hit;
  }
  // 4. nama persis (terakhir, karena bisa kembar)
  hit = lewat(Object.values(D.users).filter((u) => (u.name || '').toLowerCase() === low).map((u) => String(u.id)));
  if (hit) return hit;
  return { error: `Pengguna "${ref}" tidak ditemukan. Bisa pakai @username Telegram, ID, email, atau nomor HP.` };
};

const ownerCmd = async (uid, cmd, args) => {
  if (!isOwner(uid)) return null;
  if (cmd === 'addsaldo' || cmd === 'kurangsaldo') {
    // Format: addsaldo <@username | ID | email | nomor HP> NOMINAL (nominal = kata terakhir)
    const nom = args.length > 1 ? args[args.length - 1] : '';
    const n = Math.round(Number(String(nom).replace(/\D/g, '')));
    const cari = cariUser(args.slice(0, -1).join(' '));
    if (!(n > 0) || cari.error) {
      return { text: `${cari.error && n > 0 ? '⚠️ ' + cari.error + '\n\n' : ''}Format: ${cmd} @username NOMINAL\nBisa juga pakai ID, email akun web, atau nomor HP.\nContoh: ${cmd} @budi 10000` };
    }
    const id = cari.id;
    const bal = addBal(id, cmd === 'addsaldo' ? n : -n);
    notify(id, { text: `${cmd === 'addsaldo' ? '✅ Saldo ditambah' : '➖ Saldo dikurangi'} ${rp(n)} oleh admin.\nSaldo sekarang: *${rp(bal)}*`, buttons: [home] }).catch(() => {});
    const tampil = (D.users[id].name || id) + (D.users[id].username ? ' (@' + D.users[id].username + ')' : '');
    return { text: `✅ Saldo ${tampil} sekarang ${rp(bal)}` };
  }
  if (cmd === 'addprompt') {
  const raw = args.join(' ');
  const parts = raw.split('|').map(s => s.trim());

  if (parts.length < 4) {
    return { text: `⚠️ Format salah!\nGunakan: /addprompt Nama Prompt | Harga | Detail Singkat | Isi Prompt\n\nContoh:\n/addprompt Coding HTML | 5000 | Prompt siap pakai untuk bikin landing page HTML+CSS responsif | Tolong buatkan kode HTML untuk landing page...` };
  }

  const [nama, hargaStr, detail, ...sisa] = parts;
  const isiPrompt = sisa.join(' | ');
  const harga = Number(hargaStr.replace(/\D/g, ''));
  if (!nama || !harga || !detail || !isiPrompt) return { text: `⚠️ Nama, Harga, Detail, dan Isi Prompt wajib diisi!` };

  D.custom = D.custom || { sc: [], prompt: [] };
  D.custom.prompt = D.custom.prompt || [];

  let item = D.custom.prompt.find(x => x.nama.toLowerCase() === nama.toLowerCase());
  const baruPrompt = !item;
  if (!item) {
    item = { id: 'PR' + now().toString(36).toUpperCase(), nama: nama, harga: harga, detail: detail, stok: [] };
    D.custom.prompt.push(item);
  }
  item.harga = harga;
  item.detail = detail;
  item.stok.push(isiPrompt);
  db.save();
  if (baruPrompt) promosikanProduk('Prompt AI', item);

  return { text: `✅ *Prompt AI Berhasil Ditambahkan!*\n\n📦 Nama: *${item.nama}*\n💵 Harga: *${rp(item.harga)}*\n📝 Detail: ${item.detail}\n📊 Total Stok: ${item.stok.length}\n\n_Cek di menu 🤖 PROMPT AI._` };
}
if (cmd === 'listprompt') {
  const list = D.custom?.prompt || [];
  if (!list.length) return { text: 'Belum ada Prompt AI.' };
  const text = list.map((x, i) => `${i+1}. *${x.nama}* | ${rp(x.harga)} | Stok: ${x.stok?.length || 0}\n   _${x.detail || '-'}_`).join('\n');
  return { text: `🤖 *Daftar Prompt AI*\n\n${text}\n\n_Untuk hapus: /delprompt Nama Prompt_` };
}
if (cmd === 'delprompt') {
  const nama = args.join(' ');
  if (!nama) return { text: 'Format: /delprompt Nama Prompt' };
  D.custom = D.custom || { prompt: [] };
  D.custom.prompt = D.custom.prompt || [];
  const idx = D.custom.prompt.findIndex(x => x.nama.toLowerCase() === nama.toLowerCase());
  if (idx === -1) return { text: 'Prompt tidak ditemukan.' };
  D.custom.prompt.splice(idx, 1);
  db.save();
  return { text: `✅ Prompt *${nama}* berhasil dihapus.` };
}

// Kirim pesan promosi ke channel (T.channel, kalau diatur di tampilan.js) & ke SEMUA
// pengguna terdaftar. Dipakai otomatis tiap kali ada produk Prompt AI / SC Premium baru,
// dan juga buat perintah /promote manual.
const kirimChannel = (text) => {
  if (!T.channel) return;
  notify(T.channel, { text }).catch((e) => console.error('[channel] gagal kirim promosi:', e.message));
};
const broadcastSemua = (text) => {
  const ids = Object.keys(D.users);
  (async () => {
    for (const id of ids) {
      try { await notify(id, { text, buttons: [home] }); } catch {}
      await sleep(platform === 'wa' ? 3000 : 60);
    }
  })();
  return ids.length;
};
const promosikanProduk = (jenis, item) => {
  const text = `🆕 *Produk ${jenis} Baru!*\n\n📦 ${item.nama}\n💵 ${rp(item.harga)}\n📝 ${item.detail}\n\n_Cek di menu ${jenis === 'SC Premium' ? '📜 SC PREMIUM' : '🤖 PROMPT AI'}._`;
  kirimChannel(text);
  broadcastSemua(text);
};

const daftarkanSc = (nama, harga, detail, namaFile) => {
  D.custom = D.custom || { sc: [], prompt: [] };
  D.custom.sc = D.custom.sc || [];
  let item = D.custom.sc.find((x) => x.nama.toLowerCase() === nama.toLowerCase());
  const baru = !item;
  if (!item) {
    item = { id: 'SC' + now().toString(36).toUpperCase(), nama, harga, detail, stok: [] };
    D.custom.sc.push(item);
  }
  item.harga = harga;
  item.detail = detail;
  item.stok.push(namaFile);
  db.save();
  if (baru) promosikanProduk('SC Premium', item);
  return item;
};

// Dipanggil dari adapter (index.js/bot.js) saat owner kirim FILE .zip langsung ke chat
// dengan caption "/addsc Nama | Harga | Detail" (tanpa perlu upload manual ke folder dulu).
// `localPath` = path file yang sudah di-download adapter ke disk (misalnya hasil getFile
// Telegram), `namaAsli` = nama file asli dari Telegram (buat validasi ekstensi .zip).
const terimaDokumenSc = (uid, name, caption, localPath, namaAsli) => {
  user(uid, name);
  if (!isOwner(uid)) return { text: '⚠️ Upload SC Premium cuma bisa dilakukan owner.' };
  if (!/\.zip$/i.test(namaAsli || localPath || '')) return { text: '⚠️ File harus .zip.' };
  const raw = String(caption || '').replace(/^\/?addsc\s*/i, '');
  const parts = raw.split('|').map((s) => s.trim());
  if (parts.length < 3) return { text: `⚠️ Caption salah!\nGunakan: /addsc Nama SC | Harga | Detail Singkat\n(file .zip-nya lampirkan langsung, gak perlu nama file lagi)` };
  const [nama, hargaStr, detail] = parts;
  const harga = Number(hargaStr.replace(/\D/g, ''));
  if (!nama || !harga || !detail) return { text: '⚠️ Nama, Harga, dan Detail wajib diisi!' };
  const slug = nama.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'sc';
  let namaFile = slug + '.zip';
  let n = 1;
  while (fs.existsSync(path.join(scDir, namaFile))) namaFile = `${slug}-${++n}.zip`;
  try {
    fs.copyFileSync(localPath, path.join(scDir, namaFile));
  } catch (e) {
    return { text: `⚠️ Gagal nyimpen file: ${e.message}` };
  }
  const item = daftarkanSc(nama, harga, detail, namaFile);
  return { text: `✅ *SC Premium Berhasil Ditambahkan (auto-upload)!*\n\n📦 Nama: *${item.nama}*\n💵 Harga: *${rp(item.harga)}*\n📝 Detail: ${item.detail}\n📊 Total Stok: ${item.stok.length}\n🗂️ File: \`${namaFile}\`\n\n_Cek di menu 📜 SC PREMIUM._` };
};

if (cmd === 'addsc') {
  const raw = args.join(' ');
  const parts = raw.split('|').map(s => s.trim());

  if (parts.length < 4) {
    return { text: `⚠️ Format salah!\nGunakan: /addsc Nama SC | Harga | Detail Singkat | nama_file.zip\n\n_File .zip harus sudah kamu upload duluan ke folder:_\n\`${scDir}\`\n\nContoh:\n/addsc Script Auto Order | 25000 | Script Node.js untuk order otomatis, include panduan install | autoorder.zip` };
  }

  const [nama, hargaStr, detail, ...sisa] = parts;
  const namaFile = sisa.join(' | ').replace(/^\/+/, '');
  const harga = Number(hargaStr.replace(/\D/g, ''));
  if (!nama || !harga || !detail || !namaFile) return { text: `⚠️ Nama, Harga, Detail, dan Nama File wajib diisi!` };
  if (!/\.zip$/i.test(namaFile)) return { text: `⚠️ File harus berekstensi .zip. Contoh: autoorder.zip` };

  const fullPath = path.join(scDir, namaFile);
  if (!fullPath.startsWith(scDir) || !fs.existsSync(fullPath)) {
    return { text: `⚠️ File *${namaFile}* tidak ditemukan di folder:\n\`${scDir}\`\n\nUpload dulu file .zip-nya ke folder itu, baru jalankan ulang perintah /addsc.\n\n_Atau kirim langsung file .zip-nya ke chat ini dengan caption:_\n\`/addsc ${nama} | ${harga} | ${detail}\`` };
  }
  const item = daftarkanSc(nama, harga, detail, namaFile);
  return { text: `✅ *SC Premium Berhasil Ditambahkan!*\n\n📦 Nama: *${item.nama}*\n💵 Harga: *${rp(item.harga)}*\n📝 Detail: ${item.detail}\n📊 Total Stok: ${item.stok.length}\n\n_Cek di menu 📜 SC PREMIUM._` };
}
if (cmd === 'listsc') {
  const list = D.custom?.sc || [];
  if (!list.length) return { text: 'Belum ada SC Premium.' };
  const text = list.map((x, i) => `${i+1}. *${x.nama}* | ${rp(x.harga)} | Stok: ${x.stok?.length || 0}\n   _${x.detail || '-'}_`).join('\n');
  return { text: `📜 *Daftar SC Premium*\n\n${text}\n\n_Untuk hapus: /delsc Nama SC_` };
}
if (cmd === 'delsc') {
  const nama = args.join(' ');
  if (!nama) return { text: 'Format: /delsc Nama SC' };
  D.custom = D.custom || { sc: [] };
  D.custom.sc = D.custom.sc || [];
  const idx = D.custom.sc.findIndex(x => x.nama.toLowerCase() === nama.toLowerCase());
  if (idx === -1) return { text: 'SC Premium tidak ditemukan.' };
  D.custom.sc.splice(idx, 1);
  db.save();
  return { text: `✅ SC Premium *${nama}* berhasil dihapus.` };
}

  if (cmd === 'tpsukses' || cmd === 'tpgagal') {
    const o = D.topups[String(args[0] || '').toUpperCase()];
    if (!o) return { text: `Format: ${cmd} KODE` };
    const ok = tpFinish(o, cmd === 'tpsukses' ? 'success' : 'failed');
    return { text: ok ? `✅ ${o.id}: ${tpLabel(o)}` : `Pesanan ${o.id} sudah final: ${tpLabel(o)}` };
  }
  if (cmd === 'cekuser') {
    const u = cariUser(args.join(' ')).user;
    return { text: u ? `👤 ${u.name || '-'}\nID: \`${u.id}\`\nSaldo: ${rp(u.balance)}\nBelanja: ${rp(u.spent || 0)}\nGabung: ${new Date(u.joined).toLocaleDateString('id-ID')}` : 'Pengguna tidak ditemukan' };
  }
  if (cmd === 'maintenance') {
    const on = (args[0] || '').toLowerCase();
    if (!['on', 'off'].includes(on)) return { text: 'Format: maintenance on PESAN  /  maintenance off' };
    return { text: setMaint(uid, on === 'on', args.slice(1).join(' ')) };
  }
  if (cmd === 'backup') {
    const n = await backup([uid]);
    const sc = await backupScFiles([uid]);
    return { text: (n ? '💾 File backup dikirim.' : '⚠️ Backup data gagal dikirim, cek log.') + (sc ? `\n📦 ${sc} file SC Premium ikut dibackup.` : '\n_Folder sc_premium kosong, tidak ada yang dibackup._') };
  }
  if (cmd === 'promote') {
    const msg = args.join(' ').trim();
    if (!msg) return { text: `Format: /promote PESAN\n\n_Atau kirim file .txt dengan caption /promote, isi file jadi pesannya._\n\nDikirim ke channel${T.channel ? ' (' + T.channel + ')' : ' (belum diatur di tampilan.js)'} dan ke SEMUA pengguna.` };
    kirimChannel('📢 ' + msg);
    const n = broadcastSemua('📢 ' + msg);
    return { text: `📢 Promosi dikirim ke channel${T.channel ? '' : ' (dilewati, channel belum diatur)'} dan lagi diproses ke ${n} pengguna di latar belakang...` };
  }
  if (cmd === 'bc') {
    const msg = args.join(' ').trim();
    if (!msg) return { text: 'Format: bc PESAN' };
    const ids = Object.keys(D.users);
    (async () => {
      let ok = 0;
      for (const id of ids) {
        try { await notify(id, { text: '📢 ' + msg, buttons: [home] }); ok++; } catch {}
        await sleep(platform === 'wa' ? 3000 : 60);
      }
      notify(String(uid), { text: `📢 Broadcast selesai: ${ok}/${ids.length} terkirim.` }).catch(() => {});
    })();
    return { text: `📢 Broadcast dikirim ke ${ids.length} pengguna di latar belakang...` };
  }
  if (cmd === 'refund') {
    const o = D.orders[String(args[0] || '').trim()];
    if (!o) return { text: 'Format: refund ID_ORDER' };
    if (o.refunded) return { text: `Order ${o.id} sudah direfund sebelumnya.` };
    o.refunded = true;
    o.status = 'canceled';
    addBal(o.user, o.price);
    D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - o.price);
    db.save();
    notify(o.user, { text: `💰 Refund order ${o.id}\nSaldo ${rp(o.price)} sudah dikembalikan.\nSaldo sekarang: *${rp(D.users[o.user].balance)}*`, buttons: [home] }).catch(() => {});
    return { text: `✅ Refund ${o.id} berhasil.` };
  }
  return null;
};

// ---------- Router ----------
const onButton = async (uid, name, id) => {
  user(uid, name);
  const [k, a, b] = id.split(':');
  const wrap = (screen, alert) => ({ screen, alert });
  if (['cs', 'promo', 'bc', 'bckonfirm'].includes(sess(uid).mode) && k !== 'bcy') sess(uid, {});
  const ketik = String(sess(uid).mode || '');
  if ((/^(pm|vo|gh|ow)[si]$/.test(ketik) || ketik === 'gmi') && !k.startsWith(ketik.slice(0, 2))) sess(uid, {});
  if (['buy', 'nk', 'n2b', 'n3b'].includes(k) && !D.users[uid]?.setujuOrder) return wrap(kebijakanOrder(uid, id));
  if (['pm', 'csx', 'prompt', 'prompt_d', 'prompt_buy', 'sc', 'sc_d', 'sc_buy', 'jasa', 'jasa_d', 'jasa_buy', 'stars', 'stars_d',  'ptrp', 'pmg', 'pmv', 'pmq', 'pmb', 'vo', 'vog', 'vov', 'voq', 'vob', 'gh', 'ghg', 'ghv', 'ghq', 'ghr', 'ghb', 'gm', 'gmq', 'gmb', 'buy', 's', 'c', 'v', 'b', 'tg', 'tp', 'tb', 'fb', 'ba', 'n2', 'n2b', 'n3', 'n3b', 'nk', 'nka', 'nkc', 'nkb', 'nkbantuan', 'nktut1', 'nktut2', 'nklapor', 'sp', 'spc', 'spb', 'ow', 'owg', 'owb', 'sm', 'ptr', 'ptrv', 'ptrb', 'yto', 'ytov', 'ytob'].includes(k) && !fitur.sudahSetuju(uid)) return wrap(fitur.kebijakan(uid));
  const extra = await fitur.tombol(uid, k, a);
  if (extra) return extra;
  for (const p of produkDigital) {
    const ap = await p.tombol(uid, k, a);
    if (ap) return wrap(ap);
  }
  const gm = await gmail.tombol(uid, k, a);
  if (gm) return wrap(gm);
  const r2 = await ruang.tombol(uid, k, a);
  if (r2) return wrap(r2);
  const r3 = await siotp.tombol(uid, k, a);
  if (r3) return wrap(r3);
  const nk = await siap.tombol(uid, k, a);
  if (nk) return wrap(nk);
  const sp = await shopee.tombol(uid, k, a);
  if (sp) return wrap(sp);
  const ow = await otpwa.tombol(uid, k, a);
  if (ow) return wrap(ow);
  const sm = await sosmed.tombol(uid, id);
  if (sm) return wrap(sm);
  switch (k) {
    case 'm': sess(uid, {}); return wrap(menu(uid, false, Number(a) || 0));
    case 'help': return wrap(help());
    case 'cid': return wrap(myId(uid));
    case 'ordok': {
      user(uid, name);
      D.users[uid].setujuOrder = true;
      D.users[uid].setujuOrderAt = now();
      db.save();
      return onButton(uid, name, [a, b].filter((v) => v !== undefined).join(':'));
    }
    case 'buy': sess(uid, {}); return wrap(serverList());
    case 's': return wrap(await countries(uid, a, Number(b) || 0));
    case 'cq': return wrap(await countries(uid, a, Number(b) || 0, sess(uid).q || ''));
    case 'c': return wrap(await loadServices(uid, a, id.split(':').slice(2).join(':')));
    case 'vp': return wrap(services(uid, Number(a) || 0, sess(uid).q || ''));
    case 'va': return wrap(services(uid, 0, ''));
    case 'q': { const st = sess(uid); if (st.mode !== 'svc') throw new Error('Sesi habis, pilih ulang server'); return wrap(null, 'Ketik nama layanan yang dicari, contoh: whatsapp'); }
    case 'v': return wrap(detail(uid, Number(a)));
    case 'b': return wrap(await buy(uid, Number(a)));
    case 'o': return wrap(orderScreen(myOrder(uid, id.slice(2))));
    case 'k': return check(uid, id.slice(2));
    case 'x': return cancel(uid, id.slice(2));
    case 'r': return resend(uid, id.slice(2));
    case 'w': return reqCode(uid, id.slice(2));
    case 'act': return wrap(active(uid));
    case 'bal': return wrap(balance(uid));
    case 'dep': return wrap(depMenu(uid));
    case 'nkbantuan': return wrap(nkBantuanMenu());
    case 'nktut1': return wrap(tutWaMerah());
    case 'nktut2': return wrap(tutOtpDelay());
    case 'nklapor': sess(uid, { mode: 'addsender' }); return wrap({ text: `🚨 *Lapor Nomor Merah*\n\nKetik nomor yang bermasalah (format: 62xxxxxxxxxx), boleh ditambah keterangan setelahnya, contoh:\n\`6281234567890 WhatsApp tidak bisa daftar\`\n\nAtau ketik langsung: \`/addsender 6281234567890 keterangan\``, buttons: [[B('⬅️ Batal', 'nkbantuan'), ...home]] });
    case 'redfix':
    case 'redbatal': {
      if (!isOwner(uid)) throw new Error('Menu khusus pemilik');
      const rep = (D.meta.laporMerah || []).find((x) => x.kode === a);
      if (!rep) throw new Error('Laporan tidak ditemukan (mungkin sudah lama/terhapus).');
      if (rep.status) return wrap({ text: `⚠️ Laporan \`${a}\` sudah diproses sebelumnya.\nStatus: *${rep.status}*`, buttons: [home] });

      if (k === 'redfix') {
        rep.status = 'fixed';
        rep.fixedBy = uid;
        rep.fixedAt = now();
        db.save();
        notify(String(rep.uid), {
          text: `✅ *Update Laporan Nomor Merah*\n\n📱 Nomor: \`${rep.nomor}\`\n🧾 Kode: \`${rep.kode}\`\n\nNomor kamu sudah diperbaiki/diproses oleh admin. Silakan coba order/pakai lagi sekarang.`,
          buttons: [home],
        }).catch(() => {});
        return wrap({ text: `✅ Laporan \`${a}\` ditandai *Fixed*. User sudah diberi tahu.`, buttons: [home] });
      } else {
        rep.status = 'batal';
        rep.batalBy = uid;
        rep.batalAt = now();
        db.save();
        notify(String(rep.uid), {
          text: `❌ *Update Laporan Nomor Merah*\n\n📱 Nomor: \`${rep.nomor}\`\n🧾 Kode: \`${rep.kode}\`\n\nLaporan kamu dibatalkan oleh admin. Kalau masih bermasalah, silakan lapor ulang atau hubungi admin langsung.`,
          buttons: [home],
        }).catch(() => {});
        return wrap({ text: `❌ Laporan \`${a}\` ditandai *Batal*. User sudah diberi tahu.`, buttons: [home] });
      }
    }
    case 'd': return wrap(await deposit(uid, Number(a)));
    case 'dc': return depCheck(uid, id.slice(3));
    case 'own': return wrap(await ownPanel(uid));
    case 'mt': setMaint(uid, a === 'on', ''); return wrap(await ownPanel(uid), a === 'on' ? 'Maintenance aktif' : 'Order dibuka');
    case 'bk': {
      if (!isOwner(uid)) throw new Error('Menu khusus pemilik');
      const ok = await backup([uid]);
      await backupScFiles([uid]);
      return wrap(null, ok ? 'File backup dikirim' : 'Backup gagal');
    }
    case 'tg': return wrap(await tpGameList(uid, Number(a) || 0, sess(uid).mode === 'tgames' ? sess(uid).q : ''));
    case 'tga': return wrap(await tpGameList(uid, 0, ''));
    case 'tp': return wrap(await tpOpen(uid, Number(a)));
    case 'tl': return wrap(tpProductList(uid, Number(a) || 0));
    case 'tla': return wrap(tpProductList(uid, 0, ''));
    case 'tv': return wrap(tpAsk(uid, Number(a)));
    case 'tb': return wrap(await tpBuy(uid, a));
    case 'to': return tpCheck(uid, a);
    case 'th': return wrap(tpHistory(uid));
    case 'fav': return wrap(favList(uid));
    case 'fv': return favAdd(uid, Number(a));
    case 'fb': return wrap(await favOpen(uid, Number(a)));
    case 'fd': return favDel(uid, Number(a));
    case 'ba': return wrap(await buyAgain(uid, id.slice(3)));

// ==== PANEL PTERODACTYL (multi-panel) ====
case 'ptr': {
  if (!F.pterodactyl?.aktif) return wrap(null, 'Produk belum aktif');
  const panels = F.pterodactyl.panels || [];
  if (!panels.length) return wrap(null, 'Belum ada panel dikonfigurasi');
  const rows = panels.map((pn) => [B('🖥️ ' + pn.nama + ' — ' + (pn.domain || '-'), 'ptrp:' + pn.id)]);
  rows.push(home);
  return wrap({ text: `🖥️ *Panel Pterodactyl*\n\nPilih panel:`, buttons: rows });
}

// ==== JASA YATOSHI ====
case 'jasa': {
  const list = F.jasa || [];
  if (!list.length) return wrap({ text: `Belum ada Jasa yang tersedia.`, buttons: [[B('⬅️ Kembali', 'm:1'), ...home]] });
  const rows = list.map((x) => {
    const label = x.harga ? `🛠️ ${x.nama} - ${rp(x.harga)}` : `🛠️ ${x.nama}`;
    return [B(label, 'jasa_d:' + x.id)];
  });
  rows.push([B('⬅️ Kembali', 'm:1'), ...home]);
  return wrap({ text: `*🛠️ Jasa Yatoshi*\n\nSilakan pilih jasa yang dibutuhkan:`, buttons: rows });
}
case 'jasa_d': {
  const item = (F.jasa || []).find(x => x.id === a);
  if (!item) throw new Error('Jasa tidak ditemukan');

  if (item.harga) {
    return wrap({
      text: `*🛠️ ${item.nama}*\n\n💵 Harga: *${rp(item.harga)}*\n\nSaldo Anda: ${rp(D.users[uid].balance)}`,
      buttons: [[B('✅ Beli Jasa ' + rp(item.harga), 'jasa_buy:' + item.id, 'success')], [B('⬅️ Kembali', 'jasa'), ...home]]
    });
  } else {
    return wrap({
      text: `*🛠️ ${item.nama}*\n\nSilakan chat owner untuk membahas lebih lanjut.\n\n👤 Owner: @yatoshiReall\n🤖 Bot own: @limitdontol_bot`,
      buttons: [
        [{ label: '💬 Chat Owner', url: 'https://t.me/yatoshiReall', style: 'success' }],
        [B('⬅️ Kembali', 'jasa'), ...home]
      ]
    });
  }
}
case 'jasa_buy': {
  const item = (F.jasa || []).find(x => x.id === a);
  if (!item || !item.harga) throw new Error('Jasa tidak valid');
  
  if (D.users[uid].balance < item.harga) {
    return wrap({ text: `⚠️ Saldo tidak cukup.\nHarga: ${rp(item.harga)}\nSaldo: ${rp(D.users[uid].balance)}`, buttons: [[B('💳 Deposit', 'dep'), ...home]] });
  }

  // Proses potong saldo
  addBal(uid, -item.harga);
  D.users[uid].spent = (D.users[uid].spent || 0) + item.harga;
  
  // Buat Kode TRX Unik
  const kodeTrx = 'JSA-' + now().toString(36).toUpperCase();
  const waktu = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' });
  db.save();

  // 1. Kirim BUKTI TRANSAKSI (Struk) ke Owner
  alertOwners(`🧾 *BUKTI TRANSAKSI JASA*\n\n👤 Pembeli: ${D.users[uid].name || uid}\n🆔 ID User: \`${uid}\`\n📦 Jasa: *${item.nama}*\n💵 Harga: *${rp(item.harga)}*\n🧾 Kode TRX: \`${kodeTrx}\`\n🕒 Waktu: ${waktu} WIB\n\n_Silakan hubungi pembeli untuk proses lebih lanjut._`);
  
  // 2. Pesan Sukses ke User + Tombol Langsung
  return wrap({
    text: `✅ *Pembelian Jasa Berhasil!*\n\n📦 Jasa: *${item.nama}*\n💵 Harga: ${rp(item.harga)}\n🧾 Kode TRX: \`${kodeTrx}\`\n\n📢 *Transaksi sudah berhasil silahkan hubungi owner untuk proses lebih lanjut*\n\n👤 Owner: @yatoshiReall\n🤖 Bot own: @limitdontol_bot\n\nSaldo sekarang: *${rp(D.users[uid].balance)}*`,
    buttons: [
      [
        { label: '👤 Chat Owner', url: 'https://t.me/yatoshiReall', style: 'success' }, 
        { label: '🤖 Chat Bot Limit', url: 'https://t.me/limitdontol_bot', style: 'primary' }
      ],
      ...home
    ]
  });
}


// ==== TELEGRAM STARS ====
case 'stars': {
  const list = F.stars || [];
  if (!list.length) return wrap({ text: `Belum ada paket Stars yang tersedia.`, buttons: [[B('⬅️ Kembali', 'm:1'), ...home]] });
  const rows = list.map((x) => [B('⭐ ' + x.nama, 'stars_d:' + x.id)]);
  rows.push([B('⬅️ Kembali', 'm:1'), ...home]);
  return wrap({ text: `*⭐ Telegram Stars / Gift*\n\nSilakan pilih paket:`, buttons: rows });
}
case 'stars_d': {
  const item = (F.stars || []).find(x => x.id === a);
  if (!item) throw new Error('Paket tidak ditemukan');

  // Semua paket Stars diarahkan ke Owner (tanpa harga)
  return wrap({
    text: `*⭐ ${item.nama}*\n\nSilakan chat owner untuk membahas lebih lanjut.\n\n👤 Owner: @yatoshiReall\n🤖 Bot own: @limitdontol_bot`,
    buttons: [
      [{ label: '💬 Chat Owner', url: 'https://t.me/yatoshiReall', style: 'success' }],
      [B('⬅️ Kembali', 'stars'), ...home]
    ]
  });
}

// ==== PROMPT AI ====
case 'prompt': {
  const list = D.custom?.prompt || [];
  if (!list.length) return wrap({ text: `Belum ada Prompt AI yang tersedia.`, buttons: [[B('⬅️ Kembali', 'm:1'), ...home]] });
  const rows = list.filter(x => x.stok && x.stok.length > 0).map((x) => [B('🤖 ' + x.nama + ' - ' + rp(x.harga), 'prompt_d:' + x.id)]);
  if (!rows.length) return wrap({ text: `Stok Prompt AI sedang kosong.`, buttons: [[B('⬅️ Kembali', 'm:1'), ...home]] });
  rows.push([B('⬅️ Kembali', 'm:1'), ...home]);
  return wrap({ text: `*🤖 Prompt AI*\n\nSilakan pilih prompt yang tersedia:`, buttons: rows });
}
case 'prompt_d': {
  const item = (D.custom?.prompt || []).find(x => x.id === a);
  if (!item) throw new Error('Item tidak ditemukan');
  return wrap({
    text: `*🤖 ${item.nama}*\n\n📝 *Detail:* ${item.detail || '-'}\n\n💵 Harga: *${rp(item.harga)}*\n📊 Stok: ${item.stok.length}\n\nSaldo Anda: ${rp(D.users[uid].balance)}`,
    buttons: [[B('✅ Beli Prompt ' + rp(item.harga), 'prompt_buy:' + item.id, 'success')], [B('⬅️ Kembali', 'prompt'), ...home]]
  });
}
case 'prompt_buy': {
  const item = (D.custom?.prompt || []).find(x => x.id === a);
  if (!item) throw new Error('Item tidak ditemukan');
  if (!item.stok || !item.stok.length) return wrap({ text: `⚠️ Stok habis.`, buttons: [[B('⬅️ Kembali', 'prompt'), ...home]] });

  if (D.users[uid].balance < item.harga) {
    return wrap({ text: `⚠️ Saldo tidak cukup.\nHarga: ${rp(item.harga)}\nSaldo: ${rp(D.users[uid].balance)}`, buttons: [[B('💳 Deposit', 'dep'), ...home]] });
  }

  addBal(uid, -item.harga);
  D.users[uid].spent = (D.users[uid].spent || 0) + item.harga;

  const isiPrompt = item.stok.shift();
  db.save();

  alertOwners(`🛒 *PEMBELIAN PROMPT AI*\n\n👤 User: ${D.users[uid].name || uid}\n🆔 ID: \`${uid}\`\n📦 Produk: *${item.nama}*\n💵 Harga: *${rp(item.harga)}*\n\n_Sisa Stok: ${item.stok.length}_`);

  return wrap({
    text: `✅ *Pembelian Prompt Berhasil!*\n\n📦 Produk: *${item.nama}*\n📝 Detail: ${item.detail || '-'}\n💵 Harga: ${rp(item.harga)}\n\n📝 *Isi Prompt Anda:*\n\`${isiPrompt}\`\n\n_Silakan copy prompt di atas. Bukti pembelian sudah dikirim ke Owner._\n\nSaldo sekarang: *${rp(D.users[uid].balance)}*`,
    buttons: [home]
  });
}

// ==== SC PREMIUM ====
case 'sc': {
  const list = D.custom?.sc || [];
  if (!list.length) return wrap({ text: `Belum ada SC Premium yang tersedia.`, buttons: [[B('⬅️ Kembali', 'm:1'), ...home]] });
  const rows = list.filter(x => x.stok && x.stok.length > 0).map((x) => [B('📜 ' + x.nama + ' - ' + rp(x.harga), 'sc_d:' + x.id)]);
  if (!rows.length) return wrap({ text: `Stok SC Premium sedang kosong.`, buttons: [[B('⬅️ Kembali', 'm:1'), ...home]] });
  rows.push([B('⬅️ Kembali', 'm:1'), ...home]);
  return wrap({
    text: `*📜 SC Premium*\n\nSilakan pilih script yang tersedia:`,
    buttons: rows,
    rich: `<h3>📜 SC PREMIUM</h3>`
      + `<p>Source code / script siap pakai, dikirim langsung sebagai file <b>.zip</b>.</p>`
      + checklist(['File dikirim otomatis dalam bentuk .zip (bukan link)', 'Saldo baru terpotong kalau file berhasil terkirim', 'Transaksi tercatat & dilaporkan ke owner'])
      + `<blockquote>Pilih salah satu paket di tombol bawah untuk lihat detail & harga. 👇</blockquote>`,
  });
}
case 'sc_d': {
  const item = (D.custom?.sc || []).find(x => x.id === a);
  if (!item) throw new Error('Item tidak ditemukan');
  return wrap({
    text: `*📜 ${item.nama}*\n\n📝 *Detail:* ${item.detail || '-'}\n\n💵 Harga: *${rp(item.harga)}*\n📊 Stok: ${item.stok.length}\n\nSaldo Anda: ${rp(D.users[uid].balance)}`,
    buttons: [[B('✅ Beli SC ' + rp(item.harga), 'sc_buy:' + item.id, 'success')], [B('⬅️ Kembali', 'sc'), ...home]],
    rich: `<h3>📜 ${h(item.nama)}</h3>`
      + tabel([['💵 Harga', `<b>${rp(item.harga)}</b>`], ['📊 Stok', String(item.stok.length)], ['👛 Saldo Anda', rp(D.users[uid].balance)]])
      + `<p>📝 ${h(item.detail || '-')}</p>`
      + checklist(['Dikirim otomatis sebagai file .zip ke chat ini', 'Gagal kirim = saldo otomatis dikembalikan'])
      + `<blockquote>Tekan tombol Beli di bawah untuk checkout otomatis. 👇</blockquote>`,
  });
}
case 'sc_buy': {
  const item = (D.custom?.sc || []).find(x => x.id === a);
  if (!item) throw new Error('Item tidak ditemukan');
  if (!item.stok || !item.stok.length) return wrap({ text: `⚠️ Stok habis.`, buttons: [[B('⬅️ Kembali', 'sc'), ...home]] });

  if (D.users[uid].balance < item.harga) {
    return wrap({ text: `⚠️ Saldo tidak cukup.\nHarga: ${rp(item.harga)}\nSaldo: ${rp(D.users[uid].balance)}`, buttons: [[B('💳 Deposit', 'dep'), ...home]] });
  }

  const namaFile = item.stok[0];
  const fullPath = path.join(scDir, namaFile);
  if (!fs.existsSync(fullPath)) {
    alertOwners(`⚠️ File SC Premium *${item.nama}* (\`${namaFile}\`) hilang dari folder sc_premium. Order dibatalkan, saldo tidak terpotong.`);
    return wrap({ text: `⚠️ File sedang bermasalah di server, saldo Anda tidak terpotong. Silakan coba lagi nanti atau hubungi admin.`, buttons: [[B('⬅️ Kembali', 'sc'), ...home]] });
  }

  addBal(uid, -item.harga);
  D.users[uid].spent = (D.users[uid].spent || 0) + item.harga;
  item.stok.shift();
  db.save();

  try {
    await sendFile(uid, fullPath, namaFile, `📜 ${item.nama}\n${item.detail || ''}`);
  } catch (e) {
    addBal(uid, item.harga);
    D.users[uid].spent = Math.max(0, (D.users[uid].spent || 0) - item.harga);
    item.stok.unshift(namaFile);
    db.save();
    alertOwners(`⚠️ Gagal kirim file SC Premium *${item.nama}* ke ${uid}: ${e.message}. Saldo sudah dikembalikan.`);
    return wrap({ text: `⚠️ Gagal mengirim file, saldo Anda sudah dikembalikan. Silakan coba lagi atau hubungi admin.\nError: ${clean(e.message)}`, buttons: [[B('⬅️ Kembali', 'sc'), ...home]] });
  }

  alertOwners(`🛒 *PEMBELIAN SC PREMIUM*\n\n👤 User: ${D.users[uid].name || uid}\n🆔 ID: \`${uid}\`\n📦 Produk: *${item.nama}*\n💵 Harga: *${rp(item.harga)}*\n\n_Sisa Stok: ${item.stok.length}_`);

  return wrap({
    text: `✅ *Pembelian SC Premium Berhasil!*\n\n📦 Produk: *${item.nama}*\n📝 Detail: ${item.detail || '-'}\n💵 Harga: ${rp(item.harga)}\n\n📦 _File .zip sudah dikirim terpisah di chat ini._\n\nSaldo sekarang: *${rp(D.users[uid].balance)}*`,
    buttons: [home]
  });
}

case 'ptrp': {
  const pn = (F.pterodactyl?.panels || []).find((x) => x.id === a);
  if (!pn) throw new Error('Panel tidak ditemukan');
  const rows = [];
  const pk = pn.paket || [];
  for (let i = 0; i < pk.length; i += 2) rows.push(pk.slice(i, i + 2).map((p) => B('🖥️ ' + p.nama, 'ptrv:' + pn.id + ':' + p.id)));
  rows.push([B('⬅️ Panel', 'ptr'), ...home]);
  return wrap({
    text: `🖥️ *${pn.nama}*\n🌐 Domain: ${pn.domain || '-'}\n\nPilih paket:\n_Spek & benefit tampil di detail._`,
    buttons: rows,
  });
}
case 'ptrv': {
  const pn = (F.pterodactyl?.panels || []).find((x) => x.id === a);
  const p = pn?.paket?.find((x) => x.id === b);
  if (!pn || !p) throw new Error('Paket tidak ditemukan');
  return wrap({
    text: `🖥️ *${p.nama}* (${pn.nama})\n🌐 Domain: ${pn.domain || '-'}\n\n💵 Harga: *${rp(p.harga)}*\n\n_Spek & benefit ada di tombol di bawah._\nSaldo Anda: ${rp(D.users[uid].balance)}`,
    buttons: [
      [B('✅ Beli ' + rp(p.harga), 'ptrb:' + pn.id + ':' + p.id)],
      [B('📋 Spesifikasi VPS', 'ptrs:' + pn.id + ':' + p.id, 'primary'), B('🎁 Benefit', 'ptrf:' + pn.id + ':' + p.id, 'success')],
      [B('⬅️ Kembali', 'ptrp:' + pn.id), ...home],
    ],
  });
}
case 'ptrs': {
  const pn = (F.pterodactyl?.panels || []).find((x) => x.id === a);
  const p = pn?.paket?.find((x) => x.id === b);
  if (!pn || !p) throw new Error('Paket tidak ditemukan');
  return wrap({
    text: `📋 *Spesifikasi VPS*\n*${p.nama}* (${pn.nama})\n🌐 Domain: ${pn.domain || '-'}\n\n${spekTxt(getSpek('pterodactyl', p.id))}\n\n💵 Harga: *${rp(p.harga)}*`,
    buttons: [[B('✅ Beli ' + rp(p.harga), 'ptrb:' + pn.id + ':' + p.id)], [B('⬅️ Kembali', 'ptrv:' + pn.id + ':' + p.id), ...home]],
  });
}
case 'ptrf': {
  const pn = (F.pterodactyl?.panels || []).find((x) => x.id === a);
  const p = pn?.paket?.find((x) => x.id === b);
  if (!pn || !p) throw new Error('Paket tidak ditemukan');
  return wrap({
    text: `🎁 *Benefit — ${p.nama}* (${pn.nama})\n🌐 Domain: ${pn.domain || '-'}\n\n${benefitTxt(getBenefit('pterodactyl', p.id))}\n\n💵 Harga: *${rp(p.harga)}*`,
    buttons: [[B('✅ Beli ' + rp(p.harga), 'ptrb:' + pn.id + ':' + p.id)], [B('⬅️ Kembali', 'ptrv:' + pn.id + ':' + p.id), ...home]],
  });
}
case 'ptrb': {
  if (!F.pterodactyl?.aktif) throw new Error('Produk belum aktif');
  const p = F.pterodactyl.paket.find((x) => x.id === a);
  if (!p) throw new Error('Paket tidak ditemukan');
  
  if (D.users[uid].balance < p.harga) {
    return wrap({ text: `⚠️ Saldo tidak cukup.\nHarga: ${rp(p.harga)}\nSaldo: ${rp(D.users[uid].balance)}`, buttons: [[B('💳 Deposit', 'dep'), ...home]] });
  }

  addBal(uid, -p.harga);
  D.users[uid].spent = (D.users[uid].spent || 0) + p.harga;
  db.save();

  // 1. JIKA ADP / OWNER -> CUMA KIRIM LINK GROUP
  if (p.id === 'adp' || p.id === 'owner') {
    const kode = 'PTR-' + now().toString(36).toUpperCase();
    notifOwnerBeli(uid, 'PEMBELIAN ' + p.nama.toUpperCase(), p.nama, p.harga, kode, F.pterodactyl.linkGroup, F.pterodactyl.domain);
    return wrap(kirimLink(uid, p.nama, p.harga, F.pterodactyl.linkGroup, getBenefit('pterodactyl', p.id), F.pterodactyl.domain));
  }

  // 2. JIKA 1GB - 10GB -> SISTEM OTOMATIS BIKIN SERVER
  try {
    const email = `user${uid}@${S.botName.replace(/\W/g, '').toLowerCase()}.com`;
    const username = `user${uid}`;
    const password = Math.random().toString(36).slice(-8);
    
    // A. Buat User
    const uRes = await pteroApi('users', 'POST', {
      email: email,
      username: username,
      first_name: clean(D.users[uid].name || 'User').slice(0, 20),
      last_name: String(uid).slice(-5),
      password: password
    });
    const pteroUser = uRes.attributes;

    // B. Buat Server
    await pteroApi('servers', 'POST', {
      name: `${p.nama} - ${username}`,
      user: pteroUser.id,
      egg: F.pterodactyl.eggId,
      docker_image: F.pterodactyl.dockerImage,
      startup: F.pterodactyl.startup,
      environment: F.pterodactyl.environment || {},
      limits: { memory: p.ram, swap: 0, disk: p.disk, io: 500, cpu: p.cpu },
      feature_limits: { databases: 5, backups: 5, allocations: 1 },
      deploy: { locations: [F.pterodactyl.locationId], dedicated_ip: false, port_range: [] },
      start_on_completion: true
    });

    // C. Sukses! Kirim Akun
    const kode = 'PTR-' + now().toString(36).toUpperCase();
    notifOwnerBeli(uid, 'PEMBELIAN PANEL OTOMATIS', `${p.nama} (${username})`, p.harga, kode, '-', F.pterodactyl.domain);
    
    return wrap({
      text: `✅ *Pembelian Berhasil!*\n\n📦 Paket: *${p.nama}*\n🌐 Domain Panel: ${F.pterodactyl.domain}\n\n🔑 *Akun Panel Anda:*\n👤 Username: \`${username}\`\n🔒 Password: \`${password}\`\n\n_Silakan login di ${F.pterodactyl.domain} untuk mengakses server Anda._\n\nSaldo sekarang: *${rp(D.users[uid].balance)}*`,
      buttons: [[{ label: '🌐 Buka Panel', url: F.pterodactyl.domain, style: 'success' }, ...home]],
    });

  } catch (e) {
    // GAGAL BIKIN SERVER -> REFUND SALDO
    addBal(uid, p.harga);
    D.users[uid].spent = Math.max(0, (D.users[uid].spent || 0) - p.harga);
    db.save();
    alertOwners(`⚠️ Gagal buat server otomatis (${p.nama}) untuk ${uid}:\n${e.message}`);
    return wrap({ text: `⚠️ *Gagal membuat server otomatis.*\nError: ${e.message}\n\n_Saldo Anda telah dikembalikan._`, buttons: [home] });
  }
}


    // ==== PRODUK YATOSHI ====
    case 'yto': {
      if (!F.yatoshi?.aktif) return wrap(null, 'Produk belum aktif');
      const rows = (F.yatoshi.produk || []).map((p) => [B('📦 ' + p.nama, 'ytov:' + p.id)]);
      rows.push(home);
      return wrap({ text: `📦 *Produk Yatoshi*\n\nPilih produk:`, buttons: rows });
    }
    case 'ytov': {
      const p = F.yatoshi?.produk?.find((x) => x.id === a);
      if (!p) throw new Error('Produk tidak ditemukan');
      const rows = (p.paket || []).map((pk) => [B('📦 ' + pk.nama + ' · ' + rp(pk.harga), 'ytop:' + p.id + ':' + pk.id)]);
      rows.push([B('⬅️ Produk', 'yto'), ...home]);
      return wrap({ text: `📦 *${p.nama}*\n\nPilih paket:`, buttons: rows });
    }
    case 'ytop': {
      const p = F.yatoshi?.produk?.find((x) => x.id === a);
      const pk = p?.paket?.find((x) => x.id === b);
      if (!p || !pk) throw new Error('Paket tidak ditemukan');
      return wrap({
        text: `📦 *${pk.nama}* (${p.nama})\n\n💵 Harga: *${rp(pk.harga)}*\n\n_Spek & benefit ada di tombol di bawah._\nSaldo Anda: ${rp(D.users[uid].balance)}`,
        buttons: [
          [B('✅ Beli ' + rp(pk.harga), 'ytob:' + p.id + ':' + pk.id)],
          [B('📋 Spesifikasi', 'ytos:' + p.id + ':' + pk.id, 'primary'), B('🎁 Benefit', 'ytof:' + p.id + ':' + pk.id, 'success')],
          [B('⬅️ Kembali', 'ytov:' + p.id), ...home],
        ],
      });
    }
    case 'ytos': {
      const p = F.yatoshi?.produk?.find((x) => x.id === a);
      const pk = p?.paket?.find((x) => x.id === b);
      if (!p || !pk) throw new Error('Paket tidak ditemukan');
      return wrap({
        text: `📋 *Spesifikasi*\n*${pk.nama}* (${p.nama})\n\n${spekTxt(getSpek('yatoshi', p.id, pk.id))}\n\n💵 Harga: *${rp(pk.harga)}*`,
        buttons: [[B('✅ Beli ' + rp(pk.harga), 'ytob:' + p.id + ':' + pk.id)], [B('⬅️ Kembali', 'ytop:' + p.id + ':' + pk.id), ...home]],
      });
    }
    case 'ytof': {
      const p = F.yatoshi?.produk?.find((x) => x.id === a);
      const pk = p?.paket?.find((x) => x.id === b);
      if (!p || !pk) throw new Error('Paket tidak ditemukan');
      return wrap({
        text: `🎁 *Benefit — ${pk.nama}* (${p.nama})\n\n${benefitTxt(getBenefit('yatoshi', p.id, pk.id))}\n\n💵 Harga: *${rp(pk.harga)}*`,
        buttons: [[B('✅ Beli ' + rp(pk.harga), 'ytob:' + p.id + ':' + pk.id)], [B('⬅️ Kembali', 'ytop:' + p.id + ':' + pk.id), ...home]],
      });
    }
    case 'ytob': {
      if (!F.yatoshi?.aktif) throw new Error('Produk belum aktif');
      const p = F.yatoshi.produk.find((x) => x.id === a);
      const pk = p?.paket?.find((x) => x.id === b);
      if (!p || !pk) throw new Error('Paket tidak ditemukan');
      if (D.users[uid].balance < pk.harga) {
        return wrap({ text: `⚠️ Saldo tidak cukup.\nHarga: ${rp(pk.harga)}\nSaldo: ${rp(D.users[uid].balance)}`, buttons: [[B('💳 Deposit', 'dep'), ...home]] });
      }
      addBal(uid, -pk.harga);
      D.users[uid].spent = (D.users[uid].spent || 0) + pk.harga;
      const kode = 'YTS' + now().toString(36).toUpperCase();
      db.save();
      const label = `${pk.nama} (${p.nama})`;
      notifOwnerBeli(uid, 'PEMBELIAN PRODUK YATOSHI', label, pk.harga, kode, p.linkGroup);
      return wrap(kirimLink(uid, label, pk.harga, p.linkGroup, getBenefit('yatoshi', p.id, pk.id)));
    }

    // ==== VIP & MURID ====
    case 'csx': {
      if (!F.csx?.aktif) return wrap(null, 'Produk belum aktif');
      const rows = (F.csx.produk || []).map((p) => [B('🛍️ ' + p.nama, 'csxv:' + p.id)]);
      rows.push(home);
      return wrap({ text: `🛍️ *VIP & Murid*\n\nPilih paket:`, buttons: rows });
    }
    case 'csxv': {
      const p = F.csx?.produk?.find((x) => x.id === a);
      if (!p) throw new Error('Paket tidak ditemukan');
      return wrap({
        text: `🛍️ *${p.nama}*\n\n💵 Harga: *${rp(p.harga)}*\n\n_Spek & benefit ada di tombol di bawah._\nSaldo Anda: ${rp(D.users[uid].balance)}`,
        buttons: [
          [B('✅ Beli ' + rp(p.harga), 'csxb:' + p.id)],
          [B('📋 Spesifikasi', 'csxs:' + p.id, 'primary'), B('🎁 Benefit', 'csxf:' + p.id, 'success')],
          [B('⬅️ Kembali', 'csx'), ...home],
        ],
      });
    }
    case 'csxs': {
      const p = F.csx?.produk?.find((x) => x.id === a);
      if (!p) throw new Error('Paket tidak ditemukan');
      return wrap({
        text: `📋 *Spesifikasi*\n*${p.nama}*\n\n${spekTxt(getSpek('csx', p.id))}\n\n💵 Harga: *${rp(p.harga)}*`,
        buttons: [[B('✅ Beli ' + rp(p.harga), 'csxb:' + p.id)], [B('⬅️ Kembali', 'csxv:' + p.id), ...home]],
      });
    }
    case 'csxf': {
      const p = F.csx?.produk?.find((x) => x.id === a);
      if (!p) throw new Error('Paket tidak ditemukan');
      return wrap({
        text: `🎁 *Benefit — ${p.nama}*\n\n${benefitTxt(getBenefit('csx', p.id))}\n\n💵 Harga: *${rp(p.harga)}*`,
        buttons: [[B('✅ Beli ' + rp(p.harga), 'csxb:' + p.id)], [B('⬅️ Kembali', 'csxv:' + p.id), ...home]],
      });
    }
    case 'csxb': {
      if (!F.csx?.aktif) throw new Error('Produk belum aktif');
      const p = F.csx.produk.find((x) => x.id === a);
      if (!p) throw new Error('Paket tidak ditemukan');
      if (D.users[uid].balance < p.harga) {
        return wrap({ text: `⚠️ Saldo tidak cukup.\nHarga: ${rp(p.harga)}\nSaldo: ${rp(D.users[uid].balance)}`, buttons: [[B('💳 Deposit', 'dep'), ...home]] });
      }
      addBal(uid, -p.harga);
      D.users[uid].spent = (D.users[uid].spent || 0) + p.harga;
      const kode = 'CSX' + now().toString(36).toUpperCase();
      db.save();
      notifOwnerBeli(uid, 'PEMBELIAN VIP & MURID', p.nama, p.harga, kode, p.linkGroup);
      return wrap(kirimLink(uid, p.nama, p.harga, p.linkGroup, getBenefit('csx', p.id)));
    }

case 'lb': {
  const list = Object.values(D.users).filter((u) => Number(u.balance) > 0).sort((x, y) => Number(y.balance) - Number(x.balance));
  const top = list.slice(0, 10);
  const bot = list.length > 10 ? list.slice(-5) : [];
  const fmt = (u, i) => `${i + 1}. ${sensor(clean(u.name) || u.username || 'User')} — ${rp(u.balance)}`;
  const topText = top.map(fmt).join('\n') || '-';
  const botText = bot.length ? bot.map((u, i) => fmt(u, list.length - bot.length + i)).join('\n') : '-';
  
  return wrap({
    text: `🏆 *Leaderboard Saldo*\n\n💰 *Top 10 Tertinggi:*\n${topText}${bot.length ? `\n\n📉 *5 Terendah:*\n${botText}` : ''}`,
    buttons: [home],
  });
}
    default:
      return wrap(null);
  }
};

const onText = async (uid, name, text) => {
  const isNew = !D.users[uid];
  user(uid, name);
  const raw = String(text || '').trim();
  if (!raw.startsWith('/')) {
    const f = fitur.teks(uid, raw);
    if (f) return f;
  }
  const t = raw.replace(/^[/.!]/, '');
  const [cmd0, ...args] = t.split(/\s+/);
  const cmd = (cmd0 || '').toLowerCase();
  if (['start', 'menu'].includes(cmd)) { sess(uid, {}); return menu(uid, cmd === 'start' || isNew); }
  if (['help', 'bantuan'].includes(cmd)) return help();
  if (['saldo', 'riwayat'].includes(cmd)) return balance(uid);
  if (['order', 'aktif'].includes(cmd)) return active(uid);
  if (['beli', 'topup', 'cari'].includes(cmd) && !fitur.sudahSetuju(uid)) return fitur.kebijakan(uid);
  if (cmd === 'beli') { sess(uid, {}); return serverList(); }
  if (cmd === 'favorit') return favList(uid);
  if (cmd === 'leaderboard' || cmd === 'lb') {
    const list = Object.values(D.users).filter((u) => (u.balance || 0) > 0).sort((x, y) => y.balance - x.balance);
    const top = list.slice(0, 10);
    const bot = list.length > 10 ? list.slice(-5) : [];
    const fmt = (u, i) => `${i + 1}. ${sensor(clean(u.name) || 'User')} — ${rp(u.balance)}`;
    return { text: `🏆 *Leaderboard Saldo*\n\n*💰 Top 10 Tertinggi:*\n${top.map(fmt).join('\n') || '-'}${bot.length ? `\n\n*📉 5 Terendah:*\n${bot.map((u, i) => fmt(u, list.length - bot.length + i)).join('\n')}` : ''}`, buttons: [home] };
  }
  if (cmd === 'deposit') return args[0] ? deposit(uid, Number(args[0].replace(/\D/g, ''))) : depMenu(uid);
  if (cmd === 'promo') return args[0] ? fitur.klaim(uid, args[0]) : fitur.layarPromo(uid);
  if (cmd === 'referral') return fitur.referral(uid);
  if (cmd === 'lapor') return args.length ? fitur.tiket(uid, args.join(' ')) : fitur.lapor(uid);
  if (cmd === 'addsender') return addSender(uid, args.join(' '));
  if (cmd === 'kebijakan') return fitur.kebijakan(uid);
  if (cmd === 'cari' && args.length) {
    const st = sess(uid);
    if (st.mode === 'svc') return services(uid, 0, args.join(' '));
    if (st.mode === 'country') return countries(uid, st.sv, 0, args.join(' '));
    return { text: 'Pilih server & negara dulu, lalu ketik nama layanan.', buttons: [[B('🛒 Beli Nomor', 'buy'), ...home]] };
  }
  if (cmd === 'topup') return tpGameList(uid, 0, args.join(' '));
  const own = fitur.ownerCmd(uid, cmd, args) || ruang.ownerCmd(uid, cmd, args) || siotp.ownerCmd(uid, cmd, args) || gmail.ownerCmd(uid, cmd, args) || siap.ownerCmd(uid, cmd, args) || shopee.ownerCmd(uid, cmd, args) || otpwa.ownerCmd(uid, cmd, args) || sosmed.ownerCmd(uid, cmd, args) || produkDigital.reduce((hasil, p) => hasil || p.ownerCmd(uid, cmd, args), null) || await ownerCmd(uid, cmd, args);
  if (own) return own;
  for (const p of produkDigital) {
    const isiApp = p.teks(uid, t);
    if (isiApp) return isiApp;
  }
  const cari2 = ruang.teks(uid, t);
  if (cari2) return cari2;
  const cari3 = siotp.teks(uid, t);
  if (cari3) return cari3;
  const spT = await shopee.teks(uid, t);
  if (spT) return spT;
  const owT = await otpwa.teks(uid, t);
  if (owT) return owT;
  const smT = sosmed.teks(uid, t);
  if (smT) return smT;
  const st = sess(uid);
  if (st.mode === 'ttarget') return tpTarget(uid, String(text).trim());
  if (st.mode === 'tgames' && t.length >= 2) return tpGameList(uid, 0, t.slice(0, 40));
  if (st.mode === 'tprods' && t.length >= 1) return tpProductList(uid, 0, t.slice(0, 40));
  if (st.mode === 'dep' && /^[\d.,]+$/.test(t)) return deposit(uid, Number(t.replace(/\D/g, '')));
  if (st.mode === 'addsender') return addSender(uid, t);
  if (st.mode === 'svc' && t.length >= 2) return services(uid, 0, t.slice(0, 40));
  if (st.mode === 'country' && t.length >= 2) return countries(uid, st.sv, 0, t.slice(0, 40));
  return isNew ? menu(uid, true) : null;
};

  // ---------- Pemantau latar belakang ----------
  const LAMBAT = 5 * 60000;
  const lastCheck = new Map();
  const miss = new Map();
  const due = (key, old) => !old || now() - (lastCheck.get(key) || 0) >= LAMBAT;

  const orderGone = async (o) => {
    if (o.status === 'pending') {
      apply(o, { status: 'expired' });
      await notify(o.user, { text: orderText(o), buttons: orderKb(o) }).catch(() => {});
      alertOwners(`⚠️ Order ${o.id} (${o.service}) tidak ditemukan di web OTP, ditutup.${o.refunded ? ` Saldo ${rp(o.price)} dikembalikan ke ${o.user}.` : ''}`);
    } else {
      o.resendWaiting = false;
      o.canResend = false;
      db.save();
    }
  };

  let busy = false;
  const watch = async () => {
    if (busy) return;
    busy = true;
    try {
      const act = Object.values(D.orders).filter((o) => (o.status === 'pending' || o.resendWaiting) && due('o:' + o.id, now() - o.created > 3 * 3600000) && (o.api !== 'r2' || now() - (lastCheck.get('o:' + o.id) || 0) >= 8000));
      for (const o of act) {
        lastCheck.set('o:' + o.id, now());
        try {
          const r = await otp('status', { id: o.id });
          miss.delete(o.id);
          await lock('o:' + o.id, async () => {
            const hadOtp = o.otp;
            const was = o.status;
            if (apply(o, r) && (o.otp !== hadOtp || was !== o.status)) {
              await notify(o.user, o.otp && o.otp !== hadOtp
                ? { text: `🔔 *OTP Masuk!*\n\n${orderText(o)}`, buttons: orderKb(o) }
                : { text: orderText(o), buttons: orderKb(o) });
            }
          });
        } catch (e) {
          if (e.status !== 404) miss.delete(o.id);
          else {
            const n = (miss.get(o.id) || 0) + 1;
            miss.set(o.id, n);
            if (n >= 3 && now() - o.created > 30 * 60000) await lock('o:' + o.id, () => orderGone(o));
          }
        }
        await sleep(300);
      }
      // Tagihan yang dibatalkan user (status 'cancelled') juga dipantau: kalau
      // user ternyata membayar QRIS-nya, saldonya tetap harus masuk.
      for (const d of Object.values(D.deposits).filter((x) => ['pending', 'cancelled'].includes(x.status) && due('d:' + x.id, now() > x.expires + 3600000))) {
        lastCheck.set('d:' + d.id, now());
        try {
          await lock('dep:' + d.id, async () => {
            if (depApply(d, await dipay.status(d.id))) {
              await notify(d.user, depDone(d));
              if (d.status === 'paid') alertOwners(`💰 Deposit masuk ${rp(d.amount)} dari ${D.users[d.user]?.name || d.user} (${d.user})`);
            }
          });
        } catch (e) {
          if (e.status === 404 && now() > d.expires + 86400000) { d.status = 'expired'; db.save(); }
        }
        await sleep(300);
      }
    } finally {
      busy = false;
    }
  };

  const start = () => {
    for (const [k, v] of [['otp.apikey', S.otp.apikey], ['dipay.apikey', S.dipay.apikey]]) if (!v || /^ISI_/.test(v)) console.warn(`[!] ${k} belum diisi di setting.js`);
    setInterval(() => watch().catch((e) => console.error('[pemantau]', e.message)), Math.max(3, Number(S.cekSetiapDetik) || 5) * 1000);
    ruang.mulai();
    siotp.mulai();
    produkDigital.forEach((p) => p.mulai());
    gmail.mulai();
    siap.mulai();
    shopee.mulai();
    otpwa.mulai();
    setInterval(() => produkDigital.forEach((p) => p.pantau().catch((e) => console.error('[produk digital]', e.message))), 16000);
    setInterval(() => siap.pantau().catch((e) => console.error('[siap pakai]', e.message)), 7000);
    setInterval(() => otpwa.pantau().catch((e) => console.error('[otp wa]', e.message)), 8000);
    setInterval(() => sosmed.pantau().catch((e) => console.error('[sosmed]', e.message)), 60000);
    for (const o of Object.values(D.topups).filter((x) => x.status === 'sending')) tpHold(o, 'bot mati saat pesanan dikirim');
    setInterval(() => tpWatch().catch((e) => console.error('[topup]', e.message)), 15000);
    setInterval(() => autoBackup().catch((e) => console.error('[backup]', e.message)), 60000);
    const web = () => checkWeb().catch((e) => console.error('[cek saldo web]', e.message));
    setTimeout(web, 15000);
    setInterval(web, 600000);
    otp('profile').then((p) => console.log(`[web OTP] terhubung sebagai ${p.email}, saldo ${rp(p.balance)}`)).catch((e) => console.error('[web OTP] gagal terhubung:', e.message));
    http(dpBase + '/api/profile?' + new URLSearchParams({ apikey: S.dipay.apikey })).then((p) => { sandbox = !!p.sandbox; console.log(`[Dipay] terhubung sebagai ${p.email}${p.sandbox ? ' (MODE UJI COBA)' : ''}`); }).catch((e) => console.error('[Dipay] gagal terhubung:', e.message));
  };

  fitur = buatFitur({ D, db, S, F, K: kebijakan, B, home, notify, alertOwners, isOwner, sess, addBal, clean, rp, kabar, sendFile, root: root || path.dirname(path.dirname(dataFile)), dataFile, platform, sleep });

  ruang = buatRuang({
    D, db, cfg: server2Cfg, B, home, rp, clean, sess, addBal, lock, cached, http, alertOwners, isOwner, kabar, maskNum,
    hooks: {
      cegah: (uid) => (D.meta.maint ? maintScreen() : fitur.sudahSetuju(uid) ? null : fitur.kebijakan(uid)),
      backup: (a) => fitur.jadwalBackup(a),
      layarOrder: (o) => orderScreen(o),
      pesan: (uid, s) => notify(uid, s).catch(() => {}),
    },
  });

  siotp = buatSiotp({
    D, db, cfg: server3Cfg, B, home, rp, clean, sess, addBal, lock, cached, http, alertOwners, isOwner, kabar, maskNum,
    hooks: {
      cegah: (uid) => (D.meta.maint ? maintScreen() : fitur.sudahSetuju(uid) ? null : fitur.kebijakan(uid)),
      backup: (a) => fitur.jadwalBackup(a),
      layarOrder: (o) => orderScreen(o),
      pesan: (uid, s) => notify(uid, s).catch(() => {}),
    },
  });

  gmail = buatGmail({
    D, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar, db,
    hooks: {
      cegah: (uid) => (D.meta.maint ? maintScreen() : fitur.sudahSetuju(uid) ? null : fitur.kebijakan(uid)),
      backup: (a) => fitur.jadwalBackup(a),
      cashback: (o) => fitur.cashback(o),
      pesan: (uid, s) => notify(uid, s).catch((e) => console.error('[gmail] kirim:', e.message)),
    },
  });

  siap = buatSiap({
    D, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar, db,
    hooks: {
      cegah: (uid) => (D.meta.maint ? maintScreen() : fitur.sudahSetuju(uid) ? null : fitur.kebijakan(uid)),
      backup: (a) => fitur.jadwalBackup(a),
      cashback: (o) => fitur.cashback(o),
      pesan: (uid, s) => notify(uid, s).catch((e) => console.error('[siap] kirim:', e.message)),
    },
  });

  shopee = buatShopee({
    D, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar, db,
    hooks: {
      cegah: (uid) => (D.meta.maint ? maintScreen() : fitur.sudahSetuju(uid) ? null : fitur.kebijakan(uid)),
      backup: (a) => fitur.jadwalBackup(a),
      cashback: (o) => fitur.cashback(o),
      pesan: (uid, s) => notify(uid, s).catch((e) => console.error('[shopee] kirim:', e.message)),
    },
  });

  // Suntik Sosmed lewat Fayu Pedia. Kunci dari environment: FAYUPEDIA_API_ID dan FAYUPEDIA_API_KEY.
  sosmed = buatSosmed(
    { D, db, F, B, home, rp, clean, sess, addBal, lock, cached, cache, alertOwners, isOwner, kabar },
    {
      baseUrl: process.env.FAYUPEDIA_BASE || 'https://fayupedia.id',
      apiId: process.env.FAYUPEDIA_API_ID || '',
      apikey: process.env.FAYUPEDIA_API_KEY || '',
      untungPersen: Math.max(0, Number(process.env.LAYANAN_MARKUP_PERSEN ?? 20) || 0),
      markup: 0,
    },
  );

  otpwa = buatOtpwa({
    D, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar, db,
    hooks: {
      cegah: (uid) => (D.meta.maint ? maintScreen() : fitur.sudahSetuju(uid) ? null : fitur.kebijakan(uid)),
      backup: (a) => fitur.jadwalBackup(a),
      cashback: (o) => fitur.cashback(o),
      pesan: (uid, s) => notify(uid, s).catch((e) => console.error('[otpwa] kirim:', e.message)),
    },
  });

  produkDigital = Object.values(JENIS).map((j) => buatPrem({
    D, db, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar,
    hooks: {
      cegah: (uid) => (D.meta.maint ? maintScreen() : fitur.sudahSetuju(uid) ? null : fitur.kebijakan(uid)),
      backup: (a) => fitur.jadwalBackup(a),
      cashback: (o) => fitur.cashback(o),
      pesan: (uid, s) => notify(uid, s).catch((e) => console.error('[produk digital] kirim:', e.message)),
    },
  }, j));

  const safe = async (fn) => {
    try {
      return await fn();
    } catch (e) {
      console.error('[error]', e.message);
      return { error: clean(e.message) || 'Terjadi gangguan, coba lagi' };
    }
  };

  // ---------- Jembatan untuk website (lib/webapi.js)
  // Website memakai operasi yang SAMA dengan bot: satu pengguna = satu uid,
  // satu saldo, satu order. Jembatan ini membuka_core ke luar tanpa membuat
  // file kedua yang bisa balut data.
  const bridge = {
    botUsername: () => (T.botUsername || ''),
    // Kirim pesan Telegram ke satu pengguna (gagal diam-diam, mis. akun web yang tidak punya chat).
    notify: (uid, s) => Promise.resolve(notify(String(uid), s)).catch(() => {}),
    // Versi kebijakan aktif (dipakai core.sudahSetuju). User yang daftar lewat
    // website sudah menyetujui TA saat mendaftar, jadi langsung ditandai.
    versiKebijakan: () => String(kebijakan?.versi || '1'),
    setujuWeb: (uid) => {
      const id = String(uid);
      D.users[id] = D.users[id] || { id, name: 'Pengguna', balance: 0, joined: now(), spent: 0 };
      D.users[id].setuju = bridge.versiKebijakan();
      D.users[id].setujuPada = now();
      db.save();
      return D.users[id];
    },
    paises: (sv) => countryList(sv),
    layanan: (sv, cc) => otp('services', { server: sv, country: cc }),
    // Pesan web -> uid bot. User web yang belum ada di bot dibuatkan lebih dulu
    // supaya saldo & order-nya nyambung dengan akun Telegram-nya.
    pesanWeb: async (uid, nama) => {
      const id = String(uid);
      user(id, nama || (D.users[id] || {}).name || 'Pengguna');
      return id;
    },
    // Beli 1 nomor. price diambil ulang dari server (bukan dari browser),
    // jadi harga di web tidak bisa dimanipulasi.
    beliWeb: async (uid, { server, negara, produk, provider }) => {
      const id = String(uid);
      if (D.meta.maint) throw new Error('Pembelian nomor sedang ditutup sementara.');
      if (!fitur.sudahSetuju(id)) throw new Error('Baca dan setujui kebijakan dulu.');
      const raw = await otp('services', { server, country: negara });
      const it = raw.find((x) => String(x.produk) === String(produk) && (!provider || String(x.provider) === String(provider)));
      if (!it) throw new Error('Layanan ini tidak tersedia. Harga dan stok berubah tiap saat.');
      if (!(Number(it.count ?? 1) > 0)) throw new Error('Stok layanan ini habis.');
      const sell = Number(it.price) + markup();
      const u = D.users[id] || (user(id, 'Pengguna'), D.users[id]);
      if (Number(u.balance || 0) < sell) throw new Error('Saldo tidak cukup. Isi saldo dulu.');
      addBal(id, -sell);
      let r;
      try {
        r = await otp('order', { server, country: negara, produk, ...(provider ? { provider } : {}) });
      } catch (e) {
        addBal(id, sell);
        const msg = String(e.message);
        if (/saldo|balance/i.test(msg)) {
          alertOwners(`⚠️ Order web gagal karena saldo akun web OTP kurang.\nLayanan: ${it.service_name} (${rp(it.price)})\nSegera isi saldo web OTP.`);
          throw new Error('Layanan sedang gangguan, saldo Anda tidak terpotong.');
        }
        throw new Error('Order gagal: ' + clean(msg) + '. Saldo Anda tidak terpotong.');
      }
      const cn = await countryName(server, negara);
      const o = D.orders[r.id] = {
        id: String(r.id), user: id, service: clean(it.service_name) || String(produk), server: String(server),
        cc: String(negara), p: String(produk), o: provider ? String(provider) : '', country: cn,
        price: sell, cost: Number(r.price || it.price), status: 'pending', created: now(), otp: '',
      };
      u.spent = (u.spent || 0) + sell;
      if (r.number) o.number = String(r.number);
      kabar('🛒 PEMBELIAN NOMOR (WEB)', o.user, [`📱 Layanan: ${o.service}`, `🌍 ${o.country}`, `📞 Nomor: \`${maskNum(o.number)}\``, `💵 Harga: ${rp(o.price)}`]);
      fitur.jadwalBackup('pembelian nomor');
      apply(o, r);
      return { order: o, sisa: Number(D.users[id].balance || 0) };
    },
    cekWeb: async (uid, id) => {
      const o = myOrder(String(uid), id);
      if (['pending', 'success'].includes(o.status)) apply(o, await otp('status', { id }));
      return o;
    },
    batalWeb: async (uid, id) => {
      const o = myOrder(String(uid), id);
      if (o.status !== 'pending') throw new Error('Order tidak bisa dibatalkan.');
      let r;
      try {
        r = await otp('cancel', { id });
      } catch (e) {
        try {
          const st = await otp('status', { id });
          apply(o, st);
          if (['canceled', 'expired'].includes(o.status)) return o;
          if (o.status === 'success') throw new Error('Order sudah sukses, tidak bisa dibatalkan.');
        } catch (e2) { /* lanjut ke pesan gagal */ }
        throw new Error('Gagal membatalkan order.');
      }
      apply(o, { ...r, status: r.status || 'canceled' });
      if (o.status === 'pending') apply(o, await otp('status', { id }));
      return o;
    },
    resendWeb: async (uid, id) => {
      const o = myOrder(String(uid), id);
      apply(o, await otp('resend', { id }));
      return o;
    },
    // Deposit: tagihan QRIS asli dari Dipay. Saldo baru masuk setelah
    // status tagihan 'paid' (dicek dari web atau pemantau background).
    depositWeb: async (uid, nominal) => {
      const id = String(uid);
      const n = Math.round(Number(nominal));
      if (!(n >= depMin() && n <= depMax())) throw new Error(`Nominal deposit ${rp(depMin())} sampai ${rp(depMax())}.`);
      // Tagihan lama yang sudah lewat batas dibuang lebih dulu, supaya tidak
      // ikut menghitung batas 3 tagihan yang masih menunggu.
      for (const lama of Object.values(D.deposits)) {
        if (lama.user === id && lama.status === 'pending' && now() > lama.expires) {
          lama.status = 'expired';
          db.save();
        }
      }
      const open = Object.values(D.deposits).filter((d) => d.user === id && d.status === 'pending' && now() < d.expires);
      if (open.length >= depSet().maks) throw new Error(`Masih ada ${depSet().maks} deposit menunggu pembayaran. Bayar atau batalkan dulu sebelum membuat tagihan baru.`);

      // Buat tagihan. Kalau provider bilang antrean untuk nominal ini penuh,
      // coba nominal yang sedikit berbeda supaya user tetap bisa isi saldo.
      const maks = depoAntre();
      let inv = null;
      let dibayar = n;
      let terakhir = null;
      for (let i = 0; i <= maks; i++) {
        const coba = n + i;
        if (coba > depMax()) break;
        try {
          const r = await dipay.create(coba, `web-${id.replace(/\W/g, '').slice(-20)}-${now().toString(36)}`, `Deposit ${S.botName}`);
          if (r.status === 'paid') throw new Error('Tagihan sudah dibayar.');
          inv = r;
          dibayar = coba;
          break;
        } catch (e) {
          terakhir = e;
          const pesan = String(e.message || '');
          // Antrean penuh untuk nominal ini -> coba nominal berikutnya.
          if (/antrean/i.test(pesan)) { continue; }
          throw e;
        }
      }
      if (!inv) {
        throw new Error('Antrean pembayaran sedang penuh untuk semua nominal. Coba lagi sebentar atau pilih nominal lain.');
      }
      const d = D.deposits[inv.id] = {
        id: String(inv.id), user: id, amount: n, total: Number(inv.total), dibayar,
        status: 'pending', created: now(), expires: Date.parse(inv.expires_at) || now() + 1800000,
      };
      db.save();
      return { deposit: d, qris: inv.qris_image || '', payUrl: inv.pay_url || '', qrText: inv.qris || '' };
    },
    cekDepositWeb: async (uid, id) => {
      const d = D.deposits[id];
      if (!d || d.user !== String(uid)) throw new Error('Deposit tidak ditemukan.');
      // Tagihan yang dibatalkan juga dicek: kalau user ternyata membayar,
      // saldonya tetap masuk (depApply terima status 'cancelled').
      if (['pending', 'cancelled'].includes(d.status) && depApply(d, await dipay.status(id))) {
        return { deposit: d, status: d.status };
      }
      return { deposit: d, status: d.status };
    },
    // Batalkan tagihan yang belum dibayar. Ini melepas slot "menunggu pembayaran"
    // supaya user tidak terkunci 30 menit hanya karena salah pilih nominal.
    // Tagihan di sisi penyedia tetap ada, tapi kalau dibayar kemudian, saldonya
    // tetap masuk (dipantau lewat cek status berkala).
    batalDepositWeb: async (uid, id) => {
      const d = D.deposits[id];
      if (!d || d.user !== String(uid)) throw new Error('Deposit tidak ditemukan.');
      if (d.status === 'paid') throw new Error('Deposit ini sudah lunas.');
      if (d.status === 'pending' || d.status === 'cancelled') {
        // Kalau ternyata sudah dibayar di sisi penyedia, catat sebagai lunas.
        if (depApply(d, await dipay.status(id))) return { deposit: d, status: d.status };
        d.status = 'cancelled';
        db.save();
      }
      return { deposit: d, status: d.status };
    },
  };

  return {
    start,
    seen,
    undang: (uid, by) => fitur.undang(uid, by),
    masuk: (uid) => fitur.masuk(uid),
    mode: (uid) => sess(String(uid)).mode,
    lampiran: (uid, teks) => safe(() => fitur.tiket(String(uid), teks, true)),
    started,
    button: (uid, name, id) => safe(() => onButton(String(uid), name, id)),
    text: (uid, name, text) => safe(() => onText(String(uid), name, text)),
    __bridge: bridge,
    // Data & toko file dibuka untuk lapisan web (lib/webapi.js) supaya website
    // dan bot membaca/menulis satu file yang sama.
    __D: D,
    __db: db,
    cariUser,
    // Panggil ini dari adapter pas owner kirim dokumen (.zip) ke chat dengan caption
    // "/addsc Nama | Harga | Detail". `localPath` = path file yang sudah didownload
    // adapter ke disk, `namaAsli` = nama file asli (buat validasi ekstensi .zip).
    dokumenSc: (uid, name, caption, localPath, namaAsli) => safe(() => terimaDokumenSc(String(uid), name, caption, localPath, namaAsli)),
    home,
  };
}
    