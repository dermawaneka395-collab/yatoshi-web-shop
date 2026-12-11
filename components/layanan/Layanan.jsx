'use client';
// Halaman layanan: Nokos Web 1/2/3, SSM, Hostinger, dan Point & challenge.
import Link from 'next/link';
import AppShell from '../AppShell.jsx';
import RailMenu from '../RailMenu.jsx';
import { useGuard } from '../../lib/client-auth';
import { useSitus, linkAman } from '../../lib/situs';
import Ssm from './Ssm.jsx';
import Topup from './Topup.jsx';
import OtpWa from './OtpWa.jsx';

const NOKOS = ['nokos-web-1', 'nokos-web-2', 'nokos-web-3'];

const POINT_ATURAN = [
  'Setiap order berhasil: dapat 1 point.',
  'Setiap deposit berhasil: dapat 1 point.',
  'Challenge order 3 dalam 1 hari: dapat 2 point.',
  'Challenge deposit pertama kali: dapat 3 point.',
  'Kumpulkan 100 point, lalu tukarkan jadi saldo Rp1.000.',
];

function Nokos({ idx, data }) {
  const w = data && data.nokosWeb ? data.nokosWeb[idx] : null;
  return (
    <section className="layanan-kartu">
      <span className="tag">WhatsApp langsung</span>
      <h1>{(w && w.nama) || `Nokos Web ${idx + 1}`}</h1>
      <p>{(w && w.deskripsi) || 'Nomor WhatsApp untuk OTP, langsung dari stok yang tersedia.'}</p>
      <p className="muted">
        Daftar stok real-time dari provider akan tampil di halaman ini setelah koneksi provider aktif.
        Untuk sekarang, pembelian tetap lewat menu Beli nomor.
      </p>
      <Link className="btn btn--primary" href="/dashboard#beli">Beli nomor WhatsApp</Link>
    </section>
  );
}

function Hostinger({ data }) {
  const daftar = (data && data.hostinger) || [];
  return (
    <section className="layanan-kartu">
      <span className="tag">Partner</span>
      <h1>Hostinger</h1>
      <p>Paket server panel Pterodactyl, partner Dino, VIP &amp; Murid, dan produk lainnya.</p>
      {daftar.length === 0 ? (
        <p className="muted">Belum ada paket. Admin bisa menambahkannya di Panel admin → Situs.</p>
      ) : (
        <ul className="layanan-daftar">
          {daftar.map((h, i) => (
            <li key={i} className="layanan-kartu">
              <strong>{h.nama}</strong>
              {h.harga ? <span className="muted"> · {h.harga}</span> : null}
              {h.deskripsi ? <p>{h.deskripsi}</p> : null}
              {linkAman(h.link) ? (
                <a className="btn btn--secondary btn--sm" href={linkAman(h.link)} target="_blank" rel="noopener noreferrer nofollow">Lihat paket</a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Point() {
  return (
    <section className="layanan-kartu">
      <span className="tag">Segera hadir</span>
      <h1>Point &amp; challenge</h1>
      <ul className="layanan-daftar">
        {POINT_ATURAN.map((t) => <li key={t}>{t}</li>)}
      </ul>
      <p className="muted">Point otomatis tercatat setelah sistem point diaktifkan. Saldo point akan tampil di sini.</p>
    </section>
  );
}

function Segera({ judul, teks }) {
  return (
    <section className="layanan-kartu">
      <span className="tag">Segera hadir</span>
      <h1>{judul}</h1>
      <p>{teks}</p>
    </section>
  );
}

export default function Layanan({ slug }) {
  const session = useGuard();
  const data = useSitus();
  const idx = NOKOS.indexOf(slug);
  let judul = 'Layanan';
  let isi = <Segera judul="Layanan" teks="Halaman ini belum tersedia." />;
  if (idx >= 0) {
    judul = (data && data.nokosWeb && data.nokosWeb[idx] && data.nokosWeb[idx].nama) || `Nokos Web ${idx + 1}`;
    isi = <Nokos idx={idx} data={data} />;
  } else if (slug === 'hostinger') {
    judul = 'Hostinger';
    isi = <Hostinger data={data} />;
  } else if (slug === 'point') {
    judul = 'Point & challenge';
    isi = <Point />;
  } else if (slug === 'ssm') {
    judul = 'SSM';
    isi = <Ssm />;
  } else if (slug === 'app-premium') {
    judul = 'App Premium';
    isi = <Segera judul="App Premium" teks="Layanan app premium sedang disiapkan. Pantau terus, akan tampil di sini." />;
  } else if (slug === 'otp-wa') {
    judul = 'OTP WhatsApp';
    isi = <OtpWa />;
  } else if (slug === 'topup-game') {
    judul = 'Topup game';
    isi = <Topup />;
  }

  return (
    <AppShell title={judul} railLabel="Menu layanan" rail={<RailMenu />} session={session} pengguna>
      {isi}
    </AppShell>
  );
}
