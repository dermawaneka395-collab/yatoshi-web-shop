'use client';
// Pemutar musik latar. Admin menentukan sumber & boleh/tidaknya; user memilih on/off sendiri.
// Pilihan user disimpan di browser. Musik tidak diputar otomatis karena browser memblokirnya.
import { useEffect, useRef, useState } from 'react';
import { useSitus } from '../lib/situs';

const KUNCI = 'yt-musik';

export default function Musik() {
  const s = useSitus();
  const [on, setOn] = useState(false);
  const audio = useRef(null);

  useEffect(() => {
    const baca = () => { try { setOn(localStorage.getItem(KUNCI) === 'on'); } catch { setOn(false); } };
    baca();
    window.addEventListener('yt-musik-ubah', baca);
    return () => window.removeEventListener('yt-musik-ubah', baca);
  }, []);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    if (on) a.play().catch(() => {});
    else a.pause();
  }, [on, s]);

  if (!s || !s.musikAktif) return null;

  const ubah = () => {
    const baru = !on;
    try { localStorage.setItem(KUNCI, baru ? 'on' : 'off'); } catch { /* mode privat */ }
    setOn(baru);
    window.dispatchEvent(new Event('yt-musik-ubah'));
  };

  return (
    <div className="musik-kontrol">
      <audio ref={audio} src={s.musikUrl} loop preload="none" />
      <button type="button" className="btn btn--secondary btn--sm" onClick={ubah} aria-pressed={on}>
        {on ? '🔊 Musik on' : '🔈 Musik off'}
      </button>
    </div>
  );
}
