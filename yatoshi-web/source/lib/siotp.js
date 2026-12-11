// Server nokos 3: SIOTP (siotp.org). Order disimpan bersama order server 1 & 2
// (D.orders) dengan field api: 'r3', sehingga cek OTP, riwayat, refund tetap sama.
//
// Bentuk respons (dari dokumentasi SIOTP):
//  - GET  /services                -> data: [ { id, text, ... } ]
//  - GET  /services/{id}/countries -> data: { countries: [ { id (offer), name, price, stock, can_order, operator, delivery_percent } ] }
//  - POST /orders (JSON body: service_id, country = offer id, quantity) + header Idempotency-Key
//                                  -> data.order: { order_uuid, number, price, expired_at, ... }
//  - GET  /orders/{id}?check_sms=false -> data: { order_uuid, service: {id}, country: {name}, status, latest_code, created_at, ... }
//  - GET  /orders/active           -> data: { orders: [ { order_uuid, ... } ] }
//  - GET  /orders/history          -> data: [ { order_uuid, ... } ]
import { randomUUID } from 'crypto';

export function buatSiotp(c) {
  const { D, db, cfg, B, home, rp, clean, sess, addBal, lock, cached, http, alertOwners, isOwner, kabar, maskNum, hooks } = c;
  D.tahan = D.tahan || {};
  const now = () => Date.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const aktif = !!(cfg && cfg.aktif !== false && cfg.apikey && !/^ISI_/.test(cfg.apikey));
  const untung = Math.max(0, Math.round(Number(cfg?.markup ?? 500) || 0));
  const nama = clean(cfg?.nama || 'SIOTP');
  const PER = 10;

  const pesan = (v) => {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return v.map(pesan).filter(Boolean).join(', ');
    if (typeof v === 'object') return Object.values(v).map(pesan).filter(Boolean).join(', ');
    return String(v);
  };
  const wajibAktif = () => { if (!aktif) throw new Error(nama + ' belum aktif'); };
  const api = async (path, { method = 'GET', query, body, headers = {} } = {}) => {
    const qs = query && Object.keys(query).length ? '?' + new URLSearchParams(query) : '';
    const t0 = Date.now();
    const tag = `[siotp] ${method} ${path}`;
    let r;
    try {
      r = await http(String(cfg.baseUrl || 'https://siotp.org/api/v1').replace(/\/+$/, '') + path + qs, {
        method,
        headers: {
          'X-API-Key': cfg.apikey,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      console.error(`${tag} GAGAL ${Date.now() - t0}ms: ${e.status ? 'HTTP ' + e.status + ' ' : ''}${e.message}`);
      throw e;
    }
    console.log(`${tag} OK ${Date.now() - t0}ms`);
    if (r?.success === false) {
      console.error(`${tag} ditolak: ${pesan(r.message) || pesan(r.error) || '-'}`);
      const e = new Error(pesan(r.message) || pesan(r.error) || 'Permintaan ditolak');
      e.tolak = true;
      throw e;
    }
    return r;
  };

  // Ambil objek order dari respons POST/GET (data.order, order, data, atau langsung)
  const bentukOrder = (r) => [r?.data?.order, r?.order, r?.data, r].find((x) => x && x.order_uuid) || null;

  // Daftar umum: array langsung, atau nilai dari objek
  const listDariRespon = (r) => {
    const d = r?.data ?? r;
    if (Array.isArray(d)) return d;
    if (d && typeof d === 'object') return Object.values(d);
    return [];
  };
  // Daftar negara: ada di data.countries
  const daftarNegara = (r) => Array.isArray(r?.data?.countries) ? r.data.countries : listDariRespon(r);

  const BATAL = ['CANCELLED', 'CANCELED', 'REFUNDED', 'EXPIRED'];
  const panggil = async (aksi, o) => {
    wajibAktif();
    if (aksi === 'status') {
      const r = await api('/orders/' + encodeURIComponent(o.id));
      const d = bentukOrder(r) || {};
      const s = String(d.status || '').toUpperCase();
      const kode = d.latest_code && String(d.latest_code) !== 'null' ? String(d.latest_code) : '';
      const tutup = BATAL.includes(s) || d.is_expired;
      const batas = o.expires || o.created + 1200000;
      if (kode || o.otp) {
        const baru = kode && kode !== o.otp;
        const menunggu = !!o.resendWaiting && !tutup && !baru && s !== 'COMPLETED' && now() < batas + 900000;
        if (kode && d.can_finish && !o.finished) {
          o.finished = true;
          db.save();
          api('/orders/' + encodeURIComponent(o.id) + '/finish', { method: 'POST' }).catch((e) => console.error('[siotp] gagal finish order ' + o.id + ':', e.message));
        }
        return { status: 'success', otp: kode, resend_waiting: menunggu, can_resend: !menunggu && !tutup && now() < batas };
      }
      if (!o.warned && !tutup && now() > batas + 900000) {
        o.warned = true;
        db.save();
        alertOwners(`⏰ Order ${nama} \`${o.id}\` sudah lewat waktu tapi status masih "${clean(s) || '-'}". Cek di web SIOTP.`);
      }
      return { status: tutup ? (d.is_expired ? 'expired' : 'canceled') : 'pending' };
    }
    if (aksi === 'cancel') {
      await api('/orders/' + encodeURIComponent(o.id) + '/cancel', { method: 'POST' });
      return { status: 'canceled' };
    }
    if (aksi === 'resend') {
      await api('/orders/' + encodeURIComponent(o.id) + '/request-sms', { method: 'POST' });
      return { status: 'success', resend_waiting: true };
    }
    throw new Error('Fitur ini tidak tersedia di ' + nama);
  };

  const layanan = () => cached('r3:layanan', 600000, async () => listDariRespon(await api('/services'))
    .filter((x) => x)
    .map((x) => ({ id: x.id, n: clean(x.text || x.name || ('Layanan #' + x.id)) })));
  const penawaran = (serviceId) => cached('r3:negara:' + serviceId, 300000, async () => daftarNegara(await api('/services/' + serviceId + '/countries'))
    .filter((x) => x && x.can_order !== false && Number(x.stock) > 0 && Number(x.price) > 0)
    .map((x) => ({
      id: String(x.id),
      n: clean(x.country_name || x.country || x.name || ('Negara #' + x.id)),
      operator: x.operator,
      harga: Number(x.price),
      sell: Number(x.price) + untung,
      stok: Number(x.stock),
      rate: x.delivery_percent,
    }))
    .sort((a, b) => a.harga - b.harga));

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

  const layarLayanan = async (uid, page = 0, q) => {
    wajibAktif();
    const st = sess(uid);
    q = q ?? (st.mode === 'r3l' ? st.q : '') ?? '';
    const all = await layanan();
    const list = all.filter((x) => !q || x.n.toLowerCase().includes(q.toLowerCase()));
    sess(uid, { mode: 'r3l', q, list });
    const h = halaman(list, page, 'n3:', (x) => B('📱 ' + x.n, 'n3v:' + list.indexOf(x), 'primary'), 2);
    return { text: `📡 *${nama}*\n${list.length ? `Pilih layanan (hal ${h.page + 1}/${h.pages}).` : 'Layanan tidak ditemukan.'}\n_Ketik nama layanan untuk mencari, contoh: whatsapp_`, buttons: [...h.rows, [B('⬅️ Server', 'buy'), ...home]] };
  };
  const layarNegara = async (uid, i, page = 0) => {
    wajibAktif();
    const st = sess(uid);
    const svc = i !== undefined ? st.list?.[i] : st.svc;
    if (!svc) throw new Error('Sesi habis, pilih ulang layanan');
    const prov = await penawaran(svc.id);
    sess(uid, { ...st, svc, prov, mode: 'r3n' });
    const h = halaman(prov, page, 'n3n:', (x) => B(`${rp(x.sell)} · ${x.n}${x.operator ? ' · ' + x.operator : ''} · stok ${x.stok}${x.rate != null ? ' · ' + x.rate + '%' : ''}`, 'n3p:' + prov.indexOf(x), 'primary'), 1);
    return { text: `📱 *${svc.n}*\n${prov.length ? 'Pilih negara/penyedia:' : 'Stok sedang kosong.'}`, buttons: [...h.rows, [B('⬅️ Layanan', 'n3:0'), ...home]] };
  };
  const konfirmasi = (uid, i) => {
    const st = sess(uid);
    const p = st.prov?.[i];
    if (!p || !st.svc) throw new Error('Sesi habis, pilih ulang layanan');
    const tok = now().toString(36);
    sess(uid, { ...st, pending: { tok, p, svc: st.svc } });
    return { text: `🔎 *Periksa Pesanan*\n\nServer: ${nama}\nLayanan: *${st.svc.n}*\nNegara: ${p.n}${p.operator ? ' · ' + p.operator : ''}\nHarga: *${rp(p.sell)}*\nSaldo Anda: ${rp(D.users[uid].balance)}`, buttons: [[B('✅ Beli ' + rp(p.sell), 'n3b:' + tok, 'success')], [B('⬅️ Pilihan', 'n3n:0'), ...home]] };
  };

  const refundTahan = (h) => {
    addBal(h.user, h.price);
    D.users[h.user].spent = Math.max(0, (D.users[h.user].spent || 0) - h.price);
    delete D.tahan[h.id];
    db.flush();
  };
  const kabariTahan = (h, sebab) => alertOwners(`🕵️ *Order ${nama} perlu dicek manual*\nKode: \`${h.id}\`\nUser: \`${h.user}\`\n${h.service}\nHarga: ${rp(h.price)}\nSebab: ${clean(sebab)}\n\nCek riwayat di web SIOTP.`);

  // Kirim POST /orders. Kunci idempotensi yang sama dipakai untuk setiap percobaan ulang.
  const pesanNomor = (h) => api('/orders', {
    method: 'POST',
    body: { service_id: Number(h.svcId), country: Number(h.countryId), quantity: 1 },
    headers: { 'Idempotency-Key': h.idem },
  });

  // Catat order yang sudah terbentuk di SIOTP ke D.orders
  const catatOrder = (h, d) => {
    const o = D.orders[d.order_uuid] = {
      id: String(d.order_uuid), api: 'r3', user: h.user, service: h.service, server: 'r3', country: h.country,
      price: h.price, cost: Number(d.price) || h.harga, status: 'pending', created: now(), otp: '',
      number: String(d.number || ''), expires: d.expired_at ? Date.parse(d.expired_at) : now() + 1200000,
    };
    delete D.tahan[h.id];
    db.flush();
    if (o.cost > o.price) alertOwners(`⚠️ ${nama}: modal order ${o.id} ${rp(o.cost)} lebih besar dari harga jual ${rp(o.price)}.`);
    kabar('🛒 PEMBELIAN NOMOR', o.user, [`📱 Layanan: ${o.service}`, `🌍 ${o.country}`, `📞 Nomor: \`${maskNum(o.number)}\``, `💵 Harga: ${rp(o.price)}`]);
    hooks.backup('pembelian nomor');
    return o;
  };

  // Cari order milik hold ini di daftar aktif dan riwayat SIOTP.
  // Dicocokkan dengan service id, nama negara, dan waktu pembuatan; yang paling dekat waktunya dipilih.
  const cariOrder = async (h) => {
    const [aktifRes, riwayatRes] = await Promise.all([
      api('/orders/active'),
      api('/orders/history', { query: { per_page: 10, sort_direction: 'desc' } }),
    ]);
    const kandidat = [...listDariRespon({ data: aktifRes?.data?.orders || [] }), ...listDariRespon(riwayatRes)];
    let terbaik = null;
    let selisihTerbaik = Infinity;
    const sudahDicek = new Set();
    for (const row of kandidat) {
      const uuid = String(row?.order_uuid || '');
      if (!uuid || D.orders[uuid] || sudahDicek.has(uuid)) continue;
      sudahDicek.add(uuid);
      const det = bentukOrder({ data: (await api('/orders/' + encodeURIComponent(uuid), { query: { check_sms: 'false' } }))?.data });
      if (!det || String(det.service?.id) !== String(h.svcId)) continue;
      if (det.country?.name && String(det.country.name).toLowerCase() !== String(h.country).toLowerCase()) continue;
      const ts = String(det.created_at || '').replace(' ', 'T');
      const waktu = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(ts) ? ts : ts + '+07:00');
      if (!Number.isFinite(waktu) || waktu < h.at - 60000) continue;
      const selisih = Math.abs(waktu - h.at);
      if (selisih < selisihTerbaik) { terbaik = det; selisihTerbaik = selisih; }
    }
    return terbaik;
  };

  // Pemulihan otomatis:
  // 1) ulangi POST dengan Idempotency-Key yang sama (tidak membuat order ganda),
  // 2) bila masih belum jelas, cari di daftar order SIOTP,
  // 3) bila tetap tidak ada dan pengecekan berhasil, refund otomatis.
  const pulihTahan = async (h) => {
    if (!h.svcId || !h.idem) return kabariTahan(h, h.sebab || 'bot mati saat order dikirim');

    for (const jeda of [5, 15]) {
      await sleep(jeda * 1000);
      if (!D.tahan[h.id]) return; // sudah diproses (misalnya lewat /r3ok atau /r3refund)
      try {
        const d = bentukOrder(await pesanNomor(h));
        if (d?.order_uuid) return void hooks.pesan(h.user, hooks.layarOrder(catatOrder(h, d)));
      } catch (e) {
        console.error(`[${nama}] ulang POST ${h.id} gagal:`, e.message);
      }
    }

    let sukses = 0;
    for (const jeda of [20, 30, 45]) {
      await sleep(jeda * 1000);
      if (!D.tahan[h.id]) return;
      try {
        const found = await cariOrder(h);
        sukses++;
        if (found) return void hooks.pesan(h.user, hooks.layarOrder(catatOrder(h, found)));
      } catch (e) {
        console.error(`[${nama}] cek order ${h.id} gagal:`, e.message);
      }
    }
    if (!D.tahan[h.id]) return;
    if (sukses === 0) return kabariTahan(h, h.sebab || 'tidak bisa mengecek status ke penyedia');

    refundTahan(h);
    hooks.pesan(h.user, { text: `💰 Order ${h.service} tidak terbentuk di penyedia.\nSaldo ${rp(h.price)} sudah dikembalikan otomatis.`, buttons: [home] });
    alertOwners(`ℹ️ ${nama}: order ${h.id} (${h.service}) tidak terbentuk, saldo ${rp(h.price)} dikembalikan otomatis ke ${h.user}.`);
  };

  const beli = (uid, tok) => lock('u:' + uid, async () => {
    wajibAktif();
    const g = hooks.cegah(uid);
    if (g) return g;
    const st = sess(uid);
    const x = st.pending;
    if (!x || x.tok !== tok) throw new Error('Pesanan sudah diproses atau kedaluwarsa. Cek Order Aktif.');
    sess(uid, { ...st, pending: null });
    const prov = await penawaran(x.svc.id);
    const p = prov.find((v) => v.id === x.p.id);
    if (!p) throw new Error('Stok habis, saldo tidak terpotong');
    if (p.sell !== x.p.sell) return { text: `⚠️ Harga berubah menjadi *${rp(p.sell)}*. Saldo tidak terpotong, silakan pilih ulang.`, buttons: [[B('⬅️ Pilihan', 'n3n:0'), ...home]] };
    const u = D.users[uid];
    if (u.balance < p.sell) return { text: `⚠️ *Saldo tidak cukup*\nHarga: ${rp(p.sell)}\nSaldo: ${rp(u.balance)}`, buttons: [[B('💳 Deposit', 'dep')], home] };
    addBal(uid, -p.sell);
    u.spent = (u.spent || 0) + p.sell;
    const h = {
      id: 'S' + now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(),
      user: String(uid), service: x.svc.n, country: p.n, price: p.sell, harga: p.harga,
      svcId: x.svc.id, countryId: p.id, idem: randomUUID(), at: now(),
    };
    D.tahan[h.id] = h;
    db.flush();
    let d;
    try {
      d = bentukOrder(await pesanNomor(h));
    } catch (e) {
      if (e.tolak || (e.status >= 400 && e.status < 500 && e.status !== 408)) {
        refundTahan(h);
        if (/saldo|balance|quota|limit|\bip\b/i.test(e.message)) {
          alertOwners(`⚠️ ${nama} menolak order: ${clean(e.message)}`);
          return { text: '⚠️ Layanan sedang gangguan, saldo Anda tidak terpotong.', buttons: [[B('🛒 Server Lain', 'buy'), ...home]] };
        }
        return { text: `⚠️ Order gagal: ${clean(e.message)}\nSaldo Anda tidak terpotong.`, buttons: [[B('⬅️ Pilihan', 'n3n:0'), ...home]] };
      }
      h.sebab = e.message;
      d = null;
    }
    if (!d?.order_uuid) {
      pulihTahan(h).catch((e) => console.error(`[${nama}] pemulihan ${h.id}:`, e.message));
      return { text: `⏳ Pesanan ${h.service} sedang dipastikan ke penyedia.\nJangan order ulang dulu. Nomor akan dikirim otomatis, atau saldo ${rp(h.price)} dikembalikan otomatis bila pesanan tidak terbentuk.\nKode: \`${h.id}\``, buttons: [[B('📋 Order Aktif', 'act'), ...home]] };
    }
    const o = catatOrder(h, d);
    return hooks.layarOrder(o);
  });

  const mulai = () => {
    for (const h of Object.values(D.tahan)) pulihTahan(h).catch((e) => console.error(`[${nama}] pemulihan ${h.id}:`, e.message));
    if (!aktif) return console.log('[Server 3] belum aktif, isi apikey di server3.js');
    layanan().then((l) => console.log(`[Server 3] terhubung, ${l.length} layanan`)).catch((e) => console.error('[Server 3] gagal terhubung:', e.message));
  };
  const ownerCmd = (uid, cmd, args) => {
    if (!isOwner(uid) || !['r3refund', 'r3ok'].includes(cmd)) return null;
    const h = D.tahan[String(args[0] || '').toUpperCase()];
    if (!h) return { text: 'Kode tidak ditemukan atau sudah diproses.' };
    if (cmd === 'r3refund') refundTahan(h);
    else { delete D.tahan[h.id]; db.flush(); }
    hooks.pesan(h.user, { text: cmd === 'r3refund' ? `💰 Order ${h.service} tidak terbentuk. Saldo ${rp(h.price)} dikembalikan.` : `ℹ️ Order ${h.service} tercatat di penyedia. Hubungi admin untuk nomornya.`, buttons: [home] });
    return { text: `✅ ${h.id} diproses.` };
  };
  const tombol = async (uid, k, a) => {
    if (!k.startsWith('n3')) return null;
    const g = hooks.cegah(uid);
    if (g) return g;
    if (k === 'n3') return layarLayanan(uid, Number(a) || 0);
    if (k === 'n3v') return layarNegara(uid, Number(a), 0);
    if (k === 'n3n') return layarNegara(uid, undefined, Number(a) || 0);
    if (k === 'n3p') return konfirmasi(uid, Number(a));
    if (k === 'n3b') return beli(uid, a);
    return null;
  };
  const teks = (uid, t) => {
    const m = sess(uid).mode;
    if (m === 'r3l' && t.length >= 2) return layarLayanan(uid, 0, t.slice(0, 40));
    return null;
  };
  return { aktif, nama, panggil, tombol, teks, ownerCmd, mulai };
}
