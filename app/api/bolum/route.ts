import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { baslat, bolumDurum, bolumIci, degistir, planBaslat, planYap, zincir } from '@/lib/bolum';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Dukkan bolumleri. GET: durum, ?ic=bolum ilan listesi. POST {is}: denetle (dokunmaz), degistir, uygula, geri.
async function calis(req: Request, f: () => Promise<any>): Promise<Response> {
  const y = yetkiHatasi(req);
  if (y) return y;
  try { return NextResponse.json(await f(), { headers: { 'Cache-Control': 'no-store' } }); } catch (e: any) { return NextResponse.json({ error: String(e.message || e).slice(0, 300) }, { status: 500 }); }
}

export const GET = (req: Request) => calis(req, async () => {
  const q = new URL(req.url).searchParams, ic = q.get('ic');
  return ic ? { ilanlar: await bolumIci(ic) } : bolumDurum(!!q.get('hafif'));
});

export const POST = (req: Request) => calis(req, async () => {
  const g = await req.json().catch(() => ({}));
  if (g.is === 'denetle') { if (await planBaslat()) waitUntil(planYap()); }
  else if (g.is === 'degistir') await degistir(Number(g.no), String(g.id));
  else if (g.is === 'uygula' || g.is === 'geri') { await baslat(g.is === 'geri' ? 'geri' : 'ileri'); waitUntil(zincir(1)); }
  else throw new Error('Gecersiz');
  return bolumDurum();
});
