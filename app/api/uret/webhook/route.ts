import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import crypto from 'crypto';
import { webhookImza } from '@/lib/uret-yetki';
import { resimSonuc } from '@/lib/uret';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// fal.ai resim bitince buraya haber verir. Ilk denemede 15 sn bekledigi icin
// hemen 200 donuyoruz, isi arkada surduruyoruz.
export async function POST(req: Request) {
  const u = new URL(req.url);
  const setId = u.searchParams.get('s') || '';
  const no = parseInt(u.searchParams.get('n') || '', 10);
  const imza = u.searchParams.get('t') || '';
  if (!/^uret_set_\d+$/.test(setId) || !(no >= 1 && no <= 99) || !process.env.FAL_KEY) {
    return NextResponse.json({ error: 'gecersiz' }, { status: 400 });
  }
  const dogru = webhookImza(setId, no);
  if (imza.length !== dogru.length || !crypto.timingSafeEqual(Buffer.from(imza), Buffer.from(dogru))) {
    return NextResponse.json({ error: 'imza' }, { status: 401 });
  }
  const govde = await req.json().catch(() => null);
  if (!govde) return NextResponse.json({ error: 'govde' }, { status: 400 });

  waitUntil(resimSonuc(setId, no, govde).catch((e) => console.error('[uret] webhook', setId, no, e)));
  return NextResponse.json({ ok: true });
}
