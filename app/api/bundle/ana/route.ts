import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { anaBaslat, anaDurumu } from '@/lib/bundle';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Paketin 4 ilan resmi (?id=paket)
// POST: yapimi baslatir, hemen doner. GET: durumu ve hazirsa kucuk onizlemeleri verir. Etsy'ye bir sey gitmez.
async function calis(req: Request, f: (id: string) => Promise<any>): Promise<Response> {
  const y = yetkiHatasi(req);
  if (y) return y;
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!/^[a-z]{2,20}$/.test(id)) return NextResponse.json({ error: 'Gecersiz' }, { status: 400 });
  try { return NextResponse.json(await f(id), { headers: { 'Cache-Control': 'no-store' } }); } catch (e: any) { return NextResponse.json({ error: String(e.message || e).slice(0, 300) }, { status: 500 }); }
}

export const GET = (req: Request) => calis(req, anaDurumu);

export const POST = (req: Request) => calis(req, async (id) => {
  const s = await anaBaslat(id);
  if (s.is) waitUntil(s.is);
  return s.durum;
});
