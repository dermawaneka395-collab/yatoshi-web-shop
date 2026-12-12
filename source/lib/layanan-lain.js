// Layanan pihak ketiga: SSM (suntik sosmed) lewat Fayu Pedia, serta Topup Game dan OTP WhatsApp lewat ditznesia.
// Semua panggilan dilakukan dari server. API key dibaca dari environment, tidak pernah dikirim ke browser.
// Saldo user dipotong dulu, lalu order dikirim ke provider. Kalau provider menolak secara eksplisit,
// saldo dikembalikan. Kalau koneksi putus di tengah (hasil tidak diketahui), saldo TIDAK dikembalikan
// otomatis, supaya tidak terjadi pengembalian ganda; order ditandai "cek" untuk diperiksa admin.

const BASE = (process.env.DITZNESIA_BASE || 'https://www.ditznesia.com/api/dev').replace(/\/$/, '');
const MARKUP = Math.max(0, Number(process.env.LAYANAN_MARKUP_PERSEN ?? 20) || 0);

export function buatLayananLain({ D, db, markup: markupDariSetelan = () => 0 }) {
  D.otpwa = D.otpwa || {};
  D.otpwaTahan = D.otpwaTahan || {};
  D.layananLain = D.layananLain || { smm: [], tp: [] };
  const sibuk = new Set(); // kunci per user: cegah double-klik membuat order dobel

  // Panggilan ke provider. Error jaringan diberi tanda jaringan=true; error dari provider tidak.
  async function panggil(jalur, params = {}) {
    // Terima dua penulisan nama: DITZNESIA_API_KEY (benar) dan DITZNESIA_APIKEY (sering salah ketik di Railway).
    const key = (process.env.DITZNESIA_API_KEY || process.env.DITZNESIA_APIKEY || '').trim();
    if (!key) { console.error('[layanan] DITZNESIA_API_KEY kosong'); throw new Error('Maaf, layanan ini sementara tidak tersedia. Silakan coba lagi kembali.'); }
    const q = new URLSearchParams({ apikey: key });
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    let r;
    try {
      r = await fetch(`${BASE}${jalur}?${q}`, { signal: AbortSignal.timeout(25000), headers: { accept: 'application/json' } });
    } catch {
      const e = new Error('Maaf, layanan ini sementara tidak tersedia. Silakan coba lagi kembali.');
      e.jaringan = true;
      throw e;
    }
    let j = null;
    try { j = await r.json(); } catch { j = null; }
    if (!r.ok || (j && !Array.isArray(j) && j.error)) {
      console.error('[layanan]', jalur, r.status, JSON.stringify(j || {}).slice(0, 200));
      const e = new Error('Maaf, layanan ini sementara tidak tersedia. Silakan coba lagi kembali.');
      e.dariProvider = true;
      throw e;
    }
    return j;
  }

  // ---------- Fayu Pedia (provider SSM) ----------
  // Semua endpoint POST form-urlencoded: https://fayupedia.id/api/{services,order,status,balance}
  // dengan api_id dan api_key. Kunci dibaca dari environment, tidak pernah dikirim ke browser.
  const FAYU_BASE = (process.env.FAYUPEDIA_BASE || 'https://fayupedia.id/api').replace(/\/$/, '');
  const PESAN_MAAF = 'Maaf, layanan ini sementara tidak tersedia. Silakan coba lagi kembali.';
  async function fayu(jalur, params = {}) {
    const apiId = String(process.env.FAYUPEDIA_API_ID || '').trim();
    const apiKey = String(process.env.FAYUPEDIA_API_KEY || '').trim();
    if (!apiId || !apiKey) { console.error('[fayu] FAYUPEDIA_API_ID / FAYUPEDIA_API_KEY kosong'); throw new Error(PESAN_MAAF); }
    let r;
    try {
      r = await fetch(`${FAYU_BASE}${jalur}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', accept: 'application/json' },
        body: new URLSearchParams({ api_id: apiId, api_key: apiKey, ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) }),
        signal: AbortSignal.timeout(25000),
      });
    } catch {
      const e = new Error(PESAN_MAAF); e.jaringan = true; throw e;
    }
    let j = null;
    try { j = await r.json(); } catch { j = null; }
    // Respons ditolak provider: status false, atau HTTP error. Pesannya hanya dicatat di log server.
    if (!r.ok || !j || j.status === false) {
      const msg = String((j && (j.msg || j.message || j.error)) || 'HTTP ' + r.status);
      console.error('[fayu]', jalur, r.status, msg.slice(0, 200));
      if (/saldo|balance/i.test(msg)) console.error('[fayu] SALDO PROVIDER KURANG: isi saldo di fayupedia.id');
      const e = new Error(PESAN_MAAF);
      // 5xx = hasil tidak pasti; selain itu provider menolak secara eksplisit.
      if (r.status >= 500) e.jaringan = true; else e.dariProvider = true;
      throw e;
    }
    return j;
  }

  // Katalog Fayu: hanya layanan tipe default (target + jumlah). Platform = kata pertama kategori.
  let katalogCache = { t: 0, data: null };
  async function katalogFayu() {
    if (katalogCache.data && Date.now() - katalogCache.t < 60000) return katalogCache.data; // katalog segar tiap 1 menit
    const j = await fayu('/services');
    const arr = Array.isArray(j.services) ? j.services : [];
    const data = arr
      .filter((x) => Number(x.price) > 0 && (!x.type || String(x.type).toLowerCase() === 'default'))
      .map((x) => {
        const kategori = String(x.category || 'Lainnya').replace(/[\u0000-\u001f]/g, '').trim() || 'Lainnya';
        const platform = kategori.split(/\s+/)[0];
        return {
          id: String(x.id), name: String(x.name || 'Layanan').slice(0, 120), kategori, platform,
          price: Number(x.price), min: Math.max(1, Number(x.min) || 1), max: Math.max(1, Number(x.max) || 1), refill: !!Number(x.refill),
        };
      });
    katalogCache = { t: Date.now(), data };
    return data;
  }

  const STATUS_AKHIR = ['completed', 'canceled', 'refunded', 'failed', 'partial'];
  const normStatus = (v) => { const s = String(v || '').toLowerCase().trim(); return s === 'cancelled' ? 'canceled' : (s || 'pending'); };

  const harga = (dasar) => Math.ceil(Number(dasar || 0) * (100 + MARKUP) / 100);
  const saldo = (uid) => Number(D.users[uid]?.balance || 0);
  const potong = (uid, n) => {
    D.users[uid].balance = saldo(uid) - n;
    D.users[uid].spent = (Number(D.users[uid].spent) || 0) + n;
    db.save();
  };
  const kembalikan = (uid, n) => {
    D.users[uid].balance = saldo(uid) + n;
    D.users[uid].spent = Math.max(0, (Number(D.users[uid].spent) || 0) - n);
    db.save();
  };
  const bersih = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);
  const bilBulat = (v) => Math.round(Number(v));
  const kunci = (uid, k) => `${uid}|${k}`;

  return {
    // ---------- SSM (provider: Fayu Pedia) ----------
    'GET /api/smm/platforms': async () => {
      const list = await katalogFayu();
      const peta = new Map();
      for (const x of list) {
        const k = x.platform.toLowerCase();
        if (!peta.has(k)) peta.set(k, { key: k, label: x.platform, types: new Set() });
        peta.get(k).types.add(x.kategori);
      }
      const platforms = [...peta.values()]
        .map((p) => ({ key: p.key, label: p.label, types: [...p.types].sort((a, b) => a.localeCompare(b)) }))
        .sort((a, b) => a.label.localeCompare(b.label));
      return { ok: true, platforms };
    },

    'GET /api/smm/services': async (_b, ctx) => {
      const platform = bersih(ctx.query.get('platform'), 60).toLowerCase();
      const type = bersih(ctx.query.get('type'), 120);
      if (!platform) return { ok: false, error: 'Pilih platform dulu.' };
      const list = (await katalogFayu()).filter((x) => (platform === 'semua' || x.platform.toLowerCase() === platform) && (!type || x.kategori === type));
      return {
        ok: true,
        services: list.map((x) => ({ id: x.id, name: x.name, per1000: harga(x.price), min: x.min, max: x.max, refill: x.refill, custom: false })),
      };
    },

    'POST /api/smm/order': async (body, ctx) => {
      const uid = ctx.uid;
      const platform = bersih(body.platform, 60);
      const serviceId = bersih(body.serviceId, 20);
      const target = bersih(body.target, 300);
      const qty = bilBulat(body.quantity);
      if (!serviceId || !target) return { ok: false, error: 'Layanan dan target wajib diisi.' };
      if (!Number.isFinite(qty) || qty < 1) return { ok: false, error: 'Jumlah tidak valid.' };
      if (sibuk.has(kunci(uid, 'smm'))) return { ok: false, error: 'Order sebelumnya masih diproses. Tunggu sebentar.' };
      sibuk.add(kunci(uid, 'smm'));
      try {
        const svc = (await katalogFayu()).find((x) => x.id === serviceId);
        if (!svc) return { ok: false, error: 'Layanan tidak ditemukan. Muat ulang daftar layanan.' };
        if (qty < svc.min || qty > svc.max) return { ok: false, error: `Jumlah harus antara ${svc.min} dan ${svc.max}.` };
        const total = harga(Math.ceil(svc.price * qty / 1000));
        if (saldo(uid) < total) return { ok: false, error: 'Saldo tidak cukup. Silakan deposit dulu.' };

        potong(uid, total);
        const rec = { provider: 'fayu', id: null, uid, platform, service: svc.name, serviceId, target, quantity: qty, price: total, status: 'pending', refund: false, dibuat: Date.now() };
        try {
          const j = await fayu('/order', { service: serviceId, target, quantity: qty });
          if (!j.order) throw Object.assign(new Error(PESAN_MAAF), { jaringan: true }); // sukses tanpa ID: hasil tidak pasti
          rec.id = String(j.order);
        } catch (e) {
          if (e.jaringan) { rec.status = 'cek'; } // hasil tidak diketahui: saldo tidak dikembalikan otomatis
          else { kembalikan(uid, total); rec.status = 'gagal'; rec.refund = true; }
          D.layananLain.smm.push(rec); db.save();
          throw e;
        }
        D.layananLain.smm.push(rec);
        db.save();
        return { ok: true, order: rec };
      } finally {
        sibuk.delete(kunci(uid, 'smm'));
      }
    },

    'GET /api/smm/orders': async (_b, ctx) => {
      const uid = ctx.uid;
      const milik = D.layananLain.smm.filter((o) => o.uid === uid);
      const aktif = milik.filter((o) => o.provider === 'fayu' && o.id && !STATUS_AKHIR.includes(o.status)).slice(-50);
      if (aktif.length) {
        try {
          const ids = aktif.map((o) => o.id);
          const j = await fayu('/status', { id: ids.join(',') });
          const hasil = ids.length === 1 ? { [ids[0]]: j } : (j.orders || {});
          for (const o of aktif) {
            const p = hasil[o.id];
            if (!p || !p.order_status) continue;
            o.status = normStatus(p.order_status);
            o.remains = Number(p.remains || 0);
            if (!o.refund) {
              if (['canceled', 'refunded', 'failed'].includes(o.status)) { kembalikan(uid, o.price); o.refund = true; }
              else if (o.status === 'partial' && o.remains > 0 && o.remains <= o.quantity) {
                kembalikan(uid, Math.floor(o.price * o.remains / o.quantity)); // sisa yang tidak terkirim
                o.refund = true;
              }
            }
          }
          db.save();
        } catch { /* status tetap yang terakhir tersimpan */ }
      }
      return { ok: true, orders: milik.slice(-50).reverse() };
    },

    // ---------- Topup game ----------
    'GET /api/tp/games': async () => {
      const j = await panggil('/tp-games');
      return { ok: true, games: (Array.isArray(j) ? j : []).map((g) => ({ game: g.game, products: g.products, needZone: !!g.need_zone })) };
    },

    'GET /api/tp/products': async (_b, ctx) => {
      const game = bersih(ctx.query.get('game'), 80);
      if (!game) return { ok: false, error: 'Pilih game dulu.' };
      const j = await panggil('/tp-products', { game });
      return {
        ok: true,
        products: (Array.isArray(j) ? j : []).map((p) => ({
          code: p.code, name: p.name, price: harga(p.price), needZone: !!p.need_zone, checkName: !!p.check_name,
        })),
      };
    },

    'POST /api/tp/check': async (body) => {
      const code = bersih(body.code, 40);
      const target = bersih(body.target, 40);
      const zone = bersih(body.zone, 20);
      if (!code || !target) return { ok: false, error: 'Kode produk dan ID wajib diisi.' };
      const j = await panggil('/tp-check', { code, target, zone });
      return { ok: true, name: String(j?.name || '') };
    },

    'POST /api/tp/order': async (body, ctx) => {
      const uid = ctx.uid;
      const game = bersih(body.game, 80);
      const code = bersih(body.code, 40);
      const target = bersih(body.target, 40);
      const zone = bersih(body.zone, 20);
      if (!game || !code || !target) return { ok: false, error: 'Game, produk, dan ID wajib diisi.' };
      if (sibuk.has(kunci(uid, 'tp'))) return { ok: false, error: 'Order sebelumnya masih diproses. Tunggu sebentar.' };
      sibuk.add(kunci(uid, 'tp'));
      try {
        const list = await panggil('/tp-products', { game });
        const prod = (Array.isArray(list) ? list : []).find((p) => String(p.code) === code);
        if (!prod) return { ok: false, error: 'Produk tidak ditemukan. Muat ulang daftar produk.' };
        const total = harga(prod.price);
        if (saldo(uid) < total) return { ok: false, error: 'Saldo tidak cukup. Silakan deposit dulu.' };

        potong(uid, total);
        const rec = { id: null, uid, game, product: prod.name, code, target, zone, price: total, status: 'processing', data: '', refund: false, dibuat: Date.now() };
        try {
          const j = await panggil('/tp-order', { code, target, zone });
          rec.id = String(j.id || '');
          rec.status = String(j.status || 'processing');
        } catch (e) {
          if (e.jaringan) { rec.status = 'cek'; }
          else { kembalikan(uid, total); rec.status = 'gagal'; rec.refund = true; }
          D.layananLain.tp.push(rec); db.save();
          throw e;
        }
        D.layananLain.tp.push(rec);
        db.save();
        return { ok: true, order: rec };
      } finally {
        sibuk.delete(kunci(uid, 'tp'));
      }
    },

    'GET /api/tp/orders': async (_b, ctx) => {
      const uid = ctx.uid;
      const milik = D.layananLain.tp.filter((o) => o.uid === uid);
      const aktif = milik.some((o) => o.id && ['processing', 'pending'].includes(o.status));
      if (aktif) {
        try {
          const list = await panggil('/tp-orders', { limit: 100 });
          for (const p of Array.isArray(list) ? list : []) {
            const o = milik.find((x) => x.id && x.id === String(p.id));
            if (!o) continue;
            o.status = String(p.status || o.status);
            if (p.data) o.data = String(p.data).slice(0, 500);
            if (o.status === 'refunded' && !o.refund) { kembalikan(uid, o.price); o.refund = true; }
          }
          db.save();
        } catch { /* status tetap yang terakhir tersimpan */ }
      }
      return { ok: true, orders: milik.slice(-50).reverse() };
    },

    // ---------- OTP via WhatsApp (mengikuti alur bot: saldo ditahan, dikembalikan bila gagal) ----------
    'GET /api/otpwa/layanan': async () => {
      const r = await panggil('/otpwa-services');
      if (!r?.on) throw new Error('Maaf, layanan ini sementara tidak tersedia. Silakan coba lagi kembali.');
      const untung = markupDariSetelan();
      const list = (r.services || []).filter((x) => Number(x.stock) > 0 && Number(x.price) > 0)
        .map((x) => ({ id: String(x.id), nama: String(x.name || '').slice(0, 60), bebasNama: !!x.free_name, harga: Number(x.price), jual: Number(x.price) + untung, stok: Number(x.stock) }));
      return { ok: true, layanan: list };
    },

    'POST /api/otpwa/beli': async (body, ctx) => {
      const uid = ctx.uid;
      const id = bersih(body.id, 20);
      const appName = bersih(body.appName, 40);
      if (!id) return { ok: false, error: 'Pilih layanan dulu.' };
      if (appName && !/^[^\s\u0000-\u001f]{2,40}$/.test(appName)) return { ok: false, error: 'Nama aplikasi 2-40 karakter tanpa spasi.' };
      if (sibuk.has(kunci(uid, 'otpwa'))) return { ok: false, error: 'Pesanan sebelumnya masih diproses. Tunggu sebentar.' };
      sibuk.add(kunci(uid, 'otpwa'));
      try {
        const r = await panggil('/otpwa-services');
        if (!r?.on) throw new Error('Maaf, layanan ini sementara tidak tersedia. Silakan coba lagi kembali.');
        const untung = markupDariSetelan();
        const svc = (r.services || []).find((x) => String(x.id) === id && Number(x.stock) > 0);
        if (!svc) return { ok: false, error: 'Layanan sudah habis. Pilih layanan lain.' };
        const jual = Number(svc.price) + untung;
        if (saldo(uid) < jual) return { ok: false, error: 'Saldo tidak cukup. Silakan deposit dulu.' };

        // Saldo ditahan dulu dan dicatat, supaya tidak hilang kalau koneksi putus.
        potong(uid, jual);
        const h = { id: 'W' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), user: String(uid), service: String(svc.name || ''), price: jual, at: Date.now() };
        D.otpwaTahan[h.id] = h;
        db.flush();
        let res;
        try {
          res = await panggil('/otpwa-buy', { service_id: id, price: Number(svc.price), ...(appName ? { app_name: appName } : {}) });
        } catch (e) {
          if (e.dariProvider) { // provider menolak secara eksplisit: saldo dikembalikan
            kembalikan(uid, jual); delete D.otpwaTahan[h.id]; db.flush();
            return { ok: false, error: e.message };
          }
          // Hasil tidak diketahui: saldo tetap ditahan sampai admin mengecek
          return { ok: false, error: 'Status order belum jelas. Saldo ditahan sampai admin mengecek. Kode: ' + h.id };
        }
        if (!res?.id) {
          return { ok: false, error: 'Status order belum jelas. Saldo ditahan sampai admin mengecek. Kode: ' + h.id };
        }
        delete D.otpwaTahan[h.id];
        const o = D.otpwa[String(res.id)] = {
          id: String(res.id), user: String(uid), service: h.service, appName: appName || '', number: String(res.number || ''),
          code: '', status: res.number ? 'ready' : 'finding', price: jual, dibuat: Date.now(), refund: false,
        };
        db.flush();
        return { ok: true, order: o };
      } finally {
        sibuk.delete(kunci(uid, 'otpwa'));
      }
    },

    'POST /api/otpwa/kode': async (body, ctx) => {
      const o = D.otpwa[String(body.id || '')];
      if (!o || o.user !== String(ctx.uid)) return { ok: false, error: 'Pesanan tidak ditemukan.' };
      if (o.status !== 'ready' && o.status !== 'waiting_code') return { ok: true, order: o };
      const r = await panggil('/otpwa-code', { id: o.id });
      if (String(r?.status || '').toLowerCase() === 'success' && r.code) { o.code = String(r.code); o.status = 'success'; }
      else o.status = 'waiting_code';
      db.flush();
      return { ok: true, order: o };
    },

    'POST /api/otpwa/batal': async (body, ctx) => {
      const o = D.otpwa[String(body.id || '')];
      if (!o || o.user !== String(ctx.uid)) return { ok: false, error: 'Pesanan tidak ditemukan.' };
      if (['success', 'failed', 'canceled'].includes(o.status)) return { ok: true, order: o };
      const r = await panggil('/otpwa-cancel', { id: o.id, reason: 'changed_mind' });
      if (String(r?.status || '').toLowerCase().includes('cancel')) {
        o.status = 'canceled';
        if (!o.refund) { kembalikan(ctx.uid, o.price); o.refund = true; }
        db.flush();
      }
      return { ok: true, order: o };
    },

    'GET /api/otpwa/pesanan': async (_b, ctx) => {
      const milik = Object.values(D.otpwa).filter((o) => o.user === String(ctx.uid));
      return { ok: true, pesanan: milik.sort((a, b) => (b.dibuat || 0) - (a.dibuat || 0)).slice(0, 30) };
    },

  };
}
