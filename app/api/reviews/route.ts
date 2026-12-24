import { claudeHarcama } from '@/lib/harcama';
import { NextResponse } from 'next/server';
import { getEtsyApiKeyHeader, getEtsyShopId } from '@/lib/etsy-auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const ETSY_API = 'https://api.etsy.com/v3/application';
const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages';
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

const TONE_GUIDE = `You write public replies to Etsy reviews for SuzyFlowArt, a watercolor clipart shop run by Suzan and Kursat.

VOICE: warm, human, a little playful. Like a small studio owner who genuinely reads every review. Never corporate, never templated-sounding.

HARD RULES:
- Max 2 sentences. Etsy review replies are public and short reads better.
- Never use the buyer's name (we don't have it).
- Never say "Dear customer" or "Valued customer".
- Vary the opening - do NOT start every reply the same way.
- No emojis in low-rating replies. At most one in 5-star replies.
- Never promise anything we can't deliver.

BY RATING:
- 5 stars: warm thanks. If the review mentions something specific (colors, cuteness, a project they made), echo THAT specific thing. Invite them back casually.
- 4 stars: thank them, then warmly ask what would have made it perfect - we actually want to know.
- 3 stars: acknowledge it fell short, offer direct help, invite them to message us.
- 1-2 stars: genuine apology, no excuses, offer a concrete fix (re-send files, help with the download, or a refund). Invite them to message us so we can make it right.
- Empty review text (rating only): keep it very short and friendly, no assumptions about what they thought.

If the review is in a language other than English, reply in THAT language.`;

async function generateReplies(reviews: Review[]): Promise<string[]> {
  const list = reviews
    .map((r, i) => {
      const txt = (r.review || '').trim();
      return (
        '[' + i + '] rating=' + r.rating +
        ' lang=' + (r.language || 'en') +
        ' text="' + (txt ? txt.replace(/"/g, "'").slice(0, 400) : '(no text)') + '"'
      );
    })
    .join('\n');

  const res = await fetch(ANTHROPIC_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY || '',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 3000,
      system: TONE_GUIDE,
      messages: [
        {
          role: 'user',
          content:
            'Write a reply for each review below.\n\n' + list +
            '\n\nOutput ONLY a JSON array of strings, one reply per review, same order. No markdown, no preamble.',
        },
      ],
    }),
  });

  const data = await res.json();
  await claudeHarcama('Yorum cevabı', data);
  if (!res.ok) {
    throw new Error('Claude hatasi: ' + JSON.stringify(data).slice(0, 250));
  }

  let text = '';
  for (const b of data.content || []) {
    if (b.type === 'text') text += b.text;
  }
  text = text.replace(/```json/g, '').replace(/```/g, '').trim();

  try {
    const arr = JSON.parse(text);
    if (!Array.isArray(arr)) throw new Error('dizi degil');
    return arr.map((x: any) => String(x));
  } catch (e) {
    throw new Error('Claude gecersiz JSON dondu: ' + text.slice(0, 250));
  }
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

    const replies = await generateReplies(slice);

    const items = slice.map((r, i) => ({
      key: String(r.transaction_id || r.listing_id) + '_' + r.create_timestamp,
      listingId: r.listing_id,
      rating: r.rating,
      review: r.review || '',
      date: new Date(r.create_timestamp * 1000).toISOString().slice(0, 10),
      reply: replies[i] || '',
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
