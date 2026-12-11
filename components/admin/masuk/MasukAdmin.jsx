'use client';
// Halaman login admin: email + sandi khusus, atau Google (hanya Gmail yang ada di ADMIN_EMAILS).
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AUTH, readSession, writeSession } from '../../../lib/client-auth';

const PESAN_GAGAL = {
  'bukan-admin': 'Akun Google ini tidak terdaftar sebagai admin.',
  'verifikasi': 'Verifikasi Google gagal. Coba lagi.',
  'state': 'Sesi login kedaluwarsa. Coba lagi.',
  'belum-dikonfigurasi': 'Login Google belum dikonfigurasi di server.',
};

export default function MasukAdmin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [sandi, setSandi] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (readSession()?.role === 'admin') { router.replace('/admin'); return; }
    const hash = window.location.hash;
    const gagal = hash.match(/admin-gagal=([a-z-]+)/);
    if (gagal) setErr(PESAN_GAGAL[gagal[1]] || 'Login gagal.');
    const kode = hash.match(/admin-kode=([A-Za-z0-9_-]+)/);
    if (kode) {
      history.replaceState(null, '', window.location.pathname); // kode jangan tertinggal di riwayat
      (async () => {
        const r = await AUTH.api('/api/auth/admin/tukar', { method: 'POST', body: JSON.stringify({ kode: kode[1] }) });
        if (!r.ok) { setErr(r.error || 'Kode tidak valid.'); return; }
        writeSession({ token: r.token, uid: r.uid, nama: r.nama, role: r.role });
        router.replace('/admin');
      })();
    }
  }, [router]);

  const masukSandi = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    const r = await AUTH.api('/api/auth/admin', { method: 'POST', body: JSON.stringify({ id: email, sandi }) });
    setBusy(false);
    if (!r.ok) { setErr(r.error || 'Gagal masuk.'); return; }
    writeSession({ token: r.token, uid: r.uid, nama: r.nama, role: r.role });
    router.replace('/admin');
  };

  return (
    <div className="auth">
      <main className="auth__main" id="main">
        <div className="auth__card">
          <h1>Masuk admin</h1>
          <p className="muted">Khusus pengelola Yatoshi shop id.</p>

          <a className="btn btn--secondary" href="/api/auth/google">Masuk dengan Google</a>

          <p className="muted">atau</p>

          <form onSubmit={masukSandi} className="profil-form">
            <label htmlFor="admin-email">ID admin</label>
            <input id="admin-email" type="text" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <label htmlFor="admin-sandi">Sandi admin</label>
            <input id="admin-sandi" type="password" autoComplete="current-password" value={sandi} onChange={(e) => setSandi(e.target.value)} required />
            <button className="btn btn--primary" type="submit" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
          </form>

          {err ? <p role="alert" className="nama-modal__err">{err}</p> : null}
        </div>
      </main>
    </div>
  );
}
