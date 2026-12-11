// OTP aplikasi via WhatsApp (API Ditznesia: otpwa-services/otpwa-buy/otpwa-orders/otpwa-code/otpwa-cancel/otpwa-confirm).
// Alur: beli nomor -> tunggu nomor ditemukan -> pakai nomor itu di aplikasi tujuan -> minta kode -> tunggu kode masuk.
export function buatOtpwa(c) {
  const { D, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar, hooks, db } = c;
  D.otpwa = D.otpwa || {};
  D.otpwaTahan = D.otpwaTahan || {};
  const now = () => Date.now();
  const untung = Math.max(0, Math.round(Number(F.untungOtpwa ?? 1000) || 0));
  const PER = 10;
  const FINAL = ['success', 'failed', 'canceled'];

  const layanan = () => cached('ow:layanan', 30000, async () => {
    const r = await otp('otpwa-services');
    if (!r?.on) throw new Error('OTP via WhatsApp sedang maintenance');
    return (r.services || []).filter((x) => Number(x.stock) > 0 && Number(x.price) > 0)
      .map((x) => ({ id: String(x.id), n: clean(x.name), bebasNama: !!x.free_name, harga: Number(x.price), sell: Number(x.price) + untung, stok: Number(x.stock) }));
  });

  const label = (o) => ({ finding: '🔎 Mencari Nomor', ready: '📞 Nomor Siap, Minta Kode', waiting_code: '⏳ Menunggu Kode', success: '✅ Berhasil', failed: '❌ Gagal', canceled: '❌ Dibatalkan' }[o.status] || o.status);
  const teksOrder = (o) => `💬 *OTP via WhatsApp*\nAplikasi: ${clean(o.service)}${o.appName ? ` (${clean(o.appName)})` : ''}\nHarga: ${rp(o.price)}\nStatus: *${label(o)}*\nKode: \`${o.id}\``
    + (o.number ? `\n\n📞 Nomor: \`${o.number}\`` : '')
    + (o.code ? `\n🔑 Kode OTP: \`${o.code}\`` : '')
    + (o.status === 'failed' || o.status === 'canceled' ? `\n\n💰 Saldo ${rp(o.price)} sudah dikembalikan.` : '')
    + (o.status === 'ready' ? '\n\n_Pakai nomor di atas untuk minta kode verifikasi di aplikasi tujuan, lalu tekan Minta Kode di bawah._' : '')
    + (o.status === 'waiting_code' ? '\n\n_Menunggu kode masuk lewat WhatsApp..._' : '')
    + (o.status === 'finding' ? '\n\n_Nomor sedang dicarikan, mohon tunggu._' : '');
  const layar = (o) => ({
    text: teksOrder(o),
    buttons: [
      ...(o.status === 'ready' ? [[B('📩 Minta Kode', 'owk:' + o.id, 'success')]] : []),
      ...(['finding', 'ready', 'waiting_code'].includes(o.status) ? [[B('🔄 Cek Status', 'owo:' + o.id), B('❌ Batalkan', 'owx:' + o.id, 'danger')]] : []),
      [B('💬 Beli Lagi', 'ow'), B('📦 Pesanan OTP WA', 'owh'), ...home],
    ],
  });
  const info = (o) => [`💬 ${clean(o.service)}${o.appName ? ' (' + clean(o.appName) + ')' : ''}`, `💵 Harga: ${rp(o.price)}`];

  const halaman = (arr, page, pre) => {
    const pages = Math.max(1, Math.ceil(arr.length / PER));
    page = Math.max(0, Math.min(page, pages - 1));
    const isi = arr.slice(page * PER, (page + 1) * PER);
    const nav = [...(page > 0 ? [B('⬅️ Sebelumnya', pre + (page - 1))] : []), ...(page < pages - 1 ? [B('Berikutnya ➡️', pre + (page + 1))] : [])];
    return { isi, page, pages, nav };
  };
  const daftar = async (uid, page = 0, q) => {
    const st = sess(uid);
    q = q ?? (st.mode === 'ows' ? st.q : '') ?? '';
    const all = await layanan();
    const list = all.filter((x) => !q || x.n.toLowerCase().includes(q.toLowerCase()));
    sess(uid, { mode: 'ows', q, list });
    const h = halaman(list, page, 'ow:');
    const rows = h.isi.map((x, i) => [B(`💬 ${x.n} · ${rp(x.sell)}`, 'owg:' + (h.page * PER + i), 'primary')]);
    if (h.nav.length) rows.push(h.nav);
    rows.push([B('📦 Pesanan OTP WA', 'owh'), ...home]);
    return { text: `💬 *OTP via WhatsApp*\n${list.length ? `Pilih aplikasi (hal ${h.page + 1}/${h.pages}).` : 'Layanan tidak ditemukan / stok kosong.'}\n_Ketik nama aplikasi untuk mencari._`, buttons: rows };
  };
  const habis = () => { throw new Error('Sesi habis, buka ulang menu OTP via WhatsApp'); };
  const pilih = async (uid, i) => {
    const st = sess(uid);
    const x = st.list?.[i] ?? habis();
    if (x.bebasNama) {
      sess(uid, { mode: 'owi', svc: x });
      return { text: `💬 *${x.n}*\n\n✍️ Ketik nama aplikasi (bebas, contoh: ${x.n}):`, buttons: [[B('⬅️ Batal', 'ow'), ...home]] };
    }
    sess(uid, { mode: '', svc: x, appName: '' });
    return konfirmasi(uid);
  };
  const isiNama = (uid, nama) => {
    const st = sess(uid);
    if (st.mode !== 'owi' || !st.svc) return habis();
    if (!/^[^\s\u0000-\u001f]{2,40}$/.test(nama)) return { text: '⚠️ Nama aplikasi 2-40 karakter tanpa spasi. Ketik ulang:', buttons: [[B('⬅️ Batal', 'ow'), ...home]] };
    sess(uid, { mode: '', svc: st.svc, appName: nama });
    return konfirmasi(uid);
  };
  const konfirmasi = (uid) => {
    const st = sess(uid);
    const x = st.svc ?? habis();
    const tok = now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    sess(uid, { ...st, pending: { tok, svc: x, appName: st.appName || '' } });
    return { text: `🔎 *Periksa Pesanan*\n\nProduk: *OTP via WhatsApp*\nAplikasi: ${x.n}${st.appName ? ` (${st.appName})` : ''}\nHarga: *${rp(x.sell)}*\nSaldo Anda: ${rp(D.users[uid].balance)}`, buttons: [[B('✅ Beli ' + rp(x.sell), 'owb:' + tok, 'success')], [B('⬅️ Batal', 'ow'), ...home]] };
  };

  const refundTahan = (h) => {
    addBal(h.user, h.price);
    D.users[h.user].spent = Math.max(0, (D.users[h.user].spent || 0) - h.price);
    delete D.otpwaTahan[h.id];
    db.flush();
  };
  const tahanKabar = (h, sebab) => alertOwners(`🕵️ *Order OTP WhatsApp perlu dicek manual*\nKode: \`${h.id}\`\nUser: \`${h.user}\`\n${h.service}\nHarga: ${rp(h.price)}\nSebab: ${clean(sebab)}\n\n\`/owrefund ${h.id}\` bila order tidak ada\n\`/owok ${h.id}\` bila order ada (saldo tetap terpotong)`);

  const beli = (uid, tok) => lock('u:' + uid, async () => {
    const g = hooks.cegah(uid);
    if (g) return g;
    const st = sess(uid);
    const x = st.pending;
    if (!x || x.tok !== tok) throw new Error('Pesanan sudah diproses atau kedaluwarsa. Cek Pesanan OTP WA.');
    sess(uid, { ...st, pending: null });
    const fresh = (await layanan()).find((v) => v.id === x.svc.id);
    if (!fresh || fresh.stok <= 0) throw new Error('Stok habis, saldo tidak terpotong');
    if (fresh.sell !== x.svc.sell) return { text: `⚠️ Harga berubah menjadi *${rp(fresh.sell)}*. Saldo tidak terpotong, silakan pilih ulang.`, buttons: [[B('💬 Beli Lagi', 'ow'), ...home]] };
    const u = D.users[uid];
    if (u.balance < fresh.sell) return { text: `⚠️ *Saldo tidak cukup*\nHarga: ${rp(fresh.sell)}\nSaldo: ${rp(u.balance)}`, buttons: [[B('💳 Deposit', 'dep')], home] };
    addBal(uid, -fresh.sell);
    u.spent = (u.spent || 0) + fresh.sell;
    const h = { id: 'W' + now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), user: String(uid), service: fresh.n, price: fresh.sell, at: now() };
    D.otpwaTahan[h.id] = h;
    db.flush(); // catat dulu sebelum memanggil API
    let r;
    try {
      r = await otp('otpwa-buy', { service_id: fresh.id, price: fresh.harga, ...(x.appName ? { app_name: x.appName } : {}) });
    } catch (e) {
      if (e.status >= 400 && e.status < 500 && e.status !== 408) {
        refundTahan(h);
        if (/saldo|balance/i.test(e.message)) {
          alertOwners(`⚠️ OTP WhatsApp gagal karena saldo akun Ditz kurang (${rp(fresh.sell)}). Segera isi saldo.`);
          return { text: '⚠️ Layanan sedang gangguan, saldo Anda tidak terpotong.', buttons: [home] };
        }
        return { text: `⚠️ Order gagal: ${clean(e.message)}\nSaldo Anda tidak terpotong.`, buttons: [[B('💬 Beli Lagi', 'ow'), ...home]] };
      }
      tahanKabar(h, e.message);
      return { text: `🕵️ Status order belum jelas.\nSaldo ${rp(h.price)} ditahan sampai admin mengecek.\nKode: \`${h.id}\``, buttons: [[B('🆘 Lapor Admin', 'cs'), ...home]] };
    }
    if (!r?.id) {
      tahanKabar(h, 'respons tanpa id: ' + JSON.stringify(r).slice(0, 150));
      return { text: `🕵️ Status order belum jelas.\nSaldo ${rp(h.price)} ditahan sampai admin mengecek.\nKode: \`${h.id}\``, buttons: [[B('🆘 Lapor Admin', 'cs'), ...home]] };
    }
    delete D.otpwaTahan[h.id];
    const o = D.otpwa[String(r.id)] = { id: String(r.id), user: String(uid), service: fresh.n, appName: x.appName || '', number: String(r.number || ''), code: '', status: r.number ? 'ready' : 'finding', price: fresh.sell, cost: fresh.harga, created: now() };
    db.flush();
    kabar('🛒 PEMBELIAN OTP WHATSAPP', o.user, info(o));
    hooks.backup('pembelian otp whatsapp');
    return layar(o);
  });

  const selesai = (o, status) => {
    if (FINAL.includes(o.status)) return false;
    o.status = status;
    if (status !== 'success') { addBal(o.user, o.price); D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - o.price); }
    db.flush();
    if (status === 'success') hooks.cashback?.(o);
    return true;
  };
  const terapkan = (o, d) => {
    if (FINAL.includes(o.status)) return;
    const s = String(d?.status || '').toLowerCase();
    if (/cancel/.test(s)) { selesai(o, 'canceled'); return; }
    if (/fail|gagal/.test(s)) { selesai(o, 'failed'); return; }
    if (d?.number && !o.number) o.number = String(d.number);
    if (d?.code && d.code !== o.code) {
      o.code = String(d.code);
      selesai(o, 'success');
      kabar('💬 KODE OTP WA MASUK', o.user, info(o));
      hooks.pesan(o.user, layar(o));
      return;
    }
    if (o.number && o.status === 'finding') o.status = 'ready';
    db.save();
  };
  const sinkron = async () => {
    const idPending = Object.values(D.otpwa).filter((o) => !FINAL.includes(o.status)).map((o) => o.id);
    if (!idPending.length) return;
    let list;
    try { list = await otp('otpwa-orders'); } catch (e) { return; }
    if (!Array.isArray(list)) return;
    const peta = new Map(list.map((d) => [String(d.id), d]));
    for (const id of idPending) {
      const o = D.otpwa[id];
      const d = peta.get(id);
      if (d) terapkan(o, d);
    }
  };
  let sibuk = false;
  const pantau = async () => {
    if (sibuk) return;
    sibuk = true;
    try {
      await sinkron();
      for (const o of Object.values(D.otpwa).filter((v) => !FINAL.includes(v.status))) {
        if (!o.warned && now() - o.created > 20 * 60000) {
          o.warned = true;
          db.save();
          alertOwners(`⏰ OTP WhatsApp \`${o.id}\` sudah 20 menit belum selesai. User bisa membatalkan manual lewat menu.`);
        }
      }
    } finally {
      sibuk = false;
    }
  };

  const mintaKode = (uid, id) => lock('ow:' + id, async () => {
    const o = D.otpwa[id];
    if (!o || o.user !== String(uid)) throw new Error('Pesanan tidak ditemukan');
    if (o.status !== 'ready') return layar(o);
    const r = await otp('otpwa-code', { id });
    if (String(r?.status || '').toLowerCase() === 'success' && r.code) { o.code = String(r.code); selesai(o, 'success'); }
    else o.status = 'waiting_code';
    db.flush();
    return layar(o);
  });
  const batalkan = (uid, id) => lock('ow:' + id, async () => {
    const o = D.otpwa[id];
    if (!o || o.user !== String(uid)) throw new Error('Pesanan tidak ditemukan');
    if (FINAL.includes(o.status)) return layar(o);
    const r = await otp('otpwa-cancel', { id, reason: 'changed_mind' });
    if (String(r?.status || '').toLowerCase().includes('cancel')) selesai(o, 'canceled');
    return layar(o);
  });

  const detail = async (uid, id) => {
    const o = D.otpwa[id];
    if (!o || (o.user !== String(uid) && !isOwner(uid))) throw new Error('Pesanan tidak ditemukan');
    if (!FINAL.includes(o.status)) await sinkron().catch(() => {});
    return layar(D.otpwa[id]);
  };
  const riwayat = (uid) => {
    const list = Object.values(D.otpwa).filter((o) => o.user === String(uid)).sort((a, b) => b.created - a.created).slice(0, 10);
    return { text: '📦 *Pesanan OTP WhatsApp*\n\n' + (list.length ? list.map((o, i) => `${i + 1}. ${o.service} · ${label(o)}`).join('\n') : 'Belum ada pesanan.'), buttons: [...list.map((o, i) => [B(`🔎 ${i + 1}. ${o.service.slice(0, 30)}`, 'owo:' + o.id)]), [B('💬 Beli', 'ow'), ...home]] };
  };

  const tombol = async (uid, k, a) => {
    if (k === 'owo') return detail(uid, a);
    if (k === 'owh') return riwayat(uid);
    if (k === 'owk') return mintaKode(uid, a);
    if (k === 'owx') return batalkan(uid, a);
    if (!['ow', 'owg', 'owb'].includes(k)) return null;
    const g = hooks.cegah(uid);
    if (g) return g;
    if (k === 'ow') return daftar(uid, Number(a) || 0);
    if (k === 'owg') return pilih(uid, Number(a));
    return beli(uid, a);
  };
  const teks = (uid, t) => {
    const st = sess(uid);
    if (st.mode === 'ows' && t.length >= 2) return daftar(uid, 0, t.slice(0, 40));
    if (st.mode === 'owi') return isiNama(uid, t.trim());
    return null;
  };
  const ownerCmd = (uid, cmd, args) => {
    if (!isOwner(uid) || !['owrefund', 'owok'].includes(cmd)) return null;
    const h = D.otpwaTahan[String(args[0] || '').toUpperCase()];
    if (!h) return { text: `Format: ${cmd} KODE` };
    if (cmd === 'owrefund') refundTahan(h);
    else { delete D.otpwaTahan[h.id]; db.flush(); }
    hooks.pesan(h.user, { text: cmd === 'owrefund' ? `💰 Order OTP WhatsApp tidak terbentuk. Saldo ${rp(h.price)} dikembalikan.` : 'ℹ️ Order OTP WhatsApp tercatat di penyedia. Hubungi admin untuk kodenya.', buttons: [home] });
    return { text: `✅ ${h.id} diproses.` };
  };
  const mulai = () => {
    for (const h of Object.values(D.otpwaTahan)) tahanKabar(h, h.sebab || 'bot mati saat order dikirim');
  };
  return { tombol, teks, ownerCmd, pantau, mulai };
}
