// lib/smm.js
export function buatSmm({ S, D, db, B, home, rp, clean, sess, addBal, lock, http, notify, alertOwners, kabar, isOwner }) {
  const smmBase = S.smm?.baseUrl?.replace(/\/+$/, '') || 'https://www.ditznesia.com/api/dev';
  const apiKey = S.smm?.apikey;
  const markupPersen = Number(S.smm?.markupPersen) || 0;

  D.smmOrders = D.smmOrders || {};

  const api = async (endpoint, params = {}) => {
    const url = new URL(smmBase + endpoint);
    url.searchParams.append('apikey', apiKey);
    for (const [k, v] of Object.entries(params)) url.searchParams.append(k, v);
    return http(url.toString());
  };

  const smmMenu = async (uid) => {
    if (!apiKey || /^ISI_/.test(apiKey)) return { text: '⚠️ API SMM belum disetting oleh admin di setting.js.', buttons: [home] };
    try {
      const res = await api('/smm-platforms');
      const platforms = res.platforms || [];
      const rows = [];
      for (let i = 0; i < platforms.length; i += 2) {
        rows.push(platforms.slice(i, i + 2).map(p => B(p.label, 'smmp:' + p.key)));
      }
      rows.push([B('📋 Riwayat Suntik', 'smph'), ...home]);
      sess(uid, { mode: 'smm' });
      return { text: '📈 *Suntik Sosmed*\nPilih platform media sosial yang ingin disuntik:', buttons: rows };
    } catch (e) {
      return { text: '⚠️ Gagal memuat platform: ' + clean(e.message), buttons: [home] };
    }
  };

  const smmTypes = async (uid, platform, platformLabel) => {
    try {
      const res = await api('/smm-platforms');
      const p = res.platforms.find(x => x.key === platform);
      if (!p || !p.types) throw new Error('Platform tidak ditemukan');
      
      const rows = [];
      for (let i = 0; i < p.types.length; i += 2) {
        rows.push(p.types.slice(i, i + 2).map(t => B(t, `smml:${platform}:${t}`)));
      }
      rows.push([B('⬅️ Kembali', 'smm'), ...home]);
      sess(uid, { mode: 'smmtype', platform, platformLabel });
      return { text: `📈 *Suntik ${platformLabel}*\nPilih jenis layanan:`, buttons: rows };
    } catch (e) {
      return { text: '⚠️ Gagal: ' + clean(e.message), buttons: [home] };
    }
  };

  const smmServices = async (uid, platform, type) => {
    try {
      const res = await api('/smm-services', { platform, type });
      if (!Array.isArray(res) || !res.length) return { text: 'Layanan kosong / stok habis.', buttons: [[B('⬅️ Kembali', 'smm'), ...home]] };
      
      const rows = [];
      const services = res.map(s => {
        const hargaAsli = Number(s.per_1000);
        const hargaJual = Math.ceil(hargaAsli + (hargaAsli * (markupPersen / 100)));
        return { ...s, hargaJual };
      });

      for (let i = 0; i < services.length; i += 5) {
        const chunk = services.slice(i, i + 5);
        for (const s of chunk) {
          rows.push([B(`${s.name} · ${rp(s.hargaJual)}/1K`, 'smmv:' + s.id)]);
        }
      }
      rows.push([B('⬅️ Kembali', `smmp:${platform}`), ...home]);

      sess(uid, { mode: 'smmsvc', platform, type, services });
      return { text: `📈 *${platform} - ${type}*\nPilih paket layanan (Harga per 1000):`, buttons: rows };
    } catch (e) {
      return { text: '⚠️ Gagal: ' + clean(e.message), buttons: [home] };
    }
  };

  const smmDetail = (uid, id) => {
    const st = sess(uid);
    const svc = st.services?.find(s => s.id == id);
    if (!svc) throw new Error('Layanan tidak ditemukan, silakan pilih ulang');
    
    sess(uid, { ...st, mode: 'smmtarget', selectedSvc: svc });
    return {
      text: `🛒 *Konfirmasi Layanan*\n\nLayanan: ${svc.name}\nHarga: ${rp(svc.hargaJual)} / 1000\nMin: ${svc.min}\nMax: ${svc.max}\n\n✍️ Silakan ketik *Target* (Link/Username) sekarang:`,
      buttons: [[B('⬅️ Kembali', `smml:${st.platform}:${st.type}`), ...home]]
    };
  };

  const smmTarget = (uid, target) => {
    const st = sess(uid);
    const svc = st.selectedSvc;
    sess(uid, { ...st, mode: 'smmqty', target });
    
    let infoCustom = '';
    if (svc.is_custom) infoCustom = '\n_Note: Kirim komentar (1 baris = 1 komentar)._';

    return {
      text: `🎯 Target: ${clean(target)}\n\nMasukkan *Jumlah (Quantity)* yang diinginkan.\nMinimal: ${svc.min}\nMaksimal: ${svc.max}${infoCustom}`,
      buttons: [[B('⬅️ Batal', 'smm'), ...home]]
    };
  };

  const smmQty = (uid, qty) => {
    const st = sess(uid);
    const svc = st.selectedSvc;
    const qtyNum = parseInt(qty.replace(/\D/g, ''));
    
    if (isNaN(qtyNum) || qtyNum < svc.min || qtyNum > svc.max) {
      return { text: `⚠️ Jumlah tidak valid. Harus antara ${svc.min} dan ${svc.max}.`, buttons: [[B('⬅️ Batal', 'smm'), ...home]] };
    }

    const totalHarga = Math.ceil((qtyNum / 1000) * svc.hargaJual);
    const saldo = D.users[uid].balance;

    sess(uid, { ...st, mode: 'smmconfirm', qtyNum, totalHarga });

    return {
      text: `🧾 *Konfirmasi Order Suntik*\n\nLayanan: ${svc.name}\nTarget: \`${clean(st.target)}\`\nJumlah: ${qtyNum.toLocaleString('id-ID')}\nTotal Harga: *${rp(totalHarga)}*\nSaldo Kamu: ${rp(saldo)}\n\nLanjutkan order?`,
      buttons: [
        [B('✅ Order Sekarang', 'smmbuy', 'success')],
        [B('⬅️ Batal', 'smm', 'danger'), ...home]
      ]
    };
  };

  const smmBuy = (uid) => lock('smm:' + uid, async () => {
    const st = sess(uid);
    if (st.mode !== 'smmconfirm') throw new Error('Sesi habis, silakan ulangi.');
    const svc = st.selectedSvc;
    const { qtyNum, totalHarga, target } = st;

    if (D.users[uid].balance < totalHarga) {
      return { text: `⚠️ *Saldo tidak cukup*\nTotal: ${rp(totalHarga)}\nSaldo: ${rp(D.users[uid].balance)}\n\nSilakan deposit dulu.`, buttons: [[B('💳 Deposit', 'dep'), ...home]] };
    }

    addBal(uid, -totalHarga);
    D.users[uid].spent = (D.users[uid].spent || 0) + totalHarga;
    
    try {
      const res = await api('/smm-order', { service_id: svc.id, target, quantity: qtyNum });
      
      const orderId = res.id;
      D.smmOrders[orderId] = {
        id: orderId,
        user: String(uid),
        service: svc.name,
        target,
        quantity: qtyNum,
        price: totalHarga,
        status: 'pending',
        created: Date.now()
      };
      db.save();
      
      kabar('🛒 PESANAN SUNTIK SOSMED', uid, [
        `📱 Layanan: ${svc.name}`,
        `🎯 Target: ${clean(target)}`,
        `🔢 Jumlah: ${qtyNum}`,
        `💵 Harga: ${rp(totalHarga)}`
      ]);

      sess(uid, { mode: 'smm' });
      
      return {
        text: `✅ *Order Berhasil Dibuat!*\n\nID Order: \`${orderId}\`\nLayanan: ${svc.name}\nTarget: ${clean(target)}\nJumlah: ${qtyNum}\n\n_Status akan diperbarui otomatis._`,
        buttons: [[B('📋 Riwayat Suntik', 'smph'), ...home]]
      };
    } catch (e) {
      addBal(uid, totalHarga);
      D.users[uid].spent = Math.max(0, (D.users[uid].spent || 0) - totalHarga);
      return { text: `⚠️ *Order Gagal*\nServer: ${clean(e.message)}\nSaldo kamu tidak terpotong.`, buttons: [[B('⬅️ Kembali', 'smm'), ...home]] };
    }
  });

  const smmHistory = (uid) => {
    const list = Object.values(D.smmOrders).filter(o => o.user === String(uid)).sort((a,b) => b.created - a.created).slice(0, 10);
    if (!list.length) return { text: '📋 Belum ada riwayat suntik sosmed.', buttons: [[B('📈 Suntik Sekarang', 'smm'), ...home]] };
    
    const text = list.map((o, i) => `${i+1}. ${o.service}\nTarget: ${o.target}\nQty: ${o.quantity} | Status: *${o.status}*`).join('\n\n');
    return { text: `📋 *Riwayat Suntik Sosmed*\n\n${text}`, buttons: [[B('📈 Suntik Lagi', 'smm'), ...home]] };
  };

  const tombol = async (uid, k, a, b) => {
    if (k === 'smm') return await smmMenu(uid);
    if (k === 'smmp') return await smmTypes(uid, a, a.charAt(0).toUpperCase() + a.slice(1));
    if (k === 'smml') return await smmServices(uid, a, b);
    if (k === 'smmv') return smmDetail(uid, a);
    if (k === 'smmbuy') return await smmBuy(uid);
    if (k === 'smph') return smmHistory(uid);
    return null;
  };

  const teks = (uid, text) => {
    const st = sess(uid);
    if (st.mode === 'smmtarget') return smmTarget(uid, text);
    if (st.mode === 'smmqty') return smmQty(uid, text);
    return null;
  };

  let busyWatch = false;
  const mulai = () => {
    setInterval(async () => {
      if (busyWatch) return;
      busyWatch = true;
      try {
        const openOrders = Object.values(D.smmOrders).filter(o => o.status === 'pending' || o.status === 'in_progress' || o.status === 'processing');
        if (!openOrders.length) return;

        const res = await api('/smm-orders', { limit: 50 });
        if (!Array.isArray(res)) return;

        for (const remote of res) {
          const local = D.smmOrders[remote.id];
          if (local && local.status !== remote.status) {
            local.status = remote.status;
            db.save();
            notify(local.user, { text: `🔔 *Update Suntik Sosmed*\nID: \`${local.id}\`\nLayanan: ${local.service}\nStatus berubah menjadi: *${remote.status.toUpperCase()}*` }).catch(() => {});
          }
        }
      } catch (e) {
        console.error('[SMM Watch]', e.message);
      } finally {
        busyWatch = false;
      }
    }, 5 * 60 * 1000);
  };

  return { tombol, teks, mulai };
}
