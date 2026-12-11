'use client';
// Bagian menu di sidebar kiri. Hanya beberapa item; sisanya ada di menu bawah dan halaman lain.
import Link from 'next/link';

export const MENU_SIDEBAR = [
  { href: '/layanan/nokos-web-1', label: 'Nokos Web 1' },
  { href: '/layanan/nokos-web-2', label: 'Nokos Web 2' },
  { href: '/layanan/nokos-web-3', label: 'Nokos Web 3' },
  { href: '/layanan/hostinger', label: 'Hostinger' },
  { href: '/layanan/ssm', label: 'SSM' },
  { href: '/layanan/topup-game', label: 'Topup game' },
  { href: '/layanan/otp-wa', label: 'OTP WhatsApp' },
  { href: '/layanan/app-premium', label: 'App Premium' },
  { href: '/layanan/point', label: 'Point & challenge' },
  { href: '/info', label: 'Info Yatoshi' },
];

export default function RailMenu() {
  return (
    <div className="app-rail__nav">
      {MENU_SIDEBAR.map((m) => <Link key={m.href} href={m.href}>{m.label}</Link>)}
    </div>
  );
}
