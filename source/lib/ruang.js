// Server nokos 2: RuangOTP. Order disimpan bersama order server 1 sehingga cek OTP, riwayat, refund tetap sama.
export function buatRuang(c) {
  const { D, db, cfg, B, home, rp, clean, sess, addBal, lock, cached, http, alertOwners, isOwner, kabar, maskNum, hooks } = c;
  D.tahan = D.tahan || {};
  const now = () => Date.now();
  const aktif = !!(cfg && cfg.aktif !== false && cfg.userId && !/^ISI_/.test(cfg.userId));
  const untung = Math.max(0, Math.round(Number(cfg?.markup ?? 500) || 0));
  const nama = clean(cfg?.nama || 'Server 2');
  const PER = 10;

  // Sama kaya di core.js: pesan error dari RuangOTP kadang berupa objek/array
  // (bukan string), String() polos bikin jadi "[object Object]".
  const pesan = (v) => {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return v.map(pesan).filter(Boolean).join(', ');
    if (typeof v === 'object') return Object.values(v).map(pesan).filter(Boolean).join(', ');
    return String(v);
  };
  const api = async (path, q = {}, timeout = 30000) => {
    const r = await http(String(cfg.baseUrl).replace(/\/+$/, '') + path + (Object.keys(q).length ? '?' + new URLSearchParams(q) : ''), { headers: { 'x-user-id': cfg.userId } }, timeout);
    if (r?.success === false || r?.status === false) {
      const e = new Error(pesan(r.message) || pesan(r.error) || 'Permintaan ditolak');
      e.tolak = true;
      throw e;
    }
    return r;
  };
  const wajibAktif = () => { if (!aktif) throw new Error(nama + ' belum aktif'); };

  // Ubah jawaban RuangOTP ke bentuk yang dipakai bot.
  const BATAL = ['CANCELLED', 'CANCELED', 'REFUNDED'];
  const HABIS = ['EXPIRED', 'TIMEOUT'];
  const panggil = async (aksi, o) => {
    wajibAktif();
    if (aksi === 'status') {
      const d = (await api('/order-v2/check-status', { order_id: o.id })).data || {};
      const s = String(d.status || '').toUpperCase();
      let kode = d.otp_code && String(d.otp_code) !== 'null' ? String(d.otp_code) : '';
      if (!kode && s === 'COMPLETED' && d.sms) kode = clean(d.sms);
      const tutup = BATAL.includes(s) || HABIS.includes(s);
      const batas = o.expires || o.created + 1200000;
      if (kode || o.otp) {
        const baru = kode && kode !== o.otp;
        const menunggu = !!o.resendWaiting && !tutup && !baru && s !== 'COMPLETED' && now() < batas + 900000;
        return { status: 'success', otp: kode, resend_waiting: menunggu, can_resend: !menunggu && !tutup && now() < batas };
      }
      if (!o.warned && !tutup && now() > batas + 900000) {
        o.warned = true;
        db.save();
        alertOwners(`⏰ Order ${nama} \`${o.id}\` sudah lewat waktu tapi status masih "${clean(s) || '-'}". Cek di web RuangOTP.`);
      }
      return { status: BATAL.includes(s) ? 'canceled' : HABIS.includes(s) ? 'expired' : 'pending' };
    }
    if (aksi === 'cancel') {
      const d = (await api('/order-v2/cancel', { order_id: o.id })).data || {};
      return { status: BATAL.includes(String(d.status || '').toUpperCase()) ? 'canceled' : 'pending' };
    }
    if (aksi === 'resend') {
      await api('/order-v2/resend', { order_id: o.id });
      return { status: 'success', resend_waiting: true };
    }
    throw new Error('Fitur ini tidak tersedia di ' + nama);
  };

  const negara = () => cached('r2:negara', 600000, async () => (await api('/country-v2/list')).data.filter((x) => x.visible !== 0).map((x) => ({ id: x.id, n: clean(x.name) })));
  const layanan = (cc) => cached('r2:layanan:' + cc, 300000, async () => (await api('/services-v2/list', { country: cc })).data.map((x) => ({ kode: String(x.code), n: clean(x.name) })));
  const harga = async (service, country) => ((await api('/cekharga-v2/info', { service, country })).server || [])
    .filter((x) => Number(x.harga) > 0 && Number(x.stok) > 0)
    .map((x) => ({ id: String(x.id), label: clean(x.label), harga: Number(x.harga), sell: Number(x.harga) + untung, stok: Number(x.stok), rate: x.tingkat_otp }))
    .sort((a, b) => a.harga - b.harga);

  const halaman = (arr, page, pre, isi, kolom) => {
    const pages = Math.max(1, Math.ceil(arr.length / PER));
    page = Math.max(0, Math.min(page, pages - 1));
    const rows = [];
    const potong = arr.slice(page * PER, (page + 1) * PER);
    for (let i = 0; i < potong.length; i += kolom) rows.push(potong.slice(i, i + kolom).map(isi));
    const nav = [...(page > 0 ? [B('⬅️ Sebelumnya', pre + (page - 1))] : []), ...(page < pages - 1 ? [B('Berikutnya ➡️', pre + (page + 1))] : [])];
    if (nav.length) rows.push(nav);
    return { rows, page, pages };
  };
  const layarNegara = async (uid, page = 0, q) => {
    wajibAktif();
    const st = sess(uid);
    q = q ?? (st.mode === 'r2c' ? st.q : '') ?? '';
    const all = await negara();
    const list = all.filter((x) => !q || x.n.toLowerCase().includes(q.toLowerCase())).sort((a, b) => (b.id === 6) - (a.id === 6) || a.n.localeCompare(b.n));
    sess(uid, { mode: 'r2c', q });
    const h = halaman(list, page, 'n2:', (x) => B('🌍 ' + x.n, 'n2c:' + x.id, 'primary'), 2);
    return { text: `📡 *${nama}*\n${list.length ? `Pilih negara (hal ${h.page + 1}/${h.pages}).` : 'Negara tidak ditemukan.'}\n_Ketik nama negara untuk mencari._`, buttons: [...h.rows, [B('⬅️ Server', 'buy'), ...home]] };
  };
  const layarLayanan = async (uid, page = 0, q) => {
    wajibAktif();
    const st = sess(uid);
    if (st.cc === undefined) throw new Error('Sesi habis, pilih ulang negara');
    if (q !== undefined) st.q = q;
    st.mode = 'r2s';
    const all = await layanan(st.cc);
    const list = all.filter((x) => !st.q || x.n.toLowerCase().includes(st.q.toLowerCase()) || x.kode === st.q.toLowerCase());
    sess(uid, { ...st, list });
    const h = halaman(list, page, 'n2s:', (x) => B('📱 ' + x.n, 'n2v:' + list.indexOf(x), 'primary'), 2);
    return { text: `📡 *${nama}* · ${st.cn}\n${list.length ? `Pilih layanan (hal ${h.page + 1}/${h.pages}).` : 'Layanan tidak ditemukan.'}\n_Ketik nama layanan, contoh: whatsapp_`, buttons: [...h.rows, [B('⬅️ Negara', 'n2:0'), ...home]] };
  };
  const pilihNegara = async (uid, id) => {
    const n = (await negara()).find((x) => String(x.id) === String(id));
    if (!n) throw new Error('Negara tidak tersedia');
    sess(uid, { mode: 'r2s', cc: n.id, cn: n.n, q: '' });
    return layarLayanan(uid, 0);
  };
  const layarHarga = async (uid, i) => {
    const st = sess(uid);
    const s = st.list?.[i];
    if (!s) throw new Error('Sesi habis, pilih ulang layanan');
    const prov = await harga(s.kode, st.cc);
    sess(uid, { ...st, svc: s, prov, pending: null });
    return {
      text: `📱 *${s.n}* · ${st.cn}\n${prov.length ? 'Pilih penyedia:' : 'Stok sedang kosong.'}`,
      buttons: [...prov.slice(0, 10).map((p, n) => [B(`${rp(p.sell)} · ${p.label} · stok ${p.stok}${p.rate != null ? ' · ' + p.rate + '%' : ''}`, 'n2p:' + n, 'primary')]), [B('⬅️ Layanan', 'n2s:0'), ...home]],
    };
  };
  const konfirmasi = (uid, i) => {
    const st = sess(uid);
    const p = st.prov?.[i];
    if (!p) throw new Error('Sesi habis, pilih ulang layanan');
    const tok = now().toString(36);
    sess(uid, { ...st, pending: { tok, p, svc: st.svc, cc: st.cc, cn: st.cn } });
    return { text: `🔎 *Periksa Pesanan*\n\nServer: ${nama}\nLayanan: *${st.svc.n}*\nNegara: ${st.cn}\nPenyedia: ${p.label}${p.rate != null ? `\nTingkat OTP: ${p.rate}%` : ''}\nHarga: *${rp(p.sell)}*\nSaldo Anda: ${rp(D.users[uid].balance)}`, buttons: [[B('✅ Beli ' + rp(p.sell), 'n2b:' + tok, 'success')], [B('⬅️ Layanan', 'n2s:0'), ...home]] };
  };

  const refundTahan = (h) => {
    addBal(h.user, h.price);
    D.users[h.user].spent = Math.max(0, (D.users[h.user].spent || 0) - h.price);
    delete D.tahan[h.id];
    db.flush();
  };
  const kabariTahan = (h, sebab) => alertOwners(`🕵️ *Order ${nama} perlu dicek manual*\nKode: \`${h.id}\`\nUser: \`${h.user}\`\n${h.service} · ${h.country}\nHarga: ${rp(h.price)}\nSebab: ${clean(sebab)}\n\nCek riwayat di web RuangOTP:\n\`/r2refund ${h.id}\` bila order tidak ada\n\`/r2ok ${h.id}\` bila order ada (saldo tetap terpotong)`);

  const beli = (uid, tok) => lock('u:' + uid, async () => {
    wajibAktif();
    const g = hooks.cegah(uid);
    if (g) return g;
    const st = sess(uid);
    const x = st.pending;
    if (!x || x.tok !== tok) throw new Error('Pesanan sudah diproses atau kedaluwarsa. Cek Order Aktif.');
    sess(uid, { ...st, pending: null });
    const p = (await harga(x.svc.kode, x.cc)).find((v) => v.id === x.p.id);
    if (!p) throw new Error('Stok habis, saldo tidak terpotong');
    if (p.sell !== x.p.sell) return { text: `⚠️ Harga berubah menjadi *${rp(p.sell)}*. Saldo tidak terpotong, silakan pilih ulang.`, buttons: [[B('⬅️ Layanan', 'n2s:0'), ...home]] };
    const u = D.users[uid];
    if (u.balance < p.sell) return { text: `⚠️ *Saldo tidak cukup*\nHarga: ${rp(p.sell)}\nSaldo: ${rp(u.balance)}`, buttons: [[B('💳 Deposit', 'dep')], home] };
    addBal(uid, -p.sell);
    u.spent = (u.spent || 0) + p.sell;
    const h = { id: 'N' + now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), user: String(uid), service: x.svc.n, country: x.cn, price: p.sell, at: now() };
    D.tahan[h.id] = h;
    db.flush(); // catat dulu sebelum memanggil API
    let d;
    try {
      d = (await api('/order-v2/buy', { service: x.svc.kode, country: x.cc, provider_id: p.id, expected_price: p.harga }, 60000)).data;
    } catch (e) {
      // Ditolak jelas = refund. Timeout / error server = order mungkin sudah terbentuk, tahan dulu.
      if (e.tolak || (e.status >= 400 && e.status < 500 && e.status !== 408)) {
        refundTahan(h);
        if (/saldo|balance|user.?id|whitelist|\bip\b/i.test(e.message)) {
          alertOwners(`⚠️ ${nama} menolak order: ${clean(e.message)}`);
          return { text: '⚠️ Layanan sedang gangguan, saldo Anda tidak terpotong.', buttons: [[B('🛒 Server Lain', 'buy'), ...home]] };
        }
        return { text: `⚠️ Order gagal: ${clean(e.message)}\nSaldo Anda tidak terpotong.`, buttons: [[B('⬅️ Layanan', 'n2s:0'), ...home]] };
      }
      d = null;
      h.sebab = e.message;
    }
    if (!d?.orderId) {
      kabariTahan(h, h.sebab || 'respons tanpa orderId');
      return { text: `🕵️ Status order belum jelas.\nSaldo ${rp(h.price)} ditahan sampai admin mengecek.\nKode: \`${h.id}\``, buttons: [[B('🆘 Lapor Admin', 'cs'), ...home]] };
    }
    delete D.tahan[h.id];
    const o = D.orders[d.orderId] = { id: String(d.orderId), api: 'r2', user: String(uid), service: x.svc.n, server: 'r2', country: x.cn, price: p.sell, cost: Number(d.price) || p.harga, status: 'pending', created: now(), otp: '', number: String(d.phoneNumber || ''), expires: Date.parse(d.activationEndTime) || now() + 1200000 };
    db.flush();
    if (o.cost > o.price) alertOwners(`⚠️ ${nama}: modal order ${o.id} ${rp(o.cost)} lebih besar dari harga jual ${rp(o.price)}.`);
    kabar('🛒 PEMBELIAN NOMOR', o.user, [`📱 Layanan: ${o.service}`, `🌍 ${o.country}`, `📞 Nomor: \`${maskNum(o.number)}\``, `💵 Harga: ${rp(o.price)}`]);
    hooks.backup('pembelian nomor');
    return hooks.layarOrder(o);
  });

  const mulai = () => {
    for (const h of Object.values(D.tahan)) kabariTahan(h, h.sebab || 'bot mati saat order dikirim');
    if (!aktif) return console.log('[Server 2] belum aktif, isi userId di server2.js');
    negara().then((l) => console.log(`[Server 2] terhubung, ${l.length} negara`)).catch((e) => console.error('[Server 2] gagal terhubung:', e.message));
  };
  const ownerCmd = (uid, cmd, args) => {
    if (!isOwner(uid) || !['r2refund', 'r2ok'].includes(cmd)) return null;
    const h = D.tahan[String(args[0] || '').toUpperCase()];
    if (!h) return { text: 'Kode tidak ditemukan atau sudah diproses.' };
    if (cmd === 'r2refund') refundTahan(h);
    else { delete D.tahan[h.id]; db.flush(); }
    hooks.pesan(h.user, { text: cmd === 'r2refund' ? `💰 Order ${h.service} tidak terbentuk. Saldo ${rp(h.price)} dikembalikan.` : `ℹ️ Order ${h.service} tercatat di penyedia. Hubungi admin untuk nomornya.`, buttons: [home] });
    return { text: `✅ ${h.id} diproses.` };
  };
  const tombol = async (uid, k, a) => {
    if (!k.startsWith('n2')) return null;
    const g = hooks.cegah(uid);
    if (g) return g;
    if (k === 'n2') return layarNegara(uid, Number(a) || 0);
    if (k === 'n2c') return pilihNegara(uid, a);
    if (k === 'n2s') return layarLayanan(uid, Number(a) || 0);
    if (k === 'n2v') return layarHarga(uid, Number(a));
    if (k === 'n2p') return konfirmasi(uid, Number(a));
    if (k === 'n2b') return beli(uid, a);
    return null;
  };
  const teks = (uid, t) => {
    const m = sess(uid).mode;
    if (m === 'r2c' && t.length >= 2) return layarNegara(uid, 0, t.slice(0, 40));
    if (m === 'r2s' && t.length >= 2) return layarLayanan(uid, 0, t.slice(0, 40));
    return null;
  };
  return { aktif, nama, panggil, tombol, teks, ownerCmd, mulai };
}
