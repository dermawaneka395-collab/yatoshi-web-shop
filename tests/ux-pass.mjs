// ux-pass.mjs - berperan sebagai pengguna sungguhan: buka halaman, klik, dan
// simpan tangkapan layar untuk ditinjau secara visual (desktop + ponsel).
//   UX_URL=http://127.0.0.1:8080 node tests/ux-pass.mjs
import fs from 'node:fs';
import { chrome } from '../prototype-internal/cdp.mjs';

const BASE = process.env.UX_URL || 'http://127.0.0.1:8080';
const OUT = '/root/webstore/tests/shots/ux';
fs.mkdirSync(OUT, { recursive: true });

const b = await chrome('ux-pass');
const tunggu = async (sid, expr, timeout = 20000) => {
  const mulai = Date.now();
  while (Date.now() - mulai < timeout) {
    if (await b.ev(sid, expr)) return true;
    await b.sleep(250);
  }
  return false;
};
const isi = (id, v) =>
  `(()=>{const el=document.getElementById(${JSON.stringify(id)});const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,${JSON.stringify(v)});el.dispatchEvent(new Event('input',{bubbles:true}));})();`;

const catat = [];
const snap = async (sid, nama, penuh = false) => {
  const f = `${OUT}/${nama}.png`;
  await b.shot(sid, f, penuh);
  const info = await b.ev(sid, `({judul:document.title, url:location.pathname, lebar:document.documentElement.scrollWidth, tinggi:document.documentElement.scrollHeight})`);
  catat.push({ nama, ...info });
  console.log(nama.padEnd(26), JSON.stringify(info));
};

const masuk = async (sid, email, sandi) => {
  await b.ev(sid, isi('m-email', email) + isi('m-sandi', sandi) + `document.querySelector('#form-masuk button[type=submit]').click();`);
  await tunggu(sid, `location.pathname === '/dashboard'`);
  await b.sleep(1200);
};

// ---------- desktop: pengunjung ----------
let p = await b.open(BASE + '/', 1440, 900);
await tunggu(p.sessionId, `document.body && document.body.innerText.length > 200`);
await b.sleep(800);
await snap(p.sessionId, '01-beranda-desktop', true);

await b.ev(p.sessionId, `location.href='${BASE}/masuk'`);
await tunggu(p.sessionId, `!!document.getElementById('form-masuk')`);
await b.sleep(800);
await snap(p.sessionId, '02-masuk-desktop');

// ---------- desktop: pelanggan ----------
await masuk(p.sessionId, 'pelanggan@yatoshi.example', 'demo123');
await snap(p.sessionId, '03-dasbor-desktop', true);

// menu akun di topbar
await b.ev(p.sessionId, `document.querySelector('.app-topbar .app-avatar, .app-avatar')?.click()`);
await b.sleep(400);
await snap(p.sessionId, '04-menu-akun');
await b.ev(p.sessionId, `document.body.click()`);
await b.sleep(300);

// pilih layanan (kartu beli)
await b.ev(p.sessionId, `document.querySelector('#service-chips button')?.click()`);
await b.sleep(400);
await b.ev(p.sessionId, `document.getElementById('beli')?.scrollIntoView({block:'center'})`);
await b.sleep(600);
await snap(p.sessionId, '05-beli-nomor');

// deposit
await b.ev(p.sessionId, `document.getElementById('deposit')?.scrollIntoView({block:'start'})`);
await b.sleep(600);
await b.ev(p.sessionId, `document.querySelector('#deposit-chips button')?.click()`);
await b.sleep(500);
await snap(p.sessionId, '06-deposit');

// ---------- berita ----------
await b.ev(p.sessionId, `location.href='${BASE}/berita'`);
await b.sleep(1500);
await snap(p.sessionId, '08-berita-desktop', true);

// ---------- admin ----------
await b.ev(p.sessionId, `localStorage.clear(); location.href='${BASE}/masuk'`);
await tunggu(p.sessionId, `!!document.getElementById('form-masuk')`);
await b.sleep(500);
await masuk(p.sessionId, 'admin@yatoshi.example', 'admin123');
await b.ev(p.sessionId, `location.href='${BASE}/admin'`);
await tunggu(p.sessionId, `document.body.innerText.includes('Panel') || document.body.innerText.includes('Pengguna')`);
await b.sleep(1500);
await snap(p.sessionId, '09-admin-desktop', true);

// ---------- ponsel ----------
const m = await b.open(BASE + '/', 390, 844);
await tunggu(m.sessionId, `document.body && document.body.innerText.length > 200`);
await b.sleep(800);
await snap(m.sessionId, '10-beranda-ponsel', true);

await b.ev(m.sessionId, `location.href='${BASE}/masuk'`);
await tunggu(m.sessionId, `!!document.getElementById('form-masuk')`);
await b.sleep(600);
await snap(m.sessionId, '11-masuk-ponsel');

await masuk(m.sessionId, 'pelanggan@yatoshi.example', 'demo123');
await snap(m.sessionId, '12-dasbor-ponsel', true);

// rail drawer di ponsel
await b.ev(m.sessionId, `document.querySelector('[data-rail-open]')?.click()`);
await b.sleep(500);
await snap(m.sessionId, '13-rail-ponsel');
await b.ev(m.sessionId, `document.querySelector('.app-rail__overlay, .app-overlay')?.click()`);
await b.sleep(300);

console.log('ERROR KONSOL:', b.errors.length ? b.errors : 'bersih');
b.close();
