// =============================================================
// =============================================================
//  SOSMED — Suntik Sosmed via API Fayu Pedia (FINAL VERSION)
// =============================================================
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now();

export function buatSosmed({ D, db, F, B, home, rp, clean, sess, addBal, lock, cached, cache, alertOwners, isOwner, kabar }, cfg = {}) {
  const S = cfg || {};
  // Pastikan baseUrl tidak ada garis miring di akhir
  const base = String(S.baseUrl || 'https://fayupedia.id').replace(/\/+$/, '');
  const apikey = String(S.apikey || '').trim();
  const apiId = String(S.apiId || '').trim();
  const markup = Math.max(0, Math.round(Number(S.markup) || 0));
  const untung = Math.max(0, Math.round(Number(S.untungPersen) || 0)); 
  const PER = 6;

  // ---------- HTTP helper (POST Form-URLEncoded) ----------
  async function api(path, params = {}, timeout = 20000) {
    // Deteksi kalau path sudah ada /api dan baseUrl juga ada /api
    const cleanBase = base.endsWith('/api') ? base.slice(0, -4) : base;
    const url = `${cleanBase}${path}`;
    
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeout);
    
    // Fayu Pedia pakai form-urlencoded
    const body = new URLSearchParams({
      api_id: apiId,
      api_key: apikey,
      ...params
    }).toString();

    try {
      const r = await fetch(url, { 
        method: 'POST', 
        headers: { 
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        },
        body: body,
        signal: ac.signal 
      });
      const txt = await r.text();
      let j;
      try { j = JSON.parse(txt); } catch { throw new Error('Respon server bukan JSON (HTTP ' + r.status + '). Cek URL/Endpoint.'); }
      
      if (!r.ok) {
        const e = new Error(String(j.message || j.error || j.detail || 'HTTP ' + r.status));
        e.status = r.status;
        throw e;
      }
      // Fayu membalas HTTP 200 dengan {status:false,msg} saat menolak: perlakukan sebagai penolakan eksplisit.
      if (j && (j.status === false || j.status === 'false')) {
        const e = new Error(String(j.msg || j.message || 'Ditolak provider'));
        e.status = 400;
        throw e;
      }
      return j;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Server Fayu Pedia tidak merespons (Timeout).');
      throw e;
    } finally { clearTimeout(t); }
  }

  // ---------- Katalog ----------
  const katalog = () => cached('smm:katalog', 300000, async () => {
    const r = await api('/api/services');
    // Fayu pedia biasanya membungkus data dalam { data: [...] } atau { services: [...] }
    let arr = Array.isArray(r) ? r : (r.data || r.services || r.result);
    if (!Array.isArray(arr) && typeof r === 'object') {
      // Jika masih object, coba cari array pertama di dalam object
      for (const key in r) {
        if (Array.isArray(r[key])) { arr = r[key]; break; }
      }
    }
    if (!Array.isArray(arr)) throw new Error('Format katalog Fayu Pedia tidak dikenali.');
    
    return arr
      .filter((x) => Number(x.price) > 0 && (!x.type || String(x.type).toLowerCase() === 'default') && String(x.status).toLowerCase() !== 'disabled' && String(x.status).toLowerCase() !== 'inactive')
      .map((x) => ({
        id: String(x.id || x.service),
        n: clean(x.name || 'Layanan'),
        cat: clean(x.category || 'Lainnya'),
        price: Number(x.price),
        min: Math.max(1, Number(x.min) || 10),
        max: Math.max(1, Number(x.max) || 100000),
        refill: !!x.refill,
        cancel: !!x.cancel,
      }));
  });

  const hargaJual = (p) => Math.max(1, Math.round(p.price * (1 + untung / 100)) + markup);

  const kategoriList = async () => {
    const all = await katalog();
    const map = new Map();
    for (const x of all) map.set(x.cat, (map.get(x.cat) || 0) + 1);
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };

  const layarKategori = async (uid, page = 0) => {
    if (D.meta.maint) return { text: '🛠️ Order sedang maintenance.', buttons: [home] };
    if (!apiId || !apikey) return { text: '⚠️ Layanan Suntik Sosmed belum diaktifkan admin.', buttons: [home] };
    try {
      const cats = await kategoriList();
      const CPER = 8;
      const pages = Math.max(1, Math.ceil(cats.length / CPER));
      page = Math.max(0, Math.min(page, pages - 1));
      sess(uid, { mode: 'smmcat' });
      const rows = [];
      const slice = cats.slice(page * CPER, (page + 1) * CPER);
      for (let i = 0; i < slice.length; i += 2) rows.push(slice.slice(i, i + 2).map(([c], k) => B('📂 ' + c.slice(0, 28), 'sm:c:' + (page * CPER + i + k))));
      if (page > 0 || page < pages - 1) {
        const nav = [];
        if (page > 0) nav.push(B('⬅️ Sebelumnya', 'sm:k:' + (page - 1)));
        if (page < pages - 1) nav.push(B('Berikutnya ➡️', 'sm:k:' + (page + 1)));
        rows.push(nav);
      }
      rows.push([B('🔍 Cari Layanan', 'sm:q'), B('🧾 Riwayat', 'sm:h')]);
      rows.push(home);
      return {
        text: `📣 *Suntik Sosmed*\n_Layanan dari Fayu Pedia_\n\nPilih kategori (hal ${page + 1}/${pages}):`,
        buttons: rows,
      };
    } catch (e) {
      // Jika API error, munculkan pesannya di chat!
      return { text: `⚠️ *Gagal memuat katalog:*\n${clean(e.message)}`, buttons: [home] };
    }
  };

  const layarLayanan = (uid, catIdx, page = 0, q = '') => {
    const st = sess(uid);
    if (!st.cats) throw new Error('Sesi habis, buka ulang menu Sosmed');
    const cat = st.cats[catIdx];
    if (!cat) throw new Error('Kategori tidak ditemukan');
    let items = st.items || [];
    if (st.cat !== cat) {
      items = st.all.filter((x) => x.cat === cat);
      sess(uid, { ...st, cat, items, q: '' });
    }
    const finalItems = (sess(uid).items || []);
    const idx = finalItems.map((x, i) => (!q || x.n.toLowerCase().includes(q.toLowerCase()) ? i : -1)).filter((i) => i >= 0);
    const pages = Math.max(1, Math.ceil(idx.length / PER));
    page = Math.max(0, Math.min(page, pages - 1));
    const rows = idx.slice(page * PER, (page + 1) * PER).map((i) => {
      const it = finalItems[i];
      return [B(`${it.n.slice(0, 30)} · ${rp(hargaJual(it))}/1K`, 'sm:v:' + i)];
    });
    if (page > 0 || page < pages - 1) {
      const nav = [];
      if (page > 0) nav.push(B('⬅️ Sebelumnya', 'sm:l:' + (page - 1)));
      if (page < pages - 1) nav.push(B('Berikutnya ➡️', 'sm:l:' + (page + 1)));
      rows.push(nav);
    }
    if (q) rows.push([B('📃 Semua Layanan', 'sm:la')]);
    else rows.push([B('🔍 Cari', 'sm:q')]);
    rows.push([B('⬅️ Kategori', 'sm:k:0'), ...home]);
    return {
      text: `📣 *Suntik Sosmed · ${cat}*${q ? `\n🔍 Cari: *${clean(q)}*` : ''}\nPilih layanan (hal ${page + 1}/${pages}, ${idx.length} layanan).\n_Ketik nama layanan untuk mencari._`,
      buttons: rows,
    };
  };

  const detail = (uid, i) => {
    const st = sess(uid);
    const it = st.items?.[i];
    if (!it) throw new Error('Sesi habis, pilih ulang layanan');
    sess(uid, { ...st, mode: 'smmdetail', pick: i });
    const harga = hargaJual(it);
    return {
      text: `🧾 *${it.n}*\n\n📂 Kategori: ${it.cat}\n💰 Harga: *${rp(harga)} / 1000*\n📊 Min: ${it.min.toLocaleString('id-ID')} · Max: ${it.max.toLocaleString('id-ID')}\n♻️ Refill: ${it.refill ? '✅' : '❌'} · Cancel: ${it.cancel ? '✅' : '❌'}\n\nSaldo Anda: ${rp(D.users[uid].balance)}`,
      buttons: [[B('🛒 Pesan Sekarang', 'sm:b:' + i)], [B('⬅️ Kembali', 'sm:l:0'), ...home]],
    };
  };

  const form = (uid) => {
    const st = sess(uid);
    if (st.mode !== 'smmform') throw new Error('Sesi habis, pilih ulang layanan');
    sess(uid, { ...st, target: null, qty: null, step: 'target' });
    return { text: `📣 *${st.it.n}*\n\n✍️ Kirim *link / username target*.\nContoh: \`https://instagram.com/username\``, buttons: [[B('⬅️ Kembali', 'sm:v:' + st.pick), ...home]] };
  };

  const hitungHarga = (it, qty) => Math.max(1, Math.round((hargaJual(it) * qty) / 1000));

  const konfirmasi = (uid) => {
    const st = sess(uid);
    const total = hitungHarga(st.it, st.qty);
    const u = D.users[uid];
    return {
      text: `🔎 *Periksa Pesanan*\n\nLayanan: ${st.it.n}\nTarget: \`${st.target}\`\nJumlah: *${st.qty.toLocaleString('id-ID')}*\nHarga: *${rp(total)}*\nSaldo Anda: ${rp(u.balance)}\n\n_Pesanan yang sudah diproses tidak bisa dibatalkan. Pastikan akun target tidak private._`,
      buttons: u.balance >= total
        ? [[B('✅ Bayar ' + rp(total), 'sm:y')], [B('❌ Batal', 'sm:x'), ...home]]
        : [[B('💳 Deposit Dulu', 'dep')], [B('❌ Batal', 'sm:x'), ...home]],
    };
  };

  const label = (o) => ({
    pending: '⏳ Menunggu', processing: '⚙️ Diproses', inprogress: '⚙️ Diproses',
    completed: '✅ Selesai', partial: '⚠️ Sebagian', canceled: '❌ Dibatalkan', refunded: '↩️ Refund',
  }[String(o.status || '').toLowerCase()] || o.status);

  const orderKb = (o) => [
    [B('🔄 Cek Status', 'sm:s:' + o.id), B('📣 Pesan Lagi', 'sm:r:' + o.id, 'success')],
    [B('🛒 Sosmed', 'sm:k:0'), ...home],
  ];

  const orderText = (o) => `📣 *${o.service}*\nTarget: \`${o.target}\`\nJumlah: ${Number(o.qty).toLocaleString('id-ID')}\nHarga: ${rp(o.price)}\nStatus: *${label(o)}*`
    + (o.start ? `\nProgres: ${Number(o.start).toLocaleString('id-ID')}/${Number(o.qty).toLocaleString('id-ID')}` : '')
    + (o.remains && o.status !== 'completed' ? `\nSisa: ${Number(o.remains).toLocaleString('id-ID')}` : '')
    + (o.refunded ? `\n\n💰 Saldo ${rp(o.refundJumlah || o.price)} sudah dikembalikan.` : '')
    + (o.note ? `\n\n📝 ${clean(o.note)}` : '');

  const bayar = (uid) => lock('smm:' + uid, async () => {
    if (D.meta.maint) return { text: '🛠️ Maintenance.', buttons: [home] };
    const st = sess(uid);
    if (st.mode !== 'smmkonfirm') throw new Error('Sesi habis');
    const it = st.it;
    const total = hitungHarga(it, st.qty);
    const u = D.users[uid];
    if (u.balance < total) return { text: '⚠️ Saldo tidak cukup.', buttons: [[B('💳 Deposit', 'dep'), ...home]] };

    addBal(uid, -total);
    u.spent = (u.spent || 0) + total;
    const o = {
      id: 'S' + now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(),
      user: String(uid), service: it.n, serviceId: it.id, target: st.target, qty: st.qty,
      price: total, cost: Math.round((it.price * st.qty) / 1000), status: 'sending', created: now(),
    };
    D.sosmed = D.sosmed || {};
    D.sosmed[o.id] = o;
    db.flush();

    let r;
    try {
      r = await api('/api/order', {
        service: it.id, 
        target: st.target, 
        quantity: st.qty,
      });
    } catch (e) {
      if (e.status >= 400 && e.status < 500) {
        u.balance = Math.round(u.balance + total);
        u.spent = Math.max(0, (u.spent || 0) - total);
        o.status = 'failed';
        db.flush();
        if (/saldo|balance/i.test(e.message)) alertOwners(`⚠️ Order sosmed gagal karena saldo Fayu Pedia kurang (${it.n}, ${rp(o.cost)}).`);
        const pesanUser = /saldo|balance/i.test(e.message) ? 'Layanan sedang gangguan, coba lagi nanti.' : clean(e.message);
        return { text: `⚠️ Gagal: ${pesanUser}\nSaldo Anda tidak terpotong.`, buttons: [[B('📣 Sosmed', 'sm:k:0'), ...home]] };
      }
      o.status = 'unknown';
      db.flush();
      alertOwners(`🕵️ Order sosmed ${o.id} perlu dicek manual.\nUser: ${uid}\n${it.n} → ${o.target} (${o.qty})\nSebab: ${clean(e.message)}`);
      return { text: `⏳ Pesanan diterima, tapi status belum pasti. Admin akan cek.\nSaldo ditahan sementara.`, buttons: orderKb(o) };
    }

    if (!r?.order) {
      o.status = 'unknown';
      db.flush();
      alertOwners(`🕵️ Order sosmed ${o.id}: respon tanpa ID order. ${JSON.stringify(r).slice(0, 200)}`);
      return { text: '⏳ Pesanan diterima, menunggu konfirmasi admin.', buttons: orderKb(o) };
    }

    o.remote = String(r.order);
    o.status = 'processing';
    if (Number(r.price) > 0) o.cost = Number(r.price);
    db.flush();
    kabar('🛒 PESANAN SOSMED', uid, [`📣 ${it.n}`, `🎯 Target: \`${o.target}\``, `🔢 Jumlah: ${o.qty}`, `💵 ${rp(total)}`]);
    sess(uid, {});
    return { text: orderText(o), buttons: orderKb(o) };
  });

  // Terapkan respons /api/status ke order lokal. Fayu memakai field order_status
  // (field status di level atas hanyalah true/false). Mengembalikan status sebelumnya.
  const terapkan = (o, r) => {
    const s = String(r.order_status || (typeof r.status === 'string' ? r.status : '') || '').toLowerCase().trim();
    const prev = o.status;
    if (!s) return prev;
    o.start = Number(r.start_count || r.start || 0) || o.start;
    o.remains = Number(r.remains || 0);
    if (['completed', 'success'].includes(s)) o.status = 'completed';
    else if (s === 'partial') o.status = 'partial';
    else if (['canceled', 'cancelled', 'failed', 'error'].includes(s)) o.status = 'canceled';
    else if (['refunded', 'refund'].includes(s)) o.status = 'refunded';
    else o.status = 'processing';
    let kembali = 0;
    if (!o.refunded) {
      if (['canceled', 'refunded'].includes(o.status)) kembali = o.price;
      else if (o.status === 'partial' && o.remains > 0 && o.remains <= o.qty) kembali = Math.floor(o.price * o.remains / o.qty); // bagian yang tidak terkirim
    }
    if (kembali > 0) {
      o.refunded = true;
      o.refundJumlah = kembali;
      addBal(o.user, kembali);
      D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - kembali);
      kabar('↩️ SOSMED REFUND', o.user, [`📣 ${o.service}`, `💰 Refund: ${rp(kembali)}`]);
    }
    return prev;
  };

  const cekStatus = async (uid, id) => {
    const o = D.sosmed?.[id];
    if (!o || o.user !== String(uid)) throw new Error('Pesanan tidak ditemukan');
    if (['completed', 'canceled', 'refunded'].includes(String(o.status).toLowerCase())) {
      return { text: orderText(o), buttons: orderKb(o) };
    }
    if (o.remote) {
      try {
        const r = await api('/api/status', { id: o.remote });
        terapkan(o, r);
        db.save();
      } catch (e) {
        return { text: `${orderText(o)}\n\n⚠️ Gagal cek: ${clean(e.message)}`, buttons: orderKb(o) };
      }
    }
    return { text: orderText(o), buttons: orderKb(o) };
  };

  const riwayat = (uid) => {
    const list = Object.values(D.sosmed || {}).filter((o) => o.user === String(uid)).sort((a, b) => b.created - a.created).slice(0, 8);
    return {
      text: '🧾 *Riwayat Sosmed*\n\n' + (list.length
        ? list.map((o, i) => `${i + 1}. ${o.service.slice(0, 25)} · ${label(o)}`).join('\n')
        : 'Belum ada pesanan.'),
      buttons: [...list.map((o) => [B(`🔎 ${o.service.slice(0, 24)}`, 'sm:s:' + o.id)]), [B('📣 Sosmed', 'sm:k:0'), ...home]],
    };
  };

  const tombol = async (uid, id) => {
    const [k, action, a] = String(id || '').split(':');
    if (k !== 'sm') return null;
    try {
      if (action === 'k') return await layarKategori(uid, Number(a) || 0);
      if (action === 'c') {
        const st = sess(uid);
        if (!st.cats) {
          const all = await katalog();
          const cats = (await kategoriList()).map(([c]) => c);
          sess(uid, { mode: 'smmlist', all, cats });
        }
        return layarLayanan(uid, Number(a) || 0, 0, '');
      }
      if (action === 'l') {
        const st = sess(uid);
        if (!st.cats) throw new Error('Sesi habis, buka ulang');
        const idx = st.cats.indexOf(st.cat);
        return layarLayanan(uid, idx, Number(a) || 0, sess(uid).q || '');
      }
      if (action === 'la') return layarLayanan(uid, sess(uid).cats.indexOf(sess(uid).cat), 0, '');
      if (action === 'v') return detail(uid, Number(a));
      if (action === 'b') {
        const st = sess(uid);
        const it = st.items?.[Number(a)];
        if (!it) throw new Error('Sesi habis');
        sess(uid, { ...st, mode: 'smmform', pick: Number(a), it });
        return form(uid);
      }
      if (action === 'q') {
        const st = sess(uid);
        sess(uid, { ...st, mode: st.mode === 'smmlist' ? 'smmlist' : 'smmcat' });
        return { text: '🔍 Ketik nama layanan yang dicari.', buttons: [[B('⬅️ Kembali', 'sm:k:0'), ...home]] };
      }
      if (action === 'y') return await bayar(uid);
      if (action === 'x') { sess(uid, {}); return await layarKategori(uid, 0); }
      if (action === 'h') return riwayat(uid);
      if (action === 's') return await cekStatus(uid, a);
      if (action === 'r') {
        const old = D.sosmed?.[a];
        if (!old || old.user !== String(uid)) throw new Error('Pesanan tidak ditemukan');
        const st = sess(uid);
        sess(uid, { ...st, mode: 'smmform', pick: -1, it: { id: old.serviceId, n: old.service, cat: '-', price: old.cost / (old.qty / 1000), min: 1, max: 1e9, refill: false, cancel: false } });
        return form(uid);
      }
      return null;
    } catch (e) {
      return { text: `⚠️ ${clean(e.message)}`, buttons: [[B('⬅️ Menu', 'm'), ...home]] };
    }
  };

  const teks = (uid, t) => {
    const st = sess(uid);
    if (st.mode === 'smmform') {
      const text = String(t).trim();
      if (st.step === 'target') {
        if (!/^(https?:\/\/|@)[\w.\-/]+$/i.test(text)) {
          return { text: '⚠️ Target tidak valid. Kirim link lengkap, contoh: `https://instagram.com/username`', buttons: [[B('⬅️ Kembali', 'sm:v:' + st.pick), ...home]] };
        }
        sess(uid, { ...st, target: text, step: 'qty' });
        return { text: `🔢 Berapa jumlahnya?\nMin: ${st.it.min.toLocaleString('id-ID')} · Max: ${st.it.max.toLocaleString('id-ID')}\n_Harga: ${rp(hargaJual(st.it))} / 1000_\n\nKetik angkanya saja.`, buttons: [[B('⬅️ Kembali', 'sm:v:' + st.pick), ...home]] };
      }
      if (st.step === 'qty') {
        const qty = Math.round(Number(String(text).replace(/\D/g, '')));
        if (!(qty >= st.it.min && qty <= st.it.max)) {
          return { text: `⚠️ Jumlah harus antara ${st.it.min} sampai ${st.it.max}.`, buttons: [[B('⬅️ Kembali', 'sm:v:' + st.pick), ...home]] };
        }
        sess(uid, { ...st, qty, step: 'confirm', mode: 'smmkonfirm' });
        return konfirmasi(uid);
      }
    }
    if (st.mode === 'smmlist' && st.cats) {
      const q = String(t).trim();
      if (q.length >= 2) {
        const all = st.all || [];
        const items = all.filter((x) => x.n.toLowerCase().includes(q.toLowerCase()));
        if (items.length) {
          sess(uid, { ...st, cat: 'Cari: ' + q, items, q });
          return layarLayanan(uid, 0, 0, q);
        }
        return { text: `🔍 "${clean(q)}" tidak ditemukan.`, buttons: [[B('⬅️ Kembali', 'sm:k:0'), ...home]] };
      }
    }
    return null;
  };

  let busy = false;
  const pantau = async () => {
    if (busy) return;
    const open = Object.values(D.sosmed || {}).filter((o) => ['processing', 'inprogress', 'pending'].includes(String(o.status).toLowerCase()));
    if (!open.length) return;
    busy = true;
    try {
      for (const o of open) {
        try {
          const r = await api('/api/status', { id: o.remote });
          const prev = terapkan(o, r);
          if (prev !== o.status && ['completed', 'partial', 'canceled', 'refunded'].includes(o.status)) {
            kabar(o.status === 'completed' ? '✅ SOSMED SELESAI' : '⚠️ SOSMED ' + o.status.toUpperCase(), o.user, [`📣 ${o.service}`, `🎯 ${o.target}`, `🔢 ${o.qty}`]);
          }
        } catch (e) {
           // Abaikan error individual di background
        }
        await sleep(500); 
      }
      db.save();
    } catch (e) {
      console.error('[sosmed pantau]', e.message);
    } finally { busy = false; }
  };

  const ownerCmd = (uid, cmd, args) => {
    if (!isOwner(uid)) return null;
    if (cmd === 'smm') {
      const sub = (args[0] || '').toLowerCase();
      if (sub === 'saldo') {
        api('/api/balance')
          .then((p) => alertOwners(`💰 *Saldo Fayu Pedia*\n${rp(p.balance || 0)}`))
          .catch((e) => alertOwners(`⚠️ Gagal cek saldo Fayu: ${clean(e.message)}`));
        return { text: '⏳ Cek saldo Fayu Pedia...' };
      }
      if (sub === 'sukses' || sub === 'gagal') {
        const o = D.sosmed?.[String(args[1] || '').toUpperCase()];
               if (!o) return { text: `Format: smm ${sub} KODE` };
        if (['completed', 'canceled', 'refunded'].includes(o.status)) return { text: 'Sudah final: ' + label(o) };
        if (sub === 'sukses') o.status = 'completed';
        else {
          o.status = 'canceled';
          if (!o.refunded) {
            o.refunded = true;
            addBal(o.user, o.price);
            D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - o.price);
            kabar('↩️ SOSMED REFUND', o.user, [`📣 ${o.service}`, `💰 ${rp(o.price)}`]);
          }
        }
        db.save();
        return { text: `✅ ${o.id}: ${label(o)}` };
      }
      if (sub === 'order') {
        const list = Object.values(D.sosmed || {})
          .filter((o) => !['completed', 'canceled', 'refunded'].includes(String(o.status).toLowerCase()))
          .sort((a, b) => b.created - a.created)
          .slice(0, 15);
        return {
          text: '📋 *Order Sosmed Aktif*\n\n' + (list.length
            ? list.map((o) => `• \`${o.id}\` ${o.service.slice(0, 20)} · ${label(o)}\n  👤 ${o.user} · ${o.qty} → ${o.target}`).join('\n')
            : 'Tidak ada order aktif.'),
          buttons: [home],
        };
      }
      if (sub === 'refresh') {
        if (cache && cache.delete) cache.delete('smm:katalog');
        return { text: '✅ Cache katalog dibersihkan. Buka menu Sosmed lagi.' };
      }
      return {
        text: '📣 *Perintah Sosmed (Owner)*\n\n'
          + '/smm saldo — cek saldo Fayu Pedia\n'
          + '/smm order — daftar order aktif\n'
          + '/smm sukses KODE — tandai selesai\n'
          + '/smm gagal KODE — tandai gagal + refund\n'
          + '/smm refresh — bersihkan cache katalog',
      };
    }
    return null;
  };

  return { tombol, teks, pantau, ownerCmd, mulai: () => {}, layarKategori, katalog };
}
