'use client';
// Top bar aplikasi: tombol menu (ponsel), judul halaman, notifikasi, saldo dan
// menu akun. Avatar membuka menu; keluar hanya dari item "Keluar".
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AUTH } from '../lib/client-auth';
import { rupiah } from '../lib/format';

export default function Topbar({ title, onMenu, session, balance = 0, notif = 0, right }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  // Foto default dari public/assets/pp.jpg. Foto yang di-upload user (session.avatar) dipakai bila ada.
  const fotoPP = session?.avatar || '/assets/pp.jpg';
  const nama = session?.nama || 'Akun saya';
  const peran = session?.role === 'admin' ? 'Admin' : 'Pelanggan';

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target) && e.target !== btnRef.current) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); }
    };
    document.addEventListener('click', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const onMenuKey = (e) => {
    const items = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') || []);
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1 + items.length) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  };

  const keluar = async () => {
    await AUTH.logout();
    router.push('/masuk');
  };

  return (
    <header className="app-top">
      <button className="app-top__menu" type="button" aria-label="Buka menu" aria-expanded="false" data-rail-open onClick={onMenu}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h11" /></svg>
      </button>
      <Link className="app-brand app-top__brand" href="/"><span className="mark" data-mark="ring" aria-hidden="true"></span>Yatoshi</Link>
      <span className="app-top__title">{title}</span>
      <div className="app-top__right">
        {right || (
          <>
            {notif > 0 && (
              <Link className="app-top__bell" href="/berita" aria-label={`Notifikasi: ${notif} berita baru`}>
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M8 2a4 4 0 0 1 4 4v3l1.2 2H2.8L4 9V6a4 4 0 0 1 4-4Z" /><path d="M6.5 13.5a1.6 1.6 0 0 0 3 0" /></svg>
                <span className="ui-badge">{notif}</span>
              </Link>
            )}
            <span data-top-user>
              <span className="app-balance">Saldo <b>{rupiah(balance)}</b></span>
              <button
                ref={btnRef}
                className="app-avatar"
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls="app-usermenu"
                aria-label="Menu akun"
                title="Menu akun"
                onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
                onKeyDown={(e) => { if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setOpen(true); } }}
              ><img className="app-avatar__img" src={fotoPP} alt="" /></button>
              {open && (
                <div ref={menuRef} className="app-usermenu" id="app-usermenu" role="menu" aria-label="Menu akun" onKeyDown={onMenuKey}>
                  <div className="app-usermenu__head">
                    <span className="app-usermenu__avatar" aria-hidden="true"><img src={fotoPP} alt="" /></span>
                    <span className="app-usermenu__id"><b>{nama}</b><small>{peran}</small></span>
                  </div>
                  <Link role="menuitem" href="/dashboard" onClick={() => setOpen(false)}>Dasbor</Link>
                  <Link role="menuitem" href="/dashboard#deposit" onClick={() => setOpen(false)}>Isi saldo</Link>
                  <Link role="menuitem" href="/dashboard#riwayat" onClick={() => setOpen(false)}>Riwayat order</Link>
                  {session?.role === 'admin' && <Link role="menuitem" href="/admin" onClick={() => setOpen(false)}>Panel admin</Link>}
                  <Link role="menuitem" href="/berita" onClick={() => setOpen(false)}>Berita &amp; promo</Link>
                  <div className="app-usermenu__sep" role="separator"></div>
                  <button role="menuitem" type="button" className="app-usermenu__out" onClick={keluar}>Keluar</button>
                </div>
              )}
            </span>
          </>
        )}
      </div>
    </header>
  );
}
