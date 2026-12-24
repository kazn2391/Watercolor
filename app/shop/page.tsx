import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import MasonryGrid from '@/components/MasonryGrid';
import AramaKutusu from '@/components/AramaKutusu';
import Sayfalama from '@/components/Sayfalama';
import { tumUrunler, SAYFA_BOYU, yuvarla } from '@/lib/site-veri';

export const revalidate = 3600;

type SP = { searchParams: { page?: string | string[]; q?: string | string[] } };
const tek = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) || '';

function oku(sp: SP['searchParams']) {
  const q = tek(sp.q).trim().slice(0, 60);
  const ham = tek(sp.page);
  const sayfa = ham === '' ? 1 : /^[1-9]\d{0,3}$/.test(ham) ? Number(ham) : 0;
  return { q, sayfa };
}
const adres = (q: string) => (n: number) => {
  const p = new URLSearchParams();
  if (q) p.set('q', q);
  if (n > 1) p.set('page', String(n));
  const s = p.toString();
  return s ? '/shop?' + s : '/shop';
};

export async function generateMetadata({ searchParams }: SP): Promise<Metadata> {
  const { q, sayfa } = oku(searchParams);
  if (q) return { title: 'Search: ' + q, robots: { index: false, follow: true } };
  const { toplam } = await tumUrunler(1);
  return {
    title: 'All Watercolor Clipart: ' + yuvarla(toplam) + ' Designs' + (sayfa > 1 ? ' (Page ' + sayfa + ')' : ''),
    description: 'Browse all ' + yuvarla(toplam) + ' watercolor clipart designs by SuzyFlowArt, from cats and flowers to holidays and junk journal kits. Instant digital downloads.',
    alternates: { canonical: adres('')(sayfa || 1) },
  };
}

export default async function ShopPage({ searchParams }: SP) {
  const { q, sayfa } = oku(searchParams);
  if (!sayfa) notFound();
  const { urunler, toplam } = await tumUrunler(sayfa, q);
  if (sayfa > 1 && urunler.length === 0) notFound();

  return (
    <>
      <section className="pt-10 pb-12 md:pt-16 md:pb-16 border-b border-ink/8 bg-bone">
        <div className="container-x">
          <p className="text-eyebrow mb-4">{q ? 'Search results' : 'All designs'}</p>
          <h1 className="font-display text-display-lg font-light text-balance leading-[0.95] break-words">
            {q ? <>“{q}”</> : 'All watercolor clipart'}
          </h1>
          <p className="mt-6 text-lg text-ink/70 max-w-2xl leading-relaxed">
            <strong>{toplam.toLocaleString('en-US')}</strong> {toplam === 1 ? 'design' : 'designs'}, sold as instant digital downloads on Etsy.
          </p>
          <div className="mt-8"><AramaKutusu deger={q} /></div>
        </div>
      </section>

      <section className="py-12 md:py-20">
        <div className="container-x">
          {urunler.length > 0 ? (
            <>
              <h2 className="sr-only">Designs</h2>
              <MasonryGrid listings={urunler} priority={2} />
              <Sayfalama sayfa={sayfa} toplam={Math.ceil(toplam / SAYFA_BOYU)} adres={adres(q)} />
            </>
          ) : (
            <div className="text-center py-20">
              <p className="text-ink/70 mb-6">No designs found. Try one simple word, such as cat, flower or gnome.</p>
              <Link href="/categories" className="button-primary">Browse categories</Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
