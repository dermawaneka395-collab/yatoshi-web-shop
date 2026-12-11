import Admin from '../../components/admin/Admin.jsx';
import Toaster from '../../components/Toaster.jsx';

export const metadata = {
  title: 'Panel admin: Yatoshi',
  description: 'Panel admin Yatoshi: ringkasan penjualan, pengguna, order, deposit, produk dan pengaturan toko.',
};

export default function AdminPage() {
  return (
    <>
      <Admin />
      <Toaster />
    </>
  );
}
