'use client';
// Tombol cepat di pojok atas: ganti mode siang/malam, dan terjemahkan halaman.
import { useEffect, useState } from 'react';

export default function AksiCepat() {
  const [tema, setTema] = useState('putih');
  useEffect(() => {
    const t = document.documentElement.getAttribute('data-tema');
    setTema(t === 'hitam' ? 'hitam' : 'putih');
  }, []);
  const ganti = () => {
    const baru = tema === 'hitam' ? 'putih' : 'hitam';
    setTema(baru);
    document.documentElement.setAttribute('data-tema', baru);
    try { localStorage.setItem('yt-tema', baru); } catch { /* mode privat */ }
  };
  const terjemah = () => {
    const url = 'https://translate.google.com/translate?sl=auto&tl=id&u=' + encodeURIComponent(window.location.href);
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  return (
    <div className="aksi-cepat">
      <button type="button" className="aksi-cepat__btn" onClick={ganti} aria-label="Ganti mode siang atau malam">
        {tema === 'hitam' ? '☀️' : '🌙'}
      </button>
      <button type="button" className="aksi-cepat__btn" onClick={terjemah} aria-label="Terjemahkan halaman">
        🌐
      </button>
    </div>
  );
}
