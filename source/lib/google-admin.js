// Login admin dengan Google (OAuth 2.0 / OpenID Connect). Tidak ada dependensi tambahan.
// Hanya email yang ada di ADMIN_EMAILS yang bisa masuk sebagai admin.
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

// hostHint: domain tempat user membuka halaman (mis. yatoshi-jasaotp-shop.web.id).
// Dipakai hanya kalau APP_URL belum diisi, supaya tidak jatuh ke localhost.
export function konfigGoogle(hostHint = '') {
  let app = (process.env.APP_URL || '').replace(/\/$/, '');
  if (!app) {
    const h = String(hostHint || '').split(',')[0].trim().replace(/[^a-zA-Z0-9.:-]/g, '');
    app = h ? `https://${h}` : 'http://localhost:8080';
  }
  return {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || `${app}/api/auth/google/callback`,
    appUrl: app,
  };
}

// Daftar admin diambil dari dua sumber, dan keduanya digabung:
// 1. File admin-emails.txt di folder utama proyek (satu email per baris, baris # diabaikan).
// 2. Environment variable ADMIN_EMAILS (dipisah koma), kalau masih dipakai.
import fs from 'fs';
import path from 'path';

function daftarAdmin() {
  const dariEnv = (process.env.ADMIN_EMAILS || '').split(',');
  let dariFile = [];
  try {
    const isi = fs.readFileSync(path.join(process.cwd(), 'admin-emails.txt'), 'utf8');
    dariFile = isi.split(/\r?\n/).filter((b) => b.trim() && !b.trim().startsWith('#'));
  } catch { /* file tidak ada: cukup pakai env */ }
  return [...dariEnv, ...dariFile].map((e) => e.trim().toLowerCase()).filter(Boolean);
}

export function emailAdminDiizinkan(email) {
  return daftarAdmin().includes(String(email || '').trim().toLowerCase());
}

export function urlLoginGoogle(state, hostHint = '') {
  const k = konfigGoogle(hostHint);
  const q = new URLSearchParams({
    client_id: k.clientId,
    redirect_uri: k.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return `${AUTH_URL}?${q}`;
}

// Menukar kode dari Google dengan id_token. Token diambil langsung dari server Google lewat HTTPS,
// lalu klaim (iss, aud, exp, email_verified) diperiksa. Mengembalikan { email, nama }.
export async function profilDariKodeGoogle(code, hostHint = '') {
  const k = konfigGoogle(hostHint);
  if (!k.clientId || !k.clientSecret) throw new Error('Login Google belum dikonfigurasi.');
  const r = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: k.clientId, client_secret: k.clientSecret,
      redirect_uri: k.redirectUri, grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || !j.id_token) {
    // Alasan dari Google dicatat (tanpa secret) supaya penyebabnya terlihat di log.
    console.error('[google-admin] token ditolak:', r.status, j && j.error, j && j.error_description);
    throw new Error('Verifikasi Google gagal.');
  }
  const bagian = String(j.id_token).split('.');
  if (bagian.length !== 3) throw new Error('Verifikasi Google gagal.');
  const klaim = JSON.parse(Buffer.from(bagian[1], 'base64url').toString('utf8'));
  const iss = klaim.iss;
  if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') throw new Error('Verifikasi Google gagal.');
  if (klaim.aud !== k.clientId) throw new Error('Verifikasi Google gagal.');
  if (!klaim.exp || klaim.exp * 1000 < Date.now()) throw new Error('Verifikasi Google gagal.');
  if (klaim.email_verified !== true) throw new Error('Email Google belum diverifikasi.');
  const foto = String(klaim.picture || '');
  return { email: String(klaim.email || '').toLowerCase(), nama: String(klaim.name || '').trim().slice(0, 40), foto: /^https:\/\//.test(foto) ? foto.slice(0, 300) : '' };
}
