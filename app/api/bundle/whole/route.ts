import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { wsBaslat, wsDosya, wsDurum, wsGeri, wsKoy } from '@/lib/whole-shop';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Whole Shop ilanini 40000+ yapma.
// GET: durum, ?dosya=kapak|video onizleme. POST {is}: hazirla (Etsy'ye dokunmaz), koy, geri.
async function calis(req: Request, f: () => Promise<Response>): Promise<Response> {
  const y = yetkiHatasi(req);
  if (y) return y;
  try { return await f(); } catch (e: any) { return NextResponse.json({ error: String(e.message || e).slice(0, 300) }, { status: 500 }); }
}

export const GET = (req: Request) => calis(req, async () => {
  const d = new URL(req.url).searchParams.get('dosya');
  if (!d) return NextResponse.json(await wsDurum(), { headers: { 'Cache-Control': 'no-store' } });
  const { b, tur } = await wsDosya(d);
  return new Response(new Uint8Array(b), { headers: { 'Content-Type': tur, 'Cache-Control': 'no-store' } });
});

export const POST = (req: Request) => calis(req, async () => {
  const { is } = await req.json().catch(() => ({}));
  if (is === 'hazirla') { const s = await wsBaslat(); if (s.is) waitUntil(s.is); return NextResponse.json(s.durum); }
  if (is === 'koy') await wsKoy();
  else if (is === 'geri') await wsGeri();
  else return NextResponse.json({ error: 'Gecersiz' }, { status: 400 });
  return NextResponse.json(await wsDurum());
});
