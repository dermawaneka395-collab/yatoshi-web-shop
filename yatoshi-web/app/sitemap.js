// Dibuat otomatis oleh Next.js menjadi /sitemap.xml.
// Semua halaman kecuali admin, halaman uji, dan halaman perantara login Google.
const BASE = (process.env.APP_URL || 'https://domainmu.example').replace(/\/$/, '');

const HALAMAN = [
  ['/', 1, 'daily'],
  ['/masuk', 0.9, 'monthly'],
  ['/berita', 0.8, 'daily'],
  ['/kebijakan', 0.4, 'monthly'],
  ['/info', 0.6, 'monthly'],
  ['/dashboard', 0.8, 'weekly'],
  ['/profil', 0.4, 'monthly'],
  ['/layanan/nokos-web-1', 0.8, 'weekly'],
  ['/layanan/nokos-web-2', 0.8, 'weekly'],
  ['/layanan/nokos-web-3', 0.8, 'weekly'],
  ['/layanan/ssm', 0.7, 'weekly'],
  ['/layanan/topup-game', 0.7, 'weekly'],
  ['/layanan/hostinger', 0.7, 'weekly'],
  ['/layanan/point', 0.6, 'weekly'],
];

export default function sitemap() {
  const kini = new Date();
  return HALAMAN.map(([jalur, prioritas, sering]) => ({
    url: `${BASE}${jalur}`,
    lastModified: kini,
    changeFrequency: sering,
    priority: prioritas,
  }));
}
