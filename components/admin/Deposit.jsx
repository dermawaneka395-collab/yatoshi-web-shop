'use client';
// View #deposit: tabel invoice deposit dengan filter status dan pencarian.
import { rupiah, statusDeposit } from '../../lib/format';
import { EmptyRow, Status, View } from './ui.jsx';

export default function Deposit({ aktif, rows, status, q, onStatus, onCari }) {
  return (
    <View id="deposit" active={aktif}>
      <div className="page-head">
        <div>
          <h1>Deposit</h1>
          <p>56 invoice QRIS: 28 lunas, 28 kedaluwarsa. Total yang masuk Rp 378.121.</p>
        </div>
      </div>

      <div className="stack-row" style={{ marginBottom: 'var(--s-4)' }}>
        <label className="sr-only" htmlFor="filter-deposit">Filter status deposit</label>
        <select className="select" id="filter-deposit" style={{ maxWidth: 220 }} value={status} onChange={(e) => onStatus(e.target.value)}>
          <option value="">Semua status</option>
          <option value="paid">Lunas</option>
          <option value="pending">Menunggu</option>
          <option value="expired">Kedaluwarsa</option>
          <option value="cancelled">Dibatalkan</option>
        </select>
        <label className="sr-only" htmlFor="cari-deposit">Cari deposit</label>
        <input
          className="select"
          id="cari-deposit"
          type="search"
          placeholder="Cari invoice atau pengguna"
          style={{ maxWidth: 320 }}
          value={q}
          onChange={(e) => onCari(e.target.value)}
        />
        <span className="t-small muted" id="deposit-count">{rows.length} deposit ditampilkan</span>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Invoice</th><th>Pengguna</th><th>Nominal</th><th>Total bayar</th><th>Status</th><th>Waktu</th></tr></thead>
          <tbody id="deposits-body">
            {rows.length ? rows.map((x) => (
              <tr key={x.id}>
                <td className="mono">{x.id}</td>
                <td>{x.pemesan}</td>
                <td className="num">{rupiah(x.amount)}</td>
                <td className="num">{rupiah(x.total)}</td>
                <td><Status map={statusDeposit} value={x.status} /></td>
                <td>{x.waktu}</td>
              </tr>
            )) : <EmptyRow span={6}>Belum ada deposit.</EmptyRow>}
          </tbody>
        </table>
      </div>
    </View>
  );
}
