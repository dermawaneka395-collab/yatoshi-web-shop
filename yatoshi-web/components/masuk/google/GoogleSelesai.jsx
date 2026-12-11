'use client';
// Penerima hasil login Google. Menukar kode satu kali menjadi sesi, lalu mengarahkan sesuai peran:
// admin ke /admin, user ke /dashboard.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AUTH, writeSession } from '../../../lib/client-auth';

const PESAN = {
  verifikasi: 'Verifikasi Google gagal. Coba lagi.',
  state: 'Sesi login kedaluwarsa. Coba lagi.',
  'belum-dikonfigurasi': 'Login Google belum dikonfigurasi di server.',
};

export default function GoogleSelesai() {
  const router = useRouter();
  const [err, setErr] = useState('');

  useEffect(() => {
    const hash = window.location.hash;
    const gagal = hash.match(/gagal=([a-z-]+)/);
    if (gagal) { setErr(PESAN[gagal[1]] || 'Login gagal.'); return; }
    const kode = hash.match(/kode=([A-Za-z0-9_-]+)/);
    if (!kode) { setErr('Tidak ada hasil login. Coba masuk lagi.'); return; }
    history.replaceState(null, '', window.location.pathname); // kode tidak boleh tertinggal di riwayat
    (async () => {
      const r = await AUTH.api('/api/auth/admin/tukar', { method: 'POST', body: JSON.stringify({ kode: kode[1] }) });
      if (!r.ok) { setErr(r.error || 'Kode tidak valid. Coba masuk lagi.'); return; }
      writeSession({ token: r.token, uid: r.uid, nama: r.nama, role: r.role });
      router.replace(r.role === 'admin' ? '/admin' : '/dashboard');
    })();
  }, [router]);

  return (
    <div className="auth">
      <main className="auth__main" id="main">
        <div className="auth__card">
          {err ? (
            <>
              <p role="alert" className="nama-modal__err">{err}</p>
              <a className="btn btn--secondary" href="/masuk">Kembali ke halaman masuk</a>
            </>
          ) : <p>Memproses login Google…</p>}
        </div>
      </main>
    </div>
  );
}
