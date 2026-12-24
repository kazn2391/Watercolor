import { notFound, permanentRedirect } from 'next/navigation';
import KoleksiyonSayfasi, { koleksiyonMeta } from '@/components/KoleksiyonSayfasi';

export const revalidate = 3600;
export async function generateStaticParams() { return []; }

type P = { params: { category: string; page: string } };
const sayi = (s: string) => (/^[1-9]\d{0,3}$/.test(s) ? Number(s) : 0);

export async function generateMetadata({ params }: P) {
  const n = sayi(params.page);
  return n > 1 ? koleksiyonMeta(params.category, n) : {};
}

export default function CategoryPagedPage({ params }: P) {
  const n = sayi(params.page);
  if (!n) notFound();
  if (n === 1) permanentRedirect('/' + params.category);
  return <KoleksiyonSayfasi slug={params.category} sayfa={n} />;
}
