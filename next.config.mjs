/** @type {import('next').NextConfig} */
const dev = process.env.NODE_ENV !== 'production';

// Kebijakan keamanan dasar untuk semua halaman dan respons API.
// 'unsafe-inline' tetap dibutuhkan karena Next.js menyisipkan skrip hidrasi;
// Google Analytics hanya diizinkan bila admin memasang ID-nya.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://www.googletagmanager.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https:",
  "media-src 'self' https:",
  "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Saat uji paralel dengan dev server, build bisa diarahkan ke folder lain.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Backend Yatoshi memakai modul Node asli (fs, path) dan file database lokal,
  // jadi route handler selalu jalan di runtime Node.js.
  serverExternalPackages: [],
  // Jangan tampilkan versi framework di header respons.
  poweredByHeader: false,
  // Dulu ada dua dasbor kembar (/dashboard dan /dashboard2). Satu saja yang
  // dipakai; URL lama tetap hidup sebagai pengalihan permanen.
  async redirects() {
    return [{ source: '/dashboard2', destination: '/dashboard', permanent: true }];
  },
  async headers() {
    return [
      {
        // Halaman admin jangan muncul di mesin pencari.
        source: '/admin/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default nextConfig;
