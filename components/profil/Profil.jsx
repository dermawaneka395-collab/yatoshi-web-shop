'use client';
// Profil: ubah nama, pilih tema (otomatis / hitam / putih), musik on/off, dan keluar.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '../AppShell.jsx';
import RailMenu from '../RailMenu.jsx';
import { AUTH, useGuard, clearSession } from '../../lib/client-auth';
import { useAkun } from '../../lib/situs';

const TEMA_KUNCI = 'yt-tema';
const PILIHAN_TEMA = [
  { id: '', label: 'Otomatis (default)' },
  { id: 'hitam', label: 'Hitam' },
  { id: 'putih', label: 'Putih' },
];

function terapkanTema(id) {
  if (id) document.documentElement.setAttribute('data-tema', id);
  else document.documentElement.removeAttribute('data-tema');
}

export default function Profil() {
  const session = useGuard();
  const router = useRouter();
  const [user, setUser] = useAkun();
  const [nama, setNama] = useState('');
  const [pesan, setPesan] = useState('');
  const [tema, setTema] = useState(() => {
    try { return localStorage.getItem(TEMA_KUNCI) || ''; } catch { return ''; }
  });
  const [musik, setMusik] = useState(() => {
    try { return localStorage.getItem('yt-musik') === 'on'; } catch { return false; }
  });

  const simpanNama = async (e) => {
    e.preventDefault();
    setPesan('');
    const r = await AUTH.api('/api/profil', { method: 'POST', body: JSON.stringify({ nama }) });
    if (!r.ok) { setPesan(r.error || 'Gagal menyimpan.'); return; }
    setUser({ ...user, name: r.nama, profilLengkap: true });
    setNama('');
    setPesan('Nama tersimpan.');
  };

  const pilihTema = (id) => {
    setTema(id);
    try { if (id) localStorage.setItem(TEMA_KUNCI, id); else localStorage.removeItem(TEMA_KUNCI); } catch { /* mode privat */ }
    terapkanTema(id);
  };

  const ubahMusik = (on) => {
    setMusik(on);
    try { localStorage.setItem('yt-musik', on ? 'on' : 'off'); } catch { /* mode privat */ }
    window.dispatchEvent(new Event('yt-musik-ubah'));
  };

  const fotoPilih = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { setPesan('Foto harus PNG, JPG, atau WEBP.'); return; }
    const baca = new FileReader();
    baca.onload = async () => {
      const r = await AUTH.api('/api/profil/foto', { method: 'POST', body: JSON.stringify({ dataUrl: baca.result }) });
      if (!r.ok) { setPesan(r.error || 'Foto gagal disimpan.'); return; }
      setUser({ ...user, avatar: r.avatar });
      setPesan('Foto profil tersimpan.');
    };
    baca.readAsDataURL(file);
  };

  const hapusFoto = async () => {
    const r = await AUTH.api('/api/profil/foto', { method: 'POST', body: JSON.stringify({ hapus: true }) });
    if (r.ok) setUser({ ...user, avatar: '' });
  };

  const keluar = async () => {
    await AUTH.api('/api/auth/logout', { method: 'POST' });
    clearSession();
    router.replace('/');
  };

  return (
    <AppShell title="Profil" railLabel="Menu profil" rail={<RailMenu />} session={session} pengguna>
      <section className="layanan-kartu">
        <h1>Profil</h1>
        <div className="profil-foto">
          <div className="profil-foto__gambar">
            <img src={(user && user.avatar) || '/assets/pp.jpg'} alt="Foto profil" />
          </div>
          <div className="profil-foto__aksi">
            <label className="btn btn--secondary btn--sm">Ganti foto<input type="file" accept="image/png,image/jpeg,image/webp" onChange={fotoPilih} hidden /></label>
            {user && user.avatar ? <button className="btn btn--secondary btn--sm" type="button" onClick={hapusFoto}>Hapus foto</button> : null}
          </div>
        </div>
        <p>Nama sekarang: <strong>{user ? user.name : '…'}</strong></p>
        <form onSubmit={simpanNama} className="profil-form">
          <label htmlFor="profil-nama">Ubah nama</label>
          <input id="profil-nama" value={nama} onChange={(e) => setNama(e.target.value)} maxLength={40} placeholder="Nama baru" />
          <button className="btn btn--primary btn--sm" type="submit">Simpan nama</button>
        </form>
        {pesan ? <p className="muted" role="status">{pesan}</p> : null}
      </section>

      <section className="layanan-kartu">
        <h2>Tema</h2>
        <div className="tema-pilih" role="radiogroup" aria-label="Tema">
          {PILIHAN_TEMA.map((t) => (
            <button key={t.label} type="button" role="radio" aria-checked={tema === t.id}
              className={'btn btn--sm ' + (tema === t.id ? 'btn--primary' : 'btn--secondary')}
              onClick={() => pilihTema(t.id)}>{t.label}</button>
          ))}
        </div>
      </section>

      <section className="layanan-kartu">
        <h2>Musik</h2>
        <p className="muted">Musik latar hanya diputar bila admin mengaktifkannya.</p>
        <div className="tema-pilih">
          <button type="button" className={'btn btn--sm ' + (musik ? 'btn--primary' : 'btn--secondary')} onClick={() => ubahMusik(true)}>On</button>
          <button type="button" className={'btn btn--sm ' + (!musik ? 'btn--primary' : 'btn--secondary')} onClick={() => ubahMusik(false)}>Off</button>
        </div>
      </section>

      <section className="layanan-kartu">
        <button className="btn btn--secondary" type="button" onClick={keluar}>Keluar dari akun</button>
      </section>
    </AppShell>
  );
}
