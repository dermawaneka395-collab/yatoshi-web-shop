import Dashboard from '../../components/dashboard/Dashboard.jsx';
import Toaster from '../../components/Toaster.jsx';

export const metadata = {
  title: 'Dasbor pelanggan: Yatoshi shop Id',
  description: 'Dasbor Yatoshi: saldo, beli nomor OTP, deposit QRIS dan riwayat order dalam satu halaman  layanan otp Tercepat dan termurah Se Indonesia',
};

export default function DashboardPage() {
  return (
    <>
      <Dashboard />
      <Toaster />
    </>
  );
}
