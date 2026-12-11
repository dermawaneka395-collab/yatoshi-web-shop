'use client';
// Menu bawah untuk ponsel: kotak melayang dengan ikon. Disembunyikan di layar lebar (ada sidebar).
import Link from 'next/link';

const ITEM = [
  { href: '/dashboard#beli', label: 'Beli', ikon: '🛒' },
  { href: '/dashboard#deposit', label: 'Deposit', ikon: '💰' },
  { href: '/layanan/ssm', label: 'SSM', ikon: '📱' },
  { href: '/profil', label: 'Profil', ikon: '👤' },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Menu cepat">
      {ITEM.map((i) => (
        <Link key={i.href} href={i.href} className="bottom-nav__item">
          <span className="bottom-nav__ikon" aria-hidden="true">{i.ikon}</span>
          <span>{i.label}</span>
        </Link>
      ))}
    </nav>
  );
}
