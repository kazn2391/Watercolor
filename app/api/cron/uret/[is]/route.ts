import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { ayarOku, konularOku, konularYaz, konuSec, satirOku, setAc, setCiz, setleriOku, CIZILEN } from '@/lib/uret';
import { EN_COK_ADIM, siraAdimi, siraBaslat } from '@/lib/uret-sira';
import { satanBaslat } from '@/lib/hareket-ilan';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// ciz1..8  : gun boyu, her seferinde onayli iki konuyu cizmeye baslar
// tur1..22 : hazir setleri sirayla Etsy TASLAGINA cevirir (lib/uret-sira.ts), sira bitene kadar kendini surdurur
// (Vercel ucretsiz planda her zamanlanmis is gunde bir kez calisir, o yuzden cok satir var.)
// Hicbiri ilani YAYINLAMAZ. Otomatik kapaliyken hicbiri is yapmaz.
export async function GET(req: Request, { params }: { params: { is: string } }) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli || req.headers.get('authorization') !== 'Bearer ' + gizli) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const ayar = await ayarOku();
    // Cizim yalniz otomatik acikken; hazir setlerin taslagi kendi ayariyla da calisir
    const taslakIsi = /^tur\d+$/.test(params.is) && ayar.otoTaslak && ayar.denemeOnay;
    const turMu = /^tur\d+$/.test(params.is);
    // Acilmis taslak yarim kalmasin: tamamlama isi ayarlar kapaliyken de surer
    if (!ayar.otomatik && !taslakIsi && !turMu) return NextResponse.json({ atlandi: 'otomatik kapali' });

    if (/^ciz\d+$/.test(params.is)) {
      const v = await konularOku();
      const onayli = v.konular.filter((k) => k.durum === 'onayli');
      const gun = (t: any) => new Date(new Date(t).getTime() + 3 * 3600000).toISOString().slice(0, 10);
      const bugunku = (await setleriOku(40)).filter((x) => x.result.adet >= 10 && x.result.olusturma && gun(x.result.olusturma) === gun(Date.now()));
      const baslayan: string[] = [];
      let durdu = '';
      if (ayar.gunSinir && bugunku.filter((x) => x.status !== 'hata').length >= ayar.gunSinir) durdu = 'gunluk sayi doldu';
      // Kredi bittiyse butun konular bosa harcanmasin
      else if (bugunku.filter((x) => x.status === 'hata').length >= 2) durdu = 'bugun iki set hata verdi';
      else for (const k of onayli.slice(0, ayar.gunSinir === 1 ? 1 : 2)) {
        const setId = await setAc(k, CIZILEN);
        // Liste arada degismis olabilir (yeni onay, cikarma): hep tazesine yazilir
        k.durum = 'uretildi';
        const taze = await konularOku();
        taze.konular.forEach((x) => { if (x.id === k.id) x.durum = 'uretildi'; });
        await konularYaz(taze);
        await setCiz(setId);
        // Cizim hic baslamadiysa konu kaybolmaz, sonra yeniden denenir
        if ((await satirOku(setId))?.status === 'hata') {
          const t = await konularOku();
          t.konular.forEach((x) => { if (x.id === k.id) x.durum = 'onayli'; });
          await konularYaz(t);
          durdu = 'cizim baslamadi';
          break;
        }
        baslayan.push(k.ad);
      }
      // Onayli konu azaldiysa ve oneri beklemiyorsa yeni liste hazirla (onayi Kursat verir). Arama paralidir: gunde en cok iki kez
      let yeniKonu = 0;
      if (['ciz1', 'ciz5'].includes(params.is) && !v.konular.some((k) => k.durum === 'bekliyor') && v.konular.filter((k) => k.durum === 'onayli').length < 2) yeniKonu = (await konuSec()).length;
      return NextResponse.json({ baslayan, durdu, yeniKonu });
    }

    if (/^tur\d+$/.test(params.is)) {
      const adim = Number(new URL(req.url).searchParams.get('z')) || 1;
      if (adim === 1) waitUntil(satanBaslat());
      const r = await siraAdimi(gizli, { ilk: adim === 1, yalnizTamamla: !ayar.otomatik && !taslakIsi });
      if (r.devam && adim < EN_COK_ADIM) waitUntil(siraBaslat(gizli, adim + 1));
      return NextResponse.json(r);
    }
    return NextResponse.json({ atlandi: params.is });
  } catch (e: any) {
    console.error('[uret] cron', params.is, e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
