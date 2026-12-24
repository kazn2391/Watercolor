import type { Metadata } from 'next';
import type { Listing } from './supabase';

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.watercolorclipart.org';
const SITE_NAME = 'Watercolor Clipart';

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// Script icine guvenli JSON-LD yazimi
export function jsonLd(veri: object): { __html: string } {
  return { __html: JSON.stringify(veri).replace(/</g, '\\u003c') };
}

function kelimeSinirindaKes(s: string, en: number): string {
  if (s.length <= en) return s;
  const k = s.slice(0, en + 1);
  const son = k.lastIndexOf(' ');
  return k.slice(0, son > en * 0.5 ? son : en).replace(/[\s,;:&–-]+$/, '');
}

// Basligin ilk anlamli parcasi. "T-Shirt" gibi tireli kelimeleri bolmez.
export function kisaBaslik(title: string, en = 60): string {
  const ilk = title.split(/\s*\|\s*|\s+[-–—]\s+|\s*:\s+/)[0].trim();
  const temel = ilk.length >= 15 ? ilk : title;
  return kelimeSinirindaKes(temel.replace(/\s+,/g, ',').trim(), en);
}

// Urun bilgisi yalnizca ilanin kendi yazisindan cikarilir; bilinmeyen sey yazilmaz.
export function urunBilgisi(l: Listing) {
  const aciklama = stripHtml(l.description || '');
  const formatlar = (metin: string) => {
    const f: string[] = [];
    if (/\bPNGs?\b/i.test(metin)) f.push('PNG');
    if (/\bJPE?Gs?\b/i.test(metin)) f.push('JPG');
    return f;
  };
  const basliktan = formatlar(l.title);
  const format = basliktan.length > 0 ? basliktan : formatlar(aciklama);
  const adet = l.title.match(/^(\d[\d,]*\+?)\s/)?.[1] || null;
  // Karisik PNG+JPG setlerde JPG'ler seffaf olamaz; yalniz PNG setlerde soylenir
  const seffaf = format.length === 1 && format[0] === 'PNG' && /transparent/i.test(l.title + ' ' + aciklama);
  return { format, adet, seffaf };
}

export function generateUniqueDescription(l: Listing): string {
  const b = urunBilgisi(l);
  const ne = b.adet ? 'a digital set of ' + b.adet + ' designs' : 'a digital clipart set';
  const bicim = b.format.length > 0
    ? ' in ' + b.format.join(' and ') + ' format' + (b.seffaf ? ' with transparent backgrounds' : '')
    : '';
  const etiketler = (l.tags || []).filter((t) => t.length > 3).slice(0, 4).join(', ');
  return kisaBaslik(l.title, 80) + ' is ' + ne + bicim + ' by SuzyFlowArt.' +
    (etiketler ? ' Themes: ' + etiketler + '.' : '') +
    ' Buy on Etsy and download right after checkout.';
}

export function generateAltText(l: Listing, variant?: number): string {
  const b = kisaBaslik(l.title, 90);
  const ad = /clip ?art/i.test(b) ? b : b + ' clipart';
  return variant && variant > 0 ? ad + ', preview ' + (variant + 1) : ad;
}

export function buildListingMetadata(l: Listing): Metadata {
  const b = kisaBaslik(l.title);
  const title = /clip ?art/i.test(b) ? b : kisaBaslik(l.title, 50) + ' Clipart';
  const description = kelimeSinirindaKes(generateUniqueDescription(l), 158);
  const url = SITE_URL + '/listing/' + l.slug;
  const image = l.main_image_url || SITE_URL + '/opengraph-image';
  return {
    title,
    description,
    alternates: { canonical: url },
    // Etsy'de kapali urun Google'da gosterilmesin
    robots: l.state === 'active' ? undefined : { index: false, follow: true },
    openGraph: {
      type: 'website', title, description, url, siteName: SITE_NAME,
      images: [{ url: image, alt: generateAltText(l) }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

// NOT: Burada puan/yorum bilgisi BILEREK yok. Favori sayisini yorum gibi
// gostermek Google kurallarina aykiri ve siteye ceza getirebilir.
export function productJsonLd(l: Listing) {
  const resimler = (Array.isArray(l.images) ? l.images : []).slice(0, 5).map((i) => i.url).filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: l.title,
    description: generateUniqueDescription(l),
    image: resimler.length > 0 ? resimler : l.main_image_url ? [l.main_image_url] : [],
    sku: String(l.id),
    brand: { '@type': 'Brand', name: 'SuzyFlowArt' },
    category: 'Digital Art > Clipart',
    url: SITE_URL + '/listing/' + l.slug,
    ...(l.price ? {
      offers: {
        '@type': 'Offer',
        url: l.etsy_url,
        priceCurrency: l.currency_code || 'USD',
        price: l.price.toFixed(2),
        availability: l.state === 'active' ? 'https://schema.org/InStock' : 'https://schema.org/Discontinued',
        seller: { '@type': 'Organization', name: 'SuzyFlowArt' },
      },
    } : {}),
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem', position: i + 1, name: item.name, item: item.url,
    })),
  };
}

export function collectionJsonLd(ad: string, url: string, aciklama: string, urunler: Listing[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: ad,
    url,
    description: aciklama,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: urunler.slice(0, 48).map((l, i) => ({
        '@type': 'ListItem', position: i + 1, name: kisaBaslik(l.title, 90), url: SITE_URL + '/listing/' + l.slug,
      })),
    },
  };
}

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'SuzyFlowArt',
    alternateName: SITE_NAME,
    url: SITE_URL,
    logo: SITE_URL + '/logo.png',
    description: 'Watercolor clipart sets made with AI illustration tools and curated by SuzyFlowArt, sold on Etsy.',
    sameAs: [
      'https://www.etsy.com/shop/SuzyFlowArt',
      'https://www.instagram.com/suzyflowart',
      'https://www.pinterest.com/suzyflowart',
    ],
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: 'WatercolorClipart.org',
    url: SITE_URL,
  };
}
