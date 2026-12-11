// Layanan pihak ketiga ditznesia: SSM (suntik sosmed) dan Topup Game.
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
    // ---------- SSM ----------
    'GET /api/smm/platforms': async () => {
      const j = await panggil('/smm-platforms');
      return { ok: true, platforms: Array.isArray(j?.platforms) ? j.platforms : [] };
    },

    'GET /api/smm/services': async (_b, ctx) => {
      const platform = bersih(ctx.query.get('platform'), 40);
      const type = bersih(ctx.query.get('type'), 40);
      if (!platform) return { ok: false, error: 'Pilih platform dulu.' };
      const list = await panggil('/smm-services', { platform, type });
      return {
        ok: true,
        services: (Array.isArray(list) ? list : []).map((s) => ({
          id: s.id, name: s.name, per1000: harga(s.per_1000), min: s.min, max: s.max,
          refill: !!s.refill, custom: !!s.is_custom,
        })),
      };
    },

    'POST /api/smm/order': async (body, ctx) => {
      const uid = ctx.uid;
      const platform = bersih(body.platform, 40);
      const type = bersih(body.type, 40);
      const serviceId = bersih(body.serviceId, 20);
      const target = bersih(body.target, 300);
      const qty = bilBulat(body.quantity);
      if (!serviceId || !target) return { ok: false, error: 'Layanan dan target wajib diisi.' };
      if (!Number.isFinite(qty) || qty < 1) return { ok: false, error: 'Jumlah tidak valid.' };
      if (sibuk.has(kunci(uid, 'smm'))) return { ok: false, error: 'Order sebelumnya masih diproses. Tunggu sebentar.' };
      sibuk.add(kunci(uid, 'smm'));
      try {
        const list = await panggil('/smm-services', { platform, type });
        const svc = (Array.isArray(list) ? list : []).find((s) => String(s.id) === serviceId);
        if (!svc) return { ok: false, error: 'Layanan tidak ditemukan. Muat ulang daftar layanan.' };
        if (qty < Number(svc.min) || qty > Number(svc.max)) return { ok: false, error: `Jumlah harus antara ${svc.min} dan ${svc.max}.` };
        const total = harga(Math.ceil(Number(svc.per_1000) * qty / 1000));
        if (saldo(uid) < total) return { ok: false, error: 'Saldo tidak cukup. Silakan deposit dulu.' };

        potong(uid, total);
        const rec = { id: null, uid, platform, service: svc.name, serviceId, target, quantity: qty, price: total, status: 'pending', refund: false, dibuat: Date.now() };
        try {
          const j = await panggil('/smm-order', { service_id: serviceId, target, quantity: qty });
          rec.id = String(j.id || '');
          rec.status = String(j.status || 'pending');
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
      const aktif = milik.some((o) => o.id && !['completed', 'canceled', 'refunded', 'failed', 'partial'].includes(o.status));
      if (aktif) {
        try {
          const list = await panggil('/smm-orders', { limit: 100 });
          for (const p of Array.isArray(list) ? list : []) {
            const o = milik.find((x) => x.id && x.id === String(p.id));
            if (!o) continue;
            o.status = String(p.status || o.status);
            if (['canceled', 'refunded', 'failed'].includes(o.status) && !o.refund) {
              kembalikan(uid, o.price);
              o.refund = true;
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
