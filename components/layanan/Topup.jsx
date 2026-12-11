'use client';
// Topup game: pilih game, produk, ID tujuan (dan zone bila diminta), cek nama akun, lalu pesan.
import { useCallback, useEffect, useState } from 'react';
import { AUTH } from '../../lib/client-auth';

const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

export default function Topup() {
  const [games, setGames] = useState([]);
  const [game, setGame] = useState('');
  const [produk, setProduk] = useState([]);
  const [code, setCode] = useState('');
  const [target, setTarget] = useState('');
  const [zone, setZone] = useState('');
  const [namaAkun, setNamaAkun] = useState('');
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState('');
  const [err, setErr] = useState('');

  const gameDipilih = games.find((g) => g.game === game);
  const prod = produk.find((p) => p.code === code);

  const muatOrder = useCallback(async () => {
    const r = await AUTH.api('/api/tp/orders');
    if (r.ok) setOrders(r.orders);
  }, []);

  useEffect(() => {
    (async () => {
      const r = await AUTH.api('/api/tp/games');
      if (r.ok) { setGames(r.games); if (r.games[0]) setGame(r.games[0].game); }
      else setErr(r.error || 'Gagal memuat daftar game.');
    })();
    muatOrder();
  }, [muatOrder]);

  useEffect(() => {
    if (!game) return;
    (async () => {
      setProduk([]); setCode(''); setNamaAkun('');
      const r = await AUTH.api(`/api/tp/products?game=${encodeURIComponent(game)}`);
      if (r.ok) { setProduk(r.products); if (r.products[0]) setCode(r.products[0].code); }
      else setErr(r.error || 'Gagal memuat produk.');
    })();
  }, [game]);

  const cekNama = async () => {
    setErr(''); setNamaAkun('');
    const r = await AUTH.api('/api/tp/check', { method: 'POST', body: JSON.stringify({ code, target, zone }) });
    if (!r.ok) { setErr(r.error || 'Gagal cek akun.'); return; }
    setNamaAkun(r.name || 'Nama tidak ditemukan');
  };

  const pesanSekarang = async (e) => {
    e.preventDefault();
    setErr(''); setPesan('');
    setBusy(true);
    const r = await AUTH.api('/api/tp/order', { method: 'POST', body: JSON.stringify({ game, code, target, zone }) });
    setBusy(false);
    if (!r.ok) { setErr(r.error || 'Order gagal.'); muatOrder(); return; }
    setPesan(`Order dibuat. Dipotong ${rp(r.order.price)}.`);
    setTarget(''); setZone(''); setNamaAkun('');
    muatOrder();
  };

  return (
    <>
      <section className="layanan-kartu">
        <h1>Topup game</h1>
        <p className="muted">Diamond, UC, dan voucher game. Cek nama akun dulu sebelum memesan.</p>
        <form className="profil-form" onSubmit={pesanSekarang}>
          <label htmlFor="tp-game">Game</label>
          <select id="tp-game" value={game} onChange={(e) => setGame(e.target.value)}>
            {games.map((g) => <option key={g.game} value={g.game}>{g.game}</option>)}
          </select>
          <label htmlFor="tp-produk">Produk</label>
          <select id="tp-produk" value={code} onChange={(e) => { setCode(e.target.value); setNamaAkun(''); }}>
            {produk.map((p) => <option key={p.code} value={p.code}>{p.name} · {rp(p.price)}</option>)}
          </select>
          <label htmlFor="tp-target">ID tujuan</label>
          <input id="tp-target" value={target} onChange={(e) => { setTarget(e.target.value); setNamaAkun(''); }} maxLength={40} required />
          {(prod?.needZone || gameDipilih?.needZone) ? (
            <>
              <label htmlFor="tp-zone">Zone ID</label>
              <input id="tp-zone" value={zone} onChange={(e) => { setZone(e.target.value); setNamaAkun(''); }} maxLength={20} required />
            </>
          ) : null}
          {prod?.checkName ? <button className="btn btn--secondary btn--sm" type="button" onClick={cekNama} disabled={!target}>Cek nama akun</button> : null}
          {namaAkun ? <p>Nama akun: <strong>{namaAkun}</strong></p> : null}
          <p><strong>Total: {rp(prod?.price)}</strong></p>
          <button className="btn btn--primary" type="submit" disabled={busy || !prod}>{busy ? 'Memproses…' : 'Pesan sekarang'}</button>
        </form>
        {pesan ? <p role="status">{pesan}</p> : null}
        {err ? <p role="alert" className="nama-modal__err">{err}</p> : null}
      </section>

      <section className="layanan-kartu">
        <div className="tema-pilih">
          <h2>Riwayat topup</h2>
          <button className="btn btn--secondary btn--sm" type="button" onClick={muatOrder}>Cek status</button>
        </div>
        {orders.length === 0 ? <p className="muted">Belum ada order.</p> : (
          <ul className="layanan-daftar">
            {orders.map((o, i) => (
              <li key={(o.id || 'x') + i}>
                <strong>{o.product}</strong> · {o.target} · {rp(o.price)}
                <div className="muted">Status: {o.status}{o.refund ? ' (saldo dikembalikan)' : ''}</div>
                {o.data ? <div>Data: <code>{o.data}</code></div> : null}
                {o.status === 'cek' ? <div className="muted">Hasil order belum diketahui. Hubungi admin dengan waktu order ini.</div> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
