import Layanan from '../../../components/layanan/Layanan.jsx';

export default async function Page({ params }) {
  const { slug } = await params;
  return <Layanan slug={slug} />;
}
