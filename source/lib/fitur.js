// Fitur tambahan: kebijakan, kode promo, referral, lapor admin, broadcast, backup otomatis.
import fs from 'fs';
import path from 'path';
import { buatZip } from './zip.js';

export function buatFitur(c) {
  const { D, db, S, F, K, B, home, notify, alertOwners, isOwner, sess, addBal, clean, rp, kabar, sendFile, root, dataFile, platform, sleep } = c;
  for (const k of ['promos', 'refs', 'tickets', 'klaim']) D[k] = D[k] || {};
  const now = () => Date.now();
  const angka = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : d);
  const wajibPemilik = (uid) => { if (!isOwner(uid)) throw new Error('Menu khusus pemilik'); };
  const idBaru = (p) => p + now().toString(36).toUpperCase().slice(-5) + Math.floor(Math.random() * 46656).toString(36).toUpperCase();

  // ---------- Kebijakan & peraturan ----------
  const versi = String(K?.versi || '1');
  const sudahSetuju = (uid) => !K?.bagian?.length || D.users[uid]?.setuju === versi;
  const kebijakan = (uid, i) => {
    const list = K?.bagian || [];
    const ok = D.users[uid]?.setuju === versi;
    if (i === undefined || !list[i]) {
      return {
        text: `📜 *Kebijakan & Peraturan*\n\n${ok ? '✅ Anda sudah menyetujui.' : 'Baca lalu setujui sebelum melakukan order.'}`,
        buttons: [...list.map((b, n) => [B(b.judul, 'kb:' + n, 'primary')]), ...(ok ? [] : [[B('✅ Saya Setuju', 'ks:' + versi, 'success')]]), home],
      };
    }
    return { text: `*${list[i].judul}*\n\n${list[i].isi}`, buttons: [[B('⬅️ Daftar Kebijakan', 'kb', 'primary')], ...(ok ? [] : [[B('✅ Saya Setuju', 'ks:' + versi, 'success')]]), home] };
  };
  const setuju = (uid, v) => {
    if (v !== versi) return kebijakan(uid);
    D.users[uid].setuju = versi;
    D.users[uid].setujuPada = now();
    db.save();
    return { text: '✅ *Terima kasih!*\nAnda sudah menyetujui kebijakan & peraturan. Silakan order.', buttons: [[B('🛒 Beli Nomor', 'buy'), B('🎮 Top Up Game', 'tg:0')], home] };
  };

  // ---------- Kode promo ----------
  const layarPromo = (uid) => {
    sess(uid, { mode: 'promo' });
    const cb = D.users[uid].cashback;
    return { text: `🎁 *Kode Promo*\n\n${cb ? `Cashback aktif: *${cb.persen}%* (maks ${rp(cb.max)}) untuk order sukses berikutnya.\n\n` : ''}✍️ Ketik kode promo Anda sekarang.`, buttons: [home] };
  };
  const salah = new Map();
  const klaim = (uid, teks) => {
    const gagal = (m) => ({ text: '⚠️ ' + m, buttons: [[B('🎁 Coba Lagi', 'pr')], home] });
    const s = (salah.get(uid) || []).filter((t) => now() - t < 600000);
    if (s.length >= 5) return gagal('Terlalu banyak percobaan. Coba lagi 10 menit lagi.');
    const kode = String(teks).trim().toUpperCase();
    const p = Object.hasOwn(D.promos, kode) ? D.promos[kode] : null;
    if (!p) { salah.set(uid, [...s, now()]); return gagal('Kode tidak ditemukan.'); }
    if (p.exp && now() > p.exp) return gagal('Kode sudah kedaluwarsa.');
    if (p.pakai.includes(String(uid))) return gagal('Anda sudah memakai kode ini.');
    if (p.pakai.length >= p.kuota) return gagal('Kuota kode sudah habis.');
    const u = D.users[uid];
    if (p.jenis === 'cashback' && u.cashback) return gagal('Anda masih punya cashback aktif. Pakai dulu.');
    p.pakai.push(String(uid));
    sess(uid, {});
    if (p.jenis === 'saldo') {
      addBal(uid, p.nilai);
      kabar('🎁 KLAIM PROMO', String(uid), [`💰 Bonus: ${rp(p.nilai)}`]);
      return { text: `🎉 *Berhasil!*\nSaldo bonus ${rp(p.nilai)} sudah masuk.\nSaldo: *${rp(u.balance)}*`, buttons: [home] };
    }
    u.cashback = { kode, persen: p.nilai, max: p.max, at: now() };
    db.save();
    return { text: `🎉 *Cashback aktif!*\nOrder sukses berikutnya dapat cashback *${p.nilai}%* (maks ${rp(p.max)}).`, buttons: [[B('🛒 Beli Nomor', 'buy'), B('🎮 Top Up Game', 'tg:0')], home] };
  };
  // Dipanggil hanya saat order benar-benar sukses.
  const cashback = (o) => {
    const u = D.users[o.user];
    const cb = u?.cashback;
    if (!cb || o.created < cb.at) return;
    const n = Math.min(Math.floor((o.price * cb.persen) / 100), cb.max);
    delete u.cashback;
    if (n > 0) {
      addBal(o.user, n);
      notify(o.user, { text: `🎁 *Cashback ${rp(n)}* masuk ke saldo Anda (kode ${cb.kode}).`, buttons: [home] }).catch(() => {});
    }
    db.save();
  };

  // ---------- Referral ----------
  const R = { koinPerUndangan: 5, koinPer1000: 100, syarat: 'join', hadiah: [], ...(F.referral || {}) };
  const unit = Math.max(1, Math.round(angka(R.koinPer1000, 100)));
  const per = Math.max(0, Math.round(angka(R.koinPerUndangan, 5)));
  const undang = (uid, by) => {
    uid = String(uid); by = String(by);
    if (D.users[uid] || D.refs[uid] || uid === by || !Object.hasOwn(D.users, by)) return;
    D.refs[uid] = { by, at: now(), dibayar: false };
    db.save();
  };
  const bayarRef = (uid) => {
    const r = D.refs[uid];
    const u = r && D.users[r.by];
    if (!r || r.dibayar || !u || !D.users[uid]) return;
    r.dibayar = true;
    u.koin = (u.koin || 0) + per;
    u.undangan = (u.undangan || 0) + 1;
    db.save();
    notify(r.by, { text: `👥 Undangan berhasil! Anda mendapat *${per} koin*.\nTotal koin: *${u.koin}*`, buttons: [[B('👥 Referral', 'rf')], home] }).catch(() => {});
  };
  const masuk = (uid) => { if (R.syarat !== 'deposit') bayarRef(String(uid)); };
  const depositMasuk = (uid) => bayarRef(String(uid));
  const referral = (uid) => {
    sess(uid, {});
    const u = D.users[uid];
    const link = F.botUsername ? `https://t.me/${F.botUsername}?start=ref_${uid}` : '-';
    const bagi = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Order nokos & top up game otomatis di sini!')}`;
    return {
      text: `👥 *Program Referral*\n\n1 teman baru = *${per} koin*\n${unit} koin = *${rp(1000)}* saldo\nSyarat: teman ${R.syarat === 'deposit' ? 'sudah deposit' : 'bergabung lewat link Anda'}\n\n🪙 Koin Anda: *${u.koin || 0}*\n👤 Undangan berhasil: ${u.undangan || 0}\n\n🔗 Link Anda:\n\`${link}\``,
      buttons: [
        ...(F.botUsername ? [[{ label: '📤 Bagikan Link', url: bagi, style: 'primary' }]] : []),
        [B('💱 Tukar Koin ke Saldo', 'rfs', 'success')],
        ...(R.hadiah || []).map((h, i) => [B(`🎁 ${h.nama} · ${h.koin} koin`, 'rfh:' + i, 'primary')]),
        home,
      ],
    };
  };
  const tukarSaldo = (uid) => {
    const u = D.users[uid];
    const kali = Math.floor((u.koin || 0) / unit);
    if (kali < 1) return { screen: null, alert: `Minimal ${unit} koin. Koin Anda ${u.koin || 0}.` };
    u.koin -= kali * unit;
    addBal(uid, kali * 1000);
    return { screen: { text: `✅ ${kali * unit} koin ditukar menjadi *${rp(kali * 1000)}*.\nSaldo: *${rp(u.balance)}*\nSisa koin: ${u.koin}`, buttons: [[B('👥 Referral', 'rf')], home] } };
  };
  const mintaHadiah = (uid, i) => {
    const h = R.hadiah?.[i];
    if (!h) throw new Error('Hadiah tidak tersedia');
    if ((D.users[uid].koin || 0) < h.koin) return { screen: null, alert: `Koin belum cukup (butuh ${h.koin}).` };
    const tok = idBaru('H');
    sess(uid, { mode: 'hadiah', tok, h });
    return { screen: { text: `🎁 Tukar *${h.koin} koin* dengan *${clean(h.nama)}*?`, buttons: [[B('✅ Tukar', 'rfy:' + tok, 'success')], [B('❌ Batal', 'rf', 'danger')]] } };
  };
  const ambilHadiah = (uid, tok) => {
    const st = sess(uid);
    const u = D.users[uid];
    if (st.tok !== tok || (u.koin || 0) < st.h.koin) throw new Error('Penukaran kedaluwarsa atau koin kurang');
    sess(uid, {});
    u.koin -= st.h.koin;
    D.klaim[tok] = { id: tok, user: String(uid), nama: st.h.nama, koin: st.h.koin, status: 'menunggu', at: now() };
    db.flush();
    alertOwners(`🎁 *Klaim hadiah*\nKode: \`${tok}\`\nUser: \`${uid}\`\nHadiah: ${clean(st.h.nama)}\n\n\`/hadiahselesai ${tok}\`\n\`/hadiahtolak ${tok}\``);
    return { text: `✅ Permintaan hadiah dikirim ke admin.\nKode: \`${tok}\``, buttons: [[B('👥 Referral', 'rf')], home] };
  };

  // ---------- Lapor admin ----------
  const lapor = (uid) => {
    sess(uid, { mode: 'cs' });
    return { text: '🆘 *Lapor Admin*\n\nKetik kendala / pertanyaan Anda dalam satu pesan. Boleh juga kirim screenshot.\n\n_Jangan kirim password atau kode OTP._', buttons: [home] };
  };
  const terakhir = new Map();
  const tiket = (uid, teks, lampiran = false) => {
    if (now() - (terakhir.get(uid) || 0) < 30000) return { text: '⏳ Tunggu 30 detik sebelum mengirim laporan lagi.', buttons: [home] };
    terakhir.set(uid, now());
    const id = idBaru('L');
    const u = D.users[uid];
    D.tickets[id] = { id, user: String(uid), text: String(teks).slice(0, 1000), at: now(), status: 'buka' };
    sess(uid, {});
    db.save();
    alertOwners(`🆘 *Laporan baru* \`${id}\`\nDari: ${clean(u.name) || '-'}${u.username ? ' (`@' + u.username + '`)' : ''}\nID: \`${uid}\`\n\n${clean(teks).slice(0, 1000)}${lampiran ? '\n\n📎 Lampiran dikirim terpisah.' : ''}\n\nBalas: \`/balas ${id} pesan Anda\``);
    return { text: `✅ Laporan terkirim.\nNomor tiket: \`${id}\`\nBalasan admin akan muncul di chat ini.`, buttons: [home] };
  };

  // ---------- Broadcast ----------
  const bcMulai = (uid) => {
    wajibPemilik(uid);
    sess(uid, { mode: 'bc' });
    return { text: '📣 *Broadcast*\n\nKetik pesan yang akan dikirim ke semua pengguna.', buttons: [[B('❌ Batal', 'own', 'danger')]] };
  };
  const bcPratinjau = (uid, teks) => {
    wajibPemilik(uid);
    const tok = idBaru('B');
    sess(uid, { mode: 'bckonfirm', teks: String(teks).slice(0, 3000), tok });
    return { text: `👀 *Pratinjau*\n\n📢 ${String(teks).slice(0, 3000)}\n\nKirim ke *${Object.keys(D.users).length}* pengguna?`, buttons: [[B('✅ Kirim', 'bcy:' + tok, 'success')], [B('❌ Batal', 'own', 'danger')]] };
  };
  const bcKirim = (uid, tok) => {
    wajibPemilik(uid);
    const st = sess(uid);
    if (st.tok !== tok) throw new Error('Broadcast sudah dikirim atau kedaluwarsa');
    sess(uid, {});
    const ids = Object.keys(D.users);
    (async () => {
      let ok = 0;
      for (const id of ids) {
        try { await notify(id, { text: '📢 ' + st.teks, buttons: [home] }); ok++; } catch {}
        await sleep(platform === 'wa' ? 3000 : 60);
      }
      notify(String(uid), { text: `📢 Broadcast selesai: ${ok}/${ids.length} terkirim.` }).catch(() => {});
    })();
    return { text: `📢 Mengirim ke ${ids.length} pengguna...`, buttons: [[B('👑 Panel', 'own')], home] };
  };

  // ---------- Backup ----------
  // Batas aman untuk sendDocument Telegram (limit resmi 50 MB).
  const BATAS_BACKUP = 45 * 1024 * 1024;
  // lengkap = database + kode + setting; ringkas = hanya database (saldo, user, order, dll).
  // Backup penuh = SATU zip berisi seluruh proyek (kode website + bot + konfigurasi)
  // dan database. Sesi login tidak disertakan (token aktif; cukup login ulang setelah restore).
  const PROYEK = path.resolve(root, '..');
  const LEWATI_FOLDER = new Set(['node_modules', '.next', '.git', '.cache']);
  const walkProyek = (dir, rel = '', out = []) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) {
        if (LEWATI_FOLDER.has(e.name) || r === 'source/data' || r.startsWith('source/data/')) continue;
        walkProyek(dir, r, out);
      } else if (e.isFile() && !e.name.endsWith('.zip') && !e.name.endsWith('.tmp')) out.push(r);
    }
    return out;
  };
  const isiBackup = (lengkap = true) => {
    db.flush();
    const files = [{ name: 'source/data/database.json', data: fs.readFileSync(dataFile) }];
    if (lengkap) {
      for (const r of walkProyek(PROYEK)) files.push({ name: r, data: fs.readFileSync(path.join(PROYEK, r)) });
    }
    return buatZip(files);
  };
  const backup = async (to, alasan = '') => {
    if (!sendFile) throw new Error('Backup tidak didukung');
    const stempel = new Date(now() + 7 * 3600000).toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const tmp = path.join(path.dirname(dataFile), 'backup-tmp.zip');
    let isi = isiBackup(true), ringkas = false;
    if (isi.length > BATAS_BACKUP) { isi = isiBackup(false); ringkas = true; }
    if (isi.length > BATAS_BACKUP) {
      const pesan = `⚠️ Backup ${S.botName} ${stempel} WIB GAGAL: database ${(isi.length / 1048576).toFixed(1)} MB melebihi batas Telegram 50 MB.`;
      for (const o of to) notify(String(o), { text: pesan }).catch(() => {});
      return 0;
    }
    fs.writeFileSync(tmp, isi);
    const catatanFile = ringkas ? 'Mode ringkas: hanya database (zip penuh melebihi 45 MB).' : 'Isi: database + seluruh kode + .env.production. Sesi login tidak disertakan.';
    const cap = `💾 Backup penuh ${S.botName} ${stempel} WIB${alasan ? '\nPemicu: ' + alasan : ''}\nPengguna: ${Object.keys(D.users).length} · Order: ${Object.keys(D.orders).length}\n${catatanFile}`;
    let ok = 0;
    try {
      for (const o of to) {
        try { await sendFile(String(o), tmp, `backup-${stempel}${ringkas ? '-db' : ''}.zip`, cap); ok++; } catch (e) { console.error('[backup]', e.message); }
      }
    } finally {
      fs.rmSync(tmp, { force: true });
    }
    return ok;
  };
  let timer = null, lalu = 0;
  const pemicu = new Set();
  // Beberapa kejadian berdekatan digabung menjadi satu file agar chat pemilik tidak banjir.
  const jadwalBackup = (alasan) => {
    if (F.backupOtomatis === false || S.backup?.aktif === false || !sendFile || !(S.owners || []).length) return;
    pemicu.add(alasan);
    if (timer) return;
    const tunda = Math.max(angka(F.tundaBackupDetik, 20) * 1000, lalu + angka(F.jedaBackupMenit, 2) * 60000 - now());
    timer = setTimeout(() => {
      timer = null;
      lalu = now();
      const a = [...pemicu].join(', ');
      pemicu.clear();
      backup(S.owners, a).catch((e) => console.error('[backup]', e.message));
    }, tunda);
    timer.unref?.();
  };

  // ---------- Perintah pemilik ----------
  const ownerCmd = (uid, cmd, args) => {
    if (!isOwner(uid)) return null;
    if (cmd === 'buatpromo') {
      const [kode0, jenis0, nilai0, kuota0, hari0] = args;
      const kode = String(kode0 || '').toUpperCase(), jenis = String(jenis0 || '').toLowerCase();
      const nilai = Math.round(Number(nilai0)), kuota = Math.round(Number(kuota0)), hari = Number(hari0 || 0);
      if (!/^[A-Z0-9]{3,20}$/.test(kode) || !['saldo', 'cashback'].includes(jenis) || !(nilai > 0) || !(kuota > 0) || (jenis === 'cashback' && nilai > 50) || !(hari >= 0)) {
        return { text: 'Format:\n`/buatpromo KODE saldo 2000 10`\n`/buatpromo KODE cashback 5 50 7`\n\nUrutan: kode, jenis, nilai (rupiah atau persen maks 50), kuota, masa berlaku hari (opsional).' };
      }
      if (D.promos[kode]) return { text: 'Kode sudah ada. Hapus dulu atau pakai kode lain.' };
      D.promos[kode] = { jenis, nilai, kuota, max: Math.max(0, angka(F.maksCashback, 5000)), exp: hari ? now() + hari * 86400000 : 0, pakai: [] };
      db.save();
      return { text: `✅ Promo \`${kode}\` dibuat: ${jenis} ${jenis === 'saldo' ? rp(nilai) : nilai + '%'}, kuota ${kuota}.` };
    }
    if (cmd === 'hapuspromo') {
      const k = String(args[0] || '').toUpperCase();
      if (!Object.hasOwn(D.promos, k)) return { text: 'Kode tidak ditemukan.' };
      delete D.promos[k]; db.save();
      return { text: `🗑️ Promo ${k} dihapus.` };
    }
    if (cmd === 'listpromo') return daftarPromo(uid);
    if (cmd === 'balas' || cmd === 'tutup') {
      const t = D.tickets[String(args[0] || '').toUpperCase()];
      const pesan = args.slice(1).join(' ').trim();
      if (!t || (cmd === 'balas' && !pesan)) return { text: 'Format: `/balas NOMORTIKET pesan` atau `/tutup NOMORTIKET`' };
      t.status = cmd === 'balas' ? 'dibalas' : 'tutup'; db.save();
      if (cmd === 'balas') notify(t.user, { text: `💬 *Balasan Admin* (tiket \`${t.id}\`)\n\n${pesan}`, buttons: [[B('🆘 Balas Lagi', 'cs')], home] }).catch(() => {});
      return { text: `✅ Tiket ${t.id}: ${t.status}.` };
    }
    if (cmd === 'tiket') return daftarTiket(uid);
    if (cmd === 'hadiahselesai' || cmd === 'hadiahtolak') {
      const k = D.klaim[String(args[0] || '').toUpperCase()];
      if (!k || k.status !== 'menunggu') return { text: 'Klaim tidak ditemukan atau sudah diproses.' };
      k.status = cmd === 'hadiahselesai' ? 'selesai' : 'ditolak';
      if (k.status === 'ditolak') D.users[k.user].koin = (D.users[k.user].koin || 0) + k.koin;
      db.save();
      notify(k.user, { text: k.status === 'selesai' ? `🎁 Hadiah *${clean(k.nama)}* sudah diproses admin.` : `❌ Klaim *${clean(k.nama)}* ditolak, ${k.koin} koin dikembalikan.`, buttons: [home] }).catch(() => {});
      return { text: `✅ Klaim ${k.id}: ${k.status}.` };
    }
    return null;
  };
  const daftarPromo = (uid) => {
    wajibPemilik(uid);
    const l = Object.entries(D.promos).slice(-20).map(([k, p]) => `• \`${k}\` ${p.jenis} ${p.jenis === 'saldo' ? rp(p.nilai) : p.nilai + '%'} · ${p.pakai.length}/${p.kuota}${p.exp && now() > p.exp ? ' (kedaluwarsa)' : ''}`);
    return { text: `🎟️ *Kelola Promo*\n\n${l.join('\n') || 'Belum ada promo.'}\n\n\`/buatpromo KODE saldo 2000 10\`\n\`/buatpromo KODE cashback 5 50 7\`\n\`/hapuspromo KODE\``, buttons: [[B('👑 Panel', 'own')], home] };
  };
  const daftarTiket = (uid) => {
    wajibPemilik(uid);
    const l = Object.values(D.tickets).filter((t) => t.status === 'buka').slice(-10).map((t) => `• \`${t.id}\` dari \`${t.user}\`: ${clean(t.text).slice(0, 80)}`);
    return { text: `🆘 *Tiket Terbuka*\n\n${l.join('\n') || 'Tidak ada.'}\n\n\`/balas NOMOR pesan\`\n\`/tutup NOMOR\``, buttons: [[B('👑 Panel', 'own')], home] };
  };

  // Teks bebas saat pengguna berada di mode tertentu.
  const teks = (uid, raw) => {
    const m = sess(uid).mode;
    if (m === 'cs') return tiket(uid, raw);
    if (m === 'promo') return klaim(uid, raw);
    if (m === 'bc' || m === 'bckonfirm') return bcPratinjau(uid, raw);
    return null;
  };
  const tombol = async (uid, k, a) => {
    const w = (screen, alert) => ({ screen, alert });
    switch (k) {
      case 'kb': return w(kebijakan(uid, a === undefined ? undefined : Number(a)));
      case 'ks': return w(setuju(uid, a));
      case 'pr': return w(layarPromo(uid));
      case 'rf': return w(referral(uid));
      case 'rfs': return tukarSaldo(uid);
      case 'rfh': return mintaHadiah(uid, Number(a));
      case 'rfy': return w(ambilHadiah(uid, a));
      case 'cs': return w(lapor(uid));
      case 'bcm': return w(bcMulai(uid));
      case 'bcy': return w(bcKirim(uid, a));
      case 'opr': return w(daftarPromo(uid));
      case 'otk': return w(daftarTiket(uid));
      default: return null;
    }
  };

  return { sudahSetuju, kebijakan, layarPromo, klaim, cashback, referral, undang, masuk, depositMasuk, lapor, tiket, backup, jadwalBackup, ownerCmd, teks, tombol };
}
