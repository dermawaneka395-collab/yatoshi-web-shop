'use client';
// View #situs: banner, musik, kontak, Google Analytics, paket Hostinger, dan nama Nokos Web 1/2/3.
// Dibaca dari GET /api/situs (publik) dan disimpan ke POST /api/admin/situs.
import { useEffect, useState } from 'react';
import { AUTH } from '../../lib/client-auth';
import { toast } from '../Toaster.jsx';
import { View } from './ui.jsx';

const KOSONG = {
  gaId: '', musikAktif: true, musikUrl: '', musikJudul: '',
  banner: { aktif: false, judul: '', teks: '' },
  kontak: { owner: '', channel: '', telegram: '', tiktok: '', instagram: '', wa: '' },
  favorit: 'whatsapp',
  hostinger: '[]',
  nokosWeb: [{ nama: '', deskripsi: '' }, { nama: '', deskripsi: '' }, { nama: '', deskripsi: '' }],
};

function dariSitus(s) {
  return {
    gaId: s.gaId || '',
    musikAktif: !!s.musikAktif,
    musikUrl: s.musikUrl || '',
    musikJudul: s.musikJudul || '',
    banner: { aktif: !!s.banner?.aktif, judul: s.banner?.judul || '', teks: s.banner?.teks || '' },
    kontak: { owner: s.kontak?.owner || '', channel: s.kontak?.channel || '', telegram: s.kontak?.telegram || '', tiktok: s.kontak?.tiktok || '', instagram: s.kontak?.instagram || '', wa: s.kontak?.wa || '' },
    favorit: (s.favorit || []).join(', '),
    hostinger: JSON.stringify(s.hostinger || [], null, 2),
    nokosWeb: (s.nokosWeb || KOSONG.nokosWeb).map((w) => ({ nama: w.nama || '', deskripsi: w.deskripsi || '' })),
  };
}

export default function Situs({ aktif }) {
  const [f, setF] = useState(KOSONG);
  const [sedangSimpan, setSedangSimpan] = useState(false);

  useEffect(() => {
    let batal = false;
    (async () => {
      const r = await AUTH.api('/api/situs');
      if (!batal && r.ok) setF(dariSitus(r.situs));
    })();
    return () => { batal = true; };
  }, []);

  const set = (path, val) => setF((p) => {
    const n = { ...p };
    if (path.includes('.')) {
      const [a, b] = path.split('.');
      n[a] = { ...p[a], [b]: val };
    } else n[path] = val;
    return n;
  });

  const simpan = async (e) => {
    e.preventDefault();
    let hostinger;
    try { hostinger = JSON.parse(f.hostinger || '[]'); } catch { toast('Daftar Hostinger harus format JSON yang benar.', 'error'); return; }
    if (!Array.isArray(hostinger)) { toast('Daftar Hostinger harus berbentuk array [ ... ].', 'error'); return; }
    setSedangSimpan(true);
    const r = await AUTH.api('/api/admin/situs', {
      method: 'POST',
      body: JSON.stringify({ ...f, hostinger, favorit: f.favorit.split(',').map((x) => x.trim()).filter(Boolean) }),
    });
    setSedangSimpan(false);
    if (!r.ok) { toast(r.error || 'Gagal menyimpan.', 'error'); return; }
    toast('Situs tersimpan.', 'success');
    setF(dariSitus(r.situs));
  };

  return (
    <View id="situs" active={aktif}>
      <div className="view-head">
        <div>
          <h1>Situs &amp; Analytics</h1>
          <p>Banner, musik, kontak, Google Analytics, paket Hostinger, dan nama Nokos Web.</p>
        </div>
      </div>
      <form className="card" onSubmit={simpan}>
        <h2>Google Analytics</h2>
        <label htmlFor="ga-id">ID pengukuran (G-XXXXXXX)</label>
        <input id="ga-id" value={f.gaId} onChange={(e) => set('gaId', e.target.value)} placeholder="G-XXXXXXXXXX" />

        <h2>Banner promo</h2>
        <label><input type="checkbox" checked={f.banner.aktif} onChange={(e) => set('banner', { ...f.banner, aktif: e.target.checked })} /> Tampilkan banner</label>
        <label htmlFor="banner-judul">Judul</label>
        <input id="banner-judul" value={f.banner.judul} onChange={(e) => set('banner', { ...f.banner, judul: e.target.value })} maxLength={80} />
        <label htmlFor="banner-teks">Teks di bawah banner</label>
        <textarea id="banner-teks" value={f.banner.teks} onChange={(e) => set('banner', { ...f.banner, teks: e.target.value })} maxLength={300} />

        <h2>Musik</h2>
        <label><input type="checkbox" checked={f.musikAktif} onChange={(e) => set('musikAktif', e.target.checked)} /> Izinkan musik (user tetap bisa on/off)</label>
        <label htmlFor="musik-url">Sumber musik (/assets/... atau https://...)</label>
        <input id="musik-url" value={f.musikUrl} onChange={(e) => set('musikUrl', e.target.value)} />

        <h2>Kontak &amp; info</h2>
        <label htmlFor="k-owner">Owner</label>
        <input id="k-owner" value={f.kontak.owner} onChange={(e) => set('kontak', { ...f.kontak, owner: e.target.value })} maxLength={60} />
        <label htmlFor="k-channel">Channel Telegram (@username)</label>
        <input id="k-channel" value={f.kontak.channel} onChange={(e) => set('kontak', { ...f.kontak, channel: e.target.value })} maxLength={60} />
        <label htmlFor="k-tg">Link Telegram (https://)</label>
        <input id="k-tg" value={f.kontak.telegram} onChange={(e) => set('kontak', { ...f.kontak, telegram: e.target.value })} />
        <label htmlFor="k-tt">Link TikTok (https://)</label>
        <input id="k-tt" value={f.kontak.tiktok} onChange={(e) => set('kontak', { ...f.kontak, tiktok: e.target.value })} />
        <label htmlFor="k-ig">Link Instagram (https://)</label>
        <input id="k-ig" value={f.kontak.instagram} onChange={(e) => set('kontak', { ...f.kontak, instagram: e.target.value })} />
        <label htmlFor="k-wa">Nomor WhatsApp (contoh 62812xxxx)</label>
        <input id="k-wa" value={f.kontak.wa} onChange={(e) => set('kontak', { ...f.kontak, wa: e.target.value })} maxLength={20} />

        <h2>Layanan favorit (menu Beli)</h2>
        <p className="muted">Layanan yang namanya mengandung kata ini tampil paling atas. Pisahkan dengan koma. Contoh: whatsapp, telegram</p>
        <input id="favorit" value={f.favorit} onChange={(e) => set('favorit', e.target.value)} />

        <h2>Nokos Web</h2>
        {f.nokosWeb.map((w, i) => (
          <div key={i}>
            <label htmlFor={'nw-n' + i}>Nama Nokos Web {i + 1}</label>
            <input id={'nw-n' + i} value={w.nama} onChange={(e) => set('nokosWeb', f.nokosWeb.map((x, j) => (j === i ? { ...x, nama: e.target.value } : x)))} maxLength={40} />
            <label htmlFor={'nw-d' + i}>Deskripsi</label>
            <input id={'nw-d' + i} value={w.deskripsi} onChange={(e) => set('nokosWeb', f.nokosWeb.map((x, j) => (j === i ? { ...x, deskripsi: e.target.value } : x)))} maxLength={200} />
          </div>
        ))}

        <h2>Paket Hostinger</h2>
        <p className="muted">Format JSON: [{'{'}"nama": "...", "harga": "...", "deskripsi": "...", "link": "https://..."{'}'}]</p>
        <textarea id="hostinger-json" rows={8} value={f.hostinger} onChange={(e) => set('hostinger', e.target.value)} />

        <button className="btn btn--primary" type="submit" disabled={sedangSimpan}>{sedangSimpan ? 'Menyimpan…' : 'Simpan situs'}</button>
      </form>
    </View>
  );
}
