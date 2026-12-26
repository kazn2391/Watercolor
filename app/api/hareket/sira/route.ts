import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { ilkSatanlar, siraIsle, zincir } from '@/lib/hareket-ilan';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Eski ilanlarin hareketlilerini sirayla hazirlar, is bitene kadar kendini cagirir.
// Etsy'de HICBIR SEYI degistirmez; o adim yalniz paneldeki dugmeyle olur.
export async function GET(req: Request) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli || req.headers.get('authorization') !== 'Bearer ' + gizli) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const adim = Number(new URL(req.url).searchParams.get('z')) || 1;
  try {
    if (new URL(req.url).searchParams.get('satan')) { await ilkSatanlar(); waitUntil(zincir(1)); return NextResponse.json({ ok: true }); }
    const devam = await siraIsle();
    if (devam && adim < 40) waitUntil(zincir(adim + 1));
    return NextResponse.json({ devam });
  } catch (e: any) {
    console.error('[hareket] sira', e);
    return NextResponse.json({ error: String(e.message || e).slice(0, 200) }, { status: 500 });
  }
}
