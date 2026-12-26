import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { hrkMi, ilanCikar, ilanEkle, ilanGeriAl, ilanTekrar, ilanVideosu, ilanaKoy, ilanlariOku, takilanlariAc, zincir } from '@/lib/hareket-ilan';
import { kapaklariOku, simdikiler } from '@/lib/kapak-yenile';
import { ilkBes, satanlar } from '@/lib/satanlar';
import { resimAdres } from '@/lib/paket';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

const hata = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function GET(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  try {
    const l = await ilanlariOku();
    await takilanlariAc(l);
    // Zincir kopmussa sayfa acilinca yeniden baslar
    const eski = (x: any, ms: number) => Date.now() - new Date(x.updated_at).getTime() > ms;
    if (l.some((x) => (x.status === 'bekliyor' && eski(x, 45000)) || (x.status === 'yapiliyor' && eski(x, 330000))) && !l.some((x) => x.status === 'yapiliyor' && !eski(x, 330000))) waitUntil(zincir(1));
    const [s, kapaklar] = await Promise.all([simdikiler(l), l.some((x) => x.result.kapakli) ? kapaklariOku() : Promise.resolve([] as any[])]);
    return NextResponse.json({
      ilanlar: l.map((x) => {
        const r = x.result, n = s[String(r.listingId)], k = r.kapakli ? kapaklar.find((q) => q.id === 'kpk_' + r.listingId) : null;
        return {
          kapakDurum: k?.status || '', kapakHata: k?.error || '', eskiKapak: k?.result.eskiDosya ? resimAdres(k.result.eskiDosya) : '', yeniKapak: k?.result.yeniDosya && k.result.surum ? resimAdres(k.result.yeniDosya) + '&v=' + k.result.surum : '',
          id: x.id, status: x.status, error: x.error, listingId: r.listingId, baslik: r.baslik || '', kapak: r.kapak || '', durum: r.durum || '', adet: r.adet || 0,
          goruntulenme: r.goruntulenme, favori: r.favori, video: !!r.video, klasor: r.hareket?.klasorId || '', degisti: r.degisti || 0,
          yeniBaslik: r.yeni && r.eski && r.yeni.baslik !== r.eski.baslik ? r.yeni.baslik : '',
          artis: n && r.degisti ? { g: Math.max(0, n.g - (r.goruntulenme || 0)), f: n.f - (r.favori || 0) } : null,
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
    if (g.is === 'ekle') {
      const s = await ilanEkle(String(g.metin || '').slice(0, 8000), g.kapak === true);
      if (s.eklenen) waitUntil(zincir(1));
      return NextResponse.json(s);
    }
    if (g.is === 'satanlar') {
      const s = await satanlar(g.tazele === true);
      return NextResponse.json({ ...s, secili: ilkBes(s.liste).map((x) => x.id) });
    }
    if (!hrkMi(g.id)) return hata('Gecersiz');
    switch (g.is) {
      case 'video': return new Response(new Uint8Array(await ilanVideosu(g.id)), { headers: { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store' } });
      case 'tekrar': await ilanTekrar(g.id, typeof g.drive === 'string' ? g.drive.trim().slice(0, 300) : undefined); waitUntil(zincir(1)); break;
      case 'koy': return NextResponse.json({ ok: true, uyari: await ilanaKoy(g.id, g.kapak === true) });
      case 'geri': await ilanGeriAl(g.id); break;
      case 'cikar': await ilanCikar(g.id); break;
      default: return hata('Bilinmeyen islem');
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) { return hata(String(e.message || e).slice(0, 300), 500); }
}
