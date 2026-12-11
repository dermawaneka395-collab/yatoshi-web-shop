// ux-sections.mjs - tangkapan layar per bagian (viewport 1440x900 / 390x844)
// supaya bisa ditinjau secara visual tanpa diperkecil.
//   UX_URL=http://127.0.0.1:8080 node tests/ux-sections.mjs
import fs from 'node:fs';
import { chrome } from '../prototype-internal/cdp.mjs';

const BASE = process.env.UX_URL || 'http://127.0.0.1:8080';
const OUT = '/root/webstore/tests/shots/ux';
fs.mkdirSync(OUT, { recursive: true });

const b = await chrome('ux-sections');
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
const masuk = async (sid, email, sandi) => {
  await b.ev(sid, isi('m-email', email) + isi('m-sandi', sandi) + `document.querySelector('#form-masuk button[type=submit]').click();`);
  await tunggu(sid, `location.pathname === '/dashboard'`);
  await b.sleep(1500);
};
const shot = async (sid, nama) => {
  await b.shot(sid, `${OUT}/${nama}.png`, false);
  console.log('  ▸', nama);
};
const ke = async (sid, sel) => {
  await b.ev(sid, `document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({block:'start'})`);
  await b.sleep(700);
};

// ---------- desktop ----------
const p = await b.open(BASE + '/', 1440, 900);
await tunggu(p.sessionId, `document.body && document.body.innerText.length > 200`);
await b.sleep(1200);
await shot(p.sessionId, 'd01-beranda-hero');
await ke(p.sessionId, 'section:nth-of-type(2)');
await shot(p.sessionId, 'd02-beranda-bagian2');
await ke(p.sessionId, 'footer');
await shot(p.sessionId, 'd03-beranda-footer');

await b.ev(p.sessionId, `location.href='${BASE}/masuk'`);
await tunggu(p.sessionId, `!!document.getElementById('form-masuk')`);
await b.sleep(800);
await shot(p.sessionId, 'd04-masuk');

await masuk(p.sessionId, 'pelanggan@yatoshi.example', 'demo123');
await ke(p.sessionId, '#ringkasan');
await shot(p.sessionId, 'd05-dasbor-ringkasan');
await ke(p.sessionId, '#beli');
await shot(p.sessionId, 'd06-dasbor-beli');
await ke(p.sessionId, '#deposit');
await shot(p.sessionId, 'd07-dasbor-deposit');
await ke(p.sessionId, '#riwayat');
await shot(p.sessionId, 'd08-dasbor-riwayat');
await ke(p.sessionId, '#berita');
await shot(p.sessionId, 'd09-dasbor-berita');

await b.ev(p.sessionId, `location.href='${BASE}/berita'`);
await b.sleep(1800);
await shot(p.sessionId, 'd12-berita');

await b.ev(p.sessionId, `localStorage.clear(); location.href='${BASE}/masuk'`);
await tunggu(p.sessionId, `!!document.getElementById('form-masuk')`);
await b.sleep(500);
await masuk(p.sessionId, 'admin@yatoshi.example', 'admin123');
await b.ev(p.sessionId, `location.href='${BASE}/admin'`);
await tunggu(p.sessionId, `document.body.innerText.length > 300`);
await b.sleep(2000);
await shot(p.sessionId, 'd13-admin');

// ---------- ponsel ----------
const m = await b.open(BASE + '/', 390, 844);
await tunggu(m.sessionId, `document.body && document.body.innerText.length > 200`);
await b.sleep(1200);
await shot(m.sessionId, 'm01-beranda');
await b.ev(m.sessionId, `location.href='${BASE}/masuk'`);
await tunggu(m.sessionId, `!!document.getElementById('form-masuk')`);
await b.sleep(800);
await shot(m.sessionId, 'm02-masuk');
await masuk(m.sessionId, 'pelanggan@yatoshi.example', 'demo123');
await ke(m.sessionId, '#beli');
await shot(m.sessionId, 'm03-dasbor-beli');
await ke(m.sessionId, '#deposit');
await shot(m.sessionId, 'm04-dasbor-deposit');

console.log('ERROR KONSOL:', b.errors.length ? b.errors : 'bersih');
b.close();
