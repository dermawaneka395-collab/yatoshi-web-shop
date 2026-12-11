'use client';
// Banner promo. Diatur admin di Panel admin → Situs. Tampil di dashboard, berita, dan login.
import { useSitus } from '../lib/situs';

export default function Banner() {
  const s = useSitus();
  if (!s || !s.banner || !s.banner.aktif) return null;
  return (
    <section className="banner-promo" aria-label="Promo">
      <img src="/assets/banner.jpg" alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      <div className="banner-promo__teks">
        <strong>{s.banner.judul}</strong>
        {s.banner.teks ? <p>{s.banner.teks}</p> : null}
      </div>
    </section>
  );
}
