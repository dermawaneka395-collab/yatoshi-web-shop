import '../styles/system.css';
import '../styles/motion.css';
import '../styles/app.css';
import Analitik from '../components/Analitik.jsx';

const SITUS = (process.env.APP_URL || 'https://yatoshi-jasaotp-shop.web.id').replace(/\/$/, '');
const JUDUL = 'Yatoshi Shop ID | OTP WhatsApp, Topup & Suntik Sosmed Murah';
const DESKRIPSI = 'Nomor OTP WhatsApp, Telegram, dan Shopee murah. Deposit QRIS, kode OTP masuk otomatis ke dasbor.';

export const metadata = {
  metadataBase: new URL(SITUS),
  title: { default: JUDUL, template: '%s | Yatoshi Shop ID' },
  description: DESKRIPSI,
  applicationName: 'Yatoshi Shop ID',
  alternates: { canonical: '/' },
  openGraph: {
    title: JUDUL,
    description: DESKRIPSI,
    url: SITUS,
    siteName: 'Yatoshi Shop ID',
    locale: 'id_ID',
    type: 'website',
    images: [{ url: '/assets/banner.jpg', width: 1200, height: 630, alt: 'Yatoshi Shop ID' }],
  },
  twitter: { card: 'summary_large_image', title: JUDUL, description: DESKRIPSI, images: ['/assets/banner.jpg'] },
  // Google memakai ikon ini di hasil pencarian: harus PNG/ICO kelipatan 48px dan bisa dicrawl.
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  manifest: '/manifest.webmanifest',
  robots: { index: true, follow: true },
};

// Pasang tema (hitam/putih) sebelum halaman tampil, supaya tidak ada kedipan warna.
const TEMA_AWAL = "try{var t=localStorage.getItem('yt-tema');if(t==='hitam'||t==='putih')document.documentElement.setAttribute('data-tema',t)}catch(e){}";

// Data terstruktur: memberi tahu Google nama situs dan nama lain yang dicari orang ("Yatoshi OTP").
const JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': SITUS + '/#website', url: SITUS + '/', name: 'Yatoshi Shop ID', alternateName: ['Yatoshi OTP', 'Yatoshi Shop', 'Yatoshi'], inLanguage: 'id-ID' },
    { '@type': 'Organization', '@id': SITUS + '/#org', name: 'Yatoshi Shop ID', url: SITUS + '/', logo: SITUS + '/icon-512.png', sameAs: ['https://t.me/informasinokosyatoshi'] },
  ],
}).replace(/</g, '\\u003c');

export default function RootLayout({ children }) {
  return (
    <html lang="id" data-type="software" data-radius="soft" data-buttons="pill" data-motion>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA_AWAL }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Urbanist:wght@400..700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body>
        {children}
        <Analitik />
      </body>
    </html>
  );
}
