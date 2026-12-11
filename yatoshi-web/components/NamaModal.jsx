'use client';
// Muncul sekali untuk akun yang belum memasang nama. Nama dipakai untuk sapaan di dashboard.
import { useState } from 'react';
import { AUTH } from '../lib/client-auth';
import { useAkun } from '../lib/situs';

export default function NamaModal() {
  const [user, setUser] = useAkun();
  const [nama, setNama] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (!user || user.profilLengkap) return null;

  const simpan = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    const r = await AUTH.api('/api/profil', { method: 'POST', body: JSON.stringify({ nama }) });
    setBusy(false);
    if (!r.ok) { setErr(r.error || 'Gagal menyimpan nama.'); return; }
    setUser({ ...user, name: r.nama, profilLengkap: true });
  };

  return (
    <div className="nama-modal" role="dialog" aria-modal="true" aria-labelledby="nama-judul">
      <form className="nama-modal__kartu" onSubmit={simpan}>
        <h2 id="nama-judul">Pasang nama kamu</h2>
        <p>Nama ini dipakai untuk sapaan di dashboard. Bisa diubah lagi di menu Profil.</p>
        <label htmlFor="nama-input">Nama</label>
        <input id="nama-input" value={nama} onChange={(e) => setNama(e.target.value)} maxLength={40} autoFocus required />
        {err ? <p className="nama-modal__err" role="alert">{err}</p> : null}
        <button className="btn btn--primary" type="submit" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
      </form>
    </div>
  );
}
