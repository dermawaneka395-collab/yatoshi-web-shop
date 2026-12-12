import { buatLayananLain } from './layanan-lain.js';
import { urlLoginGoogle, profilDariKodeGoogle, emailAdminDiizinkan, konfigGoogle } from './google-admin.js';
/// Web API untuk website Yatoshi. Satu proses dengan bot Telegram: keduanya memakai
/// instance core yang sama, jadi data/users/orders/deposits cuma ada di satu tempat.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- session web: token acak -> { uid, buat, dipakai }
// Disimpan ke data/sessions.json (terpisah dari database.json, jadi tidak ikut backup Telegram).
// Dulu disimpan di memori: setiap restart/deploy membuat semua user terlempar keluar.
const SESSION_TTL = 30 * 24 * 3600 * 1000;
function buatSesiStore(dataFile, nama = 'sessions.json', ttl = SESSION_TTL) {
  const file = path.join(path.dirname(dataFile), nama);
  let isi = {};
  let dibuang = 0;
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const kini = Date.now();
    for (const [t, v] of Object.entries(raw || {})) {
      if (v && kini - v.dibuat <= ttl) isi[t] = v; else dibuang++;
    }
  } catch { /* belum ada file: mulai kosong */ }
  let tunda = null;
  const simpan = () => {
    if (tunda) return;
    tunda = setTimeout(() => {
      tunda = null;
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const tmp = file + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(isi));
        fs.renameSync(tmp, file);
      } catch (e) { console.error('[sesi] gagal simpan:', e.message); }
    }, 1000);
  };
  const store = {
    get: (t) => isi[t],
    set: (t, v) => { isi[t] = v; simpan(); return store; },
    delete: (t) => { const ada = t in isi; delete isi[t]; if (ada) simpan(); return ada; },
  };
  if (dibuang) simpan(); // tulis ulang file tanpa sesi kedaluwarsa
  return store;
}

function tokenBaru() {
  return crypto.randomBytes(24).toString('base64url');
}

function hashSandi(sandi) {
  return crypto.createHash('sha256').update(String(sandi) + 'yatoshi-web').digest('hex');
}

// ---------- akses core dari luar
// core dibuat di index.js (adapter Telegram). Modul ini menerima "jembatan" yang
// memberi akses ke data & operasi inti tanpa membuka file database langsung.
export function buatWebApi({ core, D, db, setting, tampilan, dataFile, root, onTelegramUpdate, webhookSecret }) {
  const SESSIONS = buatSesiStore(dataFile);
  const bridge = core.__bridge || {};

  const pemesanan = bridge.pesanWeb || null;   // dibuat di core: (uid, nama) -> uid
  const beli = bridge.beliWeb || null;
  const cek = bridge.cekWeb || null;
  const batal = bridge.batalWeb || null;
  const resend = bridge.resendWeb || null;
  const depositBaru = bridge.depositWeb || null;
  const cekDeposit = bridge.cekDepositWeb || null;
  const batalDeposit = bridge.batalDepositWeb || null;
  const setuju = bridge.setujuWeb || null;

  // ---------- util
  const rp = (n) => 'Rp ' + Math.round(Number(n || 0)).toLocaleString('id-ID');
  const waktuIndo = (t) => new Date(Number(t || Date.now())).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });
  const hariIndo = (t) => new Date(Number(t || Date.now())).toLocaleDateString('id-ID', {
    timeZone: 'Asia/Janghai' === 'x' ? 'Asia/Jakarta' : 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric',
  });

  const userWeb = (uid) => {
    const u = D.users[String(uid)] || {};
    const akun = Object.values(D.webAccounts).find((a) => a.uid === String(uid));
    const owner = (setting.owners || []).map(String).includes(String(uid));
    return {
      uid: String(uid),
      name: u.name || (akun && akun.nama) || 'Pengguna',
      profilLengkap: !!u.profilLengkap,
      avatar: u.avatar || '',
      username: u.username || '',
      avatar: (u.name || (akun && akun.nama) || 'Y').trim().slice(0, 1).toUpperCase(),
      balance: Number(u.balance || 0),
      spent: Number(u.spent || 0),
      koin: Number(u.koin || 0),
      joined: u.joined || 0,
      setuju: !!u.setuju,
      // Owner bot (daftar setting.owners) atau akun admin website = admin.
      role: (owner || (akun && akun.role === 'admin')) ? 'admin' : 'customer',
    };
  };

  const orderWeb = (o) => ({
    id: o.id,
    service: o.service,
    server: o.server,
    negara: o.country,
    cc: o.cc,
    produk: o.p,
    harga: Number(o.price || 0),
    status: o.status,
    otp: o.otp || '',
    number: o.number || '',
    dibuat: o.created || 0,
    waktu: waktuIndo(o.created),
    kadaluarsa: o.expires || 0,
    refunded: !!o.refunded,
    resendWaiting: !!o.resendWaiting,
    canResend: !!o.canResend,
    waReady: !!o.waReady,
  });

  const depositWeb = (d) => ({
    id: d.id,
    amount: Number(d.amount || 0),
    total: Number(d.total || 0),
    // "dibayar" = nominal yang benar-benar ditagih ke QRIS. Bisa sedikit beda
    // dari "amount" kalau nominal bulat sedang antreannya penuh di penyedia.
    dibayar: Number(d.dibayar || d.amount || 0),
    status: d.status,
    dibuat: d.created || 0,
    waktu: waktuIndo(d.created),
    kedaluwarsa: d.expires || 0,
    dibayarAt: d.paidAt || 0,
  });

  // ---------- auth
  // Akun web disimpan di D.webAccounts: { email: { uid, sandi, nama, dibuat } }
  // uid = user_id Telegram -> saldo & order nyambung ke akun bot.
  D.webAccounts = D.webAccounts || {};

  function akunWeb(email) {
    return D.webAccounts[String(email || '').toLowerCase().trim()] || null;
  }

  function daftarAkun({ nama, email, sandi }) {
    email = String(email || '').toLowerCase().trim();
    if (akunWeb(email)) return { error: 'Email ini sudah terdaftar. Silakan masuk.' };
    if (!nama || !email || !sandi) return { error: 'Nama, email, dan sandi wajib diisi.' };
    const uid = 'web_' + crypto.randomBytes(6).toString('hex');
    D.users[uid] = D.users[uid] || {
      id: uid, name: String(nama).trim().slice(0, 40), balance: 0, joined: Date.now(), spent: 0,
    };
    // Daftar lewat website = sudah baca & setuju kebijakan, supaya bisa langsung order.
    if (setuju) setuju(uid);
    D.webAccounts[email] = { uid, sandi: hashSandi(sandi), nama: String(nama).trim().slice(0, 40), dibuat: Date.now(), telegram: null };
    db.save();
    return { uid, email, nama: D.webAccounts[email].nama };
  }

  function masukWeb({ email, sandi }) {
    email = String(email || '').toLowerCase().trim();
    const a = akunWeb(email);
    if (!a) return { error: 'Email atau sandi belum cocok.' };
    if (a.sandi !== hashSandi(sandi)) return { error: 'Email atau sandi belum cocok.' };
    const token = tokenBaru();
    SESSIONS.set(token, { uid: a.uid, email, dibuat: Date.now(), role: userWeb(a.uid).role });
    return { token, uid: a.uid, nama: a.nama, role: userWeb(a.uid).role };
  }

  function sesi(token) {
    const s = SESSIONS.get(String(token || ''));
    if (!s) return null;
    if (Date.now() - s.dibuat > SESSION_TTL) { SESSIONS.delete(String(token || '')); return null; }
    return s;
  }

  function keluarWeb(token) { SESSIONS.delete(String(token || '')); return { ok: true }; }

  // ---------- login lewat Telegram (deep-link bot)
  // Website -> https://t.me/<bot>?start=web_<token>
  // Bot menerima token itu, lalu memberi kode OTP ke user lewat chat Telegram.
  // Kode itu dimasukkan user di website untuk menyelesaikan login.
  // Disimpan ke data/tg-login.json supaya link login tidak hilang saat deploy/restart.
  const TGTTL = 15 * 60 * 1000;
  const TGLINKS = buatSesiStore(dataFile, 'tg-login.json', TGTTL);   // token -> { dibuat, uid, otp }

  function mintaLoginTelegram() {
    const token = tokenBaru();
    TGLINKS.set(token, { dibuat: Date.now(), uid: null, dipakai: false });
    const bot = namaBot();
    return {
      token,
      link: bot ? `https://t.me/${bot}?start=web_${token}` : '',
      bot: bot ? '@' + bot : '',
    };
  }

  // Dipanggil bot saat user membuka deep-link web_<token>.
  function linkTelegram(token, uid) {
    const r = TGLINKS.get(String(token || ''));
    if (!r) return { ok: false, error: 'Token login sudah kedaluwarsa. Minta kode baru.' };
    if (Date.now() - r.dibuat > TGTTL) {
      TGLINKS.delete(token);
      return { ok: false, error: 'Token login sudah kedaluwarsa. Minta kode baru.' };
    }
    r.uid = String(uid);
    r.otp = String(Math.floor(100000 + Math.random() * 900000));
    r.otpDibuat = Date.now();
    TGLINKS.set(String(token || ''), r); // simpan perubahan ke file
    // Simpan kode di akun web supaya bisa dicocokkan
    const email = 'tg_' + r.uid;
    D.webAccounts[email] = D.webAccounts[email] || { uid: String(uid), sandi: null, nama: '', dibuat: Date.now(), telegram: String(uid) };
    D.webAccounts[email].telegram = String(uid);
    db.save();
    return { ok: true, otp: r.otp, uid: String(uid) };
  }

  function verifikasiTelegram({ token, kode }) {
    const r = TGLINKS.get(String(token || ''));
    if (!r) return { error: 'Kode login sudah kedaluwarsa. Minta kode baru.' };
    if (!r.uid) return { error: 'Belum terhubung ke Telegram. Buka dulu tautan login di Telegram.' };
    if (String(kode || '').trim() !== r.otp) return { error: 'Kode OTP salah. Periksa lagi di Telegram.' };
    const uid = r.uid;
    const u = D.users[uid] || {};
    const nama = u.name || 'Pengguna Telegram';
    const email = 'tg_' + uid;
    D.webAccounts[email] = D.webAccounts[email] || { uid, sandi: null, nama, dibuat: Date.now(), telegram: uid };
    D.webAccounts[email].nama = nama;
    D.webAccounts[email].telegram = uid;
    D.users[uid] = D.users[uid] || { id: uid, name: nama, balance: 0, joined: Date.now(), spent: 0 };
    if (setuju) setuju(uid);
    db.save();
    const t = tokenBaru();
    SESSIONS.set(t, { uid, email, dibuat: Date.now(), role: userWeb(uid).role });
    TGLINKS.delete(token);
    return { token: t, uid, nama, role: userWeb(uid).role };
  }

  // ---------- login lewat nomor HP (kode via WhatsApp atau SMS)
  // Alur: /api/auth/telepon/minta -> kode 6 digit dikirim -> /api/auth/telepon/verifikasi.
  // Kode tidak disimpan polos (hanya hash + salt), berlaku 5 menit, sekali pakai,
  // maksimal 5 salah ketik per kode. Akun dibuat otomatis kalau nomor belum terdaftar.
  // Kunci pengirim dibaca dari environment, tidak boleh ditulis di kode:
  //   WhatsApp: FONNTE_TOKEN (fonnte.com)
  //   SMS:      ZENZIVA_USERKEY dan ZENZIVA_PASSKEY (zenziva.id)
  const TELTTL = 5 * 60 * 1000;
  const TELLOGIN = buatSesiStore(dataFile, 'tel-login.json', TELTTL);   // token -> { dibuat, nomor, saluran, salt, hash, salah }
  const TELJEDA = new Map();   // nomor -> { terakhir, kali: [waktu...] }

  const saluranTelepon = () => ({
    wa: !!process.env.FONNTE_TOKEN,
    sms: !!(process.env.ZENZIVA_USERKEY && process.env.ZENZIVA_PASSKEY),
  });

  // 0812-3456-789 / +62 812 3456 789 / 62812... -> 628123456789. Nomor luar negeri harus pakai +kode negara.
  function normalisasiNomor(mentah) {
    const asli = String(mentah || '').trim();
    const plus = asli.startsWith('+');
    let d = asli.replace(/\D/g, '');
    if (!d) return null;
    if (!plus) {
      if (d.startsWith('0')) d = '62' + d.slice(1);
      else if (d.startsWith('8')) d = '62' + d;
    }
    if (d.startsWith('62')) return /^628\d{8,12}$/.test(d) ? d : null;
    return plus && /^[1-9]\d{9,14}$/.test(d) ? d : null;
  }
  const samarkanNomor = (n) => '+' + n.slice(0, 4) + '•'.repeat(Math.max(2, n.length - 7)) + n.slice(-3);
  const hashKode = (kode, salt) => crypto.createHash('sha256').update(salt + ':' + kode).digest('hex');

  async function kirimKodeTelepon(nomor, saluran, kode) {
    const teks = `${kode} adalah kode masuk Yatoshi Shop ID kamu. Berlaku 5 menit. Jangan bagikan kode ini ke siapa pun.`;
    try {
      if (saluran === 'wa') {
        const res = await fetch('https://api.fonnte.com/send', {
          method: 'POST',
          headers: { Authorization: process.env.FONNTE_TOKEN },
          body: new URLSearchParams({ target: nomor, message: teks }),
          signal: AbortSignal.timeout(10000),
        });
        const j = await res.json().catch(() => ({}));
        if (j && j.status === true) return { ok: true };
        console.error('[login-hp][wa] gagal:', JSON.stringify(j).slice(0, 300));
        return { error: 'Kode WhatsApp belum bisa dikirim. Coba lagi atau pakai SMS.' };
      }
      const res = await fetch('https://console.zenziva.net/reguler/api/sendsms/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userkey: process.env.ZENZIVA_USERKEY, passkey: process.env.ZENZIVA_PASSKEY, to: nomor, message: teks }),
        signal: AbortSignal.timeout(10000),
      });
      const j = await res.json().catch(() => ({}));
      if (String(j.status) === '1') return { ok: true };
      console.error('[login-hp][sms] gagal:', JSON.stringify(j).slice(0, 300));
      return { error: 'Kode SMS belum bisa dikirim. Coba lagi atau pakai WhatsApp.' };
    } catch (e) {
      console.error('[login-hp] error kirim:', e.message);
      return { error: 'Pengirim kode sedang bermasalah. Coba beberapa saat lagi.' };
    }
  }

  async function mintaKodeTelepon({ nomor: mentah, saluran: pilih }, ip) {
    const nomor = normalisasiNomor(mentah);
    if (!nomor) return { error: 'Nomor HP belum benar. Contoh: 0812 3456 7890.' };
    const saluran = pilih === 'sms' ? 'sms' : 'wa';
    if (!saluranTelepon()[saluran]) {
      return { error: saluran === 'sms' ? 'Kode lewat SMS belum aktif. Pilih WhatsApp.' : 'Kode lewat WhatsApp belum aktif. Pilih SMS.' };
    }
    const kini = Date.now();
    const j = TELJEDA.get(nomor) || { terakhir: 0, kali: [] };
    j.kali = j.kali.filter((t) => kini - t < 3600000);
    if (kini - j.terakhir < 60000) {
      return { error: `Tunggu ${Math.ceil((60000 - (kini - j.terakhir)) / 1000)} detik sebelum minta kode lagi.` };
    }
    if (j.kali.length >= 5) return { error: 'Terlalu sering minta kode untuk nomor ini. Coba lagi dalam 1 jam.' };
    if (kenaBatas('telkode|' + ip, 10, 3600000)) return { error: 'Terlalu banyak permintaan kode dari jaringan ini. Coba lagi nanti.' };
    j.terakhir = kini; j.kali.push(kini);
    if (TELJEDA.size > 5000) TELJEDA.clear();
    TELJEDA.set(nomor, j);

    const kode = String(crypto.randomInt(100000, 1000000));
    const kirim = await kirimKodeTelepon(nomor, saluran, kode);
    if (kirim.error) return { error: kirim.error };
    const token = tokenBaru();
    const salt = crypto.randomBytes(8).toString('hex');
    TELLOGIN.set(token, { dibuat: kini, nomor, saluran, salt, hash: hashKode(kode, salt), salah: 0 });
    return { token, nomorTampil: samarkanNomor(nomor), saluran, berlaku: TELTTL / 1000, jeda: 60 };
  }

  function verifikasiTelepon({ token, kode }) {
    const t = String(token || '');
    const r = TELLOGIN.get(t);
    if (!r || Date.now() - r.dibuat > TELTTL) { TELLOGIN.delete(t); return { error: 'Kode sudah kedaluwarsa. Minta kode baru.' }; }
    const cek = String(kode || '').trim();
    const a = Buffer.from(hashKode(cek, r.salt), 'hex');
    const b = Buffer.from(r.hash, 'hex');
    if (!/^\d{6}$/.test(cek) || !crypto.timingSafeEqual(a, b)) {
      r.salah = (r.salah || 0) + 1;
      if (r.salah >= 5) { TELLOGIN.delete(t); return { error: 'Terlalu banyak salah. Minta kode baru.' }; }
      TELLOGIN.set(t, r);
      return { error: `Kode salah. Sisa percobaan ${5 - r.salah}.` };
    }
    TELLOGIN.delete(t); // sekali pakai
    const email = 'wa_' + r.nomor;
    let akun = D.webAccounts[email];
    if (!akun) {
      const uid = 'web_' + crypto.randomBytes(6).toString('hex');
      const nama = 'Pengguna ' + r.nomor.slice(-4);
      D.users[uid] = D.users[uid] || { id: uid, name: nama, balance: 0, joined: Date.now(), spent: 0 };
      if (setuju) setuju(uid);
      akun = D.webAccounts[email] = { uid, sandi: null, nama, dibuat: Date.now(), telegram: null, telepon: r.nomor, via: 'telepon' };
      db.save();
    }
    const sesiBaru = tokenBaru();
    const role = userWeb(akun.uid).role;
    SESSIONS.set(sesiBaru, { uid: akun.uid, email, dibuat: Date.now(), role });
    return { token: sesiBaru, uid: akun.uid, nama: D.users[akun.uid]?.name || akun.nama, role };
  }

  // ---------- katalog
  const serverList = () => (setting.servers || []).filter((s) => s.aktif !== false).map((s) => ({
    id: String(s.id), nama: s.nama, tanpaNegara: !!s.tanpaNegara, negaraDefault: s.negaraDefault || 'id',
  }));

  const namaBot = () => (bridge.botUsername ? bridge.botUsername() : (tampilan.botUsername || ''));

  async function negaraList(server) {
    const s = (setting.servers || []).find((x) => String(x.id) === String(server));
    if (!s) return [];
    if (s.tanpaNegara) return [{ code: s.negaraDefault || 'id', name: 'Indonesia', flag: '🇮🇩' }];
    const raw = await bridge.paises(server);
    const def = String(s.negaraDefault ?? (server === '4' ? 'id' : '6'));
    return [...raw].sort((a, b) => (String(b.code) === def) - (String(a.code) === def)).slice(0, 60);
  }

  async function layananList(server, negara) {
    const raw = await bridge.layanan(server, negara);
    const markup = Math.max(0, Math.round(Number(D.meta.setelan?.markup ?? setting.markup) || 0));
    const dariSitus = Array.isArray(getSitus().favorit) ? getSitus().favorit : [];
    const top = (dariSitus.length ? dariSitus : (setting.layananPopuler || [])).map((x) => String(x).toLowerCase());
    const rank = (n) => {
      n = String(n || '').toLowerCase();
      const i = top.findIndex((t) => n === t);
      if (i >= 0) return i * 2;
      const j = top.findIndex((t) => n.includes(t));
      return j >= 0 ? j * 2 + 1 : 999;
    };
    return raw
      .filter((it) => Number(it.count ?? 1) > 0 && Number(it.price) > 0)
      .map((it) => ({
        produk: String(it.produk),
        nama: String(it.service_name || it.produk),
        provider: it.provider != null ? String(it.provider) : '',
        harga: Number(it.price),
        jual: Number(it.price) + markup,
        stok: Number(it.count || 0),
      }))
      .sort((a, b) => rank(a.nama) - rank(b.nama) || a.nama.localeCompare(b.nama));
  }

  // ---------- ringkasan dasbor
  function ringkasan(uid) {
    const id = String(uid);
    const orders = Object.values(D.orders).filter((o) => o.user === id);
    const deposits = Object.values(D.deposits).filter((d) => d.user === id);
    const u = D.users[id] || {};
    const nowMs = Date.now();
    const bulanIni = new Date(nowMs).toISOString().slice(0, 7);
    const orderBulan = orders.filter((o) => String(new Date(o.created || 0).toISOString().slice(0, 7)) === bulanIni);
    const sukses = orders.filter((o) => o.status === 'success');
    const aktif = orders.filter((o) => o.status === 'pending');
    const week = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(nowMs - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short' });
      week.push({
        label,
        tanggal: key,
        n: orders.filter((o) => new Date(o.created || 0).toISOString().slice(0, 10) === key).length,
      });
    }
    const favs = (u.favs || []).map((f) => ({ produk: f.p, nama: f.n, negara: f.cn, server: f.sv }));
    return {
      user: userWeb(id),
      kpi: {
        saldo: Number(u.balance || 0),
        orderAktif: aktif.length,
        orderBulan: orderBulan.length,
        totalBelanja: sukses.reduce((n, o) => n + Number(o.price || 0), 0),
        totalOrder: orders.length,
        depositLunas: deposits.filter((d) => d.status === 'paid').reduce((n, d) => n + Number(d.amount || 0), 0),
      },
      minggu: week,
      orders: orders.sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, 40).map(orderWeb),
      deposits: deposits.sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, 20).map(depositWeb),
      favorit: favs,
    };
  }

  // ---------- admin
  function statistikAdmin() {
    const users = Object.values(D.users);
    const orders = Object.values(D.orders);
    const deposits = Object.values(D.deposits);
    const nowMs = Date.now();
    const hariIni = new Date(nowMs).toISOString().slice(0, 10);
    const dalam24 = (t) => nowMs - Number(t || 0) <= 24 * 3600 * 1000;
    const order24 = orders.filter((o) => dalam24(o.created));
    const deposit24 = deposits.filter((d) => dalam24(d.created) && d.status === 'paid');
    const sukses = orders.filter((o) => o.status === 'success');
    const chart = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(nowMs - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      chart.push({
        label: d.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short' }),
        tanggal: key,
        n: orders.filter((o) => new Date(o.created || 0).toISOString().slice(0, 10) === key).length,
      });
    }
    return {
      pengguna: users.length,
      order: orders.length,
      orderSukses: sukses.length,
      orderBatal: orders.filter((o) => o.status === 'canceled').length,
      orderKedaluwarsa: orders.filter((o) => o.status === 'expired').length,
      orderPending: orders.filter((o) => o.status === 'pending').length,
      nilaiOrder: sukses.reduce((n, o) => n + Number(o.price || 0), 0),
      omzet24: order24.reduce((n, o) => n + Number(o.price || 0), 0),
      order24: order24.length,
      deposit: deposits.length,
      depositLunas: deposits.filter((d) => d.status === 'paid').length,
      depositMasuk: deposits.filter((d) => d.status === 'paid').reduce((n, d) => n + Number(d.amount || 0), 0),
      deposit24: deposit24.reduce((n, d) => n + Number(d.amount || 0), 0),
      penggunaBaru: users.filter((u) => String(new Date(u.joined || 0).toISOString().slice(0, 10)) === hariIni).length,
      chart,
      server: (setting.servers || []).map((s, i) => ({
        nama: s.nama, aktif: s.aktif !== false, negaraDefault: s.negaraDefault || '-', tanpaNegara: !!s.tanpaNegara,
      })),
    };
  }

  function daftarPengguna(q) {
    const key = String(q || '').toLowerCase();
    const akun = Object.entries(D.webAccounts).map(([email, a]) => {
      const u = D.users[a.uid] || {};
      const orders = Object.values(D.orders).filter((o) => o.user === a.uid);
      return {
        uid: a.uid,
        email,
        nama: a.nama || u.name || 'Pengguna',
        telegram: a.telegram ? String(a.telegram) : '',
        username: u.username || '',
        telepon: a.telepon || '',
        saldo: Number(u.balance || 0),
        order: orders.length,
        belanja: orders.filter((o) => o.status === 'success').reduce((n, o) => n + Number(o.price || 0), 0),
        gabung: hariIndo(a.dibuat || u.joined || 0),
        role: userWeb(a.uid).role,
      };
    });
    const bot = Object.values(D.users)
      .filter((u) => !Object.values(D.webAccounts).some((a) => a.uid === u.id))
      .map((u) => ({
        uid: u.id,
        email: '',
        nama: u.name || 'Pengguna bot',
        telegram: String(u.id),
        username: u.username || '',
        telepon: '',
        saldo: Number(u.balance || 0),
        order: Object.values(D.orders).filter((o) => o.user === u.id).length,
        belanja: Object.values(D.orders).filter((o) => o.user === u.id && o.status === 'success').reduce((n, o) => n + Number(o.price || 0), 0),
        gabung: hariIndo(u.joined || 0),
        role: (setting.owners || []).map(String).includes(String(u.id)) ? 'admin' : 'customer',
      }));
    const semua = [...akun, ...bot];
    const hasil = key ? semua.filter((u) => (u.nama + ' ' + u.email + ' ' + u.telegram + ' ' + u.uid + ' ' + (u.username || '') + ' ' + (u.telepon || '')).toLowerCase().includes(key)) : semua;
    return hasil.sort((a, b) => b.saldo - a.saldo).slice(0, 200);
  }

  function daftarOrders(q, status) {
    let rows = Object.values(D.orders);
    if (status) rows = rows.filter((o) => o.status === status);
    const key = String(q || '').toLowerCase();
    if (key) rows = rows.filter((o) => (o.id + ' ' + o.service + ' ' + o.user + ' ' + (o.country || '')).toLowerCase().includes(key));
    return rows.sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, 200).map((o) => ({
      ...orderWeb(o),
      user: o.user,
      pemesan: (D.users[o.user] || {}).name || o.user,
    }));
  }

  function daftarDeposits(q, status) {
    let rows = Object.values(D.deposits);
    if (status) rows = rows.filter((d) => d.status === status);
    const key = String(q || '').toLowerCase();
    if (key) rows = rows.filter((d) => (d.id + ' ' + d.user).toLowerCase().includes(key));
    return rows.sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, 200).map((d) => ({
      ...depositWeb(d),
      user: d.user,
      pemesan: (D.users[d.user] || {}).name || d.user,
    }));
  }

  function saldoAdmin(uid, n) {
    n = Math.round(Number(n || 0));
    if (!D.users[String(uid)]) return { error: 'Pengguna tidak ditemukan.' };
    if (!Number.isFinite(n) || n === 0) return { error: 'Nominal tidak valid.' };
    const u = D.users[String(uid)];
    u.balance = Math.max(0, Math.round(Number(u.balance || 0) + n));
    db.save();
    return { ok: true, uid: String(uid), saldo: u.balance, nama: u.name || String(uid) };
  }

  // ---------- berita & iklan (disimpan di data web, bisa diedit admin)
  D.webContent = D.webContent || { berita: [], iklan: [] };

  // Isi pertama kali supaya halaman berita tidak kosong.
  if (!D.webContent.berita.length) {
    D.webContent.berita = [
      { id: 'N-108', tanggal: '08 Des 2026', jenis: 'Pembaruan', judul: 'Server 8 kini siap pakai untuk WhatsApp', ringkas: 'Nomor WhatsApp dari Server 8 langsung bisa dipakai tanpa menunggu antrean. Pilih Server 8 di halaman beli, lalu pilih WhatsApp.', status: 'terbit', penting: true },
      { id: 'N-107', tanggal: '06 Des 2026', jenis: 'Jaringan', judul: 'Deposit QRIS kembali normal', ringkas: 'Gangguan singkat pada penyedia QRIS sudah selesai. Saldo masuk otomatis seperti biasa, tidak ada deposit yang hilang.', status: 'terbit' },
      { id: 'N-106', tanggal: '03 Des 2026', jenis: 'Harga', judul: 'Harga Telegram turun jadi Rp 2.000', ringkas: 'Potongan harga berlaku untuk semua server selama stok tersedia. Harga di ringkasan order selalu menunjukkan harga terbaru.', status: 'terbit' },
      { id: 'N-105', tanggal: '01 Des 2026', jenis: 'Promo', judul: 'Bonus deposit pertama Rp 2.000', ringkas: 'Deposit pertama minimal Rp 10.000 dapat tambahan saldo Rp 2.000. Berlaku sampai 31 Desember untuk akun baru.', status: 'terbit', penting: true },
    ];
  }
  if (!D.webContent.iklan.length) {
    D.webContent.iklan = [
      { id: 'AD-21', nama: 'Bonus deposit pertama', isi: 'Deposit pertama minimal Rp 10.000, saldo bertambah Rp 2.000.', pemasang: 'Yatoshi', slot: 'Dasbor & Berita', tayang: '1-31 Des', status: 'aktif', klik: 128, cta: 'Isi saldo', href: 'dashboard.html#deposit' },
      { id: 'AD-20', nama: 'Panel hosting mulai Rp 1.000', isi: 'Paket 1GB sampai 10GB untuk bot, panel dan website.', pemasang: 'Yatoshi Panel', slot: 'Berita', tayang: '1-31 Des', status: 'aktif', klik: 64, cta: 'Lihat paket', href: 'index.html#harga' },
      { id: 'AD-19', nama: 'Diskon WhatsApp 10%', isi: 'Potongan untuk pembelian nomor WhatsApp selama stok tersedia.', pemasang: 'Yatoshi', slot: 'Dasbor', tayang: '20-31 Des', status: 'jeda', klik: 0, cta: 'Beli nomor', href: 'dashboard.html#beli' },
    ];
  }

  function daftarBerita() {
    return D.webContent.berita || [];
  }

  function simpanBerita(list) {
    D.webContent.berita = Array.isArray(list) ? list.slice(0, 100) : [];
    db.save();
    return { ok: true, n: D.webContent.berita.length };
  }

  function daftarIklan() {
    return D.webContent.iklan || [];
  }

  function simpanIklan(list) {
    D.webContent.iklan = Array.isArray(list) ? list.slice(0, 100) : [];
    db.save();
    return { ok: true, n: D.webContent.iklan.length };
  }

  // ---------- pengaturan toko (dipakai Panel Admin) ----------
  // Nilai disimpan di D.meta.setelan supaya owner bisa mengubahnya dari
  // website, tanpa edit file setting.js di server. setting.js tetap jadi
  // nilai awal / cadangan.
  function setelanToko() {
    const d = D.meta.setelan || {};
    const dep = d.deposit || {};
    const min = Math.max(1, Math.round(Number(dep.min ?? setting.deposit?.min) || 10000));
    const max = Math.max(min, Math.round(Number(dep.max ?? setting.deposit?.max) || 9000000));
    const bawaan = setting.deposit?.pilihan || [25000, 50000, 100000, 250000, 500000, 1000000];
    const sumber = Array.isArray(dep.pilihan) && dep.pilihan.length ? dep.pilihan : bawaan;
    let pilihan = [...new Set(sumber.map((n) => Math.round(Number(n) || 0)).filter((n) => n > 0))]
      .filter((n) => n >= min && n <= max).sort((a, b) => a - b);
    if (!pilihan.length) pilihan = [min];
    return {
      toko: String(d.toko ?? setting.botName ?? 'Yatoshi'),
      channel: String(d.channel ?? ''),
      markup: Math.max(0, Math.round(Number(d.markup ?? setting.markup) || 0)),
      deposit: { min, max, pilihan },
    };
  }

  function simpanSetelanToko(body) {
    const s = setelanToko();
    const next = { ...s };

    if (body.markup !== undefined) {
      const mk = Math.round(Number(body.markup));
      if (!Number.isFinite(mk) || mk < 0) return { error: 'Untung per nomor tidak valid.' };
      next.markup = mk;
    }
    if (body.toko !== undefined) next.toko = String(body.toko).trim().slice(0, 60) || s.toko;
    if (body.channel !== undefined) next.channel = String(body.channel).trim().slice(0, 60);

    if (body.min !== undefined || body.max !== undefined || body.pilihan !== undefined) {
      const dep = { ...s.deposit };
      if (body.min !== undefined) {
        const v = Math.round(Number(body.min));
        if (!Number.isFinite(v) || v < 1) return { error: 'Deposit minimum tidak valid.' };
        dep.min = v;
      }
      if (body.max !== undefined) {
        const v = Math.round(Number(body.max));
        if (!Number.isFinite(v) || v < 1) return { error: 'Deposit maksimum tidak valid.' };
        dep.max = v;
      }
      if (dep.max < dep.min) return { error: 'Deposit maksimum harus lebih besar atau sama dengan minimum.' };
      if (body.pilihan !== undefined) {
        const arr = Array.isArray(body.pilihan) ? body.pilihan : String(body.pilihan).split(/[,\s]+/);
        const nums = arr.map((n) => Math.round(Number(String(n).replace(/\D/g, '')))).filter((n) => n > 0);
        if (!nums.length) return { error: 'Minimal satu nominal cepat harus diisi.' };
        dep.pilihan = [...new Set(nums)].sort((a, b) => a - b).slice(0, 12);
      }
      dep.pilihan = dep.pilihan.filter((n) => n >= dep.min && n <= dep.max);
      if (!dep.pilihan.length) dep.pilihan = [dep.min];
      next.deposit = dep;
    }

    D.meta.setelan = { ...(D.meta.setelan || {}), ...next, deposit: next.deposit };
    db.save();
    return { ok: true, setelan: setelanToko() };
  }

  // ---------- rute
  // ---------- situs: banner, musik, kontak, GA, Hostinger, Nokos Web (diatur admin) ----------
  const SITUS_BAWAAN = () => ({
    gaId: '',
    musikAktif: true,
    musikUrl: '/assets/musik.mp3',
    musikJudul: String(tampilan.judulMusik || 'Welcome'),
    banner: { aktif: false, judul: 'PROMO SPESIAL AKHIR BULAN', teks: '' },
    kontak: { owner: String(tampilan.owner || ''), channel: String(tampilan.channel || ''), telegram: '', tiktok: '', instagram: '', wa: '' },
    hostinger: [],
    // Layanan yang tampil paling atas di menu Beli. Kata kunci dicocokkan dengan nama layanan.
    favorit: ['whatsapp'],
    nokosWeb: [
      { nama: 'Nokos Web 1', deskripsi: '' },
      { nama: 'Nokos Web 2', deskripsi: '' },
      { nama: 'Nokos Web 3', deskripsi: '' },
    ],
  });
  const teksAman = (v, n) => String(v ?? '').trim().slice(0, n);
  // Link hanya boleh https:// (atau kosong) supaya tidak bisa disisipi javascript: atau skema lain.
  const linkAman = (v) => {
    const u = teksAman(v, 300);
    return u === '' || /^https:\/\/[^\s]+$/.test(u) ? u : null;
  };
  function getSitus() {
    const d = SITUS_BAWAAN();
    const s = D.situs || {};
    return {
      ...d, ...s,
      banner: { ...d.banner, ...(s.banner || {}) },
      kontak: { ...d.kontak, ...(s.kontak || {}) },
      nokosWeb: Array.isArray(s.nokosWeb) && s.nokosWeb.length === 3 ? s.nokosWeb : d.nokosWeb,
      hostinger: Array.isArray(s.hostinger) ? s.hostinger : [],
    };
  }
  function simpanSitus(body) {
    const s = getSitus();
    const n = { ...s };
    if (body.gaId !== undefined) {
      const g = teksAman(body.gaId, 20).toUpperCase();
      if (g && !/^G-[A-Z0-9]{4,12}$/.test(g)) return { error: 'ID Google Analytics harus format G-XXXXXXX.' };
      n.gaId = g;
    }
    if (body.musikAktif !== undefined) n.musikAktif = !!body.musikAktif;
    if (body.musikUrl !== undefined) {
      const u = teksAman(body.musikUrl, 300);
      if (u && !(u.startsWith('/assets/') || /^https:\/\/[^\s]+$/.test(u))) return { error: 'URL musik harus /assets/... atau https://' };
      n.musikUrl = u || s.musikUrl;
    }
    if (body.musikJudul !== undefined) n.musikJudul = teksAman(body.musikJudul, 60);
    if (body.banner && typeof body.banner === 'object') {
      n.banner = { aktif: !!body.banner.aktif, judul: teksAman(body.banner.judul, 80), teks: teksAman(body.banner.teks, 300) };
    }
    if (body.kontak && typeof body.kontak === 'object') {
      const k = body.kontak;
      const tautan = { telegram: linkAman(k.telegram), tiktok: linkAman(k.tiktok), instagram: linkAman(k.instagram) };
      if (Object.values(tautan).includes(null)) return { error: 'Link kontak harus diawali https://' };
      n.kontak = {
        owner: teksAman(k.owner, 60), channel: teksAman(k.channel, 60),
        ...tautan, wa: teksAman(k.wa, 20).replace(/[^0-9+]/g, ''),
      };
    }
    if (body.favorit !== undefined) {
      const daftar = Array.isArray(body.favorit) ? body.favorit : String(body.favorit || '').split(',');
      n.favorit = daftar.map((x) => teksAman(x, 40).toLowerCase()).filter(Boolean).slice(0, 15);
    }
    if (Array.isArray(body.hostinger)) {
      if (body.hostinger.length > 20) return { error: 'Maksimal 20 paket Hostinger.' };
      const hasil = [];
      for (const h of body.hostinger) {
        const link = linkAman(h && h.link);
        if (link === null) return { error: 'Link paket Hostinger harus diawali https://' };
        hasil.push({ nama: teksAman(h && h.nama, 60), harga: teksAman(h && h.harga, 40), deskripsi: teksAman(h && h.deskripsi, 200), link });
      }
      n.hostinger = hasil.filter((h) => h.nama);
    }
    if (Array.isArray(body.nokosWeb) && body.nokosWeb.length === 3) {
      n.nokosWeb = body.nokosWeb.map((w, i) => ({
        nama: teksAman(w && w.nama, 40) || `Nokos Web ${i + 1}`,
        deskripsi: teksAman(w && w.deskripsi, 200),
      }));
    }
    D.situs = n;
    db.save();
    return { ok: true, situs: getSitus() };
  }

  // Pembatas laju sederhana per IP (memori proses). Mencegah tebak sandi & spam API.
  const LAJU = new Map();
  function kenaBatas(kunci, maks, jendelaMs = 60000) {
    const kini = Date.now();
    if (LAJU.size > 5000) LAJU.clear();
    const r = LAJU.get(kunci);
    if (!r || kini - r.mulai > jendelaMs) { LAJU.set(kunci, { mulai: kini, n: 1 }); return false; }
    r.n++;
    return r.n > maks;
  }

  const layananLain = buatLayananLain({ D, db, markup: () => Math.max(0, Math.round(Number(D.meta?.setelan?.markup ?? setting.markup) || 0)) });

  // ---------- login admin: email + sandi khusus, atau Google (Gmail yang diizinkan) ----------
  const STATE_GOOGLE = new Map();   // state OAuth -> kedaluwarsa
  const KODE_ADMIN = new Map();     // kode satu-kali -> { token, uid, nama, role, exp }
  const kadaluarsa = (m) => { const kini = Date.now(); for (const [k, v] of m) if ((v.exp || v) < kini) m.delete(k); };
  function cekSandiAdmin(sandi) {
    const [saltHex, hashHex] = String(process.env.ADMIN_SANDI_HASH || '').split(':');
    if (!saltHex || !hashHex) return false; // belum dikonfigurasi = login sandi dimatikan
    const h = crypto.scryptSync(String(sandi || ''), Buffer.from(saltHex, 'hex'), 64);
    const b = Buffer.from(hashHex, 'hex');
    return b.length === h.length && crypto.timingSafeEqual(h, b);
  }
  function sesiAdmin(email) {
    const token = tokenBaru();
    SESSIONS.set(token, { uid: 'admin', email, dibuat: Date.now(), role: 'admin' });
    return { token, uid: 'admin', nama: 'Admin', role: 'admin' };
  }
  // Akun user dari Google: pakai akun web yang emailnya sama, atau buat baru (tanpa sandi).
  function sesiUser(email, nama, foto = '') {
    let a = akunWeb(email);
    if (!a) {
      const uid = 'web_' + crypto.randomBytes(6).toString('hex');
      const namaTampil = (nama || 'Pengguna').slice(0, 40);
      D.users[uid] = D.users[uid] || { id: uid, name: namaTampil, balance: 0, joined: Date.now(), spent: 0 };
      if (setuju) setuju(uid);
      D.users[uid].avatar = foto || '';
      D.webAccounts[email] = { uid, sandi: null, nama: namaTampil, dibuat: Date.now(), telegram: null, via: 'google' };
      db.save();
      a = D.webAccounts[email];
    }
    const token = tokenBaru();
    SESSIONS.set(token, { uid: a.uid, email, dibuat: Date.now(), role: userWeb(a.uid).role });
    return { token, uid: a.uid, nama: a.nama, role: userWeb(a.uid).role };
  }
  function redirect(res, lokasi) {
    res.writeHead(302, { Location: lokasi, 'Cache-Control': 'no-store' });
    res.end();
  }
  let HOST_GOOGLE = '';
  const URL_MASUK_GOOGLE = () => konfigGoogle(HOST_GOOGLE).appUrl + '/masuk/google';

  // Dipanggil dari layani untuk dua rute yang perlu redirect (bukan JSON).
  async function googleRedirect(pathname, url, res, hostHint = '') {
    HOST_GOOGLE = hostHint;
    kadaluarsa(STATE_GOOGLE);
    if (pathname === '/api/auth/google') {
      if (!process.env.GOOGLE_CLIENT_ID) return redirect(res, URL_MASUK_GOOGLE() + '#gagal=belum-dikonfigurasi');
      const state = tokenBaru();
      STATE_GOOGLE.set(state, { exp: Date.now() + 10 * 60000 });
      return redirect(res, urlLoginGoogle(state, hostHint));
    }
    // /api/auth/google/callback
    const state = url.searchParams.get('state') || '';
    const code = url.searchParams.get('code') || '';
    if (!STATE_GOOGLE.has(state) || !code) return redirect(res, URL_MASUK_GOOGLE() + '#gagal=state');
    STATE_GOOGLE.delete(state);
    let profil;
    try { profil = await profilDariKodeGoogle(code, hostHint); }
    catch (e) { console.error('[google-admin]', e.message); return redirect(res, URL_MASUK_GOOGLE() + '#gagal=verifikasi'); }
    // Gmail admin -> panel admin. Gmail lain -> akun user (dibuat otomatis kalau belum ada).
    const sesi = emailAdminDiizinkan(profil.email) ? sesiAdmin(profil.email) : sesiUser(profil.email, profil.nama, profil.foto);
    const kode = tokenBaru();
    KODE_ADMIN.set(kode, { ...sesi, exp: Date.now() + 60000 });
    return redirect(res, URL_MASUK_GOOGLE() + '#kode=' + kode);
  }
  const routes = {
    ...layananLain,

    'POST /api/auth/admin': async (body) => {
      const id = String(body.id || body.email || '').trim().toLowerCase().slice(0, 80);
      const idAdmin = String(process.env.ADMIN_ID || '').trim().toLowerCase();
      const boleh = (idAdmin && id === idAdmin) || emailAdminDiizinkan(id);
      if (!id || !boleh || !cekSandiAdmin(body.sandi)) {
        return { ok: false, error: 'ID atau sandi admin salah.' };
      }
      return { ok: true, ...sesiAdmin(id) };
    },

    'POST /api/auth/admin/tukar': async (body) => {
      kadaluarsa(KODE_ADMIN);
      const kode = String(body.kode || '');
      const data = KODE_ADMIN.get(kode);
      KODE_ADMIN.delete(kode); // sekali pakai
      if (!data) return { ok: false, error: 'Kode sudah tidak berlaku. Ulangi login Google.' };
      const { exp, ...sesi } = data;
      return { ok: true, ...sesi };
    },
    'GET /api/config': async () => {
      const s = setelanToko();
      return {
        ok: true,
        brand: 'Yatoshi',
        bot: namaBot() ? '@' + namaBot() : '',
        botUsername: namaBot(),
        markup: s.markup,
        deposit: s.deposit,
        servers: serverList(),
        layananPopuler: setting.layananPopuler || [],
        channel: tampilan.channel || '',
        owner: tampilan.owner || '',
        loginTelepon: saluranTelepon(),
      };
    },

    'GET /api/situs': async () => ({ ok: true, situs: getSitus() }),

    'POST /api/admin/situs': async (body, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      const r = simpanSitus(body);
      if (r.error) return { ok: false, error: r.error };
      return r;
    },

    'POST /api/profil/foto': async (body, ctx) => {
      if (!ctx.uid) return { ok: false, error: 'Masuk dulu.' };
      const u = D.users[ctx.uid];
      if (!u) return { ok: false, error: 'Akun tidak ditemukan.' };
      if (body.hapus) { u.avatar = ''; db.save(); return { ok: true, avatar: '' }; }
      const data = String(body.dataUrl || '');
      if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) return { ok: false, error: 'Foto harus PNG, JPG, atau WEBP.' };
      if (data.length > 300000) return { ok: false, error: 'Ukuran foto maksimal sekitar 200 KB. Kecilkan dulu.' };
      u.avatar = data;
      db.save();
      return { ok: true, avatar: data };
    },

    'POST /api/profil': async (body, ctx) => {
      if (!ctx.uid) return { ok: false, error: 'Masuk dulu.' };
      const nama = teksAman(body.nama, 40);
      if (nama.length < 2) return { ok: false, error: 'Nama minimal 2 huruf.' };
      if (!/^[\p{L}\p{M} .'-]+$/u.test(nama)) return { ok: false, error: 'Nama hanya boleh huruf, spasi, titik, apostrof, atau tanda hubung.' };
      D.users[ctx.uid] = D.users[ctx.uid] || { id: ctx.uid, name: nama, balance: 0, joined: Date.now(), spent: 0 };
      D.users[ctx.uid].name = nama;
      D.users[ctx.uid].profilLengkap = true;
      const akun = Object.values(D.webAccounts).find((a) => a.uid === ctx.uid);
      if (akun) akun.nama = nama;
      db.save();
      return { ok: true, nama };
    },

    'GET /api/admin/setting': async (_b, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      return { ok: true, setelan: setelanToko() };
    },

    'POST /api/admin/setting': async (body, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      const r = simpanSetelanToko(body);
      if (r.error) return { ok: false, error: r.error };
      return r;
    },

    'POST /api/auth/register': async (body) => {
      const r = daftarAkun(body);
      if (r.error) return { ok: false, error: r.error };
      const s = masukWeb(body);
      return { ok: true, ...s };
    },

    'POST /api/auth/login': async (body) => {
      const r = masukWeb(body);
      if (r.error) return { ok: false, error: r.error };
      return { ok: true, ...r };
    },

    'POST /api/auth/logout': async (_b, ctx) => ({ ok: true, ...keluarWeb(ctx.token) }),

    'GET /api/auth/me': async (_b, ctx) => {
      const u = userWeb(ctx.uid);
      return { ok: true, user: u };
    },

    'POST /api/auth/telegram/minta': async () => {
      const r = mintaLoginTelegram();
      return { ok: true, ...r };
    },

    'POST /api/auth/telegram/verifikasi': async (body) => {
      const r = verifikasiTelegram(body);
      if (r.error) return { ok: false, error: r.error };
      return { ok: true, ...r };
    },

    'POST /api/auth/telepon/minta': async (body, ctx) => {
      const h = ctx.req?.headers || {};
      const ip = String(h['cf-connecting-ip'] || h['x-forwarded-for'] || 'anon').split(',')[0].trim();
      const r = await mintaKodeTelepon(body, ip);
      if (r.error) return { ok: false, error: r.error };
      return { ok: true, ...r };
    },

    'POST /api/auth/telepon/verifikasi': async (body) => {
      const r = verifikasiTelepon(body);
      if (r.error) return { ok: false, error: r.error };
      return { ok: true, ...r };
    },

    'GET /api/negara': async (_b, ctx) => {
      const server = ctx.query.get('server');
      const list = await negaraList(server);
      return { ok: true, negara: list };
    },

    'GET /api/layanan': async (_b, ctx) => {
      const server = ctx.query.get('server') || '4';
      const negara = ctx.query.get('negara') || 'id';
      const list = await layananList(server, negara);
      return { ok: true, layanan: list };
    },

    // Pesanan terbaru dari data asli, disamarkan. Tidak menampilkan nama, akun, atau nomor utuh.
    'GET /api/feed-pesanan': async () => {
      const samar = (n) => { const d = String(n || '').replace(/\D/g, ''); return d.length > 6 ? d.slice(0, 4) + '***' + d.slice(-2) : '***'; };
      const list = Object.values(D.orders || {})
        .filter((o) => o && o.created && o.service && o.status !== 'cancel' && o.status !== 'refund')
        .sort((a, b) => (b.created || 0) - (a.created || 0))
        .slice(0, 10)
        .map((o) => ({ layanan: String(o.service), negara: String(o.country || ''), nomor: samar(o.number || o.phone), waktu: Number(o.created) }));
      return { ok: true, pesanan: list };
    },
    'GET /api/dashboard': async (_b, ctx) => ({ ok: true, ...ringkasan(ctx.uid) }),

    'POST /api/order': async (body, ctx) => {
      if (!beli) return { ok: false, error: 'Fitur order belum siap.' };
      try {
        const r = await beli(ctx.uid, { server: body.server, negara: body.negara, produk: body.produk, provider: body.provider });
        if (r?.error) return { ok: false, error: r.error };
        return { ok: true, order: orderWeb(r.order), sisa: r.sisa };
      } catch (e) {
        return { ok: false, error: String(e.message || 'Order gagal') };
      }
    },

    'GET /api/order': async (_b, ctx) => {
      const id = ctx.query.get('id');
      const o = D.orders[id];
      if (!o || o.user !== String(ctx.uid)) return { ok: false, error: 'Order tidak ditemukan.' };
      return { ok: true, order: orderWeb(o) };
    },

    'POST /api/order/cek': async (body, ctx) => {
      if (!cek) return { ok: false, error: 'Fitur cek belum siap.' };
      try {
        const o = await cek(ctx.uid, body.id);
        return { ok: true, order: orderWeb(o), pesan: o.pesan };
      } catch (e) {
        return { ok: false, error: String(e.message || 'Gagal cek status') };
      }
    },

    'POST /api/order/batal': async (body, ctx) => {
      if (!batal) return { ok: false, error: 'Fitur batal belum siap.' };
      try {
        const o = await batal(ctx.uid, body.id);
        return { ok: true, order: orderWeb(o) };
      } catch (e) {
        return { ok: false, error: String(e.message || 'Gagal membatalkan') };
      }
    },

    'POST /api/order/resend': async (body, ctx) => {
      if (!resend) return { ok: false, error: 'Fitur resend belum siap.' };
      try {
        const o = await resend(ctx.uid, body.id);
        return { ok: true, order: orderWeb(o) };
      } catch (e) {
        return { ok: false, error: String(e.message || 'Gagal mengirim ulang') };
      }
    },

    'POST /api/deposit': async (body, ctx) => {
      if (!depositBaru) return { ok: false, error: 'Fitur deposit belum siap.' };
      try {
        const r = await depositBaru(ctx.uid, body.nominal);
        if (r?.error) return { ok: false, error: r.error };
        return { ok: true, deposit: r.deposit, qris: r.qris, payUrl: r.payUrl, qrText: r.qrText };
      } catch (e) {
        return { ok: false, error: String(e.message || 'Gagal membuat tagihan') };
      }
    },

    'POST /api/deposit/cek': async (body, ctx) => {
      if (!cekDeposit) return { ok: false, error: 'Fitur cek deposit belum siap.' };
      try {
        const r = await cekDeposit(ctx.uid, body.id);
        return { ok: true, deposit: r.deposit, status: r.status };
      } catch (e) {
        return { ok: false, error: String(e.message || 'Gagal cek pembayaran') };
      }
    },

    'POST /api/deposit/batal': async (body, ctx) => {
      if (!batalDeposit) return { ok: false, error: 'Fitur batal deposit belum siap.' };
      try {
        const r = await batalDeposit(ctx.uid, body.id);
        return { ok: true, deposit: r.deposit, status: r.status };
      } catch (e) {
        return { ok: false, error: String(e.message || 'Gagal membatalkan tagihan') };
      }
    },

    // Semua tagihan milik user yang masih menunggu pembayaran (tidak dipotong
    // 20 baris seperti ringkasan dasbor), supaya user bisa managingnya sendiri.
    'GET /api/deposit/pending': async (_b, ctx) => {
      const id = String(ctx.uid);
      const nowMs = Date.now();
      const rows = Object.values(D.deposits)
        .filter((d) => d.user === id && d.status === 'pending')
        .sort((a, b) => (b.created || 0) - (a.created || 0))
        .map((d) => ({ ...depositWeb(d), kedaluwarsa: d.expires || 0, lewat: nowMs > (d.expires || 0) }));
      return { ok: true, pending: rows };
    },

    'GET /api/berita': async () => ({ ok: true, berita: daftarBerita() }),    'POST /api/berita': async (body, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      return { ok: true, ...simpanBerita(body.list) };
    },

    'GET /api/iklan': async () => ({ ok: true, iklan: daftarIklan() }),
    'POST /api/iklan': async (body, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      return { ok: true, ...simpanIklan(body.list) };
    },

    'GET /api/admin/statistik': async (_b, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      return { ok: true, ...statistikAdmin() };
    },

    'GET /api/admin/pengguna': async (_b, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      return { ok: true, pengguna: daftarPengguna(ctx.query.get('q')) };
    },

    'GET /api/admin/order': async (_b, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      return { ok: true, order: daftarOrders(ctx.query.get('q'), ctx.query.get('status')) };
    },

    'GET /api/admin/deposit': async (_b, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      return { ok: true, deposit: daftarDeposits(ctx.query.get('q'), ctx.query.get('status')) };
    },

    'POST /api/admin/saldo': async (body, ctx) => {
      if (ctx.role !== 'admin') return { ok: false, error: 'Khusus admin.' };
      // Boleh pakai uid langsung, atau "rujukan": @username Telegram / ID / email / nomor HP.
      let uid = body.uid;
      if (!uid && body.rujukan) {
        const c = core.cariUser(body.rujukan);
        if (c.error) return { ok: false, error: c.error };
        uid = c.id;
      }
      const r = saldoAdmin(uid, body.nominal);
      if (!r.error && D.users[String(uid)]) {
        const u = D.users[String(uid)];
        r.username = u.username || '';
        // Beri tahu pemilik akun Telegram lewat bot (akun web murni tidak punya chat, kegagalan diabaikan).
        const n = Math.round(Number(body.nominal));
        try { core.__bridge?.notify?.(String(uid), { text: `${n > 0 ? '✅ Saldo ditambah' : '➖ Saldo dikurangi'} ${Math.abs(n).toLocaleString('id-ID')} oleh admin.\nSaldo sekarang: *${r.saldo.toLocaleString('id-ID')}*` }); } catch { /* abaikan */ }
      }
      if (r.error) return { ok: false, error: r.error };
      return { ok: true, ...r };
    },
  };

  // ---------- server HTTP
  const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
    '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff',
  };

  const webRoot = path.join(root, '..', 'prototype');

  async function bacaBody(req) {
    const chunks = [];
    let n = 0;
    for await (const c of req) {
      n += c.length;
      if (n > 2 * 1024 * 1024) throw new Error('Body terlalu besar');
      chunks.push(c);
    }
    if (!chunks.length) return {};
    const raw = Buffer.concat(chunks).toString('utf8');
    const ct = String(req.headers['content-type'] || '');
    if (ct.includes('application/json')) { try { return JSON.parse(raw); } catch { return {}; } }
    if (ct.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
    try { return JSON.parse(raw); } catch { return {}; }
  }

  function kirim(res, code, obj) {
    const s = JSON.stringify(obj);
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(s),
      'Cache-Control': 'no-store',
    });
    res.end(s);
  }

  async function layani(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);

    if (req.method === 'OPTIONS') return kirim(res, 204, {});

    if (pathname.startsWith('/api/')) {
      // Di belakang Cloudflare, IP asli ada di cf-connecting-ip (tidak bisa dipalsukan klien).
      const ip = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || 'anon').split(',')[0].trim();
      const auth = pathname.startsWith('/api/auth/') && pathname !== '/api/auth/me';
      if (kenaBatas(ip + '|' + (auth ? 'auth' : 'api'), auth ? 20 : 240)) {
        return kirim(res, 429, { ok: false, error: 'Terlalu banyak permintaan. Coba lagi sebentar.' });
      }
    }

    // Webhook Telegram: POST /tg/webhook (di luar /api, jadi ditangani khusus).
    // Telegram mengirim secret token di header; update tanpa secret yang benar
    // ditolak supaya orang lain tidak bisa memalsukan update bot.
    if (pathname === '/tg/webhook') {
      if (req.method !== 'POST') return kirim(res, 405, { ok: false, error: 'Gunakan POST.' });
      const secret = String(req.headers['x-telegram-bot-api-secret-token'] || '');
      if (!webhookSecret || secret !== webhookSecret) return kirim(res, 403, { ok: false, error: 'Secret tidak cocok.' });
      if (!onTelegramUpdate) return kirim(res, 503, { ok: false, error: 'Webhook tidak aktif.' });
      try {
        const body = await bacaBody(req);
        onTelegramUpdate(body).catch((e) => console.error('[tg-webhook]', e));
        return kirim(res, 200, { ok: true });
      } catch (e) {
        return kirim(res, 400, { ok: false, error: String(e.message || 'Body tidak valid') });
      }
    }

    if (pathname === '/api/auth/google' || pathname === '/api/auth/google/callback') {
      if (req.method !== 'GET') return kirim(res, 405, { ok: false, error: 'Gunakan GET.' });
      return googleRedirect(pathname, url, res, String(req.headers['x-forwarded-host'] || req.headers.host || ''));
    }

    // API
    if (pathname.startsWith('/api/')) {
      const key = req.method + ' ' + pathname;
      const fn = routes[key];
      if (!fn) return kirim(res, 404, { ok: false, error: 'Endpoint tidak ditemukan.' });
      // auth
      let uid = null, role = 'customer';
      const auth = String(req.headers.authorization || '');
      const bearer = auth.startsWith('Bearer ') ? auth.slice(7) : '';
      // GET berita/iklan/config tetap publik; POST berita/iklan butuh sesi
      // (handler-nya sendiri yang memeriksa role admin).
      const publik = pathname === '/api/config' || (pathname.startsWith('/api/auth/') && pathname !== '/api/auth/me') ||
        (req.method === 'GET' && (pathname === '/api/berita' || pathname === '/api/iklan' || pathname === '/api/situs'));
      if (!publik) {
        const s = sesi(bearer);
        if (!s) return kirim(res, 401, { ok: false, error: 'Sesi habis. Masuk lagi.' });
        uid = s.uid; role = s.role;
      }
      try {
        const body = req.method === 'POST' ? await bacaBody(req) : {};
        const out = await fn(body, { uid, role, token: bearer, query: url.searchParams, req });
        return kirim(res, 200, out);
      } catch (e) {
        console.error('[webapi]', pathname, e);
        return kirim(res, 500, { ok: false, error: String(e.message || 'Kesalahan server') });
      }
    }

    // file statis dari folder prototype
    let rel = pathname === '/' ? '/index.html' : pathname;
    const target = path.join(webRoot, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
    if (!target.startsWith(webRoot)) return kirim(res, 403, { ok: false, error: 'Forbidden' });
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      return kirim(res, 404, { ok: false, error: 'Not found' });
    }
    if (!fs.existsSync(target)) {
      // fallback: Pretty URL -> .html
      const alt = target + '.html';
      if (fs.existsSync(alt)) return kirim(res, 200, fs.readFileSync(alt));
      return kirim(res, 404, { ok: false, error: 'Halaman tidak ditemukan.' });
    }
    const ext = path.extname(target).toLowerCase();
    const buf = fs.readFileSync(target);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': buf.length,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
    });
    res.end(buf);
  }

  db.save();

  return { layani, routes, ringkasan, linkTelegram, TGLINKS, sessions: SESSIONS };
}
