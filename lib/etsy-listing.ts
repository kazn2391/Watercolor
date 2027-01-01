import { getValidEtsyToken, getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from './etsy-auth';

const ETSY_API = 'https://api.etsy.com/v3/application';

const FIXED_PRICE = 2.22;
const FIXED_QUANTITY = 100;

interface CreateInput {
  title: string;
  description: string;
  tags: string[];
  taxonomyId: number;
  materials?: string[];
  styles?: string[];
  shopSectionId?: number;
  price?: number; // verilmezse clipart fiyati
  isSupply?: boolean; // hazir urunlerde false
  siparisle?: boolean; // dosyasiz, siparis gelince yapilan dijital urun
  adet?: number;
}

// Taxonomy agacini bir kez cekip bellekte tut (her cagride tekrar cekmesin)
let taxonomyCache: any[] | null = null;

async function getTaxonomyTree(): Promise<any[]> {
  if (taxonomyCache) return taxonomyCache;
  const res = await fetch(ETSY_API + '/seller-taxonomy/nodes', {
    headers: { 'x-api-key': getEtsyApiKeyHeader() },
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Taxonomy alinamadi: ' + JSON.stringify(data).slice(0, 200));
  taxonomyCache = data.results || [];
  return taxonomyCache!;
}

/**
 * Taxonomy agacinda isimle arama yapar.
 * needles: aranacak isim parcalari (kucuk harf). Sirayla denenir.
 */
async function findTaxonomyIdByName(needles: string[]): Promise<number | null> {
  const tree = await getTaxonomyTree();

  function search(nodes: any[], needle: string): number | null {
    for (const n of nodes || []) {
      if (n.name && n.name.toLowerCase().indexOf(needle) !== -1) return n.id;
      if (n.children) {
        const r = search(n.children, needle);
        if (r) return r;
      }
    }
    return null;
  }

  for (const needle of needles) {
    const id = search(tree, needle);
    if (id) return id;
  }
  return null;
}

export async function findClipArtTaxonomyId(): Promise<number> {
  const id = await findTaxonomyIdByName(['clip art']);
  if (!id) throw new Error('Clip Art taxonomy bulunamadi');
  return id;
}

export async function findDigitalPrintsTaxonomyId(): Promise<number> {
  const id = await findTaxonomyIdByName(['digital prints', 'digital print']);
  if (!id) throw new Error('Digital Prints taxonomy bulunamadi');
  return id;
}

/**
 * categoryMode: 'clipart' (varsayilan) veya 'digital_prints'
 */
export async function findTaxonomyIdForMode(categoryMode: string): Promise<number> {
  if (categoryMode === 'digital_prints') {
    return findDigitalPrintsTaxonomyId();
  }
  return findClipArtTaxonomyId();
}

export async function createDraftListing(input: CreateInput, shopKey: string = 'shop1'): Promise<number> {
  const shopId = getEtsyShopId(shopKey);

  // Etsy bu donemi her yil kaydiriyor (2020_2026 -> 2020_2027). Yeni yilda hangisi
  // gecerliyse o kullanilir, yoksa 1 Ocak'ta butun taslaklar dururdu.
  const yil = new Date().getUTCFullYear();
  const donemler = input.siparisle ? ['made_to_order'] : ['2020_' + yil, '2020_' + (yil - 1), '2020_' + (yil + 1)];

  return withEtsyTokenRetry(shopKey, async (token) => {
    const body = new URLSearchParams();
    body.append('quantity', String(input.adet || FIXED_QUANTITY));
    body.append('title', input.title);
    body.append('description', input.description);
    body.append('price', String(input.price || FIXED_PRICE));
    body.append('who_made', 'i_did');
    body.append('taxonomy_id', String(input.taxonomyId));
    body.append('is_supply', input.isSupply === false ? 'false' : 'true');
    body.append('type', 'download');
    body.append('should_auto_renew', 'true');
    body.append('state', 'draft');
    body.append('tags', input.tags.slice(0, 13).join(','));

    if (input.materials && input.materials.length > 0) {
      body.append('materials', input.materials.slice(0, 13).join(','));
    }
    if (input.styles && input.styles.length > 0) {
      body.append('styles', input.styles.slice(0, 2).join(','));
    }
    if (input.shopSectionId) {
      body.append('shop_section_id', String(input.shopSectionId));
    }

    let son = '';
    for (const donem of donemler) {
      body.set('when_made', donem);
      const res = await fetch(
        ETSY_API + '/shops/' + shopId + '/listings',
        {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + token,
            'x-api-key': getEtsyApiKeyHeader(),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
        }
      );
      const data = await res.json();
      if (res.ok && data.listing_id) return data.listing_id as number;
      son = JSON.stringify(data).slice(0, 400);
      if (!/when_made/i.test(son)) break;
    }
    throw new Error('createDraftListing basarisiz: ' + son);
  });
}

/** Musterinin siparis verirken dolduracagi kutular (foto yukleme dahil). Ilandaki eskilerin yerine gecer. */
export async function soruKoy(listingId: number, sorular: any[], shopKey: string = 'shop1'): Promise<void> {
  await withEtsyTokenRetry(shopKey, async (token) => {
    const res = await fetch(ETSY_API + '/shops/' + getEtsyShopId(shopKey) + '/listings/' + listingId + '/personalization?supports_multiple_personalization_questions=true', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'x-api-key': getEtsyApiKeyHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ personalization_questions: sorular }),
    });
    if (!res.ok) throw new Error('Foto kutusu eklenemedi (' + res.status + '): ' + (await res.text()).slice(0, 200));
  });
}

/** Tam kategori yoluyla arar: son ad birebir, oncekiler yolun icinde olmali. */
export async function kategoriBul(yollar: string[][]): Promise<{ id: number; yol: string } | null> {
  const duz = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
  const hepsi: { id: number; yol: string[] }[] = [];
  const gez = (l: any[], ust: string[]) => { for (const n of l || []) { const y = [...ust, n.name || '']; hepsi.push({ id: n.id, yol: y }); gez(n.children, y); } };
  gez(await getTaxonomyTree(), []);
  for (const aranan of yollar) {
    const son = duz(aranan[aranan.length - 1]);
    const b = hepsi.find((h) => duz(h.yol[h.yol.length - 1]) === son && aranan.every((a) => h.yol.some((y) => duz(y) === duz(a))));
    if (b) return { id: b.id, yol: b.yol.join(' > ') };
  }
  return null;
}

export async function updateListingProperty(
  listingId: number,
  propertyId: number,
  valueIds: number[],
  values: string[],
  shopKey: string = 'shop1'
): Promise<boolean> {
  try {
    const shopId = getEtsyShopId(shopKey);
    return await withEtsyTokenRetry(shopKey, async (token) => {
      const body = new URLSearchParams();
      body.append('value_ids', valueIds.join(','));
      body.append('values', values.join(','));

      const res = await fetch(
        ETSY_API + '/shops/' + shopId + '/listings/' + listingId + '/properties/' + propertyId,
        {
          method: 'PUT',
          headers: {
            Authorization: 'Bearer ' + token,
            'x-api-key': getEtsyApiKeyHeader(),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
        }
      );
      if (!res.ok) {
        const t = await res.text();
        if (res.status === 401) throw new Error('401 invalid_token: ' + t.slice(0, 100));
        return false;
      }
      return true;
    });
  } catch (e) {
    return false;
  }
}

export async function uploadListingImage(
  listingId: number,
  imageBuffer: Buffer,
  rank: number,
  altText: string,
  shopKey: string = 'shop1'
): Promise<void> {
  const shopId = getEtsyShopId(shopKey);

  return withEtsyTokenRetry(shopKey, async (token) => {
    const form = new FormData();
    const bytes = new Uint8Array(imageBuffer);
    const blob = new Blob([bytes], { type: 'image/png' });
    form.append('image', blob, 'design-' + rank + '.png');
    form.append('rank', String(rank));
    if (altText) {
      form.append('alt_text', altText.slice(0, 250));
    }

    const res = await fetch(
      ETSY_API + '/shops/' + shopId + '/listings/' + listingId + '/images',
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'x-api-key': getEtsyApiKeyHeader(),
        },
        body: form,
      }
    );
    if (!res.ok) {
      const t = await res.text();
      throw new Error('Resim ' + rank + ' yuklenemedi: ' + t.slice(0, 200));
    }
  });
}

export async function uploadListingFile(
  listingId: number,
  pdfBuffer: Buffer,
  fileName: string,
  shopKey: string = 'shop1',
  mimeType: string = 'application/pdf'
): Promise<void> {
  const shopId = getEtsyShopId(shopKey);

  return withEtsyTokenRetry(shopKey, async (token) => {
    const form = new FormData();
    const bytes = new Uint8Array(pdfBuffer);
    const blob = new Blob([bytes], { type: mimeType });
    form.append('file', blob, fileName);
    form.append('name', fileName);

    const res = await fetch(
      ETSY_API + '/shops/' + shopId + '/listings/' + listingId + '/files',
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'x-api-key': getEtsyApiKeyHeader(),
        },
        body: form,
      }
    );
    if (!res.ok) {
      const t = await res.text();
      throw new Error('PDF yuklenemedi: ' + t.slice(0, 200));
    }
  });
}

export async function uploadListingVideo(
  listingId: number,
  videoBuffer: Buffer,
  fileName: string,
  shopKey: string = 'shop1'
): Promise<void> {
  const shopId = getEtsyShopId(shopKey);

  return withEtsyTokenRetry(shopKey, async (token) => {
    const form = new FormData();
    const bytes = new Uint8Array(videoBuffer);
    const blob = new Blob([bytes], { type: 'video/mp4' });
    form.append('video', blob, fileName);
    form.append('name', fileName);

    const res = await fetch(
      ETSY_API + '/shops/' + shopId + '/listings/' + listingId + '/videos',
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'x-api-key': getEtsyApiKeyHeader(),
        },
        body: form,
      }
    );
    if (!res.ok) {
      const t = await res.text();
      throw new Error('Video yuklenemedi: ' + t.slice(0, 200));
    }
  });
}
