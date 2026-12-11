'use client';
// Notifikasi ringkas (pengganti APP.toast di prototipe).
import { useEffect, useState } from 'react';

let tampil = null;

export function toast(pesan) {
  if (tampil) tampil(String(pesan));
}

export default function Toaster() {
  const [pesan, setPesan] = useState('');
  const [on, setOn] = useState(false);
  useEffect(() => {
    let timer;
    tampil = (m) => {
      setPesan(m);
      setOn(true);
      clearTimeout(timer);
      timer = setTimeout(() => setOn(false), 2600);
    };
    return () => { tampil = null; clearTimeout(timer); };
  }, []);
  return <div className={'toast' + (on ? ' is-on' : '')} role="status" aria-live="polite">{pesan}</div>;
}
