'use client';
// Rail kiri: menu penuh di layar lebar, drawer di ponsel. Isi menu diberikan
// tiap halaman lewat children, jadi dashboard dan admin punya item sendiri.
import Link from 'next/link';
import { useEffect, useRef } from 'react';

export default function Rail({ open, onClose, label = 'Menu akun', children, foot }) {
  const navRef = useRef(null);
  useEffect(() => {
    document.body.classList.toggle('nav-open', open);
    return () => document.body.classList.remove('nav-open');
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      <nav
        ref={navRef}
        className={'app-rail' + (open ? ' is-open' : '')}
        aria-label={label}
        onClick={(e) => { if (e.target.closest('a') && window.matchMedia('(max-width: 919px)').matches) onClose(); }}
      >
        <div className="app-rail__head">
          <Link className="app-brand" href="/"><span className="mark" data-mark="ring" aria-hidden="true"></span>Yatoshi</Link>
          <button className="app-rail__close" type="button" aria-label="Tutup menu" onClick={onClose}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
          </button>
        </div>
        {children}
        {foot && <div className="app-rail__foot">{foot}</div>}
      </nav>
      <div className="app-rail__scrim" onClick={onClose}></div>
    </>
  );
}
