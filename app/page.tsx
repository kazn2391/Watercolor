import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import MasonryGrid from '@/components/MasonryGrid';
import AramaKutusu from '@/components/AramaKutusu';
import NewListings from './components/NewListings';
import { getCachedNewListings } from '@/lib/etsy-new-listings';
import { tumUrunler, kategoriOzetleri, temaOzetleri, magazaSayilari, yuvarla } from '@/lib/site-veri';
import { SORULAR } from '@/lib/site-metin';
import { generateAltText } from '@/lib/seo';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { toplam } = await tumUrunler(1);
  const title = 'Watercolor Clipart: ' + yuvarla(toplam) + ' PNG & JPG Sets to Download';
  const description = 'Shop ' + yuvarla(toplam) + ' watercolor clipart sets: cats, flowers, women, peeking animals and whimsical characters. Instant downloads for cards, stickers, shirts and journals.';
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: '/' },
    openGraph: { type: 'website', url: '/', siteName: 'Watercolor Clipart', title, description, images: ['/opengraph-image'] },
  };
}

export default async function HomePage() {
  const [{ urunler, toplam }, categories, temalar, magaza, newListings] = await Promise.all([
    tumUrunler(1), kategoriOzetleri(), temaOzetleri(), magazaSayilari(), getCachedNewListings(12),
  ]);
  const featured = urunler.slice(0, 40);
  const heroImages = featured.slice(0, 4);
  const sayi = yuvarla(toplam);

  return (
    <>
      {/* HERO */}
      <section className="relative pt-8 pb-16 md:pt-12 md:pb-24 overflow-hidden">
        <div className="container-x">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <div className="lg:col-span-7 min-w-0 relative z-10">
              <div className="inline-flex items-center gap-2 bg-bone border border-ink/10 rounded-full px-4 py-1.5 mb-6">
                <span className="text-lg" aria-hidden="true">✨</span>
                <span className="text-xs font-medium tracking-wide text-ink/70">
                  Digital watercolor art by SuzyFlowArt
                </span>
              </div>

              <h1 className="font-display text-display-xl font-light text-balance leading-[0.9]">
                Watercolor clipart that{' '}
                <em className="italic text-clay relative inline-block">
                  pops.
                  <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M2 8 Q50 2 100 6 T198 4" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
                  </svg>
                </em>
              </h1>

              <p className="mt-8 text-lg md:text-xl text-ink/70 max-w-xl text-pretty leading-relaxed">
                <strong className="text-ink">{sayi}</strong> watercolor clipart sets: floral cats, peeking
                animals, dreamy portraits and quirky little weirdos. Buy on Etsy, download instantly.
              </p>

              <div className="mt-8"><AramaKutusu /></div>

              <div className="mt-6 flex flex-wrap gap-3 items-center">
                <Link href="/shop" className="button-primary">
                  Explore everything
                </Link>
                <Link href="/watercolor-cat-clipart" className="pill !text-sm !py-3 !px-5">
                  🐱 Start with cats
                </Link>
              </div>

              <div className="mt-12 flex flex-wrap gap-6 md:gap-10 text-sm">
                {magaza ? (
                  <div>
                    <p className="font-display text-2xl text-ink">{yuvarla(magaza.satis)}</p>
                    <p className="text-eyebrow">Etsy sales</p>
                  </div>
                ) : null}
                {magaza?.puan ? (
                  <div>
                    <p className="font-display text-2xl text-ink">{magaza.puan.toFixed(1)} ⭐</p>
                    <p className="text-eyebrow">{magaza.yorum.toLocaleString('en-US')} Etsy reviews</p>
                  </div>
                ) : null}
                <div>
                  <p className="font-display text-2xl text-ink">{sayi}</p>
                  <p className="text-eyebrow">designs</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 relative h-[400px] md:h-[500px] lg:h-[600px]">
              {heroImages[0]?.main_image_url ? (
                <div className="absolute top-0 right-0 w-[55%] aspect-square rounded-3xl overflow-hidden shadow-2xl tilt-right hover-pop">
                  <Image
                    src={heroImages[0].main_image_url}
                    alt={generateAltText(heroImages[0])}
                    fill
                    sizes="(max-width: 1024px) 50vw, 30vw"
                    className="object-cover"
                    priority
                    fetchPriority="high"
                  />
                </div>
              ) : null}
              {heroImages[1]?.main_image_url ? (
                <div className="absolute top-[8%] left-0 w-[40%] aspect-square rounded-3xl overflow-hidden shadow-xl tilt-left hover-pop animate-float">
                  <Image
                    src={heroImages[1].main_image_url}
                    alt={generateAltText(heroImages[1])}
                    fill
                    sizes="(max-width: 1024px) 40vw, 22vw"
                    className="object-cover"
                  />
                </div>
              ) : null}
              {heroImages[2]?.main_image_url ? (
                <div className="absolute top-[42%] left-[18%] w-[45%] aspect-[4/5] rounded-3xl overflow-hidden shadow-2xl tilt-right hover-pop">
                  <Image
                    src={heroImages[2].main_image_url}
                    alt={generateAltText(heroImages[2])}
                    fill
                    sizes="(max-width: 1024px) 45vw, 25vw"
                    className="object-cover"
                  />
                </div>
              ) : null}
              {heroImages[3]?.main_image_url ? (
                <div className="absolute bottom-0 right-[8%] w-[42%] aspect-square rounded-3xl overflow-hidden shadow-xl tilt-left hover-pop">
                  <Image
                    src={heroImages[3].main_image_url}
                    alt={generateAltText(heroImages[3])}
                    fill
                    sizes="(max-width: 1024px) 42vw, 24vw"
                    className="object-cover"
                  />
                </div>
              ) : null}
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-rose/40 rounded-full blur-3xl -z-10" aria-hidden="true" />
              <div className="absolute bottom-0 left-0 w-40 h-40 bg-sage/30 rounded-full blur-3xl -z-10" aria-hidden="true" />
              <div className="absolute top-1/2 -right-8 w-24 h-24 bg-gold/30 rounded-full blur-2xl -z-10" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="py-12 md:py-16 border-y border-ink/8 bg-bone">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <h2 className="font-display text-3xl md:text-4xl font-light text-balance">
              Pick your <em className="italic text-clay">vibe.</em>
            </h2>
            <Link href="/categories" className="button-ghost">View all collections</Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {categories.slice(0, 8).map((cat) => (
              <Link
                key={cat.slug}
                href={'/' + cat.slug}
                className="group relative aspect-[5/6] overflow-hidden rounded-2xl bg-cream hover-pop"
              >
                {cat.resim ? (
                  <Image
                    src={cat.resim}
                    alt={cat.ad + ' watercolor clipart'}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <p className="text-cream/70 text-xs uppercase tracking-wider mb-1">
                    {cat.adet.toLocaleString('en-US')} designs
                  </p>
                  <h3 className="font-display text-xl md:text-2xl text-cream leading-tight">
                    {cat.ad}
                  </h3>
                </div>
              </Link>
            ))}
          </div>

          {temalar.length > 0 ? (
            <div className="mt-8 flex flex-wrap gap-2">
              {temalar.map((t) => (
                <Link key={t.slug} href={'/' + t.slug} prefetch={false} className="pill !text-sm !px-4 !py-2.5">{t.ad}</Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* MASONRY GRID - MOST LOVED */}
      <section className="py-16 md:py-24">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10 md:mb-12">
            <div>
              <p className="text-eyebrow mb-3">💫 Most loved</p>
              <h2 className="font-display text-display-md font-light text-balance leading-tight">
                Our most <em className="italic text-clay">favorited</em> clipart.
              </h2>
            </div>
            <Link href="/shop" className="button-ghost">See all {sayi}</Link>
          </div>

          {featured.length > 0 ? (
            <MasonryGrid listings={featured} priority={0} />
          ) : (
            <p className="text-center py-24 text-ink/50">
              Listings syncing — come back in a few minutes!
            </p>
          )}
        </div>
      </section>

      {/* FRESH FROM THE STUDIO */}
      <NewListings listings={newListings} />

      {/* HOW IT WORKS */}
      <section className="py-16 md:py-24 bg-bone">
        <div className="container-x">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <p className="text-eyebrow mb-4">⚡ How it works</p>
            <h2 className="font-display text-display-md font-light text-balance leading-[1.05]">
              Browse here.<br />
              Buy on <em className="italic text-clay">Etsy.</em><br />
              Download instantly.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6 md:gap-10">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-rose/40 flex items-center justify-center text-4xl" aria-hidden="true">
                🎨
              </div>
              <h3 className="font-display text-2xl font-light mb-3">01. Browse</h3>
              <p className="text-ink/70 text-sm leading-relaxed">
                Search by theme or scroll through {sayi} designs. Save your favorites
                to Pinterest while you decide.
              </p>
            </div>
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-sky/40 flex items-center justify-center text-4xl" aria-hidden="true">
                🛒
              </div>
              <h3 className="font-display text-2xl font-light mb-3">02. Buy on Etsy</h3>
              <p className="text-ink/70 text-sm leading-relaxed">
                Tap Buy on Etsy to complete checkout in the SuzyFlowArt shop.
                Etsy handles the secure payment.
              </p>
            </div>
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-sage/40 flex items-center justify-center text-4xl" aria-hidden="true">
                ⬇️
              </div>
              <h3 className="font-display text-2xl font-light mb-3">03. Download</h3>
              <p className="text-ink/70 text-sm leading-relaxed">
                Your files are ready on Etsy right after checkout. Print them, cut them,
                or drop them into Canva.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* USE CASES */}
      <section className="py-16 md:py-24">
        <div className="container-x">
          <div className="max-w-3xl mb-12">
            <p className="text-eyebrow mb-4">🎯 Perfect for</p>
            <h2 className="font-display text-display-md font-light text-balance leading-tight">
              Designed for <em className="italic text-clay">your projects.</em>
            </h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { emoji: '📓', label: 'Junk journals' },
              { emoji: '👕', label: 'T-shirt designs' },
              { emoji: '🎂', label: 'Greeting cards' },
              { emoji: '🏠', label: 'Wall prints' },
              { emoji: '📱', label: 'Phone wallpapers' },
              { emoji: '🎁', label: 'Gift wrap' },
              { emoji: '✂️', label: 'Stickers and decals' },
              { emoji: '📚', label: 'Scrapbooks' },
            ].map((item) => (
              <div key={item.label} className="bg-bone rounded-2xl p-5 flex items-center gap-3">
                <span className="text-2xl" aria-hidden="true">{item.emoji}</span>
                <span className="text-sm font-medium">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SIK SORULANLAR */}
      <section className="py-16 md:py-24 bg-bone border-t border-ink/8">
        <div className="container-x">
          <div className="max-w-3xl mx-auto">
            <h2 className="font-display text-display-md font-light text-balance leading-tight mb-8">
              Good to know <em className="italic text-clay">before you buy.</em>
            </h2>
            {SORULAR.map((x) => (
              <details key={x.s} className="border-t border-ink/10 py-5">
                <summary className="cursor-pointer text-lg font-medium">{x.s}</summary>
                <p className="mt-3 text-ink/75 leading-relaxed">{x.c}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 md:py-32 bg-ink text-cream relative overflow-hidden">
        <div className="absolute inset-0 opacity-10" aria-hidden="true">
          <div className="absolute top-10 left-10 w-32 h-32 bg-clay rounded-full blur-3xl" />
          <div className="absolute bottom-10 right-10 w-48 h-48 bg-rose rounded-full blur-3xl" />
        </div>

        <div className="container-x relative text-center">
          <p className="text-eyebrow !text-cream/60 mb-6">🎁 Ready to start?</p>
          <h2 className="font-display text-display-lg font-light text-balance max-w-4xl mx-auto leading-[0.95]">
            <em className="italic">Instant downloads.</em><br />
            No waiting. No shipping.<br />
            Just <em className="italic text-clay">art.</em>
          </h2>
          <p className="mt-8 text-cream/70 text-lg max-w-xl mx-auto">
            Every purchase happens securely on Etsy. Your files are ready as soon as checkout completes.
          </p>
          <div className="mt-10">
            <Link
              href="https://www.etsy.com/shop/SuzyFlowArt"
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-2 bg-cream text-ink px-8 py-4 rounded-full text-sm font-medium tracking-wide hover:bg-clay hover:text-cream transition-all hover:scale-105"
            >
              Shop on Etsy
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
