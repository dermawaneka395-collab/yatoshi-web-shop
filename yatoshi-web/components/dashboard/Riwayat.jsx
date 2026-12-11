'use client';
// Riwayat order: tabel lengkap dengan OTP di bawah nomor.
import { rupiah, statusOrder } from '../../lib/format';

export default function Riwayat({ rows, countText, emptyText }) {
  return (
    <section className="app-block" id="riwayat" aria-labelledby="riwayat-h">
      <div className="app-block__head">
        <h2 id="riwayat-h">Riwayat order</h2>
        <span className="t-small" id="riwayat-count">{countText}</span>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Order</th><th>Layanan</th><th>Nomor</th><th>Nominal</th><th>Status</th><th>Waktu</th></tr></thead>
          <tbody id="riwayat-body">
            {rows.length ? rows.map((o) => {
              const st = statusOrder(o.status);
              return (
                <tr key={o.id}>
                  <td className="mono">{o.id}</td>
                  <td>{o.service}{o.negara ? ' · ' + o.negara : ''}</td>
                  <td className="mono">
                    {o.number || '-'}
                    {o.otp ? <span className="t-small muted" style={{ display: 'block' }}>OTP {o.otp}</span> : null}
                  </td>
                  <td className="num">{rupiah(o.harga)}</td>
                  <td><span className={'tag ' + st.tag}>{st.label}</span></td>
                  <td>{o.waktu}</td>
                </tr>
              );
            }) : <tr><td colSpan={6} className="table__empty">{emptyText}</td></tr>}
          </tbody>
        </table>
        <div className="table-wrap__foot"><span>Data tersimpan di server yang sama dengan bot Telegram.</span></div>
      </div>
    </section>
  );
}
