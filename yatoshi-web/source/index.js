// Bot Telegram order nomor OTP + deposit QRIS Dipay. Jalankan: npm start
//
// Entry server lama (bot + API + halaman dalam satu proses node http).
// Production sekarang memakai Next.js: lihat /root/webstore/app dan
// instrumentation.js. Logika bot ada di lib/bot.js supaya kedua entry
// memakai kode yang sama.
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';
import setting from './setting.js';
import tampilan from './tampilan.js';
import opsi from './fitur.config.js';
import kebijakan from './kebijakan.js';
import { createCore } from './lib/core.js';
import { buatWebApi } from './lib/webapi.js';
import { buatPengirim, buatBot } from './lib/bot.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = String(setting.telegram?.token || '');
if (!/^\d+:[\w-]{30,}$/.test(TOKEN)) {
  console.error('[!] Token bot Telegram belum benar di setting.js (telegram.token). Buat bot lewat @BotFather.');
  process.exit(1);
}

// ---------- pengirim Telegram (dipakai core untuk notifikasi) ----------
const pengirim = buatPengirim({ setting, tampilan, opsi, root: DIR });

const core = createCore({
  setting,
  tampilan,
  opsi,
  kebijakan,
  root: DIR,
  platform: 'tg',
  dataFile: path.join(DIR, 'data', 'database.json'),
  notify: (uid, s) => pengirim.send(uid, s),
  sendFile: pengirim.sendFile,
});

// ---------- Website Yatoshi (API + halaman) ----------
// Bot dan website jalan di SATU proses: satu core, satu file database.
// Jadi order di web, saldo, dan OTP masuk kelihatan juga di bot, dan sebaliknya.
const PORT_WEB = Number(process.env.WEB_PORT || 8080);
const WEBHOOK_SECRET = process.env.TG_WEBHOOK_SECRET || 'yatoshi-webhook-secret';
let bot;
const webApi = buatWebApi({
  core,
  D: core.__D,
  db: core.__db,
  setting,
  tampilan,
  dataFile: path.join(DIR, 'data', 'database.json'),
  root: DIR,
  onTelegramUpdate: (u) => bot.handleUpdate(u),
  webhookSecret: WEBHOOK_SECRET,
});
const serverWeb = http.createServer((req, res) => {
  webApi.layani(req, res).catch((e) => {
    console.error('[web] ', e);
    try { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: 'Kesalahan server' })); } catch { /* ignore */ }
  });
});
serverWeb.listen(PORT_WEB, '0.0.0.0', () => console.log(`[Web] website jalan di http://127.0.0.1:${PORT_WEB}`));

// ---------- bot Telegram ----------
bot = buatBot({ pengirim, core, webApi, setting, tampilan, opsi, root: DIR });

process.on('unhandledRejection', (e) => console.error('[unhandled]', e?.message || e));
bot.start().catch((e) => {
  console.error('[Telegram] gagal start:', e.message);
  process.exit(1);
});
