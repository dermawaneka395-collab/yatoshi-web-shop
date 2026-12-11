'use client';
// Data situs (banner, musik, kontak, GA, Hostinger, Nokos Web) dan akun pengguna.
// Diambil sekali per halaman, lalu di-cache supaya komponen tidak memukul API berulang.
import { useEffect, useState } from 'react';
import { AUTH } from './client-auth';

let situsPromise = null;
export function ambilSitus() {
  if (!situsPromise) {
    situsPromise = fetch('/api/situs')
      .then((r) => r.json())
      .then((j) => (j.ok ? j.situs : null))
      .catch(() => { situsPromise = null; return null; });
  }
  return situsPromise;
}

export function useSitus() {
  const [s, setS] = useState(null);
  useEffect(() => {
    let batal = false;
    ambilSitus().then((v) => { if (!batal) setS(v); });
    return () => { batal = true; };
  }, []);
  return s;
}

// [user, setUser]: user berisi name dan profilLengkap dari /api/auth/me.
export function useAkun() {
  const [user, setUser] = useState(null);
  useEffect(() => {
    let batal = false;
    if (AUTH.token()) {
      AUTH.api('/api/auth/me').then((r) => { if (!batal && r.ok) setUser(r.user); });
    }
    return () => { batal = true; };
  }, []);
  return [user, setUser];
}

// Link dari data admin hanya dipakai bila diawali https:// (lapisan kedua setelah server).
export const linkAman = (u) => (typeof u === 'string' && u.startsWith('https://') ? u : '');
