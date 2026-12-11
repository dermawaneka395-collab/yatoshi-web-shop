// Nomor Telegram & WhatsApp siap pakai (API Ditznesia: tg-countries/tg-buy/status/cancel, di luar grup k=ap/vc/bl).
// Nomor sudah terdaftar; kode OTP dikirim lewat email provider dan otomatis muncul di field otp saat /status dicek.
export function buatSiap(c) {
  const { D, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar, hooks, db } = c;
  D.siap = D.siap || {};
  D.siapTahan = D.siapTahan || {};
  const now = () => Date.now();
  const untung = Math.max(0, Math.round(Number(F.untungSiap ?? 2000) || 0));
  const FINAL = ['success', 'failed', 'canceled'];
  const APP = { telegram: '✈️ Telegram', whatsapp: '💬 WhatsApp' };

  const negara = (app) => cached('nk:negara:' + app, 30000, async () => {
    const r = await otp('tg-countries', { app });
    if (!r?.on) throw new Error('Nomor Siap Pakai sedang maintenance');
    return (r.countries || []).filter((x) => Number(x.stock) > 0 && Number(x.price) > 0)
      .map((x) => ({ country: String(x.country), n: clean(x.name), stok: Number(x.stock), harga: Number(x.price), sell: Number(x.price) + untung }));
  });

  const label = (o) => ({ pending: '⏳ Menunggu Kode', success: '✅ Berhasil', failed: '❌ Gagal', canceled: '❌ Dibatalkan' }[o.status] || o.status);
  const teksOrder = (o) => `📲 *Nomor Siap Pakai* · ${APP[o.app] || o.app}\nNegara: ${o.cn}\nNomor: \`${o.number}\`\nHarga: ${rp(o.price)}\nStatus: *${label(o)}*\nKode: \`${o.id}\``
    + (o.otp ? `\n\n🔑 Kode OTP: \`${o.otp}\`` : '')
    + (o.status === 'failed' || o.status === 'canceled' ? `\n\n💰 Saldo ${rp(o.price)} sudah dikembalikan.` : '')
    + (o.status === 'pending' ? '\n\n_Kode akan muncul otomatis di sini begitu masuk. Batalkan bila tidak kunjung masuk._' : '');
  const layar = (o) => ({ text: teksOrder(o), buttons: [...(o.status === 'pending' ? [[B('🔄 Cek Kode', 'nko:' + o.id), B('❌ Batalkan', 'nkx:' + o.id, 'danger')]] : []), [B('📲 Beli Lagi', 'nk'), B('📦 Pesanan Siap Pakai', 'nkh'), ...home]] });
  const info = (o) => [`📲 ${APP[o.app] || o.app} · ${o.cn}`, `📞 Nomor: \`${o.number}\``, `💵 Harga: ${rp(o.price)}`];

  const pilihApp = (uid) => {
    sess(uid, {});
    return { text: '📲 *Nomor Siap Pakai*\nNomor sudah terdaftar, kode OTP otomatis masuk lewat email provider.\n\nPilih aplikasi:', buttons: [[B(APP.telegram, 'nka:telegram', 'primary'), B(APP.whatsapp, 'nka:whatsapp', 'primary')], [B('📦 Pesanan Siap Pakai', 'nkh'), ...home]] };
  };
  const daftarNegara = async (uid, app) => {
    if (!APP[app]) throw new Error('Aplikasi tidak dikenal');
    const list = await negara(app);
    sess(uid, { mode: 'nkc', app, list });
    if (!list.length) return { text: `📲 *Nomor Siap Pakai* · ${APP[app]}\nStok sedang kosong.`, buttons: [[B('⬅️ Kembali', 'nk'), ...home]] };
    const rows = [];
    for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2).map((x, k) => B(`🌍 ${x.n} · ${rp(x.sell)}`, 'nkc:' + (i + k), 'primary')));
    return { text: `📲 *Nomor Siap Pakai* · ${APP[app]}\nPilih negara:`, buttons: [...rows, [B('⬅️ Kembali', 'nk'), ...home]] };
  };
  const konfirmasi = (uid, i) => {
    const st = sess(uid);
    if (st.mode !== 'nkc') throw new Error('Sesi habis, pilih ulang aplikasi');
    const x = st.list?.[i];
    if (!x) throw new Error('Sesi habis, pilih ulang negara');
    const tok = now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    sess(uid, { ...st, pending: { tok, app: st.app, x } });
    return { text: `🔎 *Periksa Pesanan*\n\nProduk: *Nomor Siap Pakai* (${APP[st.app]})\nNegara: ${x.n}\nHarga: *${rp(x.sell)}*\nSaldo Anda: ${rp(D.users[uid].balance)}\n\n_Nomor sudah terdaftar, bukan nomor baru kosong._`, buttons: [[B('✅ Beli ' + rp(x.sell), 'nkb:' + tok, 'success')], [B('⬅️ Negara', 'nka:' + st.app), ...home]] };
  };

  const refundTahan = (h) => {
    addBal(h.user, h.price);
    D.users[h.user].spent = Math.max(0, (D.users[h.user].spent || 0) - h.price);
    delete D.siapTahan[h.id];
    db.flush();
  };
  const tahanKabar = (h, sebab) => alertOwners(`🕵️ *Order Nomor Siap Pakai perlu dicek manual*\nKode: \`${h.id}\`\nUser: \`${h.user}\`\n${APP[h.app] || h.app} · ${h.cn}\nHarga: ${rp(h.price)}\nSebab: ${clean(sebab)}\n\n\`/nkrefund ${h.id}\` bila order tidak ada\n\`/nkok ${h.id}\` bila order ada (saldo tetap terpotong)`);

  const beli = (uid, tok) => lock('u:' + uid, async () => {
    const g = hooks.cegah(uid);
    if (g) return g;
    const st = sess(uid);
    const x = st.pending;
    if (!x || x.tok !== tok) throw new Error('Pesanan sudah diproses atau kedaluwarsa. Cek Pesanan Siap Pakai.');
    sess(uid, { ...st, pending: null });
    const list = await negara(x.app);
    const fresh = list.find((v) => v.country === x.x.country);
    if (!fresh) throw new Error('Stok habis, saldo tidak terpotong');
    if (fresh.sell !== x.x.sell) return { text: `⚠️ Harga berubah menjadi *${rp(fresh.sell)}*. Saldo tidak terpotong, silakan pilih ulang.`, buttons: [[B('📲 Beli Lagi', 'nk'), ...home]] };
    const u = D.users[uid];
    if (u.balance < fresh.sell) return { text: `⚠️ *Saldo tidak cukup*\nHarga: ${rp(fresh.sell)}\nSaldo: ${rp(u.balance)}`, buttons: [[B('💳 Deposit', 'dep')], home] };
    addBal(uid, -fresh.sell);
    u.spent = (u.spent || 0) + fresh.sell;
    const h = { id: 'K' + now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), user: String(uid), app: x.app, cn: fresh.n, price: fresh.sell, at: now() };
    D.siapTahan[h.id] = h;
    db.flush(); // catat dulu sebelum memanggil API
    let r;
    try {
      r = await otp('tg-buy', { app: x.app, country: fresh.country });
    } catch (e) {
      if (e.status >= 400 && e.status < 500 && e.status !== 408) {
        refundTahan(h);
        if (/saldo|balance/i.test(e.message)) {
          alertOwners(`⚠️ Nomor Siap Pakai gagal karena saldo akun Ditz kurang (${rp(fresh.sell)}). Segera isi saldo.`);
          return { text: '⚠️ Layanan sedang gangguan, saldo Anda tidak terpotong.', buttons: [home] };
        }
        return { text: `⚠️ Order gagal: ${clean(e.message)}\nSaldo Anda tidak terpotong.`, buttons: [[B('📲 Beli Lagi', 'nk'), ...home]] };
      }
      tahanKabar(h, e.message);
      return { text: `🕵️ Status order belum jelas.\nSaldo ${rp(h.price)} ditahan sampai admin mengecek.\nKode: \`${h.id}\``, buttons: [[B('🆘 Lapor Admin', 'cs'), ...home]] };
    }
    if (!r?.id) {
      tahanKabar(h, 'respons tanpa id: ' + JSON.stringify(r).slice(0, 150));
      return { text: `🕵️ Status order belum jelas.\nSaldo ${rp(h.price)} ditahan sampai admin mengecek.\nKode: \`${h.id}\``, buttons: [[B('🆘 Lapor Admin', 'cs'), ...home]] };
    }
    delete D.siapTahan[h.id];
    const o = D.siap[String(r.id)] = { id: String(r.id), user: String(uid), app: x.app, cn: fresh.n, number: String(r.number || ''), otp: '', status: 'pending', price: fresh.sell, cost: Number(r.price) || fresh.harga, created: now() };
    db.flush();
    if (o.cost > o.price) alertOwners(`⚠️ Nomor Siap Pakai: modal order ${o.id} ${rp(o.cost)} lebih besar dari harga jual ${rp(o.price)}.`);
    kabar('🛒 PEMBELIAN NOMOR SIAP PAKAI', o.user, info(o));
    hooks.backup('pembelian nomor siap pakai');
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
  const cekSatu = (o) => lock('nk:' + o.id, async () => {
    if (o.status !== 'pending') return layar(o);
    let r;
    try {
      r = await otp('status', { id: o.id });
      o.hilang = 0;
    } catch (e) {
      if (e.status === 400 || e.status === 404) {
        o.hilang = (o.hilang || 0) + 1;
        if (o.hilang >= 5 && !o.warnHilang && now() - o.created > 10 * 60000) {
          o.warnHilang = true;
          db.save();
          alertOwners(`⚠️ Nomor Siap Pakai \`${o.id}\` tidak ditemukan saat cek status berulang kali. Cek di web Ditz, bila perlu \`/nkrefund\` manual tidak berlaku untuk order ini (sudah terbentuk) — tandai status lewat web Ditz.`);
        }
        return layar(o);
      }
      throw e;
    }
    if (r?.otp && String(r.otp) !== 'Waiting' && String(r.otp) !== o.otp) {
      o.otp = String(r.otp);
      if (selesai(o, 'success')) {
        kabar('📲 KODE SIAP PAKAI MASUK', o.user, info(o));
        hooks.pesan(o.user, layar(o));
      }
    } else if (String(r?.status || '').toLowerCase() === 'failed') selesai(o, 'failed');
    db.save();
    return layar(o);
  });
  const batalkan = (uid, id) => lock('nk:' + id, async () => {
    const o = D.siap[id];
    if (!o || o.user !== String(uid)) throw new Error('Pesanan tidak ditemukan');
    if (o.status !== 'pending') return layar(o);
    const r = await otp('cancel', { id });
    if (String(r?.status || '').toLowerCase() === 'canceled') {
      if (selesai(o, 'canceled')) hooks.backup('batal nomor siap pakai');
    }
    return layar(o);
  });

  let sibuk = false;
  const pantau = async () => {
    if (sibuk) return;
    sibuk = true;
    try {
      for (const o of Object.values(D.siap).filter((v) => v.status === 'pending')) {
        await cekSatu(o).catch((e) => console.error('[siap pakai]', o.id, e.message));
        if (!o.warned && now() - o.created > 20 * 60000) {
          o.warned = true;
          db.save();
          alertOwners(`⏰ Nomor Siap Pakai \`${o.id}\` sudah 20 menit belum dapat kode. User bisa membatalkan manual lewat menu.`);
        }
      }
    } finally {
      sibuk = false;
    }
  };

  const detail = async (uid, id) => {
    const o = D.siap[id];
    if (!o || (o.user !== String(uid) && !isOwner(uid))) throw new Error('Pesanan tidak ditemukan');
    if (o.status === 'pending') return cekSatu(o);
    return layar(o);
  };
  const riwayat = (uid) => {
    const list = Object.values(D.siap).filter((o) => o.user === String(uid)).sort((a, b) => b.created - a.created).slice(0, 10);
    return { text: '📦 *Pesanan Siap Pakai*\n\n' + (list.length ? list.map((o, i) => `${i + 1}. ${APP[o.app] || o.app} ${o.cn} · ${label(o)}`).join('\n') : 'Belum ada pesanan.'), buttons: [...list.map((o, i) => [B(`🔎 ${i + 1}. ${o.id}`, 'nko:' + o.id)]), [B('📲 Beli', 'nk'), ...home]] };
  };

  const tombol = async (uid, k, a) => {
    if (k === 'nko') return detail(uid, a);
    if (k === 'nkh') return riwayat(uid);
    if (k === 'nkx') return batalkan(uid, a);
    if (!['nk', 'nka', 'nkc', 'nkb'].includes(k)) return null;
    const g = hooks.cegah(uid);
    if (g) return g;
    if (k === 'nk') return pilihApp(uid);
    if (k === 'nka') return daftarNegara(uid, a);
    if (k === 'nkc') return konfirmasi(uid, Number(a));
    return beli(uid, a);
  };
  const ownerCmd = (uid, cmd, args) => {
    if (!isOwner(uid) || !['nkrefund', 'nkok'].includes(cmd)) return null;
    const h = D.siapTahan[String(args[0] || '').toUpperCase()];
    if (!h) return { text: `Format: ${cmd} KODE` };
    if (cmd === 'nkrefund') refundTahan(h);
    else { delete D.siapTahan[h.id]; db.flush(); }
    hooks.pesan(h.user, { text: cmd === 'nkrefund' ? `💰 Order Nomor Siap Pakai tidak terbentuk. Saldo ${rp(h.price)} dikembalikan.` : 'ℹ️ Order Nomor Siap Pakai tercatat di penyedia. Hubungi admin untuk nomornya.', buttons: [home] });
    return { text: `✅ ${h.id} diproses.` };
  };
  const mulai = () => {
    for (const h of Object.values(D.siapTahan)) tahanKabar(h, h.sebab || 'bot mati saat order dikirim');
  };
  return { tombol, ownerCmd, pantau, mulai };
}
