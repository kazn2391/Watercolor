import { NextResponse } from 'next/server';
import { getEtsyApiKeyHeader, getEtsyShopId } from '@/lib/etsy-auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const ETSY_API = 'https://api.etsy.com/v3/application';
const ADMIN_PASSWORD = 'Kuzey2391';

type Review = {
  listing_id: number;
  transaction_id: number;
  rating: number;
  review: string;
  language: string;
  create_timestamp: number;
};

async function fetchReviews(shopKey: string, limit: number): Promise<Review[]> {
  const shopId = getEtsyShopId(shopKey);
  const all: Review[] = [];
  let offset = 0;

  while (all.length < limit) {
    const take = Math.min(100, limit - all.length);
    const url =
      ETSY_API + '/shops/' + shopId + '/reviews' +
      '?limit=' + take + '&offset=' + offset;

    const res = await fetch(url, {
      headers: { 'x-api-key': getEtsyApiKeyHeader() },
      cache: 'no-store',
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error('Etsy reviews API ' + res.status + ': ' + text.slice(0, 250));
    }
    const data = JSON.parse(text);
    const results: Review[] = data.results || [];
    all.push(...results);
    if (results.length < take) break;
    offset += take;
    await new Promise((r) => setTimeout(r, 200));
  }

  return all.slice(0, limit);
}

// Etsy Kullanim Sartlari 6E (16 Aralik 2026): Etsy'den alinan icerik yapay zekaya verilemez.
// Bu yuzden cevaplar yildiza gore hazir kaliplardan gelir, yorum hicbir yere gonderilmez.
const KALIP: Record<string, string[]> = {
  iyi: [
    'Thank you so much! It makes our day to know you are happy with your clipart. Have fun creating!',
    'This made us smile, thank you! We hope your project turns out beautifully.',
    'So happy you like it! Thank you for taking the time to write to us.',
    'Thank you for your kind words! We would love to see you again soon.',
    'Yay, thank you! Wishing you lots of happy crafting hours.',
    'We really appreciate this, thank you! Enjoy every little drawing in your set.',
  ],
  sessiz: ['Thank you so much for the lovely rating!', 'Thank you! Happy crafting!', 'We appreciate it, thank you!', 'Thank you for stopping by our shop!'],
  dort: [
    'Thank you so much! If there is anything that would have made it perfect, please send us a message, we would love to know.',
    'Thank you for the kind rating! Tell us what we could do better and we will gladly work on it.',
  ],
  uc: ['Thank you for your honest feedback. Please send us a message and tell us what was missing, we would like to make it right.'],
  az: ['We are sorry this was not what you hoped for. Please send us a message so we can help with your files and make it right.'],
};
function hazirCevap(r: Review, sira: number): string {
  const l = KALIP[r.rating >= 5 ? ((r.review || '').trim() ? 'iyi' : 'sessiz') : r.rating === 4 ? 'dort' : r.rating === 3 ? 'uc' : 'az'];
  return l[sira % l.length];
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get('key') !== ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let shopKey = 'shop1';
  let limit = 100;
  let batchStart = 0;
  let batchSize = 10;

  try {
    const body = await req.json();
    shopKey = body.shopKey === 'shop2' ? 'shop2' : 'shop1';
    limit = Math.min(100, parseInt(body.limit) || 100);
    batchStart = parseInt(body.batchStart) || 0;
    batchSize = Math.min(15, parseInt(body.batchSize) || 10);
  } catch (e) {}

  try {
    const reviews = await fetchReviews(shopKey, limit);
    const slice = reviews.slice(batchStart, batchStart + batchSize);

    if (slice.length === 0) {
      return NextResponse.json({
        success: true,
        total: reviews.length,
        items: [],
        hasMore: false,
        nextStart: 0,
      });
    }

    const items = slice.map((r, i) => ({
      key: String(r.transaction_id || r.listing_id) + '_' + r.create_timestamp,
      listingId: r.listing_id,
      rating: r.rating,
      review: r.review || '',
      date: new Date(r.create_timestamp * 1000).toISOString().slice(0, 10),
      reply: hazirCevap(r, batchStart + i),
    }));

    const nextStart = batchStart + slice.length;

    return NextResponse.json({
      success: true,
      total: reviews.length,
      items,
      hasMore: nextStart < reviews.length,
      nextStart,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
