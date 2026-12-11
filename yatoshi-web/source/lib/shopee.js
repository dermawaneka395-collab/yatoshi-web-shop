// Akun Shopee siap pakai (API Ditznesia: shopee-countries/shopee-buy/shopee-code/shopee-complain, di luar grup k=ap/vc/bl).
// Order langsung selesai (sinkron): nomor, password & (bila ada) email didapat begitu order sukses.
export function buatShopee(c) {
  const { D, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar, hooks, db } = c;
  D.shopee = D.shopee || {};
  const now = () => Date.now();
  const untung = Math.max(0, Math.round(Number(F.untungShopee ?? 1000) || 0));
  const FINAL = ['success', 'failed'];

  const negara = () => cached('sp:negara', 30000, async () => {
    const r = await otp('shopee-countries');
    if (!r?.on) throw new Error('Shopee Siap Pakai sedang maintenance');
    return (r.countries || []).filter((x) => Number(x.stock) > 0 && Number(x.price) > 0)
      .map((x) => ({ country: String(x.country), n: clean(x.name), stok: Number(x.stock), harga: Number(x.price), sell: Number(x.price) + untung }));
  });

  const label = (o) => ({ sending: '⏳ Diproses', unknown: '🕵️ Dicek admin', success: '✅ Berhasil', failed: '❌ Gagal' }[o.status] || o.status);
  const salin = (s) => '\u0001' + String(s).replace(/\u0001/g, '') + '\u0001';
  const teksOrder = (o) => `🛍️ *Akun Shopee* · ${o.cn}\nHarga: ${rp(o.price)}\nStatus: *${label(o)}*\nKode: \`${o.id}\``
    + (o.status === 'success' ? `\n\n🔐 *Data akun:*\nNomor: ${salin(o.number)}\nPassword: ${salin(o.password)}${o.email ? `\nEmail: ${salin(o.email)}` : ''}` : '')
    + (o.status === 'failed' ? `\n\n💰 Saldo ${rp(o.price)} sudah dikembalikan.` : '')
    + (o.status === 'unknown' ? '\n\n_Saldo ditahan sampai admin memastikan status pesanan._' : '')
    + (o.status === 'success' ? '\n\n_Akun tidak bisa dibatalkan. Gunakan Cek Kode untuk kode verifikasi login, atau Lapor Masalah bila akun bermasalah._' : '');
  const layar = (o) => ({ text: teksOrder(o), buttons: [...(o.status === 'success' ? [[B('🔑 Cek Kode', 'spk:' + o.id), B('🆘 Lapor Masalah', 'spx:' + o.id, 'danger')]] : []), ...(o.status === 'failed' ? [[B('🆘 Lapor Admin', 'cs')]] : []), [B('🛍️ Beli Lagi', 'sp'), B('📦 Pesanan Shopee', 'sph'), ...home]] });
  const info = (o) => [`🛍️ Akun Shopee · ${o.cn}`, `💵 Harga: ${rp(o.price)}`];

  const pilihNegara = async (uid) => {
    const list = await negara();
    sess(uid, { mode: 'spc', list });
    if (!list.length) return { text: '🛍️ *Shopee Siap Pakai*\nStok sedang kosong.', buttons: [[B('📦 Pesanan Shopee', 'sph'), ...home]] };
    const rows = [];
    for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2).map((x, k) => B(`🌍 ${x.n} · ${rp(x.sell)}`, 'spc:' + (i + k), 'primary')));
    return { text: '🛍️ *Shopee Siap Pakai*\nAkun fresh, siap pakai.\nPilih negara:', buttons: [...rows, [B('📦 Pesanan Shopee', 'sph'), ...home]] };
  };
  const konfirmasi = (uid, i) => {
    const st = sess(uid);
    if (st.mode !== 'spc') throw new Error('Sesi habis, pilih ulang negara');
    const x = st.list?.[i];
    if (!x) throw new Error('Sesi habis, pilih ulang negara');
    const tok = now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    sess(uid, { ...st, pending: { tok, x } });
    return { text: `🔎 *Periksa Pesanan*\n\nProduk: *Akun Shopee*\nNegara: ${x.n}\nHarga: *${rp(x.sell)}*\nSaldo Anda: ${rp(D.users[uid].balance)}\n\n_Tidak bisa dibatalkan setelah dibeli._`, buttons: [[B('✅ Beli ' + rp(x.sell), 'spb:' + tok, 'success')], [B('⬅️ Negara', 'sp'), ...home]] };
  };

  const tahan = (o, sebab) => {
    o.status = 'unknown';
    db.flush();
    alertOwners(`🕵️ *Order Shopee perlu dicek manual*\nKode: \`${o.id}\`\nUser: \`${o.user}\`\nNegara: ${o.cn}\nHarga: ${rp(o.price)}\nSebab: ${clean(sebab)}\n\n\`/spok ${o.id}\` bila order ada (beri akunnya manual ke user)\n\`/sprefund ${o.id}\` bila order tidak ada`);
  };
  const selesaiManual = (o, status) => {
    if (FINAL.includes(o.status)) return false;
    o.status = status;
    if (status === 'failed') { addBal(o.user, o.price); D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - o.price); }
    db.flush();
    hooks.pesan(o.user, layar(o));
    return true;
  };

  const beli = (uid, tok) => lock('u:' + uid, async () => {
    const g = hooks.cegah(uid);
    if (g) return g;
    const st = sess(uid);
    const x = st.pending;
    if (!x || x.tok !== tok) throw new Error('Pesanan sudah diproses atau kedaluwarsa. Cek Pesanan Shopee.');
    sess(uid, { ...st, pending: null });
    const list = await negara();
    const fresh = list.find((v) => v.country === x.x.country);
    if (!fresh) throw new Error('Stok habis, saldo tidak terpotong');
    if (fresh.sell !== x.x.sell) return { text: `⚠️ Harga berubah menjadi *${rp(fresh.sell)}*. Saldo tidak terpotong, silakan pilih ulang.`, buttons: [[B('🛍️ Beli Lagi', 'sp'), ...home]] };
    const u = D.users[uid];
    if (u.balance < fresh.sell) return { text: `⚠️ *Saldo tidak cukup*\nHarga: ${rp(fresh.sell)}\nSaldo: ${rp(u.balance)}`, buttons: [[B('💳 Deposit', 'dep')], home] };
    addBal(uid, -fresh.sell);
    u.spent = (u.spent || 0) + fresh.sell;
    const o = { id: 'S' + now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), user: String(uid), cn: fresh.n, price: fresh.sell, status: 'sending', created: now() };
    D.shopee[o.id] = o;
    db.flush(); // catat dulu sebelum memanggil API
    let r;
    try {
      r = await otp('shopee-buy', { country: fresh.country });
    } catch (e) {
      if (o.status !== 'sending') return layar(o);
      if (e.status >= 400 && e.status < 500 && e.status !== 408) {
        selesaiManual(o, 'failed');
        if (/saldo|balance/i.test(e.message)) {
          alertOwners(`⚠️ Shopee Siap Pakai gagal karena saldo akun Ditz kurang (${rp(fresh.sell)}). Segera isi saldo.`);
          return { text: '⚠️ Layanan sedang gangguan, saldo Anda tidak terpotong.', buttons: [home] };
        }
        return { text: `⚠️ Order gagal: ${clean(e.message)}\nSaldo Anda tidak terpotong.`, buttons: [[B('🛍️ Beli Lagi', 'sp'), ...home]] };
      }
      tahan(o, e.message);
      return layar(o);
    }
    if (o.status !== 'sending') return layar(o);
    if (!r?.number || !r?.password) {
      tahan(o, 'respons tanpa data akun: ' + JSON.stringify(r).slice(0, 150));
      return layar(o);
    }
    o.remote = String(r.id || '');
    o.number = String(r.number);
    o.password = String(r.password);
    if (r.email) o.email = String(r.email);
    o.status = 'success';
    if (Number(r.price) > 0) o.cost = Number(r.price);
    db.flush();
    if (o.cost > o.price) alertOwners(`⚠️ Shopee: modal order ${o.id} ${rp(o.cost)} lebih besar dari harga jual ${rp(o.price)}.`);
    kabar('🛒 PEMBELIAN AKUN SHOPEE', o.user, info(o));
    hooks.backup('pembelian akun shopee');
    hooks.cashback?.(o);
    return layar(o);
  });

  const cekKode = async (uid, id) => {
    const o = D.shopee[id];
    if (!o || (o.user !== String(uid) && !isOwner(uid))) throw new Error('Pesanan tidak ditemukan');
    if (o.status !== 'success') throw new Error('Akun belum siap');
    const r = await otp('shopee-code', { id: o.remote || o.id });
    const screen = layar(o);
    screen.text = (r?.code ? `🔑 *Kode terbaru:* \`${r.code}\`\n_(${new Date(r.received_ms || now()).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' })})_\n\n` : '⏳ Belum ada kode masuk, coba beberapa saat lagi.\n\n') + screen.text;
    return screen;
  };
  const mulaiKomplain = (uid, id) => {
    const o = D.shopee[id];
    if (!o || o.user !== String(uid) || o.status !== 'success') throw new Error('Pesanan tidak ditemukan');
    sess(uid, { mode: 'spx', id });
    return { text: '🆘 *Lapor Masalah Akun Shopee*\n\n✍️ Ketik kendalanya (5-1000 karakter):', buttons: [[B('⬅️ Batal', 'spo:' + id), ...home]] };
  };
  const kirimKomplain = async (uid, msg) => {
    const st = sess(uid);
    const o = D.shopee[st.id];
    if (!o || o.user !== String(uid)) throw new Error('Sesi habis, buka ulang pesanan');
    if (!(msg.length >= 5 && msg.length <= 1000)) return { text: '⚠️ Pesan 5-1000 karakter. Ketik ulang:', buttons: [[B('⬅️ Batal', 'spo:' + o.id), ...home]] };
    sess(uid, {});
    await otp('shopee-complain', { id: o.remote || o.id, message: msg });
    return { text: '✅ Komplain terkirim, admin akan segera memeriksa.', buttons: [[B('📦 Pesanan Shopee', 'sph'), ...home]] };
  };

  const detail = (uid, id) => {
    const o = D.shopee[id];
    if (!o || (o.user !== String(uid) && !isOwner(uid))) throw new Error('Pesanan tidak ditemukan');
    return layar(o);
  };
  const riwayat = (uid) => {
    const list = Object.values(D.shopee).filter((o) => o.user === String(uid)).sort((a, b) => b.created - a.created).slice(0, 10);
    return { text: '📦 *Pesanan Shopee*\n\n' + (list.length ? list.map((o, i) => `${i + 1}. Akun Shopee ${o.cn} · ${label(o)}`).join('\n') : 'Belum ada pesanan.'), buttons: [...list.map((o, i) => [B(`🔎 ${i + 1}. ${o.id}`, 'spo:' + o.id)]), [B('🛍️ Beli', 'sp'), ...home]] };
  };

  const tombol = async (uid, k, a) => {
    if (k === 'spo') return detail(uid, a);
    if (k === 'sph') return riwayat(uid);
    if (k === 'spk') return cekKode(uid, a);
    if (k === 'spx') return mulaiKomplain(uid, a);
    if (!['sp', 'spc', 'spb'].includes(k)) return null;
    const g = hooks.cegah(uid);
    if (g) return g;
    if (k === 'sp') return pilihNegara(uid);
    if (k === 'spc') return konfirmasi(uid, Number(a));
    return beli(uid, a);
  };
  const teks = (uid, t) => {
    const st = sess(uid);
    if (st.mode === 'spx') return kirimKomplain(uid, t.trim());
    return null;
  };
  const ownerCmd = (uid, cmd, args) => {
    if (!isOwner(uid) || !['sprefund', 'spok'].includes(cmd)) return null;
    const o = D.shopee[String(args[0] || '').toUpperCase()];
    if (!o) return { text: `Format: ${cmd} KODE` };
    if (FINAL.includes(o.status)) return { text: `Pesanan ${o.id} sudah final: ${label(o)}` };
    if (cmd === 'sprefund') selesaiManual(o, 'failed');
    else { o.status = 'success'; db.flush(); hooks.pesan(o.user, { text: `ℹ️ Order Shopee \`${o.id}\` tercatat di penyedia. Admin akan kirim akunnya manual.`, buttons: [home] }); }
    return { text: `✅ ${o.id} diproses.` };
  };
  const mulai = () => {
    for (const o of Object.values(D.shopee).filter((v) => v.status === 'sending')) tahan(o, 'bot mati saat pesanan dikirim');
  };
  return { tombol, teks, ownerCmd, mulai };
}
