'use client';
// SSM lengkap dan real-time: semua layanan (dengan pencarian), harga dan stok diperbarui tiap menit,
// status pesanan diperbarui otomatis tiap 15 detik selama ada pesanan yang belum selesai.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AUTH } from '../../lib/client-auth';

const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const AKHIR = ['completed', 'canceled', 'refunded', 'failed', 'partial', 'gagal'];
const SEMUA = { key: 'semua', label: 'Semua layanan', types: [] };

export default function Ssm() {
  const [platforms, setPlatforms] = useState([SEMUA]);
  const [platform, setPlatform] = useState('semua');
  const [type, setType] = useState('');
  const [services, setServices] = useState([]);
  const [cari, setCari] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [target, setTarget] = useState('');
  const [qty, setQty] = useState('');
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState('');
  const [err, setErr] = useState('');
  const [terakhir, setTerakhir] = useState('');
  const platformRef = useRef(platform);
  platformRef.current = platform;

  const pilihan = platforms.find((p) => p.key === platform);
  const hasilCari = services.filter((s) => !cari || s.name.toLowerCase().includes(cari.toLowerCase()));
  const svc = services.find((s) => String(s.id) === String(serviceId));
  const total = svc && qty ? Math.ceil((svc.per1000 * Number(qty)) / 1000) : 0;
  const adaAktif = orders.some((o) => !AKHIR.includes(o.status) && o.status !== 'cek');

  const muatOrder = useCallback(async () => {
    const r = await AUTH.api('/api/smm/orders');
    if (r.ok) { setOrders(r.orders); setTerakhir(new Date().toLocaleTimeString('id-ID')); }
  }, []);

  const muatLayanan = useCallback(async (p, t) => {
    const r = await AUTH.api(`/api/smm/services?platform=${encodeURIComponent(p)}&type=${encodeURIComponent(t || '')}`);
    if (r.ok) {
      setServices(r.services);
      setServiceId((lama) => (r.services.some((s) => String(s.id) === String(lama)) ? lama : (r.services[0] ? String(r.services[0].id) : '')));
      setErr('');
    } else setErr(r.error || 'Layanan belum bisa dimuat.');
  }, []);

  // Muat platform sekali
  useEffect(() => {
    (async () => {
      const r = await AUTH.api('/api/smm/platforms');
      if (r.ok) setPlatforms([SEMUA, ...r.platforms.filter((p) => p.key !== 'semua')]);
      else setErr(r.error || 'Platform belum bisa dimuat.');
    })();
    muatOrder();
  }, [muatOrder]);

  // Ganti platform: muat layanannya
  useEffect(() => { muatLayanan(platform, type); }, [platform, type, muatLayanan]);

  // Real-time: layanan & harga tiap 60 detik
  useEffect(() => {
    const t = setInterval(() => muatLayanan(platformRef.current, ''), 60000);
    return () => clearInterval(t);
  }, [muatLayanan]);

  // Real-time: status pesanan tiap 15 detik
  useEffect(() => {
    const t = setInterval(() => muatOrder(), 15000);
    return () => clearInterval(t);
  }, [muatOrder]);

  const pesanSekarang = async (e) => {
    e.preventDefault();
    setErr(''); setPesan('');
    if (!svc) { setErr('Pilih layanan dulu.'); return; }
    setBusy(true);
    const r = await AUTH.api('/api/smm/order', {
      method: 'POST',
      body: JSON.stringify({ platform: svc.platform || platform, type, serviceId, target, quantity: Number(qty) }),
    });
    setBusy(false);
    if (!r.ok) { setErr(r.error || 'Order gagal.'); muatOrder(); return; }
    setPesan(`Order dibuat. Dipotong ${rp(r.order.price)}.`);
    setTarget(''); setQty('');
    muatOrder();
  };

  return (
    <>
      <section className="layanan-kartu">
        <h1>SSM &middot; Suntik sosmed</h1>
        <p className="muted">Harga per 1.000 sudah termasuk biaya layanan. Daftar dan status diperbarui otomatis.</p>
        <form className="profil-form" onSubmit={pesanSekarang}>
          <label htmlFor="ssm-platform">Kategori</label>
          <select id="ssm-platform" value={platform} onChange={(e) => { setPlatform(e.target.value); setType(''); setCari(''); }}>
            {platforms.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
          {pilihan && pilihan.types && pilihan.types.length > 1 ? (
            <>
              <label htmlFor="ssm-type">Jenis</label>
              <select id="ssm-type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">Semua jenis</option>
                {pilihan.types.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </>
          ) : null}
          <label htmlFor="ssm-cari">Cari layanan</label>
          <input id="ssm-cari" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="contoh: followers, likes, views" />
          <label htmlFor="ssm-layanan">Layanan ({hasilCari.length})</label>
          <select id="ssm-layanan" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            {hasilCari.map((s) => <option key={s.id} value={s.id}>{s.name} · {rp(s.per1000)} / 1.000</option>)}
          </select>
          <label htmlFor="ssm-target">Target (link atau username)</label>
          <input id="ssm-target" value={target} onChange={(e) => setTarget(e.target.value)} maxLength={300} required />
          <label htmlFor="ssm-qty">Jumlah {svc ? `(min ${svc.min}, maks ${svc.max})` : ''}</label>
          <input id="ssm-qty" type="number" inputMode="numeric" min={svc?.min} max={svc?.max} value={qty} onChange={(e) => setQty(e.target.value)} required />
          <p><strong>Total: {rp(total)}</strong></p>
          <button className="btn btn--primary" type="submit" disabled={busy || !svc}>{busy ? 'Memproses…' : 'Pesan sekarang'}</button>
        </form>
        {pesan ? <p role="status">{pesan}</p> : null}
        {err ? <p role="alert" className="nama-modal__err">{err}</p> : null}
      </section>

      <section className="layanan-kartu">
        <div className="tema-pilih">
          <h2>Riwayat SSM</h2>
          <span className="muted">{adaAktif ? 'Memperbarui otomatis' : 'Terakhir: ' + terakhir}</span>
        </div>
        {orders.length === 0 ? <p className="muted">Belum ada order.</p> : (
          <ul className="layanan-daftar">
            {orders.map((o, i) => (
              <li key={(o.id || 'x') + i}>
                <strong>{o.service}</strong> · {o.quantity} · {rp(o.price)}
                <div className="muted">Status: {o.status}{o.refund ? ' (saldo dikembalikan)' : ''}</div>
                {o.remains > 0 ? <div className="muted">Sisa: {o.remains}</div> : null}
                {o.status === 'cek' ? <div className="muted">Hasil order belum jelas. Hubungi admin dengan waktu order ini.</div> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
