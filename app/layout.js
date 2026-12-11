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
  icons: { icon: '/favicon.svg' },
  robots: { index: true, follow: true },
};

// Pasang tema (hitam/putih) sebelum halaman tampil, supaya tidak ada kedipan warna.
const TEMA_AWAL = "try{var t=localStorage.getItem('yt-tema');if(t==='hitam'||t==='putih')document.documentElement.setAttribute('data-tema',t)}catch(e){}";

export default function RootLayout({ children }) {
  return (
    <html lang="id" data-type="software" data-radius="soft" data-buttons="pill" data-motion>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA_AWAL }} />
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
