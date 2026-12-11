// Helper kecil khusus halaman dasbor.

// URL lama prototipe (dashboard.html#deposit) -> rute Next.js.
export function petaTautan(href) {
  const s = String(href || '');
  const peta = [
    [/^dashboard\.html/, '/dashboard'],
    [/^index\.html/, '/'],
    [/^masuk\.html/, '/masuk'],
    [/^admin\.html/, '/admin'],
    [/^berita\.html/, '/berita'],
    [/^kebijakan\.html/, '/kebijakan'],
  ];
  for (const [pola, tujuan] of peta) if (pola.test(s)) return s.replace(pola, tujuan);
  return s;
}

// Port APP.qr prototipe: pola kotak deterministik dari sebuah seed.
export function qrSel(seed, jumlah = 81) {
  let s = Number(seed) || 7;
  const out = [];
  for (let i = 0; i < jumlah; i++) {
    s = (s * 9301 + 49297) % 233280;
    out.push(s / 233280 > 0.52);
  }
  return out;
}

// Cocokkan nama negara dari teks bebas (favorit lama menyimpan "🇮🇩 Indonesia").
export function cocokNegara(daftar, teks) {
  const bersih = (x) => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const q = bersih(teks);
  if (!q) return '';
  const kode = String(teks || '').toLowerCase();
  const ketemu = daftar.find((c) => bersih(c.name) === q || String(c.code).toLowerCase() === kode)
    || daftar.find((c) => bersih(c.name).includes(q) || q.includes(bersih(c.name)));
  return ketemu ? ketemu.code : '';
}

// "mm:ss" untuk sisa waktu order.
export function sisaWaktu(ms) {
  const left = Math.max(0, Number(ms) || 0);
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

// Label status order pada kartu order aktif.
export function labelStatusOrder(st) {
  return st === 'pending' ? 'Menunggu OTP'
    : st === 'success' ? 'Selesai'
      : st === 'canceled' ? 'Batal'
        : st === 'expired' ? 'Kedaluwarsa' : (st || '-');
}
