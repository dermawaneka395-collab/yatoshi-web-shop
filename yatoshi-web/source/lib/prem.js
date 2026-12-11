// Produk digital Ditznesia: App Premium (k=ap), Voucher (k=vc), Tagihan & Token (k=bl).
// Alur sama: ap-products -> ap-validate -> ap-order -> ap-status.
export const JENIS = {
  ap: { k: 'ap', pre: 'pm', data: 'prem', huruf: 'P', nama: 'App Premium', ikon: '💎', pesanan: 'Pesanan App', contoh: 'netflix', banyak: true, perluData: false },
  vc: { k: 'vc', pre: 'vo', data: 'voucher', huruf: 'V', nama: 'Voucher', ikon: '🎟️', pesanan: 'Pesanan Voucher', contoh: 'google play', banyak: false, perluData: true },
  bl: { k: 'bl', pre: 'gh', data: 'tagihan', huruf: 'L', nama: 'Tagihan & Token', ikon: '🧾', pesanan: 'Riwayat Tagihan', contoh: 'pln', banyak: false, perluData: true },
};
// Tagihan pascabayar: nominalnya beda tiap pelanggan, belum dijual otomatis agar modal tidak rugi.
const PASCA = /pasca|bulanan|pdam|bpjs|angsuran|cicilan|finance|indihome|telkom|\bpbb\b|\bpgn\b|gas negara|iuran/i;

export function buatPrem(c, J) {
  const { D, db, F, B, home, rp, clean, sess, addBal, lock, cached, otp, alertOwners, isOwner, kabar, hooks } = c;
  const DB = (D[J.data] = D[J.data] || {});
  const P = J.pre, KEPALA = J.ikon + ' *' + J.nama + '*';
  const now = () => Date.now();
  const untung = Math.max(0, Math.round(Number(F.untungPrem ?? 1000) || 0));
  const PER = 10;
  const FINAL = ['success', 'failed'];
  const api = (p, q = {}) => otp(p, { k: J.k, ...q });
  const awal = () => B(J.ikon + ' ' + J.nama, P + ':0');
  const kembali = () => B('⬅️ Daftar Produk', P + ':0');

  const produk = () => cached(P + ':produk', 30000, async () => {
    let r;
    try { r = await api('ap-products'); } catch (e) {
      if (e.status === 503) throw new Error(J.nama + ' sedang maintenance, coba lagi nanti');
      throw e;
    }
    if (!Array.isArray(r)) throw new Error('Daftar produk tidak tersedia');
    const adaStok = (x) => x.stock === undefined || x.stock === null || Number(x.stock) > 0;
    return r.filter((x) => x.status === 'available' && Number(x.price) > 0 && adaStok(x) && !(J.k === 'bl' && PASCA.test(x.product + ' ' + x.name))).map((x) => ({
      code: String(x.code), grup: clean(x.product) || 'Lainnya', n: clean(x.name), harga: Number(x.price), sell: Number(x.price) + untung,
      stok: x.stock === undefined || x.stock === null ? Infinity : Number(x.stock), max: J.banyak ? Math.max(1, Number(x.max_qty) || 1) : 1, validate: !!x.validate,
      isian: isian(x),
    }));
  });
  const isian = (x) => {
    const hasil = (Array.isArray(x.fields) ? x.fields : []).map((f, i) => {
        const nama = String((typeof f === 'string' ? f : f?.name || f?.key || f?.field) || '').toLowerCase();
        const key = nama === 'zone' || nama === 'target' ? nama : i === 0 ? 'target' : 'zone';
        const label = clean((typeof f === 'object' && f?.label) || (key === 'zone' ? 'Zone / Server' : J.k === 'bl' ? 'ID Pelanggan / Nomor Meter' : 'Akun tujuan (email / nomor / ID)'));
        // Field yang labelnya sendiri bilang "(Optional)/(Opsional)" dari Ditz: boleh dilewati & boleh berisi spasi (misal catatan bebas).
        const wajib = !/optional|opsional/i.test(label);
        return { key, label, wajib };
    });
    if (J.k === 'bl' && !hasil.some((f) => f.key === 'target')) hasil.unshift({ key: 'target', label: 'ID Pelanggan / Nomor Meter', wajib: true });
    return hasil;
  };

  const halaman = (arr, page) => {
    const pages = Math.max(1, Math.ceil(arr.length / PER));
    page = Math.max(0, Math.min(Number(page) || 0, pages - 1));
    return { page, pages, isi: arr.slice(page * PER, (page + 1) * PER), nav: [...(page > 0 ? [B('⬅️ Sebelumnya', P + ':' + (page - 1))] : []), ...(page < pages - 1 ? [B('Berikutnya ➡️', P + ':' + (page + 1))] : [])] };
  };
  const daftar = async (uid, page = 0, q) => {
    const st = sess(uid);
    q = q ?? (st.mode === P + 's' ? st.q : '') ?? '';
    const grup = [...new Set((await produk()).map((x) => x.grup))].sort((a, b) => a.localeCompare(b));
    const list = grup.filter((g) => !q || g.toLowerCase().includes(q.toLowerCase()));
    sess(uid, { mode: P + 's', j: J.k, q, grup: list });
    const h = halaman(list, page);
    const rows = [];
    for (let i = 0; i < h.isi.length; i += 2) rows.push(h.isi.slice(i, i + 2).map((g) => B(J.ikon + ' ' + g, P + 'g:' + list.indexOf(g), 'primary')));
    if (h.nav.length) rows.push(h.nav);
    rows.push([B('📦 ' + J.pesanan, P + 'h'), ...home]);
    return { text: `${KEPALA}\n${list.length ? `Pilih produk (hal ${h.page + 1}/${h.pages}).` : 'Produk tidak ditemukan / stok kosong.'}\n_Ketik nama produk untuk mencari, contoh: ${J.contoh}_`, buttons: rows };
  };
  const habis = () => { throw new Error('Sesi habis, buka ulang menu ' + J.nama); };
  // Tombol lama dari menu lain tidak boleh memakai data sesi menu ini.
  const sesi = (uid) => { const st = sess(uid); return st.j === J.k ? st : habis(); };
  const varian = async (uid, i) => {
    const st = sesi(uid);
    const g = st.grup?.[i] ?? habis();
    const items = (await produk()).filter((x) => x.grup === g).sort((a, b) => a.sell - b.sell).slice(0, 30);
    sess(uid, { mode: '', j: J.k, grup: st.grup, items });
    return {
      text: `${J.ikon} *${g}*\n${items.length ? 'Pilih paket:' : 'Stok sedang kosong.'}\n\n` + items.map((x, n) => `${n + 1}. ${x.n}\n    ${rp(x.sell)}${Number.isFinite(x.stok) ? ' · stok ' + x.stok : ''}`).join('\n').slice(0, 3000),
      buttons: [...items.map((x, n) => [B(`${n + 1}. ${rp(x.sell)} · ${x.n}`, P + 'v:' + n, 'primary')]), [kembali(), ...home]],
    };
  };
  const pilih = async (uid, i) => {
    const st = sesi(uid);
    const it = st.items?.[i] ?? habis();
    sess(uid, { ...st, mode: '', it, qty: 1, isi: {}, pending: null });
    const maks = Math.min(it.max, it.stok, 10);
    if (maks <= 1) return lanjut(uid);
    const angka = Array.from({ length: maks }, (_, n) => B(String(n + 1), P + 'q:' + (n + 1), 'primary'));
    const rows = [];
    for (let n = 0; n < angka.length; n += 5) rows.push(angka.slice(n, n + 5));
    return { text: `${J.ikon} *${it.n}*\nHarga: ${rp(it.sell)} / item\nStok: ${it.stok}\n\nBeli berapa?`, buttons: [...rows, [kembali(), ...home]] };
  };
  const jumlah = (uid, n) => {
    const st = sesi(uid);
    const it = st.it ?? habis();
    if (!(Number.isInteger(n) && n >= 1 && n <= Math.min(it.max, it.stok))) throw new Error('Jumlah tidak valid');
    sess(uid, { ...st, qty: n, isi: {} });
    return lanjut(uid);
  };
  // Minta data wajib satu per satu, lalu tampilkan konfirmasi.
  const lanjut = async (uid) => {
    const st = sess(uid);
    const { it, qty } = st;
    const kurang = it.isian.find((f) => !(f.key in st.isi));
    if (kurang) {
      // ID yang pernah berhasil dipakai bisa dipilih lagi tanpa mengetik.
      const lama = J.k === 'bl' ? [...new Set(Object.values(DB).filter((o) => o.user === String(uid) && o.status === 'success' && o.target && o.grup === it.grup).sort((a, b) => b.created - a.created).map((o) => o.target))].slice(0, 3) : [];
      sess(uid, { ...st, mode: P + 'i', minta: kurang.key, wajib: kurang.wajib, lama });
      return { text: `${J.ikon} *${it.n}*\n\n✍️ Ketik *${kurang.label}*:`, buttons: [...lama.map((v, i) => [B('💾 ' + v, P + 'r:' + i, 'success')]), ...(!kurang.wajib ? [[B('⏭️ Lewati', P + 'l')]] : []), [kembali(), ...home]] };
    }
    let nama = '';
    if (it.validate && st.isi.target) {
      try {
        const r = await api('ap-validate', { code: it.code, ...st.isi });
        if (J.k === 'bl' && Number(r?.amount) > it.harga) {
          alertOwners(`ℹ️ ${J.nama}: *${it.n}* mengembalikan tagihan ${rp(Number(r.amount))} (harga produk ${rp(it.harga)}). Penjualan ditahan otomatis.`);
          return { text: '⚠️ Tagihan ini belum bisa dibayar otomatis. Saldo tidak terpotong, silakan hubungi admin.', buttons: [[B('🆘 Lapor Admin', 'cs')], [kembali(), ...home]] };
        }
        if (r?.name) nama = `\nNama: *${clean(r.name)}*`;
        if (r?.period) nama += `\nPeriode: ${clean(r.period)}`;
      } catch (e) {
        if (e.status >= 400 && e.status < 500) {
          sess(uid, { ...st, isi: {}, mode: P + 'i', minta: 'target' });
          return { text: `⚠️ Data tidak valid: ${clean(e.message)}\nKetik ulang:`, buttons: [[kembali(), ...home]] };
        }
        if (J.k === 'bl') return { text: '⚠️ ID pelanggan belum bisa dicek. Saldo tidak terpotong, coba lagi nanti.', buttons: [[kembali(), ...home]] };
        nama = '\n⚠️ Nama akun belum bisa dicek, pastikan data sudah benar.';
      }
    }
    const tok = now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    const total = it.sell * qty;
    sess(uid, { ...st, mode: '', pending: { tok, it, qty, isi: { ...st.isi } } });
    const isian = it.isian.map((f) => `\n${f.label}: \u0001${st.isi[f.key] || '(dilewati)'}\u0001`).join('');
    return { text: `🔎 *Periksa Pesanan*\n\nProduk: *${it.n}*\nJumlah: ${qty}${isian}${nama}\nTotal: *${rp(total)}*\nSaldo Anda: ${rp(D.users[uid].balance)}`, buttons: [[B('✅ Beli ' + rp(total), P + 'b:' + tok, 'success')], [kembali(), ...home]] };
  };

  const label = (o) => ({ sending: '⏳ Dikirim', processing: '⏳ Diproses', unknown: '🕵️ Dicek admin', success: '✅ Berhasil', failed: '❌ Gagal' }[o.status] || o.status);
  // \u0001teks\u0001 ditampilkan apa adanya (bisa disalin), agar password tidak berubah.
  const salin = (s) => '\u0001' + String(s).replace(/\u0001/g, '') + '\u0001';
  const akun = (data) => String(data).split(/\r?\n| \| /).map((b) => b.trim()).filter(Boolean).map((b) => {
    const m = b.match(/^([A-Za-z][A-Za-z0-9 /_-]{0,24}):\s+(.+)$/);
    return m ? `${m[1]}: ${salin(m[2])}` : salin(b);
  }).join('\n');
  const teksOrder = (o) => `${J.ikon} *${o.name}*\nJumlah: ${o.qty}${o.target ? `\nTujuan: ${salin(o.target)}${o.zone ? ' ' + salin(o.zone) : ''}` : ''}\nHarga: ${rp(o.price)}\nStatus: *${label(o)}*\nKode: \`${o.id}\``
    + (o.data ? `\n\n🔐 *Data pesanan:*\n${akun(o.data).slice(0, 2500)}` : '')
    + (o.note ? `\n\n📝 ${salin(String(o.note).replace(/\s+/g, ' ').slice(0, 600))}` : '')
    + (o.status === 'failed' ? `\n\n💰 Saldo ${rp(o.price)} sudah dikembalikan.` : '')
    + (o.status === 'processing' ? '\n\n_Hasilnya dikirim otomatis ke chat ini._' : '')
    + (o.status === 'unknown' ? '\n\n_Saldo ditahan sampai admin memastikan status pesanan._' : '');
  const layar = (o) => ({ text: teksOrder(o), buttons: [...(FINAL.includes(o.status) ? [] : [[B('🔄 Cek Status', P + 'o:' + o.id)]]), ...(o.status === 'failed' ? [[B('🆘 Lapor Admin', 'cs')]] : []), [awal(), ...home]] });
  const info = (o) => [`${J.ikon} ${o.name}`, `🔢 Jumlah: ${o.qty}`, `💵 Harga: ${rp(o.price)}`];

  const kembalikan = (o) => {
    addBal(o.user, o.price);
    D.users[o.user].spent = Math.max(0, (D.users[o.user].spent || 0) - o.price);
  };
  // Status akhir hanya diterapkan sekali, sehingga refund tidak mungkin dobel.
  const selesai = (o, status, diam) => {
    if (FINAL.includes(o.status)) return false;
    o.status = status;
    if (status === 'failed') kembalikan(o);
    db.flush();
    if (status === 'success') hooks.cashback(o);
    if (diam) return true;
    hooks.backup('status ' + J.nama);
    kabar(J.nama.toUpperCase() + (status === 'success' ? ' BERHASIL ✅' : ' GAGAL, SALDO KEMBALI ↩️'), o.user, info(o));
    hooks.pesan(o.user, layar(o));
    return true;
  };
  const terapkan = (o, r) => {
    if (FINAL.includes(o.status)) return;
    if (r.data) o.data = typeof r.data === 'string' ? r.data : JSON.stringify(r.data);
    if (r.note) o.note = String(r.note);
    const s = String(r.status || '').toLowerCase();
    if (['success', 'sukses', 'completed'].includes(s)) {
      // Akun / kode / SN: tunggu sampai datanya terisi (maksimal 10 menit).
      const wajibData = J.perluData || !o.target;
      o.suksesAt = o.suksesAt || now();
      if (!o.data && !o.note && wajibData && now() - o.suksesAt < 10 * 60000) return db.save();
      if (!o.data && wajibData) alertOwners(`⚠️ ${J.nama} \`${o.id}\` sukses tapi datanya kosong. Cek di web Ditz lalu kirim ke user \`${o.user}\`.`);
      if (Number(r.refunded) > 0) alertOwners(`⚠️ ${J.nama} \`${o.id}\` sukses dengan refund dari Ditz (${clean(r.refunded)}). Cek apakah user perlu dikembalikan sebagian.`);
      selesai(o, 'success');
    } else if (['refunded', 'refund', 'failed', 'gagal', 'canceled', 'cancelled'].includes(s)) selesai(o, 'failed');
    else db.save();
  };
  const tahan = (o, sebab) => {
    o.status = 'unknown';
    db.flush();
    alertOwners(`🕵️ *Order ${J.nama} perlu dicek manual*\nKode: \`${o.id}\`\nUser: \`${o.user}\`\n${o.name} x${o.qty}\nHarga: ${rp(o.price)}\nSebab: ${clean(sebab)}\n\nCek riwayat di web Ditz:\n\`/${J.k}id ${o.id} ID_ORDER_DITZ\` bila order ada (data dikirim otomatis)\n\`/${J.k}refund ${o.id}\` bila order tidak ada`);
  };

  const beli = (uid, tok) => lock('u:' + uid, async () => {
    const g = hooks.cegah(uid);
    if (g) return g;
    const st = sesi(uid);
    const x = st.pending;
    if (!x || x.tok !== tok) throw new Error('Pesanan sudah diproses atau kedaluwarsa. Cek ' + J.pesanan + '.');
    sess(uid, { ...st, pending: null });
    const it = (await produk()).find((v) => v.code === x.it.code);
    if (!it || it.stok < x.qty) throw new Error('Stok habis, saldo tidak terpotong');
    if (it.sell !== x.it.sell) return { text: `⚠️ Harga berubah menjadi *${rp(it.sell)}*. Saldo tidak terpotong, silakan pilih ulang.`, buttons: [[awal(), ...home]] };
    const total = it.sell * x.qty;
    const u = D.users[uid];
    if (u.balance < total) return { text: `⚠️ *Saldo tidak cukup*\nHarga: ${rp(total)}\nSaldo: ${rp(u.balance)}`, buttons: [[B('💳 Deposit', 'dep')], home] };
    addBal(uid, -total);
    u.spent = (u.spent || 0) + total;
    const o = { id: J.huruf + now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), user: String(uid), name: it.n, grup: it.grup, code: it.code, qty: x.qty, target: x.isi.target || '', zone: x.isi.zone || '', price: total, cost: it.harga * x.qty, status: 'sending', created: now() };
    DB[o.id] = o;
    db.flush(); // catat dulu sebelum memanggil API
    let r;
    try {
      r = await api('ap-order', { code: o.code, ...(J.banyak ? { qty: o.qty } : {}), ...x.isi });
    } catch (e) {
      // Ditolak jelas (4xx) = refund. Timeout / error server = bisa saja tetap diproses, tahan dulu.
      if (o.status !== 'sending') return layar(o);
      if (e.status >= 400 && e.status < 500 && e.status !== 408) {
        selesai(o, 'failed', true);
        if (/saldo|balance/i.test(e.message)) {
          alertOwners(`⚠️ ${J.nama} gagal karena saldo akun Ditz kurang (${it.n}, ${rp(total)}). Segera isi saldo.`);
          return { text: '⚠️ Layanan sedang gangguan, saldo Anda tidak terpotong.', buttons: [home] };
        }
        return { text: `⚠️ Order gagal: ${clean(e.message)}\nSaldo Anda tidak terpotong.`, buttons: [[awal(), ...home]] };
      }
      tahan(o, e.message);
      return layar(o);
    }
    if (o.status !== 'sending') return layar(o);
    if (!r?.id) {
      tahan(o, 'respons tanpa ID: ' + JSON.stringify(r).slice(0, 150));
      return layar(o);
    }
    o.remote = String(r.id);
    o.status = 'processing';
    if (Number(r.price) > 0) o.cost = Number(r.price);
    db.flush();
    if (o.cost > o.price) alertOwners(`⚠️ ${J.nama} \`${o.id}\`: modal ${rp(o.cost)} lebih besar dari harga jual ${rp(o.price)}.`);
    kabar('🛒 PESANAN ' + J.nama.toUpperCase(), o.user, info(o));
    hooks.backup('pesanan ' + J.nama);
    return layar(o);
  });

  const cekSatu = (o) => lock(P + ':' + o.id, async () => {
    if (o.status !== 'processing') return;
    try {
      const r = await api('ap-status', { id: o.remote });
      o.hilang = 0;
      if (r) terapkan(o, r);
    } catch (e) {
      if (e.status === 400 || e.status === 404) o.hilang = (o.hilang || 0) + 1;
      else throw e;
      if (o.hilang >= 3 && !o.warnHilang && now() - o.created > 30 * 60000) {
        o.warnHilang = true;
        db.save();
        alertOwners(`⚠️ ${J.nama} \`${o.id}\` (ID Ditz \`${o.remote}\`) tidak ditemukan. Cek web Ditz, bila perlu: \`/${J.k}refund ${o.id}\``);
      }
    }
  });
  const terakhir = new Map();
  let sibuk = false;
  const pantau = async () => {
    if (sibuk) return;
    sibuk = true;
    try {
      for (const o of Object.values(DB).filter((v) => v.status === 'processing')) {
        if (now() - o.created > 3600000 && now() - (terakhir.get(o.id) || 0) < 5 * 60000) continue;
        terakhir.set(o.id, now());
        await cekSatu(o).catch((e) => console.error('[' + J.nama + ']', o.id, e.message));
        if (o.status === 'processing' && !o.warned && now() - o.created > 2 * 3600000) {
          o.warned = true;
          db.save();
          alertOwners(`⏰ ${J.nama} \`${o.id}\` sudah 2 jam belum selesai. Cek di web Ditz. Bila perlu: \`/${J.k}sukses ${o.id}\` atau \`/${J.k}refund ${o.id}\``);
        }
      }
    } finally {
      sibuk = false;
    }
  };

  const detail = async (uid, id) => {
    const o = DB[id];
    if (!o || (o.user !== String(uid) && !isOwner(uid))) throw new Error('Pesanan tidak ditemukan');
    if (o.status === 'processing') await cekSatu(o).catch(() => {});
    return layar(o);
  };
  const riwayat = (uid) => {
    const list = Object.values(DB).filter((o) => o.user === String(uid)).sort((a, b) => b.created - a.created).slice(0, 10);
    return { text: '📦 *' + J.pesanan + '*\n\n' + (list.length ? list.map((o, i) => `${i + 1}. ${o.name} x${o.qty} · ${label(o)}`).join('\n') : 'Belum ada pesanan.'), buttons: [...list.map((o, i) => [B(`🔎 ${i + 1}. ${o.name.slice(0, 40)}`, P + 'o:' + o.id)]), [awal(), ...home]] };
  };

  const tombol = async (uid, k, a) => {
    if (!k.startsWith(P)) return null;
    const x = k.slice(P.length);
    if (x === 'o') return detail(uid, a);
    if (x === 'h') return riwayat(uid);
    if (!['', 'g', 'v', 'q', 'r', 'l', 'b'].includes(x)) return null;
    const g = hooks.cegah(uid);
    if (g) return g;
    if (x === '') return daftar(uid, a);
    if (x === 'g') return varian(uid, Number(a));
    if (x === 'v') return pilih(uid, Number(a));
    if (x === 'q') return jumlah(uid, Number(a));
    if (x === 'r') {
      const st = sesi(uid);
      const v = st.lama?.[Number(a)] ?? habis();
      sess(uid, { ...st, mode: '', isi: { ...st.isi, target: v } });
      return lanjut(uid);
    }
    if (x === 'l') {
      const st = sesi(uid);
      if (st.mode !== P + 'i' || st.wajib) return habis();
      sess(uid, { ...st, mode: '', isi: { ...st.isi, [st.minta]: '' } });
      return lanjut(uid);
    }
    return beli(uid, a);
  };
  const teks = (uid, t) => {
    const st = sess(uid);
    if (st.mode === P + 's' && t.length >= 2) return daftar(uid, 0, t.slice(0, 40));
    if (st.mode === P + 'i') {
      const v = J.k === 'bl' && st.minta === 'target' ? t.replace(/[\s-]/g, '') : t.trim();
      const bebas = !st.wajib && v.length >= 1 && v.length <= 200 && !/[\u0000-\u001f]/.test(v);
      if (!bebas && !/^[^\s\u0000-\u001f]{3,100}$/.test(v) && !(st.minta === 'zone' && /^[\w-]{1,30}$/.test(v))) {
        return { text: st.wajib ? '⚠️ Data tidak valid. Ketik tanpa spasi.' : '⚠️ Data tidak valid, maksimal 200 karakter. Ketik ulang atau Lewati:', buttons: [...(!st.wajib ? [[B('⏭️ Lewati', P + 'l')]] : []), [kembali(), ...home]] };
      }
      sess(uid, { ...st, mode: '', isi: { ...st.isi, [st.minta]: v } });
      return lanjut(uid);
    }
    return null;
  };
  const ownerCmd = (uid, cmd, args) => {
    if (!isOwner(uid) || ![J.k + 'refund', J.k + 'sukses', J.k + 'id'].includes(cmd)) return null;
    const o = DB[String(args[0] || '').toUpperCase()];
    if (!o) return { text: `Format: ${cmd} KODE${cmd === J.k + 'id' ? ' ID_ORDER_DITZ' : ''}` };
    if (FINAL.includes(o.status)) return { text: `Pesanan ${o.id} sudah final: ${label(o)}` };
    if (cmd === J.k + 'id') {
      const id = String(args[1] || '');
      if (!id) return { text: `Format: ${cmd} KODE ID_ORDER_DITZ` };
      if (Object.values(DB).some((v) => v !== o && v.remote === id)) return { text: 'ID itu sudah dipakai pesanan lain.' };
      Object.assign(o, { remote: id, status: 'processing', hilang: 0 });
      db.flush();
      return { text: `✅ ${o.id} dipantau. Data dikirim otomatis ke pembeli.` };
    }
    selesai(o, cmd === J.k + 'sukses' ? 'success' : 'failed');
    return { text: `✅ ${o.id}: ${label(o)}` };
  };
  const mulai = () => {
    for (const o of Object.values(DB).filter((v) => v.status === 'sending')) tahan(o, 'bot mati saat pesanan dikirim');
  };
  return { tombol, teks, ownerCmd, pantau, mulai };
}
