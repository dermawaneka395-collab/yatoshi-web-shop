import fs from 'fs';
// Singleton backend Yatoshi untuk production Next.js.
// Satu proses = satu core = satu file database, sama seperti entry lama
// (source/index.js). Modul ini hanya boleh dijalankan di server (runtime Node).
import path from 'path';
import { fileURLToPath } from 'url';
import setting from '../source/setting.js';
import tampilan from '../source/tampilan.js';
import opsi from '../source/fitur.config.js';
import kebijakan from '../source/kebijakan.js';
import { createCore } from '../source/lib/core.js';
import { buatWebApi } from '../source/lib/webapi.js';
import { buatPengirim, buatBot } from '../source/lib/bot.js';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'source');
// Folder data (database, sesi, login Telegram). Di Railway diarahkan ke Volume lewat DATA_DIR,
// supaya tidak ikut hilang saat build ulang. Kosong = folder source/data seperti biasa.
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(SRC, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DATA = path.join(DATA_DIR, 'database.json');
const WEBHOOK_SECRET = process.env.TG_WEBHOOK_SECRET || 'yatoshi-webhook-secret';

function buat() {
  const pengirim = buatPengirim({ setting, tampilan, opsi, root: SRC });
  let bot;
  const core = createCore({
    setting,
    tampilan,
    opsi,
    kebijakan,
    root: SRC,
    platform: 'tg',
    dataFile: DATA,
    notify: (uid, s) => pengirim.send(uid, s),
    sendFile: pengirim.sendFile,
  });
  const webApi = buatWebApi({
    core,
    D: core.__D,
    db: core.__db,
    setting,
    tampilan,
    dataFile: DATA,
    root: SRC,
    onTelegramUpdate: (u) => bot.handleUpdate(u),
    webhookSecret: WEBHOOK_SECRET,
  });
  bot = buatBot({ pengirim, core, webApi, setting, tampilan, opsi, root: SRC });
  return { core, webApi, bot, setting, tampilan, opsi, sourceDir: SRC };
}

export function getBackend() {
  // Simpan di globalThis supaya hot reload / beberapa modul tidak membuat core ganda.
  if (!globalThis.__yatoshiBackend) globalThis.__yatoshiBackend = buat();
  return globalThis.__yatoshiBackend;
}

/// Jalankan bot Telegram sekali per proses. Di production dipanggil dari
/// instrumentation.js; di dev/test bisa dimatikan dengan YATOSHI_BOT=off.
export function startBot() {
  if (globalThis.__yatoshiBotPromise) return globalThis.__yatoshiBotPromise;
  if (process.env.YATOSHI_BOT === 'off') return Promise.resolve({ skipped: true });
  const b = getBackend();
  globalThis.__yatoshiBotPromise = b.bot.start().catch((e) => {
    console.error('[Telegram] gagal start:', e.message);
    globalThis.__yatoshiBotPromise = null; // izinkan percobaan ulang
    throw e; // dilempar supaya instrumentation mencoba lagi
  });
  return globalThis.__yatoshiBotPromise;
}
