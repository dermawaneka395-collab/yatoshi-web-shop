'use client';
// Halaman kebijakan dan peraturan: statis, port dari prototype/kebijakan.html.
import Link from 'next/link';

// CSS khusus halaman ini, diambil apa adanya dari <style> di kepala prototype/kebijakan.html.
const gaya = `
  .legal { width: min(100% - 2 * var(--s-6), 760px); margin-inline: auto; padding: var(--s-8) 0 var(--s-9); }
  .legal h1 { margin-bottom: var(--s-4); }
  .legal > p { color: var(--ink); }
  .legal section { margin-top: var(--s-8); display: grid; gap: var(--s-3); }
  .legal h2 { font-size: var(--t-h3); }
  .legal ul { display: grid; gap: var(--s-2); }
  .legal li { display: grid; grid-template-columns: 12px minmax(0, 1fr); gap: var(--s-3); align-items: baseline; font-size: var(--t-body); }
  .legal li::before { content: ""; width: 5px; height: 5px; border-radius: 50%; background: var(--accent); }
  .legal .meta { font-size: var(--t-small); color: var(--muted); }
`;

export default function Kebijakan() {
  return (
    <>
      <style>{gaya}</style>
      <header className="app-top">
        <Link className="nav__logo" href="/"><span className="mark" data-mark="ring" aria-hidden="true"></span>Yatoshi</Link>
        <span className="app-top__link muted t-small">Kebijakan</span>
        <div className="app-top__right">
          <Link className="app-top__link" href="/masuk">Masuk</Link>
          <Link className="btn btn--primary" href="/dashboard">Beli nomor OTP</Link>
        </div>
      </header>
      <main className="legal">
        <h1>Kebijakan dan peraturan</h1>
        <p className="meta">Versi 1 · berlaku untuk order nomor OTP, produk digital dan panel di Yatoshi.</p>
        <p>Aturan ini menjelaskan apa yang terjadi pada order, saldo dan akunmu. Dengan memakai layanan, kamu menyetujui isi halaman ini.</p>

        <section>
          <h2>Kebijakan refund</h2>
          <ul>
            <li>Order nomor OTP yang batal atau kedaluwarsa tanpa OTP: saldo kembali otomatis.</li>
            <li>Nomor yang sudah menerima OTP tidak bisa direfund.</li>
            <li>Top up game yang gagal: saldo kembali.</li>
            <li>Bila status belum jelas, saldo ditahan sampai dicek admin.</li>
            <li>Salah memasukkan ID atau zone dan pesanan sudah sukses: tidak bisa direfund.</li>
            <li>Refund berbentuk saldo Yatoshi, bukan uang tunai.</li>
          </ul>
        </section>

        <section>
          <h2>Peraturan order</h2>
          <ul>
            <li>Periksa layanan, negara, produk, ID dan harga sebelum membeli.</li>
            <li>Keberhasilan OTP bergantung pada layanan tujuan dan tidak dijamin 100%.</li>
            <li>Nomor bersifat sementara, jangan dipakai untuk akun penting.</li>
            <li>Dilarang memakai layanan untuk penipuan atau perbuatan melanggar hukum.</li>
          </ul>
        </section>

        <section>
          <h2>Deposit</h2>
          <ul>
            <li>Bayar tepat sesuai total tagihan, termasuk kode unik.</li>
            <li>Bayar sebelum batas waktu invoice.</li>
            <li>Kendala deposit: laporkan lewat admin dengan bukti bayar.</li>
            <li>Saldo tidak hangus dan tidak punya biaya bulanan.</li>
          </ul>
        </section>

        <section>
          <h2>Akun dan data</h2>
          <ul>
            <li>Satu akun untuk satu orang. Jangan berbagi sandi.</li>
            <li>Data akun, saldo dan order tersimpan di server toko. Sesi login disimpan di perangkat kamu dan bisa diakhiri kapan saja dengan tombol Keluar.</li>
            <li>Nomor dan kode OTP hanya ditampilkan di akun yang membeli.</li>
            <li>Untuk pertanyaan soal data pribadi, hubungi admin lewat channel resmi.</li>
          </ul>
        </section>

        <section>
          <h2>Bantuan</h2>
          <p>Pantau pengumuman di <a className="link" href="https://t.me/informasinokosyatoshi">channel Yatoshi</a>. Sertakan ID order dari halaman riwayat saat melapor.</p>
        </section>
      </main>
    </>
  );
}
