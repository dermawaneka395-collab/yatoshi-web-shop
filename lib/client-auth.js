'use client';
// Sesi akun website Yatoshi di sisi browser.
// Semua data datang dari API Next (/api/...) yang meneruskan ke webapi Yatoshi;
// token disimpan di localStorage supaya tetap masuk setelah halaman dimuat ulang.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const KEY = 'yatoshi.token';

export function readSession() {
  try { const v = localStorage.getItem(KEY); return v ? JSON.parse(v) : null; } catch { return null; }
}
export function writeSession(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* mode privat */ }
}
export function clearSession() {
  try { localStorage.removeItem(KEY); } catch { /* mode privat */ }
}
export function token() {
  const s = readSession();
  return s ? (s.token || null) : null;
}

export async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  const t = token();
  if (t) headers.Authorization = 'Bearer ' + t;
  const r = await fetch(path, { ...opts, headers });
  let j = {};
  try { j = await r.json(); } catch { j = { ok: false, error: 'Server tidak merespons.' }; }
  if (r.status === 401) { clearSession(); j = { ok: false, error: 'Sesi habis. Masuk lagi.' }; }
  return j;
}

export const AUTH = {
  api,
  token,
  session: readSession,

  async login(email, sandi) {
    const r = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, sandi }) });
    if (r.error) return null;
    writeSession({ token: r.token, uid: r.uid, nama: r.nama, role: r.role });
    return r;
  },

  async register(nama, email, sandi) {
    const r = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ nama, email, sandi }) });
    if (r.error) return { error: r.error };
    writeSession({ token: r.token, uid: r.uid, nama: r.nama, role: r.role });
    return { session: r };
  },

  async mulaiLoginTelegram() {
    const r = await api('/api/auth/telegram/minta', { method: 'POST', body: '{}' });
    if (r.error) return r;
    return { ok: true, token: r.token, link: r.link, bot: r.bot };
  },

  async verifikasiTelegram(tgToken, kode) {
    const r = await api('/api/auth/telegram/verifikasi', { method: 'POST', body: JSON.stringify({ token: tgToken, kode }) });
    if (r.error) return { error: r.error };
    writeSession({ token: r.token, uid: r.uid, nama: r.nama, role: r.role });
    return { session: r };
  },

  async mintaKodeTelepon(nomor, saluran) {
    const r = await api('/api/auth/telepon/minta', { method: 'POST', body: JSON.stringify({ nomor, saluran }) });
    if (r.error) return { error: r.error };
    return { ok: true, token: r.token, nomorTampil: r.nomorTampil, jeda: r.jeda || 60, saluran: r.saluran };
  },

  async verifikasiTelepon(telToken, kode) {
    const r = await api('/api/auth/telepon/verifikasi', { method: 'POST', body: JSON.stringify({ token: telToken, kode }) });
    if (r.error) return { error: r.error };
    writeSession({ token: r.token, uid: r.uid, nama: r.nama, role: r.role });
    return { session: r };
  },

  async logout() {
    try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); } catch { /* ignore */ }
    clearSession();
  },

  dashboard: () => api('/api/dashboard'),
  services: (server, negara) => api('/api/layanan?server=' + encodeURIComponent(server) + '&negara=' + encodeURIComponent(negara)),
  countries: (server) => api('/api/negara?server=' + encodeURIComponent(server)),
  config: () => api('/api/config'),
  order: (payload) => api('/api/order', { method: 'POST', body: JSON.stringify(payload) }),
  cekOrder: (id) => api('/api/order/cek', { method: 'POST', body: JSON.stringify({ id }) }),
  batalOrder: (id) => api('/api/order/batal', { method: 'POST', body: JSON.stringify({ id }) }),
  resendOrder: (id) => api('/api/order/resend', { method: 'POST', body: JSON.stringify({ id }) }),
  deposit: (nominal) => api('/api/deposit', { method: 'POST', body: JSON.stringify({ nominal }) }),
  cekDeposit: (id) => api('/api/deposit/cek', { method: 'POST', body: JSON.stringify({ id }) }),
  batalDeposit: (id) => api('/api/deposit/batal', { method: 'POST', body: JSON.stringify({ id }) }),
  berita: () => api('/api/berita'),
  iklan: () => api('/api/iklan'),

  async saldo() {
    const d = await api('/api/dashboard');
    return d.ok ? d.user.balance : 0;
  },
  async user() {
    const r = await api('/api/auth/me');
    return r.ok ? r.user : null;
  },
};

/// Sesi dari localStorage, dibaca setelah mount (supaya tidak beda dengan HTML server).
export function useSession() {
  const [session, setSession] = useState(null);
  useEffect(() => { setSession(readSession()); }, []);
  return session;
}

/// Penjaga halaman: redirect ke /masuk kalau belum login, atau ke halaman
/// sesuai peran kalau peran tidak cocok. Mengembalikan sesi (null = belum siap).
export function useGuard(role) {
  const router = useRouter();
  const [session, setSession] = useState(null);
  useEffect(() => {
    const s = readSession();
    if (!s) { router.replace(role === 'admin' ? '/admin/masuk' : '/masuk?next=' + encodeURIComponent(window.location.pathname)); return; }
    if (role && s.role !== role) { router.replace(s.role === 'admin' ? '/admin' : '/dashboard'); return; }
    setSession(s);
  }, [role, router]);
  return session;
}
