'use client';
// View #pengguna: tabel akun, pencarian, ekspor CSV dan aksi ubah saldo.
import { useState } from 'react';
import { rupiah } from '../../lib/format';
import { EmptyRow, Tag, View } from './ui.jsx';

export default function Pengguna({ aktif, rows, q, onCari, onSaldo, onSaldoCepat, onEkspor }) {
  const [ref, setRef] = useState('');
  const [nom, setNom] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const kirim = async (arah) => {
    if (sibuk) return;
    setSibuk(true);
    const ok = await onSaldoCepat(ref, nom, arah);
    setSibuk(false);
    if (ok) { setNom(''); }
  };
  return (
    <View id="pengguna" active={aktif}>
      <div className="page-head">
        <div>
          <h1>Pengguna</h1>
          <p>Akun website dan akun bot Telegram. Cari lewat nama, @username, ID, email, atau nomor HP.</p>
        </div>
        <div className="btn-row">
          <button className="btn btn--secondary" type="button" id="ekspor-pengguna" onClick={onEkspor}>Ekspor CSV</button>
        </div>
      </div>

      <div className="deposit" style={{ marginBottom: 'var(--s-5)', maxWidth: 560 }}>
        <b>Ubah saldo cepat</b>
        <p className="t-small muted">Isi @username Telegram, ID, email akun web, atau nomor HP. Berlaku untuk akun website dan akun bot.</p>
        <div className="field">
          <label htmlFor="saldo-ref">Username / ID / email / nomor HP</label>
          <input id="saldo-ref" className="select" type="text" autoComplete="off" placeholder="@username atau 0812…" value={ref} onChange={(e) => setRef(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="saldo-nom">Nominal (Rp)</label>
          <input id="saldo-nom" className="select" type="text" inputMode="numeric" autoComplete="off" placeholder="10000" value={nom} onChange={(e) => setNom(e.target.value.replace(/\D/g, ''))} />
        </div>
        <div className="btn-row">
          <button className="btn btn--primary" type="button" disabled={sibuk} onClick={() => kirim(1)}>+ Tambah saldo</button>
          <button className="btn btn--secondary" type="button" disabled={sibuk} onClick={() => kirim(-1)}>− Kurangi saldo</button>
        </div>
      </div>

      <div className="stack-row" style={{ marginBottom: 'var(--s-4)' }}>
        <label className="sr-only" htmlFor="cari-pengguna">Cari pengguna</label>
        <input
          className="select"
          id="cari-pengguna"
          type="search"
          placeholder="Cari nama, @username, ID, email, HP"
          style={{ maxWidth: 320 }}
          value={q}
          onChange={(e) => onCari(e.target.value)}
        />
        <span className="t-small muted" id="pengguna-count">{rows.length} akun ditampilkan</span>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Pengguna</th><th>ID</th><th>Saldo</th><th>Order</th><th>Gabung</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody id="users-body">
            {rows.length ? rows.map((u) => (
              <tr key={u.uid}>
                <td>
                  <span className="who">
                    <span className="av">{(u.nama || '?').slice(0, 2).toUpperCase()}</span>
                    {u.nama}{u.username ? <span className="muted"> @{u.username}</span> : null}
                  </span>
                </td>
                <td className="mono">{u.email || u.telepon || u.uid}</td>
                <td className="num">{rupiah(u.saldo)}</td>
                <td className="num">{u.order}</td>
                <td>{u.gabung}</td>
                <td>
                  {u.role === 'admin'
                    ? <Tag tone="ok">Admin</Tag>
                    : u.telegram
                      ? <Tag>Telegram</Tag>
                      : <Tag tone="wait">Web</Tag>}
                </td>
                <td>
                  <span className="btn-row" style={{ gap: 6 }}>
                    <button className="btn btn--secondary btn--sm" type="button" onClick={() => onSaldo(u.uid, 1)}>+ Saldo</button>
                    <button className="btn btn--secondary btn--sm" type="button" onClick={() => onSaldo(u.uid, -1)}>− Saldo</button>
                  </span>
                </td>
              </tr>
            )) : <EmptyRow span={7}>Tidak ada pengguna yang cocok.</EmptyRow>}
          </tbody>
        </table>
      </div>
    </View>
  );
}
