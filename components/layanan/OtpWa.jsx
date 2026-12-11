'use client';
// OTP via WhatsApp: pilih layanan, beli nomor, minta kode, atau batalkan (saldo kembali).
import { useCallback, useEffect, useState } from 'react';
import { AUTH } from '../../lib/client-auth';

const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const LABEL = {
  finding: 'Mencari nomor', ready: 'Nomor siap, minta kode', waiting_code: 'Menunggu kode',
  success: 'Berhasil', failed: 'Gagal', canceled: 'Dibatalkan',
};

export default function OtpWa() {
  const [layanan, setLayanan] = useState([]);
  const [id, setId] = useState('');
  const [appName, setAppName] = useState('');
  const [pesanan, setPesanan] = useState([]);
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState('');
  const [err, setErr] = useState('');

  const dipilih = layanan.find((x) => x.id === id);

  const muatPesanan = useCallback(async () => {
    const r = await AUTH.api('/api/otpwa/pesanan');
    if (r.ok) setPesanan(r.pesanan);
  }, []);

  useEffect(() => {
    (async () => {
      const r = await AUTH.api('/api/otpwa/layanan');
      if (r.ok) { setLayanan(r.layanan); if (r.layanan[0]) setId(r.layanan[0].id); }
      else setErr(r.error || 'Layanan belum bisa dimuat.');
    })();
    muatPesanan();
  }, [muatPesanan]);

  const beli = async (e) => {
    e.preventDefault();
    setErr(''); setPesan(''); setBusy(true);
    const r = await AUTH.api('/api/otpwa/beli', { method: 'POST', body: JSON.stringify({ id, appName }) });
    setBusy(false);
    if (!r.ok) { setErr(r.error || 'Pesanan gagal dibuat.'); muatPesanan(); return; }
    setPesan('Pesanan dibuat. Nomor akan muncul di riwayat di bawah.');
    setAppName('');
    muatPesanan();
  };

  const aksi = async (jalur, orderId) => {
    setErr('');
    const r = await AUTH.api('/api/otpwa/' + jalur, { method: 'POST', body: JSON.stringify({ id: orderId }) });
    if (!r.ok) setErr(r.error || 'Gagal.');
    muatPesanan();
  };

  return (
    <>
      <section className="layanan-kartu">
        <h1>OTP via WhatsApp</h1>
        <p className="muted">Beli nomor, lalu minta kode verifikasi WhatsApp. Kalau gagal, saldo otomatis kembali.</p>
        {layanan.length === 0 && !err ? <p className="muted">Memuat layanan…</p> : null}
        <form className="profil-form" onSubmit={beli}>
          <label htmlFor="otp-layanan">Layanan</label>
          <select id="otp-layanan" value={id} onChange={(e) => setId(e.target.value)}>
            {layanan.map((x) => <option key={x.id} value={x.id}>{x.nama} · {rp(x.jual)} · stok {x.stok}</option>)}
          </select>
          {dipilih?.bebasNama ? (
            <>
              <label htmlFor="otp-app">Nama aplikasi (tanpa spasi)</label>
              <input id="otp-app" value={appName} onChange={(e) => setAppName(e.target.value)} maxLength={40} placeholder="contoh: telegram" />
            </>
          ) : null}
          <p><strong>Total: {rp(dipilih?.jual)}</strong></p>
          <button className="btn btn--primary" type="submit" disabled={busy || !dipilih}>{busy ? 'Memproses…' : 'Beli nomor'}</button>
        </form>
        {pesan ? <p role="status">{pesan}</p> : null}
        {err ? <p role="alert" className="nama-modal__err">{err}</p> : null}
      </section>

      <section className="layanan-kartu">
        <div className="tema-pilih"><h2>Riwayat OTP WA</h2><button className="btn btn--secondary btn--sm" type="button" onClick={muatPesanan}>Muat ulang</button></div>
        {pesanan.length === 0 ? <p className="muted">Belum ada pesanan.</p> : (
          <ul className="layanan-daftar">
            {pesanan.map((o) => (
              <li key={o.id} className="layanan-kartu">
                <strong>{o.service}{o.appName ? ' (' + o.appName + ')' : ''}</strong> · {rp(o.price)}
                <div className="muted">Status: {LABEL[o.status] || o.status}</div>
                {o.number ? <div>Nomor: <code>{o.number}</code></div> : null}
                {o.code ? <div>Kode: <code>{o.code}</code></div> : null}
                <div className="tema-pilih">
                  {(o.status === 'ready' || o.status === 'waiting_code') ? <button className="btn btn--primary btn--sm" type="button" onClick={() => aksi('kode', o.id)}>Minta kode</button> : null}
                  {(o.status === 'ready' || o.status === 'waiting_code' || o.status === 'finding') ? <button className="btn btn--secondary btn--sm" type="button" onClick={() => aksi('batal', o.id)}>Batalkan</button> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
