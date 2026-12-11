// masuk-check.mjs - cek halaman masuk production Next.js lewat CDP.
import fs from 'node:fs';
import { chrome } from '../prototype-internal/cdp.mjs';

const BASE = process.env.NEXT_URL || 'http://127.0.0.1:3001';
const OUT = '/root/webstore/tests/shots';
fs.mkdirSync(OUT, { recursive: true });

const b = await chrome('next-masuk');
let gagal = 0;
const cek = (nama, ok, info = '') => { console.log((ok ? 'OK    ' : 'GAGAL ') + nama.padEnd(36) + ' ' + info); if (!ok) gagal++; };

const p = await b.open(BASE + '/masuk', 1440, 900);
await b.sleep(3500);
cek('judul halaman', String(await b.ev(p.sessionId, 'document.title')).includes('Masuk'));
cek('tab masuk aktif', await b.ev(p.sessionId, `document.getElementById('tab-masuk').getAttribute('aria-selected')==='true'`));
cek('form masuk tampil', await b.ev(p.sessionId, `!!document.getElementById('form-masuk')`));
cek('tanpa overflow desktop', await b.ev(p.sessionId, `document.documentElement.scrollWidth <= window.innerWidth + 1`));
await b.shot(p.sessionId, OUT + '/next-masuk-desktop.png');

// pindah tab
await b.ev(p.sessionId, `document.getElementById('tab-daftar').click()`);
await b.sleep(250);
cek('tab daftar tampil', await b.ev(p.sessionId, `!!document.getElementById('form-daftar')`));
await b.ev(p.sessionId, `document.getElementById('tab-telegram').click()`);
await b.sleep(250);
cek('tab telegram tampil', await b.ev(p.sessionId, `!!document.getElementById('tg-mulai')`));
await b.ev(p.sessionId, `document.getElementById('tab-masuk').click()`);
await b.sleep(200);

// login akun demo pelanggan
await b.ev(p.sessionId, `document.querySelector('[data-demo="customer"]').click()`);
await b.sleep(2500);
const sesi = await b.ev(p.sessionId, `localStorage.getItem('yatoshi.token')`);
const path = await b.ev(p.sessionId, 'location.pathname');
cek('sesi tersimpan', !!sesi && JSON.parse(sesi).role === 'customer', String(sesi).slice(0, 60));
cek('diarahkan ke /dashboard', String(path).startsWith('/dashboard'), path);

// ponsel
const m = await b.open(BASE + '/masuk', 390, 844);
await b.sleep(800);
cek('tanpa overflow ponsel', await b.ev(m.sessionId, `document.documentElement.scrollWidth <= window.innerWidth + 1`));
cek('form tetap tampil di ponsel', await b.ev(m.sessionId, `!!document.getElementById('form-masuk')`));
await b.shot(m.sessionId, OUT + '/next-masuk-mobile.png');

cek('tanpa error konsol', b.errors.length === 0, b.errors.slice(0, 3).join(' | '));
b.close();
console.log(gagal ? `\n${gagal} cek gagal` : '\nSemua cek masuk lulus');
process.exit(gagal ? 1 : 0);
