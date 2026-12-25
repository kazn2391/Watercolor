import { NextResponse } from 'next/server';
import { ayarOku, durumKap, eksikSay, konularOku, konularYaz, konuSec, satirOku, satirYaz, setAc, setCiz, setleriOku, hazirlikCalistir, CIZILEN } from '@/lib/uret';
import { POST as taslakAc } from '@/app/api/etsy/create-draft/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// ciz1..8  : gun boyu, her seferinde onayli bir konuyu cizmeye baslar
// tur1..22 : her seferinde siradaki hazir set icin TEK adim atar:
//            resimleri eksikse buyutur/PNG yapar, tamamsa Etsy TASLAGI acar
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
    if (!ayar.otomatik && !taslakIsi) return NextResponse.json({ atlandi: 'otomatik kapali' });

    if (/^ciz\d+$/.test(params.is)) {
      const v = await konularOku();
      const onayli = v.konular.filter((k) => k.durum === 'onayli');
      const gun = (t: any) => new Date(new Date(t).getTime() + 3 * 3600000).toISOString().slice(0, 10);
      const bugunku = (await setleriOku(40)).filter((x) => x.result.adet >= 10 && x.result.olusturma && gun(x.result.olusturma) === gun(Date.now()));
      let baslayan = '', durdu = '';
      if (ayar.gunSinir && bugunku.filter((x) => x.status !== 'hata').length >= ayar.gunSinir) durdu = 'gunluk sayi doldu';
      // Kredi bittiyse butun konular bosa harcanmasin
      else if (bugunku.filter((x) => x.status === 'hata').length >= 2) durdu = 'bugun iki set hata verdi';
      else if (onayli.length) {
        const k = onayli[0];
        const setId = await setAc(k, CIZILEN);
        k.durum = 'uretildi';
        await konularYaz(v);
        await setCiz(setId);
        baslayan = k.ad;
        // Cizim hic baslamadiysa konu kaybolmaz, sonra yeniden denenir
        if ((await satirOku(setId))?.status === 'hata') {
          const t = await konularOku();
          t.konular.forEach((x) => { if (x.id === k.id) x.durum = 'onayli'; });
          await konularYaz(t);
        }
      }
      // Onayli konu azaldiysa ve oneri beklemiyorsa yeni liste hazirla (onayi Kursat verir). Arama paralidir: gunde en cok iki kez
      let yeniKonu = 0;
      if (['ciz1', 'ciz5'].includes(params.is) && !v.konular.some((k) => k.durum === 'bekliyor') && v.konular.filter((k) => k.durum === 'onayli').length < 2) yeniKonu = (await konuSec()).length;
      return NextResponse.json({ baslayan, durdu, yeniKonu });
    }

    if (/^tur\d+$/.test(params.is)) {
      const hepsi = (await setleriOku(60)).reverse();
      // Sunucu suresi dolup yarida kalan hazirlik: resimler kayitli, guvenle surer
      for (const x of hepsi) if (x.status === 'hazirlik' && Date.now() - new Date(x.updated_at).getTime() > 15 * 60000 && (await durumKap(x.id, 'hazirlik', 'hazir'))) { x.status = 'hazir'; x.error = null; }
      const s = hepsi.find((x) => x.status === 'hazir' && !x.error && x.result.adet >= 10 && !x.result.kapakEski);
      if (!s) return NextResponse.json({ atlandi: 'hazir set yok' });
      if ((await eksikSay(s.id)) > 0) {
        const sonuc = await hazirlikCalistir(s.id, 240000);
        const kalan = await eksikSay(s.id);
        const son = await satirOku(s.id);
        if (kalan > 0 && son?.status === 'hazir') {
          // Uc denemede bitmeyen set sirayi tikamasin: hatasi panelde gorunur
          const deneme = (son.result.hazirDeneme || 0) + 1;
          await satirYaz(s.id, 'hazir', { ...son.result, hazirDeneme: deneme >= 3 ? 0 : deneme }, deneme >= 3 ? 'Resimler hazirlanamadi (' + kalan + ' kaldi): ' + String(sonuc?.hata || '').slice(0, 200) : null);
        }
        return NextResponse.json({ set: s.result.ad, sonuc, kalan });
      }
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
