'use client';
// View #pengguna: tabel akun, pencarian, ekspor CSV dan aksi ubah saldo.
import { rupiah } from '../../lib/format';
import { EmptyRow, Tag, View } from './ui.jsx';

export default function Pengguna({ aktif, rows, q, onCari, onSaldo, onEkspor }) {
  return (
    <View id="pengguna" active={aktif}>
      <div className="page-head">
        <div>
          <h1>Pengguna</h1>
          <p>154 akun di database backup. Nama dan ID di tabel disamarkan untuk prototipe.</p>
        </div>
        <div className="btn-row">
          <button className="btn btn--secondary" type="button" id="ekspor-pengguna" onClick={onEkspor}>Ekspor CSV</button>
        </div>
      </div>

      <div className="stack-row" style={{ marginBottom: 'var(--s-4)' }}>
        <label className="sr-only" htmlFor="cari-pengguna">Cari pengguna</label>
        <input
          className="select"
          id="cari-pengguna"
          type="search"
          placeholder="Cari nama atau ID"
          style={{ maxWidth: 320 }}
          value={q}
          onChange={(e) => onCari(e.target.value)}
        />
        <span className="t-small muted" id="pengguna-count">{rows.length} akun ditampilkan</span>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Pengguna</th><th>ID</th><th>Saldo</th><th>Order</th><th>Gabung</th><th>Status</th></tr></thead>
          <tbody id="users-body">
            {rows.length ? rows.map((u) => (
              <tr key={u.uid}>
                <td>
                  <span className="who">
                    <span className="av">{(u.nama || '?').slice(0, 2).toUpperCase()}</span>
                    {u.nama}
                  </span>
                </td>
                <td className="mono">{u.email || u.uid}</td>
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
