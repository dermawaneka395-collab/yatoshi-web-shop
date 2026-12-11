// Dibuat otomatis oleh Next.js menjadi /robots.txt.
// Sengaja tidak menulis /admin di sini: daftar itu justru memberi tahu lokasi panel admin.
// Admin dilindungi dengan login dan header X-Robots-Tag: noindex (lihat next.config.mjs).
const BASE = (process.env.APP_URL || 'https://domainmu.example').replace(/\/$/, '');

export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/masuk/google', '/tes'],
    },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
