'use client';
// Pemilih server/negara/layanan (daftar penuh, bisa dicari) + kartu order aktif.
import { useRef } from 'react';
import { rupiah, angka } from '../../lib/format';

export default function BeliNomor({
  config, servers, server, onServer,
  countries, negara, onNegara,
  layanan, service, query, onQuery, onService, countLabel,
  sumNegara, sumHarga, onBeli, beliLoading,
  active, orderTag, timerPct, timerText, codeService,
  onCopyCode, onCopyNumber, onCancel, onResend,
}) {
  const chipsRef = useRef(null);
  const markup = config?.markup ?? 500;
  const serverNama = servers.find((s) => s.id === server)?.nama || 'Server ' + server;

  const onCariKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onQuery(''); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const first = layanan[0];
    if (!first) return;
    onService(first);
    const el = Array.from(chipsRef.current?.querySelectorAll('[data-service]') || [])
      .find((b) => b.dataset.service === first.produk && b.dataset.provider === first.provider);
    if (el) el.scrollIntoView({ block: 'nearest' });
  };

  return (
    <section className="app-block" id="beli" aria-labelledby="beli-h">
      <div className="app-block__head">
        <h2 id="beli-h">Beli nomor OTP</h2>
        <span className="t-small">Harga = harga layanan + {rupiah(markup)}</span>
      </div>
      <div className="otp-grid">
        <div className="otp-card">
          <div className="otp-step">
            <p className="otp-step__label">Server <em>pilih satu</em></p>
            <div className="chips" id="server-chips">
              {servers.map((s) => (
                <button key={s.id} className="chip" type="button" aria-pressed={s.id === server}
                  data-server={s.id} onClick={() => onServer(s.id)}>{s.nama}</button>
              ))}
            </div>
          </div>
          <div className="otp-step">
            <p className="otp-step__label">Negara</p>
            <select className="select" id="negara" aria-label="Negara nomor" value={negara} onChange={(e) => onNegara(e.target.value)}>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>{(c.flag || '') + ' ' + c.name}</option>
              ))}
            </select>
          </div>
          <div className="otp-step">
            <p className="otp-step__label">Layanan <em>semua layanan server &amp; negara ini</em></p>
            <div className="service-search">
              <input id="service-search" type="search" placeholder="Cari layanan, contoh: whatsapp" autoComplete="off"
                aria-label="Cari layanan" aria-controls="service-chips" value={query}
                onChange={(e) => onQuery(e.target.value)} onKeyDown={onCariKey} />
              <span className="service-count t-small" id="service-count" aria-live="polite">{countLabel}</span>
            </div>
            <div className="chips chips--scroll" id="service-chips" role="group" aria-label="Daftar layanan" ref={chipsRef}>
              {layanan.length ? layanan.map((x, i) => (
                <button key={x.produk + '-' + x.provider + '-' + i} className="chip" type="button"
                  aria-pressed={!!service && service.produk === x.produk && service.provider === x.provider}
                  data-service={x.produk} data-provider={x.provider}
                  title={x.nama + ' · stok ' + angka(x.stok)}
                  aria-label={x.nama + ' · ' + rupiah(x.jual) + ' · stok ' + angka(x.stok)}
                  onClick={() => onService(x)}>
                  {x.nama} · {rupiah(x.jual)}{x.stok > 0 && x.stok <= 3 ? ' · sisa ' + x.stok : ''}
                </button>
              )) : (
                <span className="hint">
                  {query.trim()
                    ? 'Tidak ada layanan yang cocok dengan “' + query.trim() + '”.'
                    : 'Layanan kosong untuk negara ini.'}
                </span>
              )}
            </div>
          </div>
          <div className="otp-summary">
            <div className="otp-summary__row"><span>Server</span><b id="sum-server">{serverNama}</b></div>
            <div className="otp-summary__row"><span>Negara</span><b id="sum-negara">{sumNegara}</b></div>
            <div className="otp-summary__row"><span>Layanan</span><b id="sum-layanan">{service ? service.nama : 'Pilih layanan'}</b></div>
            <div className="otp-summary__row"><span>Harga nomor</span><b className="otp-summary__total" id="sum-harga">{sumHarga}</b></div>
          </div>
          <div className="otp-actions">
            <button className="btn btn--primary" type="button" id="beli-btn" onClick={onBeli} disabled={beliLoading}>
              {beliLoading ? 'Membeli…' : 'Beli nomor'}
            </button>
            <a className="btn btn--secondary" href="#deposit">Isi saldo</a>
          </div>
          <p className="otp-note">Nomor bersifat sementara. Kode OTP dikirim otomatis dan tersimpan di order di bawah.</p>
        </div>

        <div className="otp-card order-live" aria-live="polite">
          <div className="order-live__head">
            <b className="t-card" style={{ color: 'var(--ink)' }}>Order aktif</b>
            <span className={'tag ' + orderTag.cls} id="order-tag">{orderTag.label}</span>
          </div>
          <div className={'code-box' + (active ? '' : ' code-box--empty')} id="code-box">
            <div className="code-box__meta"><span>Kode OTP</span><span id="code-service">{codeService}</span></div>
            <span className="code-box__num" id="code-num">{active?.otp || '- - -'}</span>
            <button className="btn btn--secondary btn--sm" type="button" id="code-copy" onClick={onCopyCode} disabled={!active || !active.otp}>Salin kode</button>
          </div>
          <div className="otp-summary__row order-live__number">
            <span>Nomor</span><b id="order-number" className="mono">{active?.number || '-'}</b>
            <button className="btn btn--ghost btn--sm" type="button" id="number-copy" onClick={onCopyNumber} disabled={!active || !active.number}>Salin</button>
          </div>
          <div className="timer" aria-hidden="true"><i id="timer-bar" style={{ width: timerPct + '%' }}></i></div>
          <div className="otp-summary__row"><span>Sisa waktu</span><b id="timer-text">{timerText}</b></div>
          <div className="otp-actions">
            <button className="btn btn--secondary" type="button" id="resend-btn" onClick={onResend} disabled={!active || active.status !== 'pending'}>Minta kode ulang</button>
            <button className="btn btn--secondary" type="button" id="cancel-btn" onClick={onCancel} disabled={!active || active.status !== 'pending'}>Batalkan</button>
          </div>
          <p className="otp-note">Saldo kembali otomatis bila order batal atau kedaluwarsa tanpa OTP.</p>
        </div>
      </div>
    </section>
  );
}
