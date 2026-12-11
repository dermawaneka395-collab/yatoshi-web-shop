'use client';
// View #order: tabel order dengan filter status dan pencarian.
import { rupiah, statusOrder } from '../../lib/format';
import { EmptyRow, Status, View } from './ui.jsx';

export default function Order({ aktif, rows, status, q, onStatus, onCari }) {
  return (
    <View id="order" active={aktif}>
      <div className="page-head">
        <div>
          <h1>Order</h1>
          <p>155 order di backup: 25 selesai, 107 batal, 23 kedaluwarsa. Baris di bawah contoh yang disamarkan.</p>
        </div>
      </div>

      <div className="stack-row" style={{ marginBottom: 'var(--s-4)' }}>
        <label className="sr-only" htmlFor="filter-order">Filter status order</label>
        <select className="select" id="filter-order" style={{ maxWidth: 220 }} value={status} onChange={(e) => onStatus(e.target.value)}>
          <option value="">Semua status</option>
          <option value="success">Selesai</option>
          <option value="waiting">Menunggu</option>
          <option value="canceled">Batal</option>
          <option value="expired">Kedaluwarsa</option>
        </select>
        <label className="sr-only" htmlFor="cari-order">Cari order</label>
        <input
          className="select"
          id="cari-order"
          type="search"
          placeholder="Cari order, layanan, pengguna"
          style={{ maxWidth: 320 }}
          value={q}
          onChange={(e) => onCari(e.target.value)}
        />
        <span className="t-small muted" id="order-count">{rows.length} order ditampilkan</span>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Order</th><th>Pengguna</th><th>Layanan</th><th>Nomor</th><th>Server</th><th>Negara</th><th>Nominal</th><th>Status</th><th>Waktu</th></tr></thead>
          <tbody id="orders-body">
            {rows.length ? rows.map((x) => (
              <tr key={x.id}>
                <td className="mono">{x.id}</td>
                <td>{x.pemesan}</td>
                <td>{x.service}</td>
                <td className="mono">{x.number || '-'}</td>
                <td>{x.server}</td>
                <td>{x.negara}</td>
                <td className="num">{rupiah(x.harga)}</td>
                <td><Status map={statusOrder} value={x.status} /></td>
                <td>{x.waktu}</td>
              </tr>
            )) : <EmptyRow span={9}>Belum ada order.</EmptyRow>}
          </tbody>
        </table>
      </div>
    </View>
  );
}
