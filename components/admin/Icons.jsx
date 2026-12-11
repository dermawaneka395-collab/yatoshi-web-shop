'use client';
// Ikon rail admin, dipindahkan apa adanya dari prototype/admin.html.

const IKON = {
  ringkasan: (
    <>
      <rect x="2" y="2.5" width="12" height="11" rx="2" />
      <path d="M5 6h6M5 9h4" />
    </>
  ),
  pengguna: (
    <>
      <circle cx="8" cy="6" r="2.5" />
      <path d="M3.5 13.5c.6-2.3 2.4-3.5 4.5-3.5s3.9 1.2 4.5 3.5" />
    </>
  ),
  order: (
    <>
      <rect x="2" y="3" width="12" height="10" rx="2" />
      <path d="M2 7h12" />
    </>
  ),
  deposit: <path d="M8 2v12M3.5 5.5h9M3.5 10.5h9" />,
  produk: (
    <>
      <path d="M8 2 3 4v4c0 3 2.2 5 5 6 2.8-1 5-3 5-6V4z" />
      <path d="M6 8l1.5 1.5L10.5 6.5" />
    </>
  ),
  berita: (
    <>
      <path d="M3 2.5h7.5v11H3z" />
      <path d="M10.5 5H13v8.5H3" />
      <path d="M5 5.5h3.5M5 8h3.5M5 10.5h2" />
    </>
  ),
  iklan: (
    <>
      <path d="M2.5 6.5v3M5 5.5l8-3v11l-8-3z" />
      <path d="M5 10v3.5" />
    </>
  ),
  pengaturan: (
    <>
      <circle cx="8" cy="8" r="2.2" />
      <path d="M8 1.8v1.8M8 12.4v1.8M1.8 8h1.8M12.4 8h1.8M3.6 3.6l1.3 1.3M11.1 11.1l1.3 1.3M3.6 12.4l1.3-1.3M11.1 4.9l1.3-1.3" />
    </>
  ),
};

export default function Ikon({ nama }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      {IKON[nama]}
    </svg>
  );
}
