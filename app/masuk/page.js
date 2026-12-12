import Masuk from '../../components/masuk/Masuk.jsx';
import Toaster from '../../components/Toaster.jsx';

export const metadata = {
  title: 'Masuk atau daftar',
  description: 'Masuk ke akun Yatoshi lewat Google, email, Telegram, atau nomor HP (kode WhatsApp/SMS) untuk membeli nomor OTP, mengisi saldo lewat QRIS dan melihat riwayat order.',
};

export default function MasukPage() {
  return (
    <>
      <Masuk />
      <Toaster />
    </>
  );
}
