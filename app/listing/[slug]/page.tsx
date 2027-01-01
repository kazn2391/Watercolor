import { notFound, permanentRedirect } from 'next/navigation';
import { cache } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { supabase } from '@/lib/supabase';
import { SITE_URL, buildListingMetadata, productJsonLd, breadcrumbJsonLd, jsonLd, stripHtml, generateAltText, generateUniqueDescription, urunBilgisi, kisaBaslik } from '@/lib/seo';
import { urunBul, koleksiyonUrunleri } from '@/lib/site-veri';
import { GIZLI_KATEGORILER } from '@/lib/site-metin';
import ListingCard from '@/components/ListingCard';
import PinShareButton from '@/components/PinShareButton';

export const revalidate = 14400; // Etsy sarti: ilan bilgisi 6 saatten eski gosterilmez
// Bos liste: her urun sayfasi ilk ziyarette uretilip onbellege alinir
export async function generateStaticParams() { return []; }

const bul = cache(urunBul);

// Bir urun birden fazla kategorideyse en belirgin olani one al
const ONCELIK = ['shop-bundles', 'peeking-art', 'watercolor-cat-clipart', 'christmas-halloween', 'easter-valentine',
  'birthday-celebration', 'mystic-religious', 'nursery-art', 'woman-art', 'quirky-whimsical', 'junk-journal-sticker', 'sublimation', 'cliparts'];
const sira = (slug: string) => (ONCELIK.indexOf(slug) + 1 || 99);

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const { urun } = await bul(params.slug);
  return urun ? buildListingMetadata(urun) : { robots: { index: false } };
}

export default async function ListingPage({ params }: { params: { slug: string } }) {
  const { urun: listing, yonlendir } = await bul(params.slug);
  if (!listing) notFound();
  if (yonlendir) permanentRedirect('/listing/' + listing.slug);

  const aktif = listing.state === 'active';
  const { data: categoryLinks } = await supabase
    .from('listing_categories').select('categories(*)').eq('listing_id', listing.id);
  const categories = (categoryLinks || []).map((cl: any) => cl.categories)
    .filter((c: any) => c && !GIZLI_KATEGORILER.includes(c.slug))
    .sort((a: any, b: any) => sira(a.slug) - sira(b.slug));
  const firstCategory = categories[0];

  const related = firstCategory
    ? (await koleksiyonUrunleri({ slug: firstCategory.slug, ad: firstCategory.name, kategori: firstCategory }, 1, 9))
        .urunler.filter((u) => u.id !== listing.id).slice(0, 8)
    : [];

  const productLd = productJsonLd(listing);
  const breadcrumb = breadcrumbJsonLd([
    { name: 'Home', url: SITE_URL },
    ...(firstCategory ? [{ name: firstCategory.name, url: `${SITE_URL}/${firstCategory.slug}` }] : []),
    { name: kisaBaslik(listing.title, 80), url: `${SITE_URL}/listing/${listing.slug}` },
  ]);

  const uniqueDesc = generateUniqueDescription(listing);
  const etsyDesc = stripHtml(listing.description || '');
  const bilgi = urunBilgisi(listing);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(productLd)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumb)} />

      <section className="pt-6 md:pt-10 pb-12 md:pb-20">
        <div className="container-x">
          <nav className="text-eyebrow mb-6">
            <Link href="/" className="hover:text-clay">Home</Link>
            {firstCategory && (
              <>
                <span className="mx-2 text-ink/30">/</span>
                <Link href={`/${firstCategory.slug}`} className="hover:text-clay">{firstCategory.name}</Link>
              </>
            )}
            <span className="mx-2 text-ink/30">/</span>
            <span className="text-ink/50">{kisaBaslik(listing.title, 40)}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12">
            <div className="lg:col-span-7">
              <div className="space-y-3">
                {listing.main_image_url && (
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-bone">
                    <Image src={listing.main_image_url} alt={generateAltText(listing)}
                      fill sizes="(max-width: 1024px) 100vw, 60vw" className="object-cover" priority />
                  </div>
                )}
                {Array.isArray(listing.images) && listing.images.length > 1 && (
                  <div className="grid grid-cols-4 gap-2">
                    {listing.images.slice(1, 9).map((img: any, i: number) => (
                      <a key={i} href={img.url_full || img.url} target="_blank" rel="noopener" aria-label={'Open preview ' + (i + 2)}
                        className="relative aspect-square rounded-xl overflow-hidden bg-bone block">
                        <Image src={img.url} alt={generateAltText(listing, i + 1)}
                          fill sizes="(max-width: 1024px) 25vw, 15vw" className="object-cover" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 lg:sticky lg:top-28 self-start">
              {listing.on_sale && listing.discount_percent && (
                <div className="badge mb-4">−{listing.discount_percent}% Off</div>
              )}

              <h1 className="font-display text-3xl md:text-4xl font-light text-balance leading-tight">
                {listing.title}
              </h1>

              {aktif ? (
                <>
                  {listing.price ? (
                    <>
                      <div className="mt-6 flex items-baseline gap-3">
                        <span className="font-display text-4xl text-ink">${listing.price.toFixed(2)}</span>
                        {listing.on_sale && listing.original_price && (
                          <span className="text-ink/50 line-through text-lg">${listing.original_price.toFixed(2)}</span>
                        )}
                      </div>
                      <p className="text-eyebrow mt-1">{listing.currency_code} · Instant digital download</p>
                    </>
                  ) : null}
                  <div className="mt-8 space-y-3">
                    <a href={listing.etsy_url} target="_blank" rel="noopener" className="button-primary w-full text-base !py-4">
                      Buy on Etsy →
                    </a>
                    <PinShareButton listing={listing} />
                  </div>
                  <p className="mt-4 text-xs text-ink/60 text-center">
                    Secure checkout on Etsy · Download right after purchase
                  </p>
                </>
              ) : (
                <div className="mt-6 p-6 bg-bone rounded-2xl">
                  <p className="font-medium mb-2">This design is not available right now.</p>
                  <p className="text-sm text-ink/70 mb-5">Have a look at similar designs below, or browse the full shop.</p>
                  <Link href={firstCategory ? '/' + firstCategory.slug : '/shop'} className="button-primary">See similar designs</Link>
                </div>
              )}

              <div className="mt-10 pt-8 border-t border-ink/10">
                <h2 className="text-eyebrow mb-3">About this design</h2>
                <p className="text-ink/80 leading-relaxed">{uniqueDesc}</p>
                <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                  {bilgi.adet ? <><dt className="text-ink/60">Designs</dt><dd>{bilgi.adet}</dd></> : null}
                  {bilgi.format.length > 0 ? <><dt className="text-ink/60">File type</dt><dd>{bilgi.format.join(' and ')}</dd></> : null}
                  <dt className="text-ink/60">Delivery</dt><dd>Digital download from Etsy, nothing is shipped</dd>
                </dl>
              </div>

              {etsyDesc && etsyDesc.length > 50 && (
                <div className="mt-8 pt-6 border-t border-ink/10">
                  <h2 className="text-eyebrow mb-3">Full details</h2>
                  <p className="text-ink/70 text-sm leading-relaxed whitespace-pre-line ">
                    {etsyDesc.slice(0, 1000)}{etsyDesc.length > 1000 ? '…' : ''}
                  </p>
                </div>
              )}

              {categories.length > 0 && (
                <div className="mt-8 pt-6 border-t border-ink/10">
                  <p className="text-eyebrow mb-3">Find more like this</p>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((c: any) => (
                      <Link key={c.slug} href={'/' + c.slug} prefetch={false} className="pill !text-sm !px-4 !py-2">{c.name}</Link>
                    ))}
                  </div>
                </div>
              )}

              {listing.tags && listing.tags.length > 0 && (
                <div className="mt-8 pt-6 border-t border-ink/10">
                  <p className="text-eyebrow mb-3">Tags</p>
                  <div className="flex flex-wrap gap-2">
                    {listing.tags.slice(0, 13).map((tag: string) => (
                      <span key={tag} className="pill">{tag}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="py-16 md:py-20 border-t border-ink/8 bg-bone">
          <div className="container-x">
            <p className="text-eyebrow mb-3">You might also love</p>
            <h2 className="font-display text-3xl md:text-4xl font-light mb-10 text-balance">
              More <em className="italic text-clay">{firstCategory?.name.toLowerCase()}</em>
            </h2>
            <div className="masonry-grid">
              {related.map((r, i) => (
                <ListingCard key={r.id} listing={r} index={i} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
