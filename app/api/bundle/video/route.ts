import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { videoBaslat, videoDurumu, videoEkle, videoOku } from '@/lib/bundle';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Paket videosu (?id=paket)
// POST: yapimi baslatir, hemen doner. GET: durumu soyler, &dosya=1 ile videoyu verir. PUT: ilana koyar.
const hata = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

async function calis(req: Request, f: (id: string, u: URL) => Promise<Response>): Promise<Response> {
  const y = yetkiHatasi(req);
  if (y) return y;
  const u = new URL(req.url), id = u.searchParams.get('id') || '';
  if (!/^[a-z]{2,20}$/.test(id)) return hata('Gecersiz');
  try { return await f(id, u); } catch (e: any) { return hata(String(e.message || e).slice(0, 300), 500); }
}

export const GET = (req: Request) => calis(req, async (id, u) => (u.searchParams.get('dosya')
  ? new Response(new Uint8Array(await videoOku(id)), { headers: { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store' } })
  : NextResponse.json(await videoDurumu(id))));

export const POST = (req: Request) => calis(req, async (id) => {
  const s = await videoBaslat(id);
  if (s.is) waitUntil(s.is);
  return NextResponse.json(s.durum);
});

export const PUT = (req: Request) => calis(req, async (id) => NextResponse.json(await videoEkle(id)));
