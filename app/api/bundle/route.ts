import { NextResponse } from 'next/server';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { bundleListesi, bundleTaslak, diz, resimBak, resimEkle, resimListesi, taslakUnut } from '@/lib/bundle';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const hata = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function GET(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  try { return NextResponse.json(await bundleListesi()); } catch (e: any) { return hata(String(e.message || e).slice(0, 300), 500); }
}

export async function POST(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  const g = await req.json().catch(() => ({}));
  if (typeof g.id !== 'string' || !/^[a-z]{2,20}$/.test(g.id)) return hata('Gecersiz');
  try {
    // Her cagri kisa surer; bitmediyse sayfa "devam" gorup yeniden cagirir
    if (g.is === 'dene') return NextResponse.json(await diz(g.id, 60000, 3));
    if (g.is === 'diz') return NextResponse.json(await diz(g.id, 90000));
    if (g.is === 'taslak') return NextResponse.json(await bundleTaslak(g.id, 100000));
    if (g.is === 'resimler') return NextResponse.json(await resimListesi(g.id));
    if (g.is === 'resimBak' || g.is === 'resimEkle') {
      if (typeof g.grup !== 'string' || !/^[\w-]{5,60}$/.test(g.grup)) return hata('Gecersiz');
      if (g.is === 'resimBak') return NextResponse.json(await resimBak(g.id, g.grup, Math.floor(Number(g.tohum)) || 0));
      if (!Array.isArray(g.dosyalar) || !g.dosyalar.every((x: any) => typeof x === 'string')) return hata('Gecersiz');
      return NextResponse.json(await resimEkle(g.id, g.grup, g.dosyalar));
    }
    if (g.is === 'unut') { await taslakUnut(g.id); return NextResponse.json({ ok: true }); }
    return hata('Bilinmeyen islem');
  } catch (e: any) { return hata(String(e.message || e).slice(0, 300), 500); }
}
