// live-next.mjs - verifikasi E2E website Yatoshi production (Next.js) yang
// terhubung ke server sungguhan: masuk -> dasbor -> katalog -> order ->
// deposit -> panel admin -> login Telegram -> berita -> ponsel.
//
// Jalankan terhadap production build yang sudah hidup (bukan `next dev`,
// karena HMR dev tidak tersedia di lingkungan uji):
//   NEXT_URL=http://127.0.0.1:8080 node tests/live-next.mjs
import fs from 'node:fs';
import { chrome } from '../prototype-internal/cdp.mjs';

const BASE = process.env.NEXT_URL || 'http://127.0.0.1:3001';
const OUT = '/root/webstore/tests/shots';
fs.mkdirSync(OUT, { recursive: true });

const b = await chrome('next-live');
const log = (k, v) => console.log(String(k).padEnd(34) + ' ' + v);
let gagal = 0;
const cek = (nama, ok, info = '') => { log((ok ? 'OK   ' : 'GAGAL ') + nama, info); if (!ok) gagal++; };

// tunggu sampai React selesai hydrate (halaman dev tidak akan pernah siap).
async function tunggu(sid, expr, timeout = 20000) {
  const mulai = Date.now();
  while (Date.now() - mulai < timeout) {
    if (await b.ev(sid, expr)) return true;
    await b.sleep(250);
  }
  return false;
}

async function masuk(sid, email, sandi) {
  // Input React itu controlled: menulis el.value langsung tidak mengubah state,
  // jadi pakai setter native + event input supaya onChange React ikut jalan.
  const isi = (id, v) => `(()=>{const el=document.getElementById(${JSON.stringify(id)});const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,${JSON.stringify(v)});el.dispatchEvent(new Event('input',{bubbles:true}));})();`;
  // Klik tombol submit (bukan dispatch Event('submit')): klik native memicu
  // submit form lewat browser, sama seperti pengguna sungguhan.
  await b.ev(sid, isi('m-email', email) + isi('m-sandi', sandi) + `document.querySelector('#form-masuk button[type=submit]').click();`);
}

// ---------- 1. halaman masuk ----------
let p = await b.open(BASE + '/masuk', 1440, 900);
const siap = await tunggu(p.sessionId, `(()=>{const t=document.getElementById('tab-daftar');if(!t)return false;t.click();return !!document.getElementById('form-daftar')})()`);
cek('halaman masuk terbuka & hydrate', siap);
cek('tab Telegram ada', await b.ev(p.sessionId, `!!document.getElementById('tab-telegram')`));
await b.ev(p.sessionId, `document.getElementById('tab-masuk').click()`);
await b.sleep(300);

// ---------- 2. login demo pelanggan ----------
await masuk(p.sessionId, 'pelanggan@yatoshi.example', 'demo123');
await b.sleep(2500);
const url1 = await b.ev(p.sessionId, `location.pathname`);
cek('login -> /dashboard', String(url1).includes('dashboard'), url1);

// ---------- 3. dasbor: data live ----------
await b.sleep(2500);
const dash = await b.ev(p.sessionId, `JSON.stringify({
  saldo: document.querySelector('[data-balance]')?.textContent,
  kpiBeli: document.getElementById('kpi-belanja')?.textContent,
  serverChips: document.querySelectorAll('[data-server]').length,
  svcChips: document.querySelectorAll('[data-service]').length,
  negaras: document.querySelectorAll('#negara option').length,
  harga: document.getElementById('sum-harga')?.textContent,
  svc: document.getElementById('sum-layanan')?.textContent,
  overflow: document.documentElement.scrollWidth > window.innerWidth + 1
})`);
const d = JSON.parse(dash || '{}');
cek('server chips dari API', d.serverChips > 0, d.serverChips + ' server');
cek('negara dari API', d.negaras > 0, d.negaras + ' negara');
cek('layanan dari API', d.svcChips > 0, d.svcChips + ' layanan');
cek('harga terhitung', /Rp/.test(d.harga || ''), d.svc + ' = ' + d.harga);
cek('tanpa overflow', !d.overflow);
await b.shot(p.sessionId, OUT + '/next-dashboard.png');

// ---------- 4. order saat saldo kurang -> ditolak ----------
await b.ev(p.sessionId, `(async()=>{
  const s=JSON.parse(localStorage.getItem('yatoshi.token'));
  const bal=await (await fetch('/api/dashboard',{headers:{Authorization:'Bearer '+s.token}})).json();
  const cur=bal.kpi.saldo||0;
  const a=await (await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@yatoshi.example',sandi:'admin123'})})).json();
  await fetch('/api/admin/saldo',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+a.token},body:JSON.stringify({uid:s.uid,nominal:-cur})});
  return cur;
})()`);
await b.sleep(1200);
await b.ev(p.sessionId, `location.reload()`);
await tunggu(p.sessionId, `!!document.getElementById('beli-btn') && !!document.querySelector('[data-service][aria-pressed="true"]')`);
await b.ev(p.sessionId, `document.getElementById('beli-btn').click()`);
await b.sleep(2500);
const toast1 = await b.ev(p.sessionId, `document.querySelector('.toast')?.textContent || ''`);
cek('order tanpa saldo ditolak', /saldo/i.test(toast1), toast1.slice(0, 60));

// ---------- 5. admin tambah saldo, lalu order lagi ----------
const adminTok = await b.ev(p.sessionId, `(async()=>{const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@yatoshi.example',sandi:'admin123'})});const j=await r.json();return j.token})()`);
const uidPem = await b.ev(p.sessionId, `JSON.parse(localStorage.getItem('yatoshi.token')).uid`);
const saldoTambah = await b.ev(p.sessionId, `(async()=>{const r=await fetch('/api/admin/saldo',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer ${adminTok}'},body:JSON.stringify({uid:'${uidPem}',nominal:50000})});return JSON.stringify(await r.json())})()`);
cek('admin tambah saldo', /"ok":true/.test(saldoTambah), saldoTambah.slice(0, 90));

// ---------- 6. order dengan saldo cukup ----------
await b.ev(p.sessionId, `location.reload()`);
await tunggu(p.sessionId, `!!document.getElementById('beli-btn') && !!document.querySelector('[data-service][aria-pressed="true"]')`);
await b.sleep(1500);
const saldoSebelum = await b.ev(p.sessionId, `(async()=>{const s=JSON.parse(localStorage.getItem('yatoshi.token'));const d=await (await fetch('/api/dashboard',{headers:{Authorization:'Bearer '+s.token}})).json();return d.kpi.saldo})()`);
await b.ev(p.sessionId, `document.getElementById('beli-btn').click()`);
await b.sleep(9000);
const o = JSON.parse(await b.ev(p.sessionId, `JSON.stringify({
  tag: document.getElementById('order-tag')?.textContent,
  nomor: document.getElementById('order-number')?.textContent,
  sisa: document.querySelector('[data-balance]')?.textContent,
  rows: document.querySelectorAll('#riwayat-body tr').length
})`) || '{}');
cek('order dibuat (status)', o.tag && o.tag !== 'Belum ada', o.tag);
cek('nomor order tampil', o.nomor && o.nomor !== '-', o.nomor);
cek('order masuk riwayat', o.rows > 0, o.rows + ' baris');
const saldoApi2 = await b.ev(p.sessionId, `(async()=>{const s=JSON.parse(localStorage.getItem('yatoshi.token'));const d=await (await fetch('/api/dashboard',{headers:{Authorization:'Bearer '+s.token}})).json();return d.kpi.saldo})()`);
cek('saldo berkurang', saldoApi2 < saldoSebelum, saldoSebelum + ' -> ' + saldoApi2);
// batalkan order supaya saldo balik dan tidak menumpuk
await b.ev(p.sessionId, `document.getElementById('cancel-btn').click()`);
await b.sleep(2500);
await b.shot(p.sessionId, OUT + '/next-order.png');

// ---------- 7. deposit QRIS nyata ----------
await b.ev(p.sessionId, `location.hash='#deposit'`);
await b.sleep(700);
const bersih = await b.ev(p.sessionId, `(async()=>{
  const s = JSON.parse(localStorage.getItem('yatoshi.token'));
  const r = await (await fetch('/api/deposit/pending',{headers:{Authorization:'Bearer '+s.token}})).json();
  const pending = r.pending || [];
  for (const x of pending) await fetch('/api/deposit/batal',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.token},body:JSON.stringify({id:x.id})});
  return pending.length;
})()`);
cek('tagihan pending lama dibersihkan', Number(bersih) >= 0, bersih + ' tagihan dibatalkan');
await b.sleep(1200);
await b.ev(p.sessionId, `document.getElementById('deposit-btn').click()`);
await b.sleep(6000);
const dp = JSON.parse(await b.ev(p.sessionId, `JSON.stringify({
  img: !!document.querySelector('#deposit-qr img'),
  total: document.getElementById('deposit-total')?.textContent,
  toast: document.querySelector('.toast')?.textContent || ''
})`) || '{}');
cek('QRIS asli tampil', dp.img, dp.total);
cek('tagihan dibuat', dp.img && /Rp 5[0-9]\.\d{3}/.test(dp.total), dp.total + ' | ' + dp.toast.slice(0, 50));
await b.shot(p.sessionId, OUT + '/next-deposit.png');

// ---------- 8. panel admin ----------
const q = await b.open(BASE + '/masuk', 1440, 900);
await tunggu(q.sessionId, `!!document.getElementById('form-masuk')`);
await b.ev(q.sessionId, `localStorage.removeItem('yatoshi.token')`);
await masuk(q.sessionId, 'admin@yatoshi.example', 'admin123');
await b.sleep(4000);
const url2 = await b.ev(q.sessionId, `location.pathname`);
cek('admin -> /admin', String(url2).includes('admin'), url2);
await b.sleep(2500);
const a = JSON.parse(await b.ev(q.sessionId, `JSON.stringify({
  kpi: Array.from(document.querySelectorAll('#ringkasan .kpi b')).map(b=>b.textContent),
  users: document.querySelectorAll('#users-body tr').length,
  orders: document.querySelectorAll('#orders-body tr').length,
  deposits: document.querySelectorAll('#deposits-body tr').length,
  overflow: document.documentElement.scrollWidth > window.innerWidth + 1
})`) || '{}');
cek('KPI admin dari API', (a.kpi || []).length >= 4, (a.kpi || []).join(' | '));
cek('daftar pengguna live', a.users > 0, a.users + ' pengguna');
cek('daftar order live', a.orders > 0, a.orders + ' order');
cek('daftar deposit live', a.deposits > 0, a.deposits + ' deposit');
cek('admin tanpa overflow', !a.overflow);
await b.shot(q.sessionId, OUT + '/next-admin.png');

// ---------- 9. login Telegram ----------
const t1 = await b.open(BASE + '/masuk', 1440, 900);
await tunggu(t1.sessionId, `!!document.getElementById('tab-telegram')`);
await b.ev(t1.sessionId, `localStorage.removeItem('yatoshi.token')`);
await b.ev(t1.sessionId, `document.getElementById('tab-telegram').click()`);
await b.sleep(300);
await b.ev(t1.sessionId, `document.getElementById('tg-mulai').click()`);
await b.sleep(2500);
const t = JSON.parse(await b.ev(t1.sessionId, `JSON.stringify({
  link: document.getElementById('tg-link')?.href || '',
  adaForm: !document.getElementById('form-telegram').hasAttribute('hidden')
})`) || '{}');
cek('tautan login Telegram dibuat', /t\.me\/.*start=web_/.test(t.link), t.link.slice(0, 70));
cek('form kode OTP muncul', t.adaForm);

// ---------- 10. berita ----------
const p2 = await b.open(BASE + '/berita', 1440, 900);
await b.ev(p2.sessionId, `localStorage.removeItem('yatoshi.token')`);
await b.ev(p2.sessionId, `location.reload()`);
await tunggu(p2.sessionId, `document.querySelectorAll('#news-list .news-item').length > 0`);
const bj = JSON.parse(await b.ev(p2.sessionId, `JSON.stringify({n:document.querySelectorAll('#news-list .news-item').length, ads:document.querySelectorAll('#ad-list .ad-card').length})`) || '{}');
cek('berita live', bj.n > 0, bj.n + ' berita');
cek('iklan live', bj.ads > 0, bj.ads + ' iklan');

// ---------- 11. ponsel ----------
const p3 = await b.open(BASE + '/masuk', 390, 844);
await tunggu(p3.sessionId, `!!document.getElementById('form-masuk')`);
await b.ev(p3.sessionId, `localStorage.removeItem('yatoshi.token')`);
await masuk(p3.sessionId, 'pelanggan@yatoshi.example', 'demo123');
await b.sleep(4500);
const m = JSON.parse(await b.ev(p3.sessionId, `JSON.stringify({overflow:document.documentElement.scrollWidth>window.innerWidth+1, menu:getComputedStyle(document.querySelector('[data-rail-open]')).display})`) || '{}');
cek('ponsel: rail jadi drawer', m.menu === 'grid', 'tombol menu: ' + m.menu);
cek('ponsel: tanpa overflow', !m.overflow);
await b.shot(p3.sessionId, OUT + '/next-mobile.png');

// ---------- 12. error konsol ----------
const errs = b.errors.filter((e) => !/favicon|ERR_|React DevTools/.test(e));
cek('tidak ada error konsol', errs.length === 0, errs.slice(0, 3).join(' / ') || 'bersih');

console.log('\n' + (gagal ? 'ADA ' + gagal + ' YANG GAGAL' : 'SEMUA LULUS'));
b.close();
process.exit(gagal ? 1 : 0);
