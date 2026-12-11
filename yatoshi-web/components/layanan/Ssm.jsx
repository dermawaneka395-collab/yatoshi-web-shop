'use client';
// SSM (suntik sosmed): pilih platform, jenis, layanan, target, dan jumlah. Harga sudah termasuk markup dari server.
import { useCallback, useEffect, useState } from 'react';
import { AUTH } from '../../lib/client-auth';

const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

export default function Ssm() {
  const [platforms, setPlatforms] = useState([]);
  const [platform, setPlatform] = useState('');
  const [type, setType] = useState('');
  const [services, setServices] = useState([]);
  const [serviceId, setServiceId] = useState('');
  const [target, setTarget] = useState('');
  const [qty, setQty] = useState('');
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState('');
  const [err, setErr] = useState('');

  const pilihan = platforms.find((p) => p.key === platform);
  const svc = services.find((s) => String(s.id) === String(serviceId));
  const total = svc && qty ? Math.ceil((svc.per1000 * Number(qty)) / 1000) : 0;

  const muatOrder = useCallback(async () => {
    const r = await AUTH.api('/api/smm/orders');
    if (r.ok) setOrders(r.orders);
  }, []);

  useEffect(() => {
    (async () => {
      const r = await AUTH.api('/api/smm/platforms');
      if (r.ok) {
        setPlatforms(r.platforms);
        if (r.platforms[0]) { setPlatform(r.platforms[0].key); setType((r.platforms[0].types || [])[0] || ''); }
      } else setErr(r.error || 'Gagal memuat platform.');
    })();
    muatOrder();
  }, [muatOrder]);

  useEffect(() => {
    if (!platform) return;
    (async () => {
      setServices([]); setServiceId('');
      const r = await AUTH.api(`/api/smm/services?platform=${encodeURIComponent(platform)}&type=${encodeURIComponent(type)}`);
      if (r.ok) { setServices(r.services); if (r.services[0]) setServiceId(String(r.services[0].id)); }
      else setErr(r.error || 'Gagal memuat layanan.');
    })();
  }, [platform, type]);

  const pesanSekarang = async (e) => {
    e.preventDefault();
    setErr(''); setPesan('');
    if (!svc) { setErr('Pilih layanan dulu.'); return; }
    setBusy(true);
    const r = await AUTH.api('/api/smm/order', {
      method: 'POST',
      body: JSON.stringify({ platform, type, serviceId, target, quantity: Number(qty) }),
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
        <p className="muted">Tambah followers, likes, views, dan lainnya. Harga per 1.000 sudah termasuk biaya layanan.</p>
        {platforms.length === 0 && !err ? <p className="muted">Memuat platform…</p> : null}
        <form className="profil-form" onSubmit={pesanSekarang}>
          <label htmlFor="ssm-platform">Platform</label>
          <select id="ssm-platform" value={platform} onChange={(e) => { setPlatform(e.target.value); setType((platforms.find((p) => p.key === e.target.value)?.types || [])[0] || ''); }}>
            {platforms.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
          <label htmlFor="ssm-type">Jenis</label>
          <select id="ssm-type" value={type} onChange={(e) => setType(e.target.value)}>
            {(pilihan?.types || []).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <label htmlFor="ssm-layanan">Layanan</label>
          <select id="ssm-layanan" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {rp(s.per1000)} / 1.000</option>)}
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
          <button className="btn btn--secondary btn--sm" type="button" onClick={muatOrder}>Cek status</button>
        </div>
        {orders.length === 0 ? <p className="muted">Belum ada order.</p> : (
          <ul className="layanan-daftar">
            {orders.map((o, i) => (
              <li key={(o.id || 'x') + i}>
                <strong>{o.service}</strong> · {o.quantity} · {rp(o.price)}
                <div className="muted">Status: {o.status}{o.refund ? ' (saldo dikembalikan)' : ''}</div>
                {o.status === 'cek' ? <div className="muted">Hasil order belum diketahui. Hubungi admin dengan waktu order ini.</div> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
