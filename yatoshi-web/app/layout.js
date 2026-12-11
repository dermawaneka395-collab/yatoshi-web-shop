import '../styles/system.css';
import '../styles/motion.css';
import '../styles/app.css';
import Analitik from '../components/Analitik.jsx';

export const metadata = {
  title: 'Yatoshi shop id: nomor OTP & saldo',
  description: 'Beli nomor OTP murah, deposit QRIS, kelola saldo dalam satu tempat. Dan Otp Masuk dalam hitungan detik tanpa Hambatan 🚀',
  icons: { icon: '/favicon.svg' },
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
