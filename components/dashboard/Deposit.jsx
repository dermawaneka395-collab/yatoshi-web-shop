'use client';
// Isi saldo QRIS: pilih nominal, buat tagihan, cek pembayaran, kelola tagihan
// yang masih menunggu. Semua nominal dari /api/config dan /api/deposit.
import { rupiah } from '../../lib/format';

export default function Deposit({
  min, max, pilihan, nominal, onNominal,
  custom, onCustom, onPakai,
  qrIsi, masuk, total, biaya, expiry, dibayarInfo,
  onBuat, onCek, loading,
  pending, pendingBusy, onCekPending, onBatalPending,
}) {
  const angkaCustom = Number(String(custom || '').replace(/\D/g, ''));
  const peringatan = custom && angkaCustom && (angkaCustom < min || angkaCustom > max)
    ? (angkaCustom < min ? 'Minimal deposit ' + rupiah(min) + '.' : 'Maksimal deposit ' + rupiah(max) + '.')
    : '';
  return (
    <section className="app-block" id="deposit" aria-labelledby="deposit-h">
      <div className="app-block__head">
        <h2 id="deposit-h">Isi saldo</h2>
        <span className="t-small">QRIS · saldo masuk otomatis</span>
      </div>
      <div className="otp-grid">
        <div className="otp-card deposit-app">
          <div className="otp-step">
            <p className="otp-step__label">Nominal <em id="deposit-min">minimal {rupiah(min)}</em></p>
            <div className="deposit-app__amounts chips" id="deposit-chips">
              {(pilihan.length ? pilihan : [min]).map((n) => (
                <button key={n} className="chip" type="button" aria-pressed={n === nominal}
                  data-nominal={n} onClick={() => onNominal(n)}>{rupiah(n)}</button>
              ))}
            </div>
            <div className="deposit-app__custom field">
              <label htmlFor="deposit-custom">Nominal lain (Rp)</label>
              <div className="deposit-app__custom-row">
                <input id="deposit-custom" type="text" inputMode="numeric" placeholder="Contoh: 750000" autoComplete="off"
                  aria-describedby="deposit-custom-hint" value={custom}
                  onChange={(e) => onCustom(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onPakai(); } }} />
                <button className="btn btn--secondary" type="button" id="deposit-custom-btn" onClick={onPakai}>Pakai</button>
              </div>
              <p className="hint" id="deposit-custom-hint" style={peringatan ? { color: 'var(--warn)' } : undefined}>
                {peringatan ? peringatan + ' ' : ''}Antara {rupiah(min)} dan {rupiah(max)} per deposit. Tekan Enter atau tombol Pakai.
              </p>
            </div>
          </div>
          <div className="deposit-app__qr">
            <div className="qr" id="deposit-qr">{qrIsi}</div>
            <div className="deposit-app__meta">
              <span>Saldo masuk</span>
              <b id="deposit-masuk">{rupiah(masuk)}</b>
              <span>Total bayar <em className="muted" id="deposit-biaya">{biaya}</em></span>
              <b id="deposit-total">{rupiah(total)}</b>
              <span className="hint">Buka e-wallet atau m-banking, pilih QRIS, lalu bayar tepat sesuai total.</span>
              <span className="hint" id="deposit-expiry" hidden={!expiry}>{expiry}</span>
              <span className="hint" id="deposit-dibayar" hidden={!dibayarInfo}>{dibayarInfo}</span>
            </div>
          </div>
          <div className="otp-actions">
            <button className="btn btn--primary" type="button" id="deposit-btn" onClick={onBuat} disabled={loading}>
              {loading ? 'Membuat tagihan…' : 'Buat kode QRIS'}
            </button>
            <button className="btn btn--secondary" type="button" id="deposit-qr-btn" onClick={onCek}>Cek pembayaran</button>
          </div>
          <p className="otp-note">Bayar QRIS aslinya lewat Dipay. Saldo masuk otomatis setelah pembayaran terverifikasi.</p>
        </div>

        <div className="otp-card">
          <p className="otp-step__label">Cara deposit</p>
          <ol className="steps" style={{ marginTop: 'var(--s-3)' }}>
            <li>
              <h3 className="t-card" style={{ fontSize: 'var(--t-body)' }}>Pilih nominal</h3>
              <p id="deposit-steps-min">Antara {rupiah(min)} dan {rupiah(max)} per deposit.</p>
            </li>
            <li>
              <h3 className="t-card" style={{ fontSize: 'var(--t-body)' }}>Bayar QRIS</h3>
              <p>Scan dari e-wallet atau m-banking, bayar tepat sesuai total.</p>
            </li>
            <li>
              <h3 className="t-card" style={{ fontSize: 'var(--t-body)' }}>Saldo masuk</h3>
              <p>Saldo otomatis bertambah dan tercatat di riwayat.</p>
            </li>
          </ol>
          <div id="deposit-pending" hidden={!pending.length} style={{ marginTop: 'var(--s-4)' }}>
            <p className="otp-step__label">Tagihan menunggu pembayaran</p>
            <ul className="status-list" id="deposit-pending-list">
              {pending.map((d) => (
                <li key={d.id}>
                  <span className="dot is-warn"></span>{rupiah(d.amount)}
                  <em>total {rupiah(d.total)} · {d.waktu}</em>
                  <span className="deposit-pending__aksi">
                    <button className="btn btn--secondary btn--sm" type="button" disabled={pendingBusy === 'cek:' + d.id}
                      onClick={() => onCekPending(d.id)}>Cek</button>
                    <button className="btn btn--ghost btn--sm" type="button" disabled={pendingBusy === 'batal:' + d.id}
                      onClick={() => onBatalPending(d.id)}>Batalkan</button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
