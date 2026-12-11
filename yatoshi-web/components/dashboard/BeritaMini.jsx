'use client';
// Berita mini dan iklan mini dari /api/berita dan /api/iklan.
import Link from 'next/link';
import Tautan from './Tautan.jsx';

export default function BeritaMini({ berita, iklan }) {
  const aktif = iklan.filter((a) => a.status === 'aktif');
  const terbit = berita.filter((n) => n.status === 'terbit');
  return (
    <section className="app-block" id="berita" aria-labelledby="berita-h">
      <div className="app-block__head">
        <h2 id="berita-h">Berita &amp; promo</h2>
        <Link className="link" href="/berita">Semua berita</Link>
      </div>
      <div className="news-layout">
        <div className="news-mini" id="news-mini">
          {terbit.length ? terbit.slice(0, 3).map((n) => (
            <article key={n.id} className={'news-item' + (n.penting ? ' news-item--pin' : '')}>
              <div className="news-item__meta"><span>{n.tanggal}</span><span className="tag tag--plain">{n.jenis}</span></div>
              <h3>{n.judul}</h3>
              <p>{n.ringkas}</p>
            </article>
          )) : <p className="muted">Belum ada berita.</p>}
        </div>
        <div className="ad-list" id="ad-mini">
          {aktif.map((a) => (
            <article className="ad-card" key={a.id}>
              <div className="ad-card__head"><span>{a.pemasang}</span><span className="tag tag--plain">Iklan</span></div>
              <h3>{a.nama}</h3>
              <p>{a.isi}</p>
              <Tautan className="btn btn--secondary btn--sm" href={a.href}>{a.cta}</Tautan>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
