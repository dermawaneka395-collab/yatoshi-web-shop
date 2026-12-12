/// Adapter Telegram untuk mesin order Yatoshi.
/// Dipakai dua entry: source/index.js (server lama) dan production Next.js
/// (instrumentation.js). Semua yang berhubungan dengan Bot API ada di sini,
/// jadi logika core tidak tahu apa-apa soal Telegram.
import fs from 'fs';
import path from 'path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = (s) => {
  // Isi \u0001...\u0001 (data akun) disimpan dulu agar tanda * _ ` di password tidak diubah.
  const asli = [];
  return esc(s)
    .replace(/\u0001([^\u0001\n]*)\u0001/g, (_, x) => '\u0002' + (asli.push(x) - 1) + '\u0002')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\*([^*\n]+)\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s.,)!?]|$)/gm, '$1<i>$2</i>')
    .replace(/\u0002(\d+)\u0002/g, (_, i) => '<code>' + asli[i] + '</code>');
};
const kb = (rows) => (rows?.length ? { inline_keyboard: rows.map((r) => r.map((b) => ({ text: b.label.slice(0, 60), ...(b.style ? { style: b.style } : {}), ...(b.url ? { url: b.url } : { callback_data: b.id.slice(0, 64) }) }))) } : undefined);

/// Bagian pengiriman: token, kirim/edit pesan, media, unduh dokumen.
export function buatPengirim({ setting, tampilan, opsi, root }) {
  const TOKEN = String(setting.telegram?.token || '');
  const API = 'https://api.telegram.org/bot' + TOKEN + '/';
  const FILE_API = 'https://api.telegram.org/file/bot' + TOKEN + '/';

  async function tg(method, body, timeout = 30000) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeout);
    try {
      const r = await fetch(API + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
      const j = await r.json();
      if (!j.ok) {
        if (j.error_code === 429) await sleep(((j.parameters?.retry_after) || 3) * 1000);
        const e = new Error(j.description || 'Telegram error');
        e.code = j.error_code;
        throw e;
      }
      return j.result;
    } finally {
      clearTimeout(t);
    }
  }

  // Download dokumen Telegram (buat /addsc auto-upload & /promote via file .txt) ke folder
  // sementara, return path lokalnya. Dipanggil cuma kalau ukuran file wajar (<=20MB, batas
  // Bot API) dan setelah validasi pengirim adalah owner (dicek sebelum memanggil ini).
  async function downloadDokumen(doc) {
    const f = await tg('getFile', { file_id: doc.file_id });
    const r = await fetch(FILE_API + f.file_path, { signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('Gagal download file dari Telegram (HTTP ' + r.status + ')');
    const buf = Buffer.from(await r.arrayBuffer());
    const dir = path.join(root, 'data', 'tmp_upload');
    fs.mkdirSync(dir, { recursive: true });
    const localPath = path.join(dir, Date.now() + '_' + Math.random().toString(36).slice(2) + '_' + (doc.file_name || 'file'));
    fs.writeFileSync(localPath, buf);
    return localPath;
  }

  // ---------- Media (banner & musik) ----------
  const mediaId = {}; // file_id hasil upload pertama, supaya tidak upload berulang
  async function sendMedia(chat, method, field, src, extra) {
    if (mediaId[field] || /^https?:\/\//.test(src)) return tg(method, { chat_id: chat, [field]: mediaId[field] || src, ...extra });
    const file = path.resolve(root, src);
    const fd = new FormData();
    fd.append('chat_id', String(chat));
    fd.append(field, new Blob([fs.readFileSync(file)]), path.basename(file));
    for (const [k, v] of Object.entries(extra)) if (v !== undefined) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    const j = await (await fetch(API + method, { method: 'POST', body: fd, signal: AbortSignal.timeout(60000) })).json();
    if (!j.ok) throw new Error(j.description || 'Telegram error');
    mediaId[field] = field === 'photo' ? j.result.photo?.at(-1)?.file_id : j.result.audio?.file_id;
    return j.result;
  }
  // Foto dari bot hanya dua: banner menu dan QR deposit.
  const isBanner = (msg) => !!msg.photo && !/Tagihan Deposit/.test(msg.caption || '');
  const muatCaption = (s) => s.text.length <= 1024;

  const react = (m) => {
    const list = tampilan.reaksi || [];
    if (!list.length) return;
    const emoji = list[Math.floor(Math.random() * list.length)];
    tg('setMessageReaction', { chat_id: m.chat.id, message_id: m.message_id, reaction: [{ type: 'emoji', emoji }] }).catch(() => {});
  };

  async function animasi(chat) {
    const jeda = Math.max(250, Number(tampilan.jedaAnimasiMs) || 400);
    const frames = ['🚀 Menyiapkan menu...\n▰▱▱▱▱ 20%', '⚡ Memuat layanan...\n▰▰▰▱▱ 60%', '✨ Hampir siap...\n▰▰▰▰▱ 80%', '🎉 Selamat datang!\n▰▰▰▰▰ 100%'];
    try {
      const m = await tg('sendMessage', { chat_id: chat, text: frames[0] });
      for (const text of frames.slice(1)) {
        await sleep(jeda);
        await tg('editMessageText', { chat_id: chat, message_id: m.message_id, text });
      }
      await sleep(jeda);
      await tg('deleteMessage', { chat_id: chat, message_id: m.message_id });
    } catch (e) {
      console.error('[tg] animasi:', e.message);
    }
  }

  const musik = (chat) => tampilan.musik && sendMedia(chat, 'sendAudio', 'audio', tampilan.musik, { title: tampilan.judulMusik || 'Welcome', performer: setting.botName })
    .catch((e) => console.error('[tg] kirim musik gagal:', e.message));

  // ---------- Menu Rich Message ----------
  // Semua layar (bukan cuma menu utama) dikirim jadi satu kotak rich message. Gambar banner file lokal
  // TIDAK ditempel di sini (percobaan base64 kemarin bikin Telegram menolak dengan RICH_MESSAGE_TEXT_TOO_LONG,
  // limitnya jauh lebih kecil dari dugaan) — banner lokal tetap dikirim terpisah lewat sambut(). Hanya banner
  // berupa URL (http/https) yang ditempel di sini, karena itu cuma link pendek, bukan isi gambarnya.
  const pakaiKotak = () => opsi.menuKotak !== false;
  // Layar tanpa .rich sendiri (hasil modul lain) diubah otomatis: baris kosong jadi jarak paragraf, baris biasa jadi <br/>.
  const autoRich = (text) => '<p>' + html(text).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br/>') + '</p>';
  const isiKotak = (s) => {
    const gambar = s.banner && /^https?:\/\//.test(tampilan.banner || '') ? `<img src="${esc(tampilan.banner).replace(/"/g, '%22')}"/>` : '';
    return { html: gambar + (s.rich || autoRich(s.text)) };
  };

  async function send(chat, s) {
    const markup = kb(s.buttons);
    if (!s.photo && pakaiKotak()) {
      try {
        return await tg('sendRichMessage', { chat_id: chat, rich_message: isiKotak(s), reply_markup: markup });
      } catch (e) {
        console.error('[tg] menu kotak gagal, pakai menu biasa:', e.message);
      }
    }
    if (s.photo) {
      try {
        return await tg('sendPhoto', { chat_id: chat, photo: s.photo, caption: html(s.text).slice(0, 1024), parse_mode: 'HTML', reply_markup: markup });
      } catch (e) {
        console.error('[tg] kirim QR gagal, kirim teks saja:', e.message);
      }
    }
    if (s.banner && tampilan.banner && muatCaption(s)) {
      try {
        return await sendMedia(chat, 'sendPhoto', 'photo', tampilan.banner, { caption: html(s.text), parse_mode: 'HTML', reply_markup: markup });
      } catch (e) {
        console.error('[tg] kirim banner gagal, kirim teks saja:', e.message);
      }
    }
    return tg('sendMessage', { chat_id: chat, text: html(s.text).slice(0, 4096), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: markup });
  }

  async function edit(chat, msg, s) {
    if (s.photo) {
      await send(chat, s);
      return;
    }
    if (pakaiKotak()) {
      if (!msg.photo) {
        try {
          await tg('editMessageText', { chat_id: chat, message_id: msg.message_id, rich_message: isiKotak(s), reply_markup: kb(s.buttons) });
          return;
        } catch (e) {
          if (/not modified/i.test(e.message)) return;
          console.error('[tg] edit menu kotak:', e.message);
        }
      }
      await send(chat, s);
      if (!msg.photo || isBanner(msg)) await tg('deleteMessage', { chat_id: chat, message_id: msg.message_id }).catch(() => {});
      return;
    }
    const banner = isBanner(msg);
    if (banner && muatCaption(s)) {
      try {
        await tg('editMessageCaption', { chat_id: chat, message_id: msg.message_id, caption: html(s.text), parse_mode: 'HTML', reply_markup: kb(s.buttons) });
      } catch (e) {
        if (!/not modified/i.test(e.message)) await send(chat, s);
      }
      return;
    }
    // Ganti jenis pesan (teks <-> foto): kirim baru. Pesan QR dibiarkan.
    if (msg.photo || (s.banner && tampilan.banner)) {
      await send(chat, s);
      if (!msg.photo || banner) await tg('deleteMessage', { chat_id: chat, message_id: msg.message_id }).catch(() => {});
      return;
    }
    try {
      await tg('editMessageText', { chat_id: chat, message_id: msg.message_id, text: html(s.text).slice(0, 4096), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: kb(s.buttons) });
    } catch (e) {
      if (!/not modified/i.test(e.message)) await send(chat, s);
    }
  }

  async function sendFile(uid, file, name, caption) {
    const fd = new FormData();
    fd.append('chat_id', String(uid));
    fd.append('caption', caption.slice(0, 1024));
    fd.append('document', new Blob([fs.readFileSync(file)], { type: 'application/zip' }), name);
    const j = await (await fetch(API + 'sendDocument', { method: 'POST', body: fd, signal: AbortSignal.timeout(120000) })).json();
    if (!j.ok) throw new Error(j.description || 'Telegram error');
  }

  return { tg, send, edit, sendFile, sendMedia, downloadDokumen, animasi, react, html, esc };
}

/// Bagian perilaku bot: update handler, gerbang join channel, webhook/polling.
export function buatBot({ pengirim, core, webApi, setting, tampilan, opsi, root }) {
  const { tg, send, edit } = pengirim;

  const nameOf = (f) => [f?.first_name, f?.last_name].filter(Boolean).join(' ') || f?.username || '';
  const isOwnerId = (uid) => (setting.owners || []).map(String).includes(String(uid));

  // ---------- Wajib join channel ----------
  const linkChannel = () => tampilan.channelLink || (String(tampilan.channel).startsWith('@') ? 'https://t.me/' + tampilan.channel.slice(1) : '');
  const joined = new Map(); // uid -> berlaku sampai
  async function sudahJoin(uid, paksa = false) {
    if (!tampilan.channel || !tampilan.wajibJoin || !linkChannel()) return true;
    if ((setting.owners || []).map(String).includes(String(uid))) return true;
    if (!paksa && joined.get(uid) > Date.now()) return true;
    try {
      const m = await tg('getChatMember', { chat_id: tampilan.channel, user_id: uid });
      const ya = ['creator', 'administrator', 'member'].includes(m.status) || (m.status === 'restricted' && m.is_member);
      if (ya) joined.set(uid, Date.now() + 5 * 60000);
      else joined.delete(uid);
      return ya;
    } catch (e) {
      if (/PARTICIPANT_ID_INVALID|user not found/i.test(e.message)) return false;
      // Salah pengaturan (bot belum admin / channel salah): jangan kunci semua pengguna.
      console.error('[channel] cek join gagal, pastikan bot admin channel:', e.message);
      return true;
    }
  }
  const gerbang = () => ({
    text: '🔒 *Join Channel Dulu*\n\nUntuk memakai bot, silakan join channel kami. Info dan bukti transaksi dikirim di sana.\n\n_Setelah join, tekan ✅ Sudah Join._',
    buttons: [[{ label: '📢 Join Channel', url: linkChannel(), style: 'primary' }], [{ label: '✅ Sudah Join', id: 'cekjoin', style: 'success' }]],
    banner: true,
  });

  async function sambut(chat, from, r) {
    core.seen(chat, nameOf(from), from?.username);
    core.started(chat);
    core.masuk(chat);
    if (tampilan.animasi) await pengirim.animasi(chat);
    // Menu kotak tidak bisa memuat file banner lokal (Telegram menolak rich message yang membawa
    // gambar sebagai data base64), jadi banner dikirim terpisah sebagai foto.
    if (opsi.menuKotak !== false && tampilan.banner && !/^https?:/.test(tampilan.banner)) {
      await pengirim.sendMedia(chat, 'sendPhoto', 'photo', tampilan.banner, {}).catch((e) => console.error('[tg] banner:', e.message));
    }
    await send(chat, r);
    await musik(chat);
  }
  const musik = (chat) => tampilan.musik && pengirim.sendMedia(chat, 'sendAudio', 'audio', tampilan.musik, { title: tampilan.judulMusik || 'Welcome', performer: setting.botName })
    .catch((e) => console.error('[tg] kirim musik gagal:', e.message));

  // Dokumen (.zip / .txt) yang dikirim OWNER dengan caption /addsc atau /promote:
  // diproses langsung di sini (download dari Telegram), tanpa perlu upload manual
  // ke folder server. Return true kalau sudah ditangani (adapter berhenti di sini).
  async function tanganiDokumenOwner(m) {
    if (!m.document || !isOwnerId(m.chat.id)) return false;
    const caption = (m.caption || '').trim();
    const namaFile = m.document.file_name || '';

    if (/^\/?addsc\b/i.test(caption)) {
      if (!/\.zip$/i.test(namaFile)) {
        await send(m.chat.id, { text: '⚠️ File harus .zip untuk /addsc.' });
        return true;
      }
      let localPath;
      try {
        localPath = await pengirim.downloadDokumen(m.document);
        const r = await core.dokumenSc(m.chat.id, nameOf(m.from), caption, localPath, namaFile);
        await send(m.chat.id, r?.error ? { text: '⚠️ ' + r.error } : r);
      } catch (e) {
        await send(m.chat.id, { text: '⚠️ Gagal proses file: ' + e.message });
      } finally {
        if (localPath) fs.unlink(localPath, () => {});
      }
      return true;
    }

    if (/^\/?promote\b/i.test(caption)) {
      if (!/\.txt$/i.test(namaFile)) {
        await send(m.chat.id, { text: '⚠️ File harus .txt untuk /promote.' });
        return true;
      }
      let localPath;
      try {
        localPath = await pengirim.downloadDokumen(m.document);
        const isi = fs.readFileSync(localPath, 'utf8').trim();
        if (!isi) { await send(m.chat.id, { text: '⚠️ File .txt kosong.' }); return true; }
        const r = await core.text(m.chat.id, nameOf(m.from), '/promote ' + isi);
        await send(m.chat.id, r?.error ? { text: '⚠️ ' + r.error } : r);
      } catch (e) {
        await send(m.chat.id, { text: '⚠️ Gagal proses file: ' + e.message });
      } finally {
        if (localPath) fs.unlink(localPath, () => {});
      }
      return true;
    }
    return false;
  }

  async function handleUpdate(u) {
    if (u.message) {
      const m = u.message;
      if (m.chat.type !== 'private') return;
      if (await tanganiDokumenOwner(m)) return;
      if (!m.text) {
        // Screenshot / file untuk menu Lapor Admin diteruskan ke owner.
        if (!(m.photo || m.document || m.video) || core.mode(m.chat.id) !== 'cs') return;
        if (!(await sudahJoin(m.chat.id))) return send(m.chat.id, gerbang());
        const r = await core.lampiran(m.chat.id, m.caption || '(lampiran)');
        if (r?.buttons && /Laporan terkirim/.test(r.text)) {
          for (const o of setting.owners || []) await tg('copyMessage', { chat_id: o, from_chat_id: m.chat.id, message_id: m.message_id }).catch((e) => console.error('[tg] lampiran:', e.message));
        }
        return send(m.chat.id, r?.error ? { text: '⚠️ ' + r.error } : r);
      }
      pengirim.react(m);
      const ref = m.text.match(/^\/start\s+ref_(\d{3,20})$/i);
      if (ref) core.undang(m.chat.id, ref[1]);
      // ---------- Login website lewat deep-link ----------
      // User membuka t.me/<bot>?start=web_<token> dari website. Bot membalas kode
      // OTP ke chat ini; user masukkan kode itu di website untuk selesai login.
      const webLink = m.text.match(/^\/start\s+web_([A-Za-z0-9_-]{10,120})$/i);
      if (webLink) {
        const hasil = webApi.linkTelegram(webLink[1], m.chat.id);
        if (!hasil.ok) {
          await send(m.chat.id, { text: '⚠️ ' + hasil.error, buttons: [core.home] });
          return;
        }
        core.seen(m.chat.id, nameOf(m.from), m.from?.username);
        await send(m.chat.id, {
          text: '🔐 *Kode login website*\n\nMasukkan kode ini di halaman masuk Yatoshi:\n\n`' + hasil.otp + '`\n\nKode berlaku 15 menit. Jangan bagikan ke orang lain.',
          buttons: [core.home],
        });
        return;
      }
      if (!(await sudahJoin(m.chat.id))) return send(m.chat.id, gerbang());
      const start = /^\/start\b/i.test(m.text);
      const r = await core.text(m.chat.id, nameOf(m.from), m.text);
      if (!r?.error) core.seen(m.chat.id, nameOf(m.from), m.from?.username);
      if (r?.error) await send(m.chat.id, { text: '⚠️ ' + r.error, buttons: [core.home] });
      else if (start) await sambut(m.chat.id, m.from, r);
      else if (r?.text) await send(m.chat.id, { ...r, buttons: r.buttons && r.buttons.length ? r.buttons : [core.home] }); // selalu ada tombol Menu
      return;
    }
    if (u.callback_query) {
      const q = u.callback_query;
      const msg = q.message;
      if (!msg || msg.chat.type !== 'private') return tg('answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
      const cek = q.data === 'cekjoin';
      if (!(await sudahJoin(msg.chat.id, cek))) {
        await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Anda belum join channel.', show_alert: true }).catch(() => {});
        if (!cek) await send(msg.chat.id, gerbang());
        return;
      }
      if (cek) {
        await tg('answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
        await tg('deleteMessage', { chat_id: msg.chat.id, message_id: msg.message_id }).catch(() => {});
        return sambut(msg.chat.id, q.from, await core.text(msg.chat.id, nameOf(q.from), '/start'));
      }
      core.seen(msg.chat.id, nameOf(q.from), q.from?.username);
      const r = await core.button(msg.chat.id, nameOf(q.from), String(q.data || 'm'));
      const alert = r?.error || r?.alert;
      await tg('answerCallbackQuery', { callback_query_id: q.id, ...(alert ? { text: String(alert).slice(0, 190), show_alert: !!r?.error } : {}) }).catch(() => {});
      if (r?.screen) await edit(msg.chat.id, msg, r.screen);
    }
  }

  /// Mulai bot: identitas, perintah, webhook (kalau ada URL publik) atau long-polling.
  async function start() {
    const me = await tg('getMe', {});
    await tg('setMyCommands', { commands: [
      { command: 'start', description: 'Menu utama' }, { command: 'cari', description: 'Cari layanan, contoh: /cari whatsapp' }, { command: 'favorit', description: 'Layanan favorit' },
      { command: 'saldo', description: 'Saldo & riwayat' }, { command: 'deposit', description: 'Deposit saldo QRIS' }, { command: 'help', description: 'Bantuan' }, { command: 'promo', description: 'Kode promo' }, { command: 'referral', description: 'Undang teman' }, { command: 'lapor', description: 'Lapor admin' }, { command: 'kebijakan', description: 'Kebijakan & peraturan' },
    ] }).catch(() => {});
    console.log(`[Telegram] bot @${me.username} berjalan`);
    tampilan.botUsername = me.username;
    opsi.botUsername = me.username;
    if (tampilan.channel) {
      tg('getChatMember', { chat_id: tampilan.channel, user_id: me.id })
        .then((m) => console.log(m.status === 'administrator' ? '[channel] siap' : '[channel] bot BELUM jadi admin channel'))
        .catch((e) => console.error('[channel] tidak bisa diakses, jadikan bot admin:', e.message));
    }
    core.start();

    // ---------- Webhook atau long-polling ----------
    // Webhook dipakai kalau ada URL publik: Telegram mengirim update ke server ini, jadi tidak
    // bentrok (error 409) dengan instance bot lain saat deploy/restart. URL diambil dari
    // TG_WEBHOOK_URL, atau otomatis dari APP_URL + /tg/webhook. Set TG_MODE=polling untuk memaksa long-polling.
    const WEBHOOK_SECRET = process.env.TG_WEBHOOK_SECRET || 'yatoshi-webhook-secret';
    const appUrl = String(process.env.APP_URL || '').replace(/\/$/, '');
    const hookUrl = process.env.TG_MODE === 'polling' ? '' : (process.env.TG_WEBHOOK_URL || (/^https:\/\//.test(appUrl) ? appUrl + '/tg/webhook' : ''));

    const poll = async () => {
      await tg('deleteWebhook', { drop_pending_updates: false }).catch(() => {});
      console.log('[Telegram] mode long-polling.');
      let offset = 0;
      for (;;) {
        try {
          const ups = await tg('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] }, 40000);
          for (const u of ups) {
            offset = u.update_id + 1;
            handleUpdate(u).catch((e) => console.error('[update]', e.message));
          }
        } catch (e) {
          if (e.code === 409) console.error('[Telegram] bot ini sedang dijalankan di tempat lain (409), matikan salah satunya.');
          else if (e.code === 401) {
            console.error('[Telegram] token salah. Periksa TG_BOT_TOKEN.');
            process.exit(1);
          } else console.error('[Telegram] koneksi:', e.message);
          await sleep(3000);
        }
      }
    };

    if (hookUrl) {
      const pasang = () => tg('setWebhook', {
        url: hookUrl,
        secret_token: WEBHOOK_SECRET,
        allowed_updates: ['message', 'callback_query'],
        drop_pending_updates: false,
      }).then((r) => r !== false);
      // DNS tunnel/domain baru kadang butuh 1-2 menit; coba berkali-kali dengan jeda makin panjang.
      let ok = false;
      for (let i = 1; i <= 15 && !ok; i++) {
        ok = await pasang().catch((e) => {
          console.error(`[Telegram] setWebhook gagal (percobaan ${i}/15):`, e.message);
          return false;
        });
        if (!ok) await sleep(Math.min(30000, 4000 * i));
      }
      if (ok) {
        console.log(`[Telegram] webhook aktif: ${hookUrl}`);
        // Penjaga: tiap 3 menit cek apakah Telegram benar-benar bisa mengantar update.
        // - webhook hilang/berubah -> dipasang lagi
        // - Telegram melaporkan error mengantar (URL salah, 4xx/5xx) -> pindah ke long-polling
        //   supaya bot tidak diam.
        let pindah = false;
        const jaga = setInterval(async () => {
          if (pindah) return;
          try {
            const info = await tg('getWebhookInfo', {});
            if (info.url !== hookUrl) {
              console.error('[Telegram] webhook berubah/hilang, dipasang ulang. Sekarang:', info.url || '(kosong)');
              await pasang();
              return;
            }
            const baru = info.last_error_date && Date.now() / 1000 - info.last_error_date < 300;
            if (baru && Number(info.pending_update_count || 0) > 0) {
              console.error('[Telegram] webhook gagal mengantar update:', info.last_error_message, '| pindah ke long-polling.');
              pindah = true;
              clearInterval(jaga);
              poll();
            }
          } catch (e) { console.error('[Telegram] cek webhook:', e.message); }
        }, 180000);
        jaga.unref?.();
        return;
      }
      console.error('[Telegram] webhook gagal dipasang, balik ke long-polling.');
    }
    await poll();
  }

  return { handleUpdate, start };
}
