'use client';
// Menu bawah ponsel: kapsul melayang dengan ikon garis (SVG), tanpa emoji.
import Link from 'next/link';

const IKON = {
  beli: (
    <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2M9 20.5h.01M17 20.5h.01" />
  ),
  deposit: (
    <><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18M16 14.5h2" /></>
  ),
  ssm: (
    <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>
  ),
  profil: (
    <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.3-3.4 4-5 7.5-5s6.2 1.6 7.5 5" /></>
  ),
};

const ITEM = [
  { href: '/dashboard#beli', label: 'Beli', ikon: 'beli' },
  { href: '/dashboard#deposit', label: 'Deposit', ikon: 'deposit' },
  { href: '/layanan/ssm', label: 'SSM', ikon: 'ssm' },
  { href: '/profil', label: 'Profil', ikon: 'profil' },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Menu cepat">
      {ITEM.map((i) => (
        <Link key={i.href} href={i.href} className="bottom-nav__item">
          <span className="bottom-nav__ikon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {IKON[i.ikon]}
            </svg>
          </span>
          <span className="bottom-nav__label">{i.label}</span>
        </Link>
      ))}
    </nav>
  );
}
