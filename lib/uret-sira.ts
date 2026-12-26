import { ayarOku, durumKap, eksikSay, hazirlikCalistir, iptalTarz, satirOku, satirYaz, setleriOku } from './uret';
import { TAM_RESIM, denenebilir, tamamla, yarimlariBul } from './taslak-tamamla';

// =====================================================================
// TASLAK SIRASI: hazir setleri en eskiden baslayip tek tek Etsy TASLAGINA cevirir.
// Her cagri tek adim atar (resimleri hazirla ya da taslagi ac), sonra kendini
// bir sonraki adim icin yeniden cagirir. Zincir koparsa saatlik is surdurur.
// Hicbir ilani YAYINLAMAZ. Son yapilan is 'uret_tur' satirinda, panelde gorunur.
// =====================================================================

const SITE = process.env.URET_SITE_URL || 'https://www.watercolorclipart.org';
export const EN_COK_ADIM = 30;

export const siradaMi = (x: any) => x.status === 'hazir' && !x.error && x.result.adet >= 10 && !x.result.kapakEski && !iptalTarz(x.result.konu);
const not = (yazi: string, hata = false) => satirYaz('uret_tur', 'done', { yazi, hata, zaman: new Date().toISOString() });

/** devam: sirada baska is var, hemen yeniden cagir. */
export async function siraAdimi(gizli: string, secim: { ilk?: boolean; yalnizTamamla?: boolean } = {}): Promise<{ devam: boolean; yazi: string }> {
  // Zincirin basinda Etsy'deki yarim taslaklar bulunur (okunamazsa sira yine calisir)
  if (secim.ilk) await yarimlariBul().catch((e) => console.error('[sira] yarimlar', e));
  const ayar = await ayarOku();
  const hepsi = (await setleriOku(200)).reverse();
  const yas = (x: any) => Date.now() - new Date(x.updated_at).getTime();
  // Sunucu suresi dolup yarida kalan hazirlik: resimler kayitli, guvenle surer
  for (const x of hepsi) if (x.status === 'hazirlik' && yas(x) > 9 * 60000 && (await durumKap(x.id, 'hazirlik', 'hazir'))) { x.status = 'hazir'; x.error = null; }
  // Ayni anda tek set islenir: iki zincir birbirini sikistirmasin
  const suren = hepsi.find((x) => ['hazirlik', 'taslak', 'tamamlaniyor'].includes(x.status) && yas(x) < 9 * 60000);
  if (suren) return { devam: false, yazi: suren.result.ad + ' zaten isleniyor' };

  // Once acilmis taslaklar tamamlanir, sonra yenisi acilir
  const yarim = hepsi.find(denenebilir);
  if (yarim) {
    const ad = (yarim.result.numara ? yarim.result.numara + ' ' : '') + yarim.result.ad;
    await not(ad + ': taslağına resimler ve video yükleniyor');
    const t = await tamamla(yarim.id, 250000);
    const son = await satirOku(yarim.id);
    const bitti = !!son?.result.tamam?.hepsi;
    await not(ad + ': ' + (bitti ? 'taslağı tamam ✓ (' + TAM_RESIM + ' resim, video, indirme dosyası)' : t.yazi), !bitti && !!son?.error);
    return { devam: t.devam, yazi: ad + ' ' + t.yazi };
  }
  if (secim.yalnizTamamla) return { devam: false, yazi: 'yarim taslak yok' };
  const s = hepsi.find(siradaMi);
  if (!s) return { devam: false, yazi: 'sirada set yok' };
  const ad = (s.result.numara ? s.result.numara + ' ' : '') + s.result.ad;

  if ((await eksikSay(s.id)) > 0) {
    await not(ad + ': resimler hazırlanıyor');
    const sonuc = await hazirlikCalistir(s.id, 240000);
    const kalan = await eksikSay(s.id);
    if (kalan === 0) { await not(ad + ': resimler hazır, taslağı açılıyor'); return { devam: true, yazi: ad + ' hazirlandi' }; }
    const son = await satirOku(s.id);
    const neden = String(sonuc?.hata || '').slice(0, 200);
    // Hareketliler sirayla cikiyorsa hata degildir, hemen surer
    const surer = !!sonuc?.hareket && neden.startsWith('Hareketliler hazırlanıyor');
    if (son?.status === 'hazir' && !surer) {
      // Uc denemede bitmeyen set sirayi tikamasin: hatasi panelde gorunur
      const deneme = (son.result.hazirDeneme || 0) + 1;
      await satirYaz(s.id, 'hazir', { ...son.result, hazirDeneme: deneme >= 3 ? 0 : deneme }, deneme >= 3 ? 'Resimler hazırlanamadı (' + kalan + ' kaldı): ' + neden : null);
    }
    // Yalniz sure yetmediyse hemen surer; hata varsa (kredi gibi) saatlik is yeniden dener
    await not(ad + ': ' + (sonuc?.hareket ? (neden || 'hareketliler hazırlanıyor') : kalan + ' resim kaldı' + (neden ? '. ' + neden : ', sürüyor')), !!neden && !surer);
    return { devam: !neden || surer, yazi: ad + ' ' + kalan + ' kaldi' };
  }

  await not(ad + ': Etsy taslağı açılıyor');
  const { POST: taslakAc } = await import('@/app/api/etsy/create-draft/route');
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
  const ok = cevap.status === 200;
  const mesaj = ok ? '' : String((await cevap.json().catch(() => ({}))).error || cevap.status).slice(0, 200);
  await not(ad + (ok ? ': taslağı açıldı, şimdi resimleri yüklenecek' : ': taslak açılamadı. ' + mesaj), !ok);
  // Hata (kredi, Etsy izni) butun setleri pes pese bozmasin: zincir durur
  return { devam: ok, yazi: ad + (ok ? ' taslak' : ' hata') };
}

/** Sonraki adimi ayri bir sunucu cagrisinda baslatir, bitmesini beklemez. */
export async function siraBaslat(gizli: string, adim: number): Promise<void> {
  try {
    await fetch(SITE + '/api/cron/uret/tur1?z=' + adim, { headers: { authorization: 'Bearer ' + gizli }, cache: 'no-store', signal: AbortSignal.timeout(5000) });
  } catch (e) { /* cevap beklenmez, karsi taraf calismaya devam eder */ }
}
