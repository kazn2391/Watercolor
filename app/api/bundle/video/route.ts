import { NextResponse } from 'next/server';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { videoBak, videoEkle } from '@/lib/bundle';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Paket videosu. POST {id, tohum}: videoyu yapar ve geri verir (Etsy'ye gitmez).
// PUT ?id=...  govde mp4: izlenen videonun aynisini ilana koyar.
const hata = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
const idDogru = (x: unknown): x is string => typeof x === 'string' && /^[a-z]{2,20}$/.test(x);

export async function POST(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  const g = await req.json().catch(() => ({}));
  if (!idDogru(g.id)) return hata('Gecersiz');
  try {
    const v = await videoBak(g.id, Math.floor(Number(g.tohum)) || 1);
    return new Response(new Uint8Array(v), { headers: { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store' } });
  } catch (e: any) { console.error('[bundle-video]', e); return hata(String(e.message || e).slice(0, 300), 500); }
}

export async function PUT(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  const id = new URL(req.url).searchParams.get('id');
  if (!idDogru(id)) return hata('Gecersiz');
  try { return NextResponse.json(await videoEkle(id, Buffer.from(await req.arrayBuffer()))); } catch (e: any) { return hata(String(e.message || e).slice(0, 300), 500); }
}
