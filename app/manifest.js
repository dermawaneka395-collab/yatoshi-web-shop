// Dibuat otomatis oleh Next.js menjadi /manifest.webmanifest.
export default function manifest() {
  return {
    name: 'Yatoshi Shop ID',
    short_name: 'Yatoshi',
    description: 'Nomor OTP WhatsApp, Telegram, dan Shopee murah. Deposit QRIS, kode OTP masuk otomatis.',
    start_url: '/',
    display: 'standalone',
    background_color: '#2a2a26',
    theme_color: '#4f2a6b',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
