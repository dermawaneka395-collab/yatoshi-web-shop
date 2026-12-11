import Berita from '../../components/berita/Berita.jsx';
import Toaster from '../../components/Toaster.jsx';

export const metadata = {
  title: 'Berita dan promo: Yatoshi shop',
  description: 'Berita server, harga dan deposit Yatoshi shop id, plus slot iklan dan promo dari mitra.',
};

export default function BeritaPage() {
  return (
    <>
      <Berita />
      <Toaster />
    </>
  );
}
