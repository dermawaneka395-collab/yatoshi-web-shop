'use client';
// Pesanan terbaru (asli, disamarkan). Diambil ulang tiap 30 detik.
import { useEffect, useState } from 'react';

function lama(ts) {
  const d = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (d < 1) return 'baru saja';
  if (d < 60) return d + ' menit lalu';
  return Math.floor(d / 60) + ' jam lalu';
}

export default function LiveFeed() {
  const [list, setList] = useState([]);
  useEffect(() => {
    let batal = false;
    const ambil = () => fetch('/api/feed-pesanan')
      .then((r) => r.json())
      .then((j) => { if (!batal && j.ok) setList(j.pesanan || []); })
      .catch(() => {});
    ambil();
    const t = setInterval(ambil, 30000);
    return () => { batal = true; clearInterval(t); };
  }, []);
  if (!list.length) return null;
  return (
    <section className="live-feed" aria-label="Pesanan terbaru">
      <div className="live-feed__head"><span className="live-feed__dot" /> Pesanan terbaru</div>
      <ul className="live-feed__list">
        {list.slice(0, 5).map((o, i) => (
          <li key={i}>
            <span>{o.layanan}{o.negara ? ' · ' + o.negara : ''}</span>
            <span className="muted">{o.nomor} · {lama(o.waktu)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
