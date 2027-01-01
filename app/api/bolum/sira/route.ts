import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { ilerle, zincir } from '@/lib/bolum';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Kursat'in baslattigi bolum isini surdurur, bitene kadar kendini cagirir. Kendi basina hicbir sey baslatmaz.
export async function GET(req: Request) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli || req.headers.get('authorization') !== 'Bearer ' + gizli) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const adim = Number(new URL(req.url).searchParams.get('z')) || 1;
  const is = async () => { if ((await ilerle(270000)) && adim < 12) await zincir(adim + 1); };
  waitUntil(is());
  return NextResponse.json({ ok: true });
}
