import { NextResponse } from 'next/server';
import { etsyIzinAdresi } from '@/lib/etsy-baglan';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const adminKey = url.searchParams.get('key');
  if (!process.env.CRON_SECRET || adminKey !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const shopParam = url.searchParams.get('shop') || '1';
  const rowId = shopParam === '2' ? 2 : 1;

  return NextResponse.redirect(await etsyIzinAdresi(rowId));
}
