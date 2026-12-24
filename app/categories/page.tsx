import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { kategoriOzetleri, temaOzetleri, type KoleksiyonOzeti } from '@/lib/site-veri';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Watercolor Clipart Categories & Themes',
  description: 'Find watercolor clipart by theme: cats, dogs, flowers, women, woodland animals, Christmas, Halloween, nurse, teacher, junk journal and more.',
  alternates: { canonical: '/categories' },
};

function Kart({ k, buyuk }: { k: KoleksiyonOzeti; buyuk?: boolean }) {
  return (
    <Link href={'/' + k.slug} prefetch={false} className={'group relative overflow-hidden rounded-3xl bg-ink/80 hover-pop ' + (buyuk ? 'aspect-[4/5]' : 'aspect-square')}>
      {k.resim ? (
        <Image src={k.resim} alt={k.ad + ' watercolor clipart'} fill sizes="(max-width: 1024px) 50vw, 25vw"
          className="object-cover transition-transform duration-700 group-hover:scale-110" />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 text-cream">
        <h3 className="font-display text-xl md:text-2xl font-light leading-tight">{k.ad}</h3>
        <p className="text-xs mt-1 text-cream/80">{k.adet.toLocaleString('en-US')} designs</p>
      </div>
    </Link>
  );
}

export default async function CategoriesPage() {
  const [kategoriler, temalar] = await Promise.all([kategoriOzetleri(), temaOzetleri()]);
  return (
    <>
      <section className="pt-10 pb-12 md:pt-16 md:pb-16 border-b border-ink/8 bg-bone">
        <div className="container-x">
          <h1 className="font-display text-display-lg font-light text-balance leading-[0.95]">
            Watercolor clipart by <em className="italic text-clay">theme.</em>
          </h1>
        </div>
      </section>
      <section className="py-12 md:py-20">
        <div className="container-x">
          <h2 className="font-display text-3xl font-light mb-6">Main collections</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
            {kategoriler.map((k) => <Kart key={k.slug} k={k} buyuk />)}
          </div>
          {temalar.length > 0 ? (
            <>
              <h2 className="font-display text-3xl font-light mt-16 mb-6">Popular themes</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6">
                {temalar.map((k) => <Kart key={k.slug} k={k} />)}
              </div>
            </>
          ) : null}
        </div>
      </section>
    </>
  );
}
