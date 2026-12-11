// Beli akun Gmail siap pakai (API Ditznesia: gmail-stock & gmail-order, di luar grup k=ap/vc/bl).
// Order langsung selesai (sinkron): email & password didapat begitu order sukses, tanpa menunggu status.
export function buatGmail(c) {
  const { D, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar, hooks, db } = c;
  D.gmail = D.gmail || {};
  const now = () => Date.now();
  const untung = Math.max(0, Math.round(Number(F.untungGmail ?? 1500) || 0));

  const info = () => cached('gmail:stok', 20000, async () => {
    const r = await otp('gmail-stock');
    if (!r?.open) throw new Error('Stok Gmail sedang tutup, coba lagi nanti');
    return { harga: Number(r.price) || 0, stok: Math.max(0, Number(r.stock) || 0), max: Math.max(1, Math.min(10, Number(r.max_qty) || 1)) };
  });

  const label = (o) => ({ sending: '⏳ Diproses', unknown: '🕵️ Dicek admin', success: '✅ Berhasil', failed: '❌ Gagal' }[o.status] || o.status);
  const salin = (s) => '\u0001' + String(s).replace(/\u0001/g, '') + '\u0001';
  const teksAkun = (a, i) => `${i}. Email: ${salin(a.email)}\n    Password: ${salin(a.password)}${a.warranty_until ? `\n    Garansi s/d: ${clean(a.warranty_until).slice(0, 10)}` : ''}`;
  const teksOrder = (o) => `📧 *Akun Gmail* x${o.qty}\nHarga: ${rp(o.price)}\nStatus: *${label(o)}*\nKode: \`${o.id}\``
    + (o.akun?.length ? `\n\n🔐 *Data akun:*\n${o.akun.map(teksAkun).join('\n')}`.slice(0, 3000) : '')
    + (o.status === 'failed' ? `\n\n💰 Saldo ${rp(o.price)} sudah dikembalikan.` : '')
    + (o.status === 'unknown' ? '\n\n_Saldo ditahan sampai admin memastikan status pesanan._' : '')
    + '\n\n_Akun tidak bisa dibatalkan. Komplain lewat web selama masa garansi._';
  const layarOrder = (o) => ({ text: teksOrder(o), buttons: [...(o.status === 'failed' ? [[B('🆘 Lapor Admin', 'cs')]] : []), [B('📧 Buy Gmail', 'gm'), B('📦 Pesanan Gmail', 'gmh'), ...home]] });
  const infoRingkas = (o) => [`📧 Akun Gmail x${o.qty}`, `💵 Harga: ${rp(o.price)}`];

  const layarQty = async (uid) => {
    const it = await info();
    const maks = Math.min(it.max, it.stok, 10);
    sess(uid, {});
    if (maks <= 0) return { text: '📧 *Akun Gmail*\nStok sedang kosong.', buttons: [[B('📦 Pesanan Gmail', 'gmh'), ...home]] };
    const sell = it.harga + untung;
    if (maks === 1) return konfirmasi(uid, 1, it);
    const angka = Array.from({ length: maks }, (_, n) => B(String(n + 1), 'gmq:' + (n + 1), 'primary'));
    const rows = [];
    for (let n = 0; n < angka.length; n += 5) rows.push(angka.slice(n, n + 5));
    return { text: `📧 *Akun Gmail*\nHarga: ${rp(sell)} / akun\nStok: ${it.stok}\n\nBeli berapa?\n\n_Tidak bisa dibatalkan setelah dibeli._`, buttons: [...rows, [B('📦 Pesanan Gmail', 'gmh'), ...home]] };
  };
  const konfirmasi = async (uid, qty, it) => {
    it = it || (await info());
    const maks = Math.min(it.max, it.stok, 10);
    if (!(Number.isInteger(qty) && qty >= 1 && qty <= maks)) throw new Error('Jumlah tidak valid, pilih ulang');
    const sell = it.harga + untung;
    const total = sell * qty;
    const tok = now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    sess(uid, { pending: { tok, qty, harga: it.harga, sell } });
    return { text: `🔎 *Periksa Pesanan*\n\nProduk: *Akun Gmail*\nJumlah: ${qty}\nTotal: *${rp(total)}*\nSaldo Anda: ${rp(D.users[uid].balance)}\n\n_Tidak bisa dibatalkan setelah dibeli._`, buttons: [[B('✅ Beli ' + rp(total), 'gmb:' + tok, 'success')], [B('⬅️ Batal', 'gm'), ...home]] };
  };

  const tahan = (o, sebab) => {
    o.status = 'unknown';
    db.flush();
    alertOwners(`🕵️ *Order Gmail perlu dicek manual*\nKode: \`${o.id}\`\nUser: \`${o.user}\`\nJumlah: ${o.qty}\nHarga: ${rp(o.price)}\nSebab: ${clean(sebab)}\n\nCek riwayat di web Ditz (mail-orders), lalu kirim:\n\`/gmok ${o.id}\` bila order ada (beri akunnya manual ke user)\n\`/gmrefund ${o.id}\` bila order tidak ada`);
  };
  const FINAL = ['success', 'failed'];
  const selesaiManual = (o, status) => {
    if (FINAL.includes(o.status)) return false;
    o.status = status;
    if (status === 'failed') { addBal(o.user, o.price); D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - o.price); }
    db.flush();
    hooks.pesan(o.user, layarOrder(o));
    return true;
  };

  const beli = (uid, tok) => lock('u:' + uid, async () => {
    const g = hooks.cegah(uid);
    if (g) return g;
    const st = sess(uid);
    const x = st.pending;
    if (!x || x.tok !== tok) throw new Error('Pesanan sudah diproses atau kedaluwarsa. Cek Pesanan Gmail.');
    sess(uid, { ...st, pending: null });
    const it = await info();
    if (it.stok < x.qty) throw new Error('Stok habis, saldo tidak terpotong');
    if (it.harga + untung !== x.sell) return { text: `⚠️ Harga berubah menjadi *${rp(it.harga + untung)}*. Saldo tidak terpotong, silakan pilih ulang.`, buttons: [[B('📧 Buy Gmail', 'gm'), ...home]] };
    const total = x.sell * x.qty;
    const u = D.users[uid];
    if (u.balance < total) return { text: `⚠️ *Saldo tidak cukup*\nHarga: ${rp(total)}\nSaldo: ${rp(u.balance)}`, buttons: [[B('💳 Deposit', 'dep')], home] };
    addBal(uid, -total);
    u.spent = (u.spent || 0) + total;
    const o = { id: 'G' + now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), user: String(uid), qty: x.qty, price: total, status: 'sending', created: now() };
    D.gmail[o.id] = o;
    db.flush(); // catat dulu sebelum memanggil API
    let r;
    try {
      r = await otp('gmail-order', { qty: o.qty });
    } catch (e) {
      if (o.status !== 'sending') return layarOrder(o);
      if (e.status >= 400 && e.status < 500 && e.status !== 408) {
        selesaiManual(o, 'failed');
        if (/saldo|balance/i.test(e.message)) {
          alertOwners(`⚠️ Order Gmail gagal karena saldo akun Ditz kurang (${rp(total)}). Segera isi saldo.`);
          return { text: '⚠️ Layanan sedang gangguan, saldo Anda tidak terpotong.', buttons: [home] };
        }
        return { text: `⚠️ Order gagal: ${clean(e.message)}\nSaldo Anda tidak terpotong.`, buttons: [[B('📧 Buy Gmail', 'gm'), ...home]] };
      }
      tahan(o, e.message);
      return layarOrder(o);
    }
    if (o.status !== 'sending') return layarOrder(o);
    if (!Array.isArray(r) || !r.length) {
      tahan(o, 'respons tanpa data akun: ' + JSON.stringify(r).slice(0, 150));
      return layarOrder(o);
    }
    const modal = r.reduce((a, x) => a + (Number(x.price) || 0), 0);
    o.akun = r.map((x) => ({ email: String(x.email || ''), password: String(x.password || ''), warranty_until: x.warranty_until || '' }));
    o.status = 'success';
    if (modal > 0) o.cost = modal;
    db.flush();
    if (o.cost > o.price) alertOwners(`⚠️ Gmail: modal order ${o.id} ${rp(o.cost)} lebih besar dari harga jual ${rp(o.price)}.`);
    kabar('🛒 PEMBELIAN AKUN GMAIL', o.user, infoRingkas(o));
    hooks.backup('pembelian akun gmail');
    hooks.cashback(o);
    return layarOrder(o);
  });

  const detail = (uid, id) => {
    const o = D.gmail[id];
    if (!o || (o.user !== String(uid) && !isOwner(uid))) throw new Error('Pesanan tidak ditemukan');
    return layarOrder(o);
  };
  const riwayat = (uid) => {
    const list = Object.values(D.gmail).filter((o) => o.user === String(uid)).sort((a, b) => b.created - a.created).slice(0, 10);
    return { text: '📦 *Pesanan Gmail*\n\n' + (list.length ? list.map((o, i) => `${i + 1}. Gmail x${o.qty} · ${label(o)}`).join('\n') : 'Belum ada pesanan.'), buttons: [...list.map((o, i) => [B(`🔎 ${i + 1}. ${o.id}`, 'gmo:' + o.id)]), [B('📧 Buy Gmail', 'gm'), ...home]] };
  };

  const tombol = async (uid, k, a) => {
    if (k === 'gmo') return detail(uid, a);
    if (k === 'gmh') return riwayat(uid);
    if (!['gm', 'gmq', 'gmb'].includes(k)) return null;
    const g = hooks.cegah(uid);
    if (g) return g;
    if (k === 'gm') return layarQty(uid);
    if (k === 'gmq') return konfirmasi(uid, Number(a));
    return beli(uid, a);
  };
  const ownerCmd = (uid, cmd, args) => {
    if (!isOwner(uid) || !['gmrefund', 'gmok'].includes(cmd)) return null;
    const o = D.gmail[String(args[0] || '').toUpperCase()];
    if (!o) return { text: `Format: ${cmd} KODE` };
    if (FINAL.includes(o.status)) return { text: `Pesanan ${o.id} sudah final: ${label(o)}` };
    if (cmd === 'gmrefund') selesaiManual(o, 'failed');
    else { o.status = 'success'; db.flush(); hooks.pesan(o.user, { text: `ℹ️ Order Gmail \`${o.id}\` tercatat di penyedia. Admin akan kirim akunnya manual.`, buttons: [home] }); }
    return { text: `✅ ${o.id} diproses.` };
  };
  const mulai = () => {
    for (const o of Object.values(D.gmail).filter((v) => v.status === 'sending')) tahan(o, 'bot mati saat pesanan dikirim');
  };
  return { tombol, ownerCmd, mulai };
}
