'use client';
// Halaman berita & promo: konten publik dari /api/berita dan /api/iklan.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AUTH, useSession } from '../../lib/client-auth';
import AppShell from '../AppShell.jsx';

// URL prototipe -> rute Next (kontrak UI).
const RUTE = {
  'index.html': '/',
  'dashboard.html': '/dashboard',
  'berita.html': '/berita',
  'kebijakan.html': '/kebijakan',
  'masuk.html': '/masuk',
  'admin.html': '/admin',
};

function tujuan(href) {
  const s = String(href || '');
  const [path, ...sisa] = s.split('#');
  const hash = sisa.length ? '#' + sisa.join('#') : '';
  const base = RUTE[path];
  return base ? base + hash : s;
}

const tagJenis = (jenis) => (jenis === 'Promo' ? 'tag--wait' : jenis === 'Harga' ? 'tag--ok' : 'tag--plain');

export default function Berita() {
  const router = useRouter();
  const session = useSession();
  const [saldo, setSaldo] = useState(0);
  const [berita, setBerita] = useState([]);
  const [iklan, setIklan] = useState([]);
  const [dimuat, setDimuat] = useState(false);

  // Saldo top bar dari server, hanya bila ada sesi.
  useEffect(() => {
    if (!session) { setSaldo(0); return; }
    let hidup = true;
    AUTH.saldo().then((n) => { if (hidup) setSaldo(n); }).catch(() => {});
    return () => { hidup = false; };
  }, [session]);

  // Berita & iklan: konten publik, halaman ini boleh dibuka tanpa login.
  useEffect(() => {
    let hidup = true;
    (async () => {
      const b = await AUTH.berita().catch(() => ({}));
      if (!hidup) return;
      setBerita((b.ok && b.berita) || []);
      const ik = await AUTH.iklan().catch(() => ({}));
      if (!hidup) return;
      setIklan((ik.ok && ik.iklan) || []);
      setDimuat(true);
    })();
    return () => { hidup = false; };
  }, []);

  const keluar = async () => {
    await AUTH.logout();
    router.push('/masuk');
  };

  const iklanAktif = iklan.filter((a) => a.status === 'aktif');
  const beritaTerbit = berita.filter((n) => n.status === 'terbit');

  const rail = (
    <>
      <div className="app-rail__nav">
        <span className="app-rail__label">Utama</span>
        <Link href="/dashboard#ringkasan"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="2.5" width="12" height="11" rx="2" /><path d="M5 6h6M5 9h4" /></svg>Ringkasan</Link>
        <Link href="/dashboard#beli"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="3" width="12" height="10" rx="2" /><path d="M2 7h12" /></svg>Beli nomor</Link>
        <Link href="/dashboard#deposit"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 2v12M3.5 5.5h9M3.5 10.5h9" /></svg>Isi saldo</Link>
        <Link href="/dashboard#riwayat"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></svg>Riwayat</Link>
        <Link href="/dashboard#favorit"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 13.5S2.5 10 2.5 6.2A2.9 2.9 0 0 1 8 4.4a2.9 2.9 0 0 1 5.5 1.8C13.5 10 8 13.5 8 13.5Z" /></svg>Favorit</Link>
      </div>
      <div className="app-rail__nav">
        <span className="app-rail__label">Info &amp; layanan</span>
        <Link className="is-on" href="/berita" aria-current="page"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M3 2.5h7.5v11H3z" /><path d="M10.5 5H13v8.5H3" /><path d="M5 5.5h3.5M5 8h3.5M5 10.5h2" /></svg>Berita &amp; promo{beritaTerbit.length > 0 && <span className="ui-badge">{beritaTerbit.length}</span>}</Link>
        <Link href="/#harga"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2.5 8.5v-6h6l5 5-5 5z" /><circle cx="5.5" cy="5.5" r="1" /></svg>Harga &amp; paket</Link>
        <Link href="/kebijakan"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M4 2.5h8v11H4z" /><path d="M6 5.5h4M6 8h4M6 10.5h2" /></svg>Kebijakan</Link>
      </div>
      <div className="app-rail__nav">
        <span className="app-rail__label">Akun</span>
        <Link href="/admin"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 2 3 4v4c0 3 2.2 5 5 6 2.8-1 5-3 5-6V4z" /></svg>Panel admin</Link>
      </div>
      <div className="app-rail__ad">
        <span>Iklan</span>
        <b>Panel hosting mulai Rp 1.000</b>
        <p>Paket 1GB sampai 10GB untuk bot dan website.</p>
        <Link className="btn btn--primary btn--sm" href="/#harga">Lihat paket</Link>
      </div>
    </>
  );

  const foot = (
    <>
      <span>{session ? 'Akun · ' + session.nama : 'Belum masuk'}</span>
      {session
        ? <button className="btn btn--secondary btn--sm" type="button" onClick={keluar}>Keluar</button>
        : <Link className="btn btn--primary btn--sm" href="/masuk">Masuk</Link>}
    </>
  );

  return (
    <>
      <a className="skip-link" href="#main">Langsung ke isi</a>
      <AppShell title="Berita & promo" railLabel="Menu akun" rail={rail} foot={foot} balance={saldo} notif={0} session={session} banner>
        <section>
          <div className="page-head">
            <div>
              <h1>Berita &amp; promo</h1>
              <p>Pengumuman server, harga dan deposit, plus slot iklan dari mitra Yatoshi.</p>
            </div>
            <div className="btn-row"><Link className="btn btn--secondary" href="/dashboard">Kembali ke dasbor</Link></div>
          </div>
          <div className="news-layout">
            <div className="news-col">
              <div className="app-block__head"><h2>Berita terbaru</h2><span className="t-small">{dimuat ? beritaTerbit.length + ' berita' : ''}</span></div>
              <div className="news-list" id="news-list">
                {beritaTerbit.map((n, i) => (
                  <article key={n.id || i} className={'news-item' + (n.penting ? ' news-item--pin' : '')}>
                    <div className="news-item__meta"><span>{n.tanggal}</span><span className={'tag ' + tagJenis(n.jenis)}>{n.jenis}</span></div>
                    <h3>{n.judul}</h3><p>{n.ringkas}</p>
                  </article>
                ))}
                {dimuat && beritaTerbit.length === 0 && <p className="muted">Belum ada berita.</p>}
              </div>
            </div>
            <aside className="news-col" aria-labelledby="ads-h">
              <div className="app-block__head"><h2 id="ads-h">Iklan &amp; promo</h2><span className="t-small">Slot berbayar</span></div>
              <div className="ad-list" id="ad-list">
                {iklanAktif.map((a, i) => {
                  const t = tujuan(a.href);
                  return (
                    <article className="ad-card" key={a.id || i}>
                      <div className="ad-card__head"><span>{a.pemasang}</span><span className="tag tag--plain">Iklan</span></div>
                      <h3>{a.nama}</h3><p>{a.isi}</p>
                      {t.startsWith('/')
                        ? <Link className="btn btn--secondary btn--sm" href={t}>{a.cta}</Link>
                        : <a className="btn btn--secondary btn--sm" href={t}>{a.cta}</a>}
                    </article>
                  );
                })}
                {dimuat && iklanAktif.length === 0 && <p className="muted">Belum ada iklan aktif.</p>}
              </div>
              <article className="ad-card">
                <div className="ad-card__head"><span>Yatoshi</span><span className="tag tag--plain">Iklan</span></div>
                <h3>Pasang iklan di sini</h3>
                <p>Slot dasbor dan berita dilihat ratusan pengunjung tiap hari. Hubungi admin untuk tarif.</p>
                <Link className="btn btn--secondary btn--sm" href="/kebijakan">Baca ketentuan</Link>
              </article>
            </aside>
          </div>
        </section>
      </AppShell>
    </>
  );
}
