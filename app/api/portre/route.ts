import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { dosya, hazirlaBasla, portreDurum, sil, taslakBasla, yeniden, yukle } from '@/lib/portre';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Ozel portre ilanlari. GET: durum, ?id=&dosya=resim|cizim|foto|video&sira= onizleme.
// PUT ?id=&tur=cizim|foto: ornek yukler (jpg govde). POST {is, id}: hazirla, taslak, sil, yeniden.
async function calis(req: Request, f: () => Promise<Response>): Promise<Response> {
  const y = yetkiHatasi(req);
  if (y) return y;
  try { return await f(); } catch (e: any) { return NextResponse.json({ error: String(e.message || e).slice(0, 300) }, { status: 500 }); }
}
const durum = async () => NextResponse.json({ ilanlar: await portreDurum() }, { headers: { 'Cache-Control': 'no-store' } });
const turu = (t: string | null) => (t === 'foto' ? 'foto' : 'cizim') as 'foto' | 'cizim';

export const GET = (req: Request) => calis(req, async () => {
  const q = new URL(req.url).searchParams;
  if (!q.get('dosya')) return durum();
  return new Response(new Uint8Array(await dosya(q.get('id') || '', q.get('dosya')!, Number(q.get('sira')) || 0)), { headers: { 'Content-Type': q.get('dosya') === 'video' ? 'video/mp4' : 'image/jpeg', 'Cache-Control': 'no-store' } });
});
export const PUT = (req: Request) => calis(req, async () => {
  const q = new URL(req.url).searchParams;
  await yukle(q.get('id') || '', turu(q.get('tur')), Buffer.from(await req.arrayBuffer()));
  return durum();
});
export const POST = (req: Request) => calis(req, async () => {
  const g = await req.json().catch(() => ({})), id = String(g.id || '');
  if (g.is === 'hazirla') waitUntil((await hazirlaBasla(id))());
  else if (g.is === 'taslak') waitUntil((await taslakBasla(id))());
  else if (g.is === 'sil') await sil(id, turu(g.tur), Number(g.sira) || 0);
  else if (g.is === 'yeniden') await yeniden(id);
  else throw new Error('Gecersiz');
  return durum();
});
