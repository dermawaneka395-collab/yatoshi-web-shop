'use client';
// Kerangka halaman aplikasi. Sidebar bisa dibuka dengan geser dari tepi kiri (ponsel) dan ditutup dengan geser balik.
import { useRef, useState } from 'react';
import Rail from './Rail.jsx';
import Topbar from './Topbar.jsx';
import Banner from './Banner.jsx';
import Musik from './Musik.jsx';
import NamaModal from './NamaModal.jsx';
import Sapaan from './Sapaan.jsx';
import BottomNav from './BottomNav.jsx';
import AksiCepat from './AksiCepat.jsx';
import LiveFeed from './LiveFeed.jsx';

export default function AppShell({ title, railLabel, rail, foot, right, notif = 0, balance = 0, session, pengguna = false, banner = false, children, mainClass = 'app-main' }) {
  const [open, setOpen] = useState(false);
  const sentuh = useRef(null);

  const mulaiSentuh = (e) => {
    const t = e.touches[0];
    sentuh.current = { x: t.clientX, y: t.clientY, tepi: t.clientX < 28 };
  };
  const akhiriSentuh = (e) => {
    const s = sentuh.current;
    sentuh.current = null;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = Math.abs(t.clientY - s.y);
    if (dy > 60) return; // gerakan vertikal = scroll, bukan geser menu
    if (!open && s.tepi && dx > 60) setOpen(true);
    if (open && dx < -60) setOpen(false);
  };

  return (
    <div className="app-shell" onTouchStart={mulaiSentuh} onTouchEnd={akhiriSentuh}>
      <Rail open={open} onClose={() => setOpen(false)} label={railLabel} foot={foot}>{rail}</Rail>
      <div className="app-col">
        <Topbar title={title} onMenu={() => setOpen(true)} session={session} balance={balance} notif={notif} right={right ?? <AksiCepat />} />
        <main className={mainClass} id="main">
          {banner ? <Banner /> : null}
          {pengguna ? <Sapaan /> : null}
          {pengguna ? <LiveFeed /> : null}
          {children}
        </main>
      </div>
      {pengguna ? (<><NamaModal /><Musik /><BottomNav /></>) : null}
    </div>
  );
}
