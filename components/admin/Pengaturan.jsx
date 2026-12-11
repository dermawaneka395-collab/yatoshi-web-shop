'use client';
// View #pengaturan: setelan toko (nama, channel, markup, batas & nominal deposit).
// Nilai dibaca dari /api/admin/setting (cadangan: /api/config) dan disimpan ke
// /api/admin/setting. Nomor WhatsApp belum punya kolom di server, jadi hanya
// disimpan di browser seperti di prototype.
import { useEffect, useState } from 'react';
import { AUTH } from '../../lib/client-auth';
import { toast } from '../Toaster.jsx';
import { View } from './ui.jsx';

const KOSONG = { toko: '', channel: '', markup: '', wa: '', min: '', max: '', pilihan: '' };
const MASK = '•••••••• ••••  (hanya di server)';

function dariSetelan(s) {
  return {
    toko: s.toko == null ? '' : String(s.toko),
    channel: s.channel == null ? '' : String(s.channel),
    markup: String(s.markup == null ? '' : s.markup),
    wa: '',
    min: String(s.deposit && s.deposit.min != null ? s.deposit.min : ''),
    max: String(s.deposit && s.deposit.max != null ? s.deposit.max : ''),
    pilihan: ((s.deposit && s.deposit.pilihan) || []).join(', '),
  };
}

export default function Pengaturan({ aktif }) {
  const [nilai, setNilai] = useState(KOSONG);
  const [awal, setAwal] = useState(KOSONG);
  const [status, setStatus] = useState('');

  // Isi nilai bawaan dari server, lalu salinan nomor WhatsApp dari browser.
  useEffect(() => {
    let batal = false;
    (async () => {
      let v = KOSONG;
      const r = await AUTH.api('/api/admin/setting');
      if (batal) return;
      if (r.ok && r.setelan) {
        v = dariSetelan(r.setelan);
      } else {
        const cfg = await AUTH.config();
        if (batal) return;
        if (cfg.ok) {
          v = {
            ...v,
            markup: String(cfg.markup == null ? '' : cfg.markup),
            min: String(cfg.deposit && cfg.deposit.min != null ? cfg.deposit.min : ''),
            max: String(cfg.deposit && cfg.deposit.max != null ? cfg.deposit.max : ''),
            pilihan: ((cfg.deposit && cfg.deposit.pilihan) || []).join(', '),
          };
        }
      }
      try {
        const saved = JSON.parse(localStorage.getItem('yatoshi.settings') || '{}');
        if (saved.wa) v = { ...v, wa: saved.wa };
      } catch (e) { /* mode privat */ }
      setNilai(v);
      setAwal(v);
    })();
    return () => { batal = true; };
  }, []);

  const ubah = (nama) => (e) => setNilai((v) => ({ ...v, [nama]: e.target.value }));

  const simpan = async (e) => {
    e.preventDefault();
    const r = await AUTH.api('/api/admin/setting', { method: 'POST', body: JSON.stringify(nilai) });
    if (!r.ok) {
      setStatus(r.error || 'Gagal menyimpan pengaturan.');
      toast(r.error || 'Gagal menyimpan pengaturan.');
      return;
    }
    // Tampilkan nilai yang benar-benar tersimpan di server (sudah dinormalisasi).
    const s = r.setelan;
    const baru = {
      ...nilai,
      markup: String(s.markup),
      min: String(s.deposit.min),
      max: String(s.deposit.max),
      pilihan: s.deposit.pilihan.join(', '),
    };
    setNilai(baru);
    setAwal(baru);
    try { localStorage.setItem('yatoshi.settings', JSON.stringify(nilai)); } catch (err) { /* mode privat */ }
    setStatus('Tersimpan di server. Bot Telegram dan website langsung memakai nilai baru.');
    toast('Pengaturan tersimpan.');
  };

  const kembali = (e) => {
    e.preventDefault();
    setNilai(awal);
    setStatus('');
  };

  return (
    <View id="pengaturan" active={aktif}>
      <div className="page-head">
        <div>
          <h1>Pengaturan</h1>
          <p>Yang bisa diubah pemilik toko. Kunci rahasia disamarkan dan tidak disimpan di halaman.</p>
        </div>
      </div>

      <div className="otp-grid">
        <form className="otp-card form" id="form-setting" noValidate onSubmit={simpan} onReset={kembali}>
          <div className="field field--full">
            <label htmlFor="s-toko">Nama toko</label>
            <input id="s-toko" name="toko" type="text" value={nilai.toko} onChange={ubah('toko')} />
          </div>
          <div className="field field--full">
            <label htmlFor="s-channel">Channel Telegram</label>
            <input id="s-channel" name="channel" type="text" value={nilai.channel} onChange={ubah('channel')} />
          </div>
          <div className="field">
            <label htmlFor="s-markup">Untung per nomor (Rp)</label>
            <input id="s-markup" name="markup" type="text" inputMode="numeric" value={nilai.markup} onChange={ubah('markup')} />
          </div>
          <div className="field">
            <label htmlFor="s-wa">Nomor WhatsApp admin</label>
            <input id="s-wa" name="wa" type="text" inputMode="tel" placeholder="Belum diisi" value={nilai.wa} onChange={ubah('wa')} />
          </div>
          <div className="field">
            <label htmlFor="s-min">Deposit minimum (Rp)</label>
            <input id="s-min" name="min" type="text" inputMode="numeric" value={nilai.min} onChange={ubah('min')} />
          </div>
          <div className="field">
            <label htmlFor="s-max">Deposit maksimum (Rp)</label>
            <input id="s-max" name="max" type="text" inputMode="numeric" value={nilai.max} onChange={ubah('max')} />
          </div>
          <div className="field field--full">
            <label htmlFor="s-pilihan">Nominal cepat (pisahkan dengan koma)</label>
            <input id="s-pilihan" name="pilihan" type="text" inputMode="numeric" placeholder="25000, 50000, 100000, 250000, 500000, 1000000" value={nilai.pilihan} onChange={ubah('pilihan')} />
            <p className="hint">Maksimal 12 nominal. Semua harus antara minimum &amp; maksimum. Batas atas penyedia QRIS Rp 9.500.000.</p>
          </div>
          <div className="field field--full">
            <label htmlFor="s-token">Token bot Telegram</label>
            <input id="s-token" name="token" type="text" value={MASK} readOnly />
          </div>
          <div className="field field--full">
            <label htmlFor="s-apikey">API key layanan OTP</label>
            <input id="s-apikey" name="apikey" type="text" value={MASK} readOnly />
          </div>
          <div className="btn-row">
            <button className="btn btn--primary" type="submit">Simpan pengaturan</button>
            <button className="btn btn--secondary" type="reset">Kembali</button>
          </div>
          <p className="form__status" role="status" id="setting-status">{status}</p>
        </form>

        <div className="otp-card">
          <p className="otp-step__label">Server yang aktif</p>
          <div className="chips" id="server-toggles">
            <span className="hint">Status server diatur dari setting.js di server. Di sini tampil(read-only).</span>
          </div>
          <p className="otp-note">Server nonaktif tidak muncul di halaman beli. Di prototipe ini pilihan disimpan di browser.</p>
          <p className="otp-step__label" style={{ marginTop: 'var(--s-3)' }}>Akses admin</p>
          <p className="hint">Masuk lewat akun Telegram pemilik bot untuk membuka panel admin.</p>
        </div>
      </div>
    </View>
  );
}
