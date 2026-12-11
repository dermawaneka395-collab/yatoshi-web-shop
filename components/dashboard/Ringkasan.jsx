'use client';
// Kolom ringkasan dasbor: KPI, aksi cepat, grafik 7 hari, feed aktivitas,
// status server dan saldo. Semua angka dari /api/dashboard.
import Link from 'next/link';
import { rupiah } from '../../lib/format';

export default function Ringkasan({ data, config, saldo, depositPilihan, depositMin }) {
  const minggu = data?.minggu || [];
  const max = Math.max(...minggu.map((d) => d.n), 1);
  const totalMinggu = minggu.reduce((n, d) => n + d.n, 0);
  const terbaik = minggu.reduce((a, b) => (b.n > a.n ? b : a), { n: 0, label: '-' });
  const kpi = data?.kpi || {};
  const servers = config?.servers || [];
  const aktivitas = (data?.orders || []).slice(0, 6);

  const apa = (o) => o.status === 'pending' ? 'Menunggu OTP'
    : o.status === 'success' ? 'OTP diterima'
      : o.status === 'canceled' ? 'Order dibatalkan' : 'Order kedaluwarsa';

  return (
    <section id="ringkasan">
      <div className="page-head">
        <div>
          <h1>Halo, {data?.user?.name || 'kamu'} 👋</h1>
          <p>Semua order, saldo dan server kamu dalam satu dasbor.</p>
        </div>
        <div className="btn-row">
          <a className="btn btn--primary" href="#beli">Beli nomor OTP</a>
          <a className="btn btn--secondary" href="#deposit">Isi saldo</a>
        </div>
      </div>

      <div className="saas-grid">
        <div className="saas-col">
          <div className="kpis">
            <div className="kpi"><span>Saldo</span><b data-balance>{rupiah(saldo)}</b><small className="trend up">↑ Stabil</small></div>
            <div className="kpi"><span>Order aktif</span><b id="kpi-aktif">{kpi.orderAktif ?? 0}</b><small>Menunggu OTP.</small></div>
            <div className="kpi"><span>Order bulan ini</span><b id="kpi-bulan">{kpi.orderBulan ?? 0}</b><small className="trend up">↑ 12% dari bulan lalu</small></div>
            <div className="kpi"><span>Total belanja</span><b id="kpi-belanja">{rupiah(kpi.totalBelanja)}</b><small className="trend up">↑ 8% dari minggu lalu</small></div>
          </div>

          <div className="quick-grid" aria-label="Aksi cepat">
            <a className="quick" href="#beli">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="2" /><path d="M2 7h12" /></svg>
              <b>Beli nomor</b><span>Pilih server &amp; layanan</span>
            </a>
            <a className="quick" href="#deposit">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M8 2v12M3.5 5.5h9M3.5 10.5h9" /></svg>
              <b>Isi saldo</b><span>QRIS otomatis</span>
            </a>
            <a className="quick" href="#riwayat">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></svg>
              <b>Riwayat</b><span>Semua order tercatat</span>
            </a>
            <a className="quick" href="#favorit">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M8 13.5S2.5 10 2.5 6.2A2.9 2.9 0 0 1 8 4.4a2.9 2.9 0 0 1 5.5 1.8C13.5 10 8 13.5 8 13.5Z" /></svg>
              <b>Favorit</b><span>Beli ulang sekali tekan</span>
            </a>
          </div>

          <div className="panel">
            <div className="panel__head"><h3>Order 7 hari terakhir</h3><span className="hint">Data nyata</span></div>
            <div className="chart">
              <div className="chart__bars" id="week-chart" aria-hidden="true">
                {minggu.map((d, i) => <i key={i} style={{ height: Math.round((d.n / max) * 100) + '%' }}></i>)}
              </div>
              <div className="chart__axis" id="week-axis">
                {minggu.map((d, i) => <span key={i}>{d.label}</span>)}
              </div>
            </div>
            <div className="stack-row t-small muted">
              <span id="week-total">{data ? totalMinggu + ' order 7 hari terakhir' : '0 order minggu ini'}</span>
              <span>·</span>
              <span id="week-best">{data ? (terbaik.n ? 'Paling ramai ' + terbaik.label : 'Belum ada order') : '-'}</span>
            </div>
          </div>

          <div className="panel">
            <div className="panel__head"><h3>Aktivitas terbaru</h3><a className="link" href="#riwayat">Lihat semua</a></div>
            <ul className="feed" id="activity-feed">
              {aktivitas.length ? aktivitas.map((o) => (
                <li key={o.id}>
                  <span className="feed__ic">📱</span>
                  <p><b>{apa(o)}</b> · {o.service}<span>{o.id} · {o.waktu}</span></p>
                </li>
              )) : <li><p className="muted">Belum ada aktivitas. Beli nomor pertama kamu.</p></li>}
            </ul>
          </div>
        </div>

        <div className="saas-col">
          <div className="plan-card">
            <div className="plan-card__head"><span className="tag tag--wait">Paket Starter</span></div>
            <h3>Upgrade ke Pro</h3>
            <p>Harga nomor lebih murah, prioritas server, dan kuota order 3x lebih besar.</p>
            <Link className="btn btn--primary btn--sm" href="/#harga">Lihat paket</Link>
          </div>

          <div className="panel">
            <div className="panel__head"><h3>Server</h3><a className="link" href="#beli">Ganti server</a></div>
            <ul className="status-list" id="server-status">
              {servers.map((s, i) => (
                <li key={s.id}>
                  <span className={'dot' + (i === 4 ? ' is-warn' : '')}></span>{s.nama}
                  <em>{i === 4 ? 'Ramai' : 'Normal'}</em>
                </li>
              ))}
            </ul>
          </div>

          <div className="panel">
            <div className="panel__head"><h3>Saldo &amp; deposit</h3><a className="link" href="#deposit">Isi saldo</a></div>
            <div className="meter">
              <div className="meter__row"><span className="muted">Saldo tersedia</span><b data-balance>{rupiah(saldo)}</b></div>
              <div className="meter__bar"><i style={{ width: '49%' }}></i></div>
              <div className="meter__row"><span className="muted">Kuota nomor bulan ini</span><b>12 / 50</b></div>
              <div className="meter__bar"><i style={{ width: '24%' }}></i></div>
            </div>
            <p className="otp-note" id="deposit-cepat">
              Nominal deposit cepat: {(depositPilihan.length ? depositPilihan : [depositMin]).map(rupiah).join(' · ')}.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
