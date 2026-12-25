import { NextResponse } from 'next/server';
import { ayarOku, konularOku, konularYaz, konuSec, setAc, setCiz, setleriOku, hazirlikCalistir, CIZILEN } from '@/lib/uret';
import { POST as taslakAc } from '@/app/api/etsy/create-draft/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// ciz     : sabah, onayli konulardan gunluk set sayisi kadar cizim baslatir
// taslak1 : aksam, hazir olan en eski set icin Etsy TASLAGI acar
// taslak2 : ayni is, gunde 2 set secildiyse ikincisi icin
// Hicbiri ilani YAYINLAMAZ. Otomatik kapaliyken hicbiri is yapmaz.
export async function GET(req: Request, { params }: { params: { is: string } }) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli || req.headers.get('authorization') !== 'Bearer ' + gizli) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const ayar = await ayarOku();
    // Cizim yalniz otomatik acikken; hazir setlerin taslagi kendi ayariyla da calisir
    const taslakIsi = /^(hazirla|taslak)/.test(params.is) && ayar.otoTaslak && ayar.denemeOnay;
    if (!ayar.otomatik && !taslakIsi) return NextResponse.json({ atlandi: 'otomatik kapali' });

    if (params.is === 'ciz') {
      const v = await konularOku();
      const onayli = v.konular.filter((k) => k.durum === 'onayli');
      const baslayan: string[] = [];
      for (const k of onayli.slice(0, ayar.gunluk)) {
        const setId = await setAc(k, CIZILEN);
        k.durum = 'uretildi';
        await konularYaz(v);
        await setCiz(setId);
        baslayan.push(k.ad);
      }
      // Onayli konu azaldiysa ve oneri beklemiyorsa yeni liste hazirla (onayi Kursat verir)
      const bekleyenVar = v.konular.some((k) => k.durum === 'bekliyor');
      let yeniKonu = 0;
      if (!bekleyenVar && onayli.length - baslayan.length < 2) yeniKonu = (await konuSec()).length;
      return NextResponse.json({ baslayan, yeniKonu });
    }

    // Taslaktan once resimleri buyutur, PNG yapar
    if (params.is === 'hazirla1' || (params.is === 'hazirla2' && (ayar.gunluk === 2 || taslakIsi))) {
      const hazir = (await setleriOku(20)).reverse().filter((x) => x.status === 'hazir' && x.result.adet >= 10 && !x.result.kapakEski);
      const s = hazir[params.is === 'hazirla1' ? 0 : 1];
      if (!s) return NextResponse.json({ atlandi: 'hazir set yok' });
      return NextResponse.json({ set: s.result.ad, sonuc: await hazirlikCalistir(s.id, 240000) });
    }

    if (params.is === 'taslak1' || (params.is === 'taslak2' && (ayar.gunluk === 2 || taslakIsi))) {
      const s = (await setleriOku(20))
        .reverse()
        .find((x) => x.status === 'hazir' && !x.error && x.result.adet >= 10 && !x.result.kapakEski);
      if (!s) return NextResponse.json({ atlandi: 'hazir set yok' });
      const cevap = await taslakAc(
        new Request('https://ic.cagri/api/etsy/create-draft?key=' + encodeURIComponent(gizli), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uretSetId: s.id,
            driveUrl: 'https://drive.google.com/drive/folders/' + s.result.klasorId,
            kapakFileId: s.result.kapakId,
            generatePng: ayar.png,
            upscaleImages: ayar.upscale,
            shopKey: 'shop1',
            productType: s.result.konu.tarz === 'murekkep' ? 'line_art' : 'auto',
          }),
        })
      );
      return NextResponse.json({ set: s.result.ad, durum: cevap.status });
    }
    return NextResponse.json({ atlandi: params.is });
  } catch (e: any) {
    console.error('[uret] cron', params.is, e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
