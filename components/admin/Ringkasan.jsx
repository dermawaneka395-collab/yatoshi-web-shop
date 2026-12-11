'use client';
// View #ringkasan: KPI, grafik 14 hari, status server dan order terakhir.
import Link from 'next/link';
import { angka, rupiah, statusOrder } from '../../lib/format';
import { Status, Tag, View } from './ui.jsx';

export default function Ringkasan({ aktif, stat, order, onView }) {
  const chart = (stat && stat.chart) || [];
  const max = chart.length ? Math.max(...chart.map((d) => d.n), 1) : 1;
  const total = chart.reduce((n, d) => n + d.n, 0);
  const puncak = chart.reduce((a, d) => (d.n > a.n ? d : a), chart[0] || { n: 0, label: '-' });

  return (
    <View id="ringkasan" active={aktif}>
      <div className="page-head">
        <div>
          <h1>Ringkasan toko</h1>
          <p>Rekap langsung dari database bot Telegram &mdash; order, deposit, dan pengguna yang sama.</p>
        </div>
        <div className="btn-row"><Link className="btn btn--secondary" href="/dashboard">Lihat sebagai pelanggan</Link></div>
      </div>

      <div className="kpis">
        <div className="kpi">
          <span>Pengguna terdaftar</span>
          <b>{stat ? angka(stat.pengguna) : '–'}</b>
          <small>{stat ? <><span className="up">+{angka(stat.penggunaBaru)}</span> hari ini</> : null}</small>
        </div>
        <div className="kpi">
          <span>Order tercatat</span>
          <b>{stat ? angka(stat.order) : '–'}</b>
          <small>{stat ? stat.orderSukses + ' selesai · ' + (stat.orderBatal + stat.orderKedaluwarsa) + ' batal/kedaluwarsa' : null}</small>
        </div>
        <div className="kpi">
          <span>Deposit lunas</span>
          <b>{stat ? rupiah(stat.depositMasuk) : '–'}</b>
          <small>{stat ? stat.depositLunas + ' dari ' + stat.deposit + ' invoice' : null}</small>
        </div>
        <div className="kpi">
          <span>Nilai order</span>
          <b>{stat ? rupiah(stat.nilaiOrder) : '–'}</b>
          <small>{stat ? 'Omzet 24 jam: ' + rupiah(stat.omzet24) : null}</small>
        </div>
      </div>

      <div className="app-block">
        <div className="app-block__head"><h2>Order 14 hari terakhir</h2><span className="t-small">Data contoh</span></div>
        <div className="otp-grid">
          <div className="otp-card">
            <div className="chart">
              <div className="chart__bars" aria-hidden="true">
                {chart.map((d, i) => <i key={i} style={{ height: Math.round((d.n / max) * 100) + '%' }}></i>)}
              </div>
              <div className="chart__axis">
                {chart.filter((d, i) => i % 3 === 0).map((d, i) => <span key={i}>{d.label}</span>)}
              </div>
            </div>
            <div className="stack-row t-small muted">
              {chart.length ? (
                <>
                  <span>Rata-rata {Math.round(total / chart.length)} order per hari</span>
                  <span>·</span>
                  <span>Puncak {puncak.label}</span>
                </>
              ) : null}
            </div>
          </div>
          <div className="otp-card">
            <p className="otp-step__label">Status server</p>
            <ul className="rows" id="server-status">
              {((stat && stat.server) || []).slice(0, 5).map((x, i) => (
                <li key={i}>
                  <span className="rows__name">{x.nama}</span>
                  <span className="rows__value">
                    {x.aktif ? <Tag tone="ok">Aktif</Tag> : <Tag>Nonaktif</Tag>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="app-block">
        <div className="app-block__head">
          <h2>Order terakhir</h2>
          <a className="link" href="#order" onClick={onView('order')}>Semua order</a>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Order</th><th>Pengguna</th><th>Layanan</th><th>Nomor</th><th>Nominal</th><th>Status</th></tr></thead>
            <tbody id="recent-orders">
              {order.slice(0, 6).map((x) => (
                <tr key={x.id}>
                  <td className="mono">{x.id}</td>
                  <td>{x.pemesan}</td>
                  <td>{x.service}</td>
                  <td className="mono">{x.number || '-'}</td>
                  <td className="num">{rupiah(x.harga)}</td>
                  <td><Status map={statusOrder} value={x.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </View>
  );
}
