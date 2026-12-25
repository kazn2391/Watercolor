import { NextResponse } from 'next/server';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { resimAdres } from '@/lib/paket';
import { ekle, kapakDuzelt, kapakGeriAl, kapakHazirla, kapakKoy, kapaklariOku, kpkMi, listedenCikar, simdikiler, takilanlariAc } from '@/lib/kapak-yenile';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

const hata = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function GET(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  try {
    const l = await kapaklariOku();
    await takilanlariAc(l);
    const s = await simdikiler(l);
    return NextResponse.json({
      kapaklar: l.map((x) => {
        const r = x.result, n = s[String(r.listingId)];
        return {
          id: x.id, status: x.status, error: x.error, listingId: r.listingId, baslik: r.baslik || '', dukkan: r.dukkan, satir1: r.satir1 || '', satir2: r.satir2 || '', adet: r.adet ?? '', tur: r.tur || 'PNG',
          goruntulenme: r.goruntulenme, favori: r.favori, degisti: r.degisti || 0,
          artis: n && r.degisti ? { g: Math.max(0, n.g - (r.onceki || 0)), f: n.f - (r.oncekiFavori || 0) } : null,
          eski: r.eskiDosya ? resimAdres(r.eskiDosya) : '', yeni: r.yeniDosya && r.surum ? resimAdres(r.yeniDosya) + '&v=' + r.surum : '',
        };
      }),
    });
  } catch (e: any) { return hata(String(e.message || e).slice(0, 300), 500); }
}

export async function POST(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  const g = await req.json().catch(() => ({}));
  try {
    if (g.is === 'ekle') return NextResponse.json(await ekle(String(g.metin || '').slice(0, 8000)));
    if (!kpkMi(g.id)) return hata('Gecersiz');
    const yazi = (x: any) => (typeof x === 'string' ? x.slice(0, 300) : undefined);
    switch (g.is) {
      case 'hazirla': await kapakHazirla(g.id); break;
      case 'duzelt': await kapakDuzelt(g.id, { satir1: yazi(g.satir1), satir2: yazi(g.satir2), adet: yazi(g.adet), tur: yazi(g.tur), drive: yazi(g.drive)?.trim(), baska: g.baska === true }); break;
      case 'koy': await kapakKoy(g.id); break;
      case 'geri': await kapakGeriAl(g.id); break;
      case 'cikar': await listedenCikar(g.id); break;
      default: return hata('Bilinmeyen islem');
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) { return hata(String(e.message || e).slice(0, 300), 500); }
}
