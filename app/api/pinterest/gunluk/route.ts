import { NextResponse } from 'next/server';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { getValidPinterestToken } from '@/lib/pinterest-auth';
import { pinterestIzinAdresi } from '@/lib/pinterest-baglan';
import { PIN_DURDU, bugun, gunHazirla, pinAyarOku, pinAyarYaz, pinDurum, pinLink, pinMi, pinResimAdres, pinleriOku } from '@/lib/pinterest-gunluk';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const hata = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function GET(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  if (PIN_DURDU) return NextResponse.json({ durdu: true, pinler: [] });
  try {
    const [ayar, l] = await Promise.all([pinAyarOku(), pinleriOku(bugun())]);
    return NextResponse.json({
      ayar, gun: bugun(),
      pinler: l.map((x) => {
        const p = x.result, link = pinLink(p, ayar.hedef), resim = pinResimAdres(x.id, p.surum);
        return {
          id: x.id, status: x.status, error: x.error, urun: p.urun, dukkan: p.dukkan, baslik: p.baslik, aciklama: p.aciklama, pano: p.pano, link, resim,
          paylas: 'https://www.pinterest.com/pin/create/button/?url=' + encodeURIComponent(link) + '&media=' + encodeURIComponent(resim) + '&description=' + encodeURIComponent(p.baslik + '. ' + p.aciklama),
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
    switch (g.is) {
      case 'hazirla': return NextResponse.json({ adet: await gunHazirla(g.yeniden === true) });
      case 'durum':
        if (!pinMi(g.id) || !['paylasildi', 'gecildi', 'bekliyor'].includes(g.durum)) return hata('Gecersiz');
        await pinDurum(g.id, g.durum);
        return NextResponse.json({ ok: true });
      case 'ayar': {
        const a: any = {};
        if (typeof g.otomatik === 'boolean') a.otomatik = g.otomatik;
        if (g.hedef === 'etsy' || g.hedef === 'site') a.hedef = g.hedef;
        if (Number.isInteger(g.adet) && g.adet >= 1 && g.adet <= 6) a.adet = g.adet;
        await pinAyarYaz(a);
        return NextResponse.json({ ok: true });
      }
      case 'bagla': return NextResponse.json({ url: await pinterestIzinAdresi() });
      case 'baglanti': {
        const r = await fetch('https://api.pinterest.com/v5/user_account', { headers: { Authorization: 'Bearer ' + (await getValidPinterestToken()) }, cache: 'no-store' });
        const d = await r.json();
        if (!r.ok) return hata('Pinterest cevabi: ' + JSON.stringify(d).slice(0, 180));
        return NextResponse.json({ hesap: d.username, tur: d.account_type });
      }
    }
    return hata('Bilinmeyen islem');
  } catch (e: any) { return hata(String(e.message || e).slice(0, 300), 500); }
}
