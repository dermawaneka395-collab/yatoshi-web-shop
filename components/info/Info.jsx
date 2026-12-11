'use client';
// Informasi Yatoshi shop id: sosial media, channel, WhatsApp, dan owner. Diatur admin di Panel admin → Situs.
import AppShell from '../AppShell.jsx';
import RailMenu from '../RailMenu.jsx';
import { useGuard } from '../../lib/client-auth';
import { useSitus, linkAman } from '../../lib/situs';

function Baris({ label, href, teks }) {
  if (!teks) return null;
  return (
    <li className="info-baris">
      <span className="muted">{label}</span>
      {href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow">{teks}</a> : <strong>{teks}</strong>}
    </li>
  );
}

export default function Info() {
  const session = useGuard();
  const s = useSitus();
  const k = (s && s.kontak) || {};
  const wa = k.wa ? 'https://wa.me/' + k.wa.replace(/[^0-9]/g, '') : '';
  return (
    <AppShell title="Info Yatoshi" railLabel="Menu info" rail={<RailMenu />} session={session} pengguna>
      <section className="layanan-kartu">
        <h1>Yatoshi shop id</h1>
        <p>Toko nomor OTP WhatsApp, deposit QRIS, dan saldo dalam satu tempat.</p>
        <ul className="info-daftar">
          <Baris label="Owner" teks={k.owner} />
          <Baris label="Channel Telegram" href={k.channel && k.channel.startsWith('@') ? 'https://t.me/' + k.channel.slice(1) : ''} teks={k.channel} />
          <Baris label="Telegram" href={linkAman(k.telegram)} teks={linkAman(k.telegram) ? 'Buka Telegram' : ''} />
          <Baris label="TikTok" href={linkAman(k.tiktok)} teks={linkAman(k.tiktok) ? 'Buka TikTok' : ''} />
          <Baris label="Instagram" href={linkAman(k.instagram)} teks={linkAman(k.instagram) ? 'Buka Instagram' : ''} />
          <Baris label="WhatsApp" href={wa} teks={k.wa || ''} />
        </ul>
      </section>
    </AppShell>
  );
}
