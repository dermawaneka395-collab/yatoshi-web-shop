import Masuk from '../../components/masuk/Masuk.jsx';
import Toaster from '../../components/Toaster.jsx';

export const metadata = {
  title: 'Masuk atau daftar: Yatosh shop idi',
  description: 'Masuk ke akun Yatoshi lewat email atau Telegram untuk membeli nomor OTP, mengisi saldo lewat QRIS dan melihat riwayat order.',
};

export default function MasukPage() {
  return (
    <>
      <Masuk />
      <Toaster />
    </>
  );
}
