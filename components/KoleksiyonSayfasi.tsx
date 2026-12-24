import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import MasonryGrid from '@/components/MasonryGrid';
import Sayfalama from '@/components/Sayfalama';
import { koleksiyonBul, koleksiyonUrunleri, kategoriOzetleri, temaOzetleri, yuvarla, SAYFA_BOYU, EN_AZ_TEMA_URUNU } from '@/lib/site-veri';
import { metinBul } from '@/lib/site-metin';
import { SITE_URL, jsonLd, breadcrumbJsonLd, collectionJsonLd } from '@/lib/seo';

const doldur = (s: string, n: number) => s.replace('{n}', yuvarla(n));
const adres = (slug: string) => (n: number) => (n === 1 ? '/' + slug : '/' + slug + '/' + n);

async function veri(slug: string, sayfa: number) {
  const k = await koleksiyonBul(slug);
  if (!k) return null;
  const { urunler, toplam } = await koleksiyonUrunleri(k, sayfa);
  if (urunler.length === 0 || (k.tema && toplam < EN_AZ_TEMA_URUNU)) return null;
  return { k, urunler, toplam, metin: metinBul(slug, k.ad, k.kategori?.description) };
}

export async function koleksiyonMeta(slug: string, sayfa: number): Promise<Metadata> {
  const v = await veri(slug, sayfa);
  if (!v) return { robots: { index: false } };
  const ek = sayfa > 1 ? ' (Page ' + sayfa + ')' : '';
  const title = doldur(v.metin.seo, v.toplam) + ek;
  const description = doldur(v.metin.aciklama, v.toplam);
  const url = SITE_URL + adres(slug)(sayfa);
  const resim = v.k.kategori?.hero_image_url || v.urunler[0]?.main_image_url;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website', title, description, url, siteName: 'Watercolor Clipart',
      images: resim ? [{ url: resim, alt: v.metin.baslik }] : ['/opengraph-image'],
    },
    twitter: { card: 'summary_large_image', title, description, images: resim ? [resim] : ['/opengraph-image'] },
  };
}

export default async function KoleksiyonSayfasi({ slug, sayfa }: { slug: string; sayfa: number }) {
  const v = await veri(slug, sayfa);
  if (!v) notFound();
  const { k, urunler, toplam, metin } = v;
  const sayfaSayisi = Math.ceil(toplam / SAYFA_BOYU);
  const [kategoriler, temalar] = await Promise.all([kategoriOzetleri(), temaOzetleri()]);
  const digerleri = [...kategoriler, ...temalar].filter((d) => d.slug !== slug);
  const url = SITE_URL + adres(slug)(sayfa);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbJsonLd([
        { name: 'Home', url: SITE_URL },
        { name: 'Categories', url: SITE_URL + '/categories' },
        { name: metin.baslik, url: SITE_URL + '/' + slug },
      ]))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(collectionJsonLd(metin.baslik, url, doldur(metin.aciklama, toplam), urunler))} />

      <section className="pt-10 pb-12 md:pt-16 md:pb-16 border-b border-ink/8 bg-bone">
        <div className="container-x">
          <nav className="text-eyebrow mb-6" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-clay">Home</Link>
            <span className="mx-2 text-ink/30">/</span>
            <Link href="/categories" className="hover:text-clay">Categories</Link>
            <span className="mx-2 text-ink/30">/</span>
            <span>{k.ad}</span>
          </nav>
          <div className="max-w-3xl">
            <h1 className="font-display text-display-lg font-light text-balance leading-[0.95]">
              {metin.baslik}
              {sayfa > 1 ? <span className="text-ink/50 text-2xl md:text-3xl ml-3">page {sayfa}</span> : null}
            </h1>
            {metin.giris && sayfa === 1 ? (
              <p className="mt-6 text-lg md:text-xl text-ink/70 max-w-2xl leading-relaxed text-pretty">{metin.giris}</p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="pill">{toplam.toLocaleString('en-US')} designs</span>
              <span className="pill">Instant download</span>
              <span className="pill">Sold on Etsy</span>
            </div>
          </div>
        </div>
      </section>

      <section className="py-12 md:py-20">
        <div className="container-x">
          <h2 className="sr-only">{k.ad} designs</h2>
          <MasonryGrid listings={urunler} priority={2} />
          <Sayfalama sayfa={sayfa} toplam={sayfaSayisi} adres={adres(slug)} />
        </div>
      </section>

      <section className="py-12 md:py-16 border-t border-ink/8 bg-bone">
        <div className="container-x">
          {metin.detay.length > 0 && sayfa === 1 ? (
            <div className="max-w-3xl mb-12">
              <h2 className="font-display text-2xl md:text-3xl font-light text-balance mb-4">
                Using {metin.baslik.charAt(0).toLowerCase() + metin.baslik.slice(1)}
              </h2>
              <div className="text-ink/80 leading-relaxed space-y-3">
                {metin.detay.map((p) => <p key={p}>{p}</p>)}
              </div>
            </div>
          ) : null}
          <h2 className="font-display text-2xl md:text-3xl font-light mb-5">More collections</h2>
          <div className="flex flex-wrap gap-2">
            {digerleri.map((d) => (
              <Link key={d.slug} href={'/' + d.slug} prefetch={false} className="pill !text-sm !px-4 !py-2.5">{d.ad}</Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
