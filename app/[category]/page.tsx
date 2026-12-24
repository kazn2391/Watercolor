import KoleksiyonSayfasi, { koleksiyonMeta } from '@/components/KoleksiyonSayfasi';

export const revalidate = 3600;
export async function generateStaticParams() { return []; }

type P = { params: { category: string } };

export function generateMetadata({ params }: P) {
  return koleksiyonMeta(params.category, 1);
}

export default function CategoryPage({ params }: P) {
  return <KoleksiyonSayfasi slug={params.category} sayfa={1} />;
}
