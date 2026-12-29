import sharp from 'sharp';
import { supabaseAdmin } from './supabase';
import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from './etsy-auth';
import { createDraftListing, findTaxonomyIdForMode, uploadListingFile, uploadListingImage, uploadListingVideo } from './etsy-listing';
import { API, cevap, ilanOku } from './kapak-yenile';
import { bundleVideoHazirla } from './bundle-video';
import { ANA_ADLAR, anaResimler } from './bundle-ana';
import { grupAdi, gruplar, NASIL, resimHazirla } from './bundle-resim';
import { rewritePdfDownloadLink } from './pdf-rewrite';
import { AI_DISCLOSURE_NOTE } from './ai-seo';
import { durumKap, satirOku, satirYaz } from './uret-satir';
import { oauthDeleteFile, oauthDosyaIndir, oauthKlasorAc, oauthUploadFileToDrive } from './drive-oauth-writer';
import { DriveKlasor, getDriveFolderParent, serviceDosyaIndir, serviceHerkeseAc, serviceIcerik, serviceKisayolAc, serviceKisayollar, serviceKlasorAc, serviceKlasorler } from './drive-writer';
import { adetBul, araMi, Bundle, bundleAciklama, bundleBul, BUNDLELAR, Kaynak, kisayolAdi, Plan, planla } from './bundle-liste';

// =====================================================================
// BUNDLE: SUZYFLOW icindeki setlerden konu paketleri kurar.
// Set klasorlerine DOKUNMAZ, tasimaz, kopyalamaz: SUZYFLOW/BUNDLES/<paket>/<alt klasor>
// icine yalniz KISAYOL koyar. Yarida kalirsa kaldigi yerden surer, ayni kisayolu iki kez koymaz.
// Etsy'de yalniz TASLAK acar, yayinlamaz.
// Satirlar: bnd_<paket>  (bos | mesgul)
// =====================================================================

// Whole Shop klasorunun numarasi koda YAZILMAZ (bu depo herkese acik, klasor de linkle acik): adindan bulunur
const ANA_AD = 'SUZYFLOW';
const KOK_AD = 'BUNDLES';
const RESIM_AD = 'Bundle Images';
const satirId = (id: string) => 'bnd_' + id;

export interface Agac { setler: Kaynak[]; klasorler: DriveKlasor[]; anaId: string; kokId: string }

/** Drive'daki butun setler. BUNDLES klasorunun kendisi sayilmaz. */
export function agacKur(k: DriveKlasor[]): Agac {
  const m = new Map(k.map((x) => [x.id, x]));
  const adaylar = k.filter((x) => x.name.trim() === ANA_AD);
  if (adaylar.length !== 1) throw new Error(adaylar.length ? 'Drive’da iki tane SUZYFLOW klasörü var, hangisi olduğu belli değil' : 'SUZYFLOW klasörü sisteme görünmüyor. Drive’da SUZYFLOW’u servis hesabıyla "Düzenleyici" olarak paylaş.');
  const SUZYFLOW = adaylar[0].id;
  const kokId = k.find((x) => x.name.trim() === KOK_AD && x.parents.includes(SUZYFLOW))?.id || '';
  const cocuk = new Map<string, DriveKlasor[]>();
  for (const x of k) for (const p of x.parents) cocuk.set(p, [...(cocuk.get(p) || []), x]);
  const setler: Kaynak[] = [];
  for (const x of k) {
    if (x.name.trim().startsWith(RESIM_AD)) continue; // sistemin ilan resimleri set degildir
    if (x.id === SUZYFLOW || araMi(x.name) || /^\d{3,5}$/.test(x.name.trim())) continue; // yalniz numara: seti henuz bitmemis
    const yol: DriveKlasor[] = [];
    let p = m.get(x.parents[0]), icinde = x.parents[0] === SUZYFLOW;
    for (let n = 0; p && n < 12 && !icinde; n++) {
      yol.push(p);
      if (p.id === kokId) break;
      if (p.parents.includes(SUZYFLOW) || p.id === SUZYFLOW) icinde = true;
      p = m.get(p.parents[0]);
    }
    if (!icinde || x.id === kokId || yol.some((q) => q.id === kokId)) continue;
    if (x.parents[0] === SUZYFLOW) continue; // konu klasorunun kendisi
    const adet = adetBul(x.name);
    const altSet = (cocuk.get(x.id) || []).some((c) => !araMi(c.name));
    // Icinde baska setler olan toplama klasoru: icindekiler zaten tek tek sayiliyor
    if (altSet && (!adet || adet > 60)) continue;
    const png = (cocuk.get(x.id) || []).find((c) => /^png$/i.test(c.name.trim()));
    setler.push({ id: x.id, ad: x.name.trim(), adet, kat: yol[yol.length - 1]?.name.trim() || '', pngId: png?.id });
  }
  return { setler, klasorler: k, anaId: SUZYFLOW, kokId };
}

export async function agacOku(): Promise<Agac> {
  const a = agacKur(await serviceKlasorler());
  if (!a.setler.length) throw new Error('SUZYFLOW içinde set bulunamadı');
  return a;
}

export async function bundleListesi() {
  const a = await agacOku();
  const { data, error } = await supabaseAdmin().from('etsy_jobs').select('*').like('id', 'bnd\\_%');
  if (error) throw new Error('Veritabani: ' + error.message);
  const satir = new Map<string, any>((data || []).map((x: any) => [x.id, x]));
  const resimKok = a.klasorler.filter((x) => x.name.trim() === RESIM_AD).map((x) => x.id);
  return {
    toplamSet: a.setler.length, toplamCizim: a.setler.reduce((t, s) => t + (s.adet || 5), 0),
    paketler: BUNDLELAR.map((b) => {
      const p = planla(b, a.setler), x = satir.get(satirId(b.id)), r = x?.result || {};
      return {
        id: b.id, ad: b.ad, tr: b.tr, vaat: b.vaat, fiyat: b.fiyat, set: p.set, cizim: p.cizim, png: p.png, yeterli: p.cizim >= b.vaat,
        gruplar: p.gruplar.map((g) => ({ ad: g.ad, set: g.setler.length })),
        klasorId: r.klasorId || '', dizili: r.dizili || 0, tamam: !!r.tamam, hata: x?.error || '', mesgul: x?.status === 'mesgul',
        listingId: r.listingId || 0, resim: r.resim || 0, taslakTamam: !!r.taslakTamam, ek: (r.ek || []).length, video: !!r.video,
        ana: (r.ana || []).length > 0, resimHazir: (r.ana || []).length > 0 || a.klasorler.some((q) => q.name.trim() === b.ad && q.parents.some((y) => resimKok.includes(y))),
      };
    }),
  };
}

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Drive cok hizli yazinca "yavasla" der: biraz bekleyip yeniden dener. */
async function sabirli<T>(f: () => Promise<T>): Promise<T> {
  for (let d = 0; ; d++) {
    try { return await f(); } catch (e: any) {
      const kod = Number(e?.code || e?.status || e?.response?.status);
      const m = String(e?.message || '');
      if (d >= 4 || !(kod === 429 || kod >= 500 || /rate ?limit|quota exceeded|backend/i.test(m))) throw e;
      await bekle(1000 * 2 ** d);
    }
  }
}

async function kilitle(id: string): Promise<any> {
  const no = satirId(id);
  let x = await satirOku(no);
  if (!x) { await satirYaz(no, 'bos', {}); x = await satirOku(no); }
  if (x.status === 'mesgul' && Date.now() - new Date(x.updated_at).getTime() > 330000) await durumKap(no, 'mesgul', 'bos');
  if (!(await durumKap(no, 'bos', 'mesgul'))) throw new Error('Bu pakette şu an başka bir iş çalışıyor, bir dakika sonra dene');
  return (await satirOku(no)).result || {};
}

/**
 * Paketin klasorlerini acar, eksik kisayollari koyar. sinir verilirse yalniz o kadar set (deneme).
 * devam: true ise bitmedi, yeniden cagrilir.
 */
export async function diz(id: string, sureMs: number, sinir = 0, hazirAgac?: Agac): Promise<{ devam: boolean; dizili: number; toplam: number; klasorId: string }> {
  const b = bundleBul(id), bas = Date.now();
  const r = await kilitle(id);
  let hata: string | null = null;
  try {
    const a = hazirAgac || (await agacOku());
    const bul = (ad: string, ust: string) => a.klasorler.find((x) => x.name.trim() === ad && x.parents.includes(ust))?.id;
    const ac = async (ad: string, ust: string) => {
      const v = bul(ad, ust);
      if (v) return v;
      const yeni = await sabirli(() => serviceKlasorAc(ad, ust));
      a.klasorler.push({ id: yeni, name: ad, parents: [ust] });
      return yeni;
    };
    if (!a.kokId) a.kokId = await ac(KOK_AD, a.anaId);
    // Paket klasoru musteriye giden linktir: bir kez acilir, hep ayni kalir
    if (!r.klasorId || !a.klasorler.some((x) => x.id === r.klasorId)) r.klasorId = await ac(b.ad, a.kokId);

    const plan = planla(b, a.setler);
    const hedef = (k: Kaynak) => (b.yalnizPng ? k.pngId! : k.id);
    // Setler paket icinde yer degistirse bile ikinci kisayol konmasin diye butun alt klasorlere bakilir
    const altlar = a.klasorler.filter((x) => x.parents.includes(r.klasorId));
    const var_ = new Set<string>();
    for (let i = 0; i < altlar.length; i += 4) for (const l of await Promise.all(altlar.slice(i, i + 4).map((x) => sabirli(() => serviceKisayollar(x.id))))) l.forEach((q) => var_.add(q.hedef));

    let is: { k: Kaynak; grup: string }[] = plan.gruplar.flatMap((g) => g.setler.filter((k) => !var_.has(hedef(k))).map((k) => ({ k, grup: g.ad })));
    if (sinir) is = is.slice(0, Math.max(0, sinir - var_.size));
    const grupId = new Map<string, string>();
    for (const g of new Set(is.map((x) => x.grup))) grupId.set(g, await ac(g, r.klasorId));
    r.dizili = var_.size;
    let i = 0, dur = false;
    await Promise.all([0, 1, 2, 3].map(async () => {
      while (i < is.length && !dur && Date.now() - bas < sureMs) {
        const x = is[i++];
        try {
          await sabirli(() => serviceKisayolAc(kisayolAdi(x.k.ad), hedef(x.k), grupId.get(x.grup)!));
          r.dizili++;
        } catch (e) { dur = true; throw e; }
      }
    }));
    r.tamam = !sinir && i >= is.length;
    return { devam: !sinir && !r.tamam, dizili: r.dizili, toplam: plan.set, klasorId: r.klasorId };
  } catch (e: any) {
    hata = String(e.message || e).slice(0, 250);
    throw new Error(hata!);
  } finally {
    await satirYaz(satirId(id), 'bos', r, hata);
  }
}

/** Gunluk: dizilmis paketlere, sonradan cizilen setlerin kisayolunu ekler. */
export async function yenileriEkle(sureMs: number): Promise<{ id: string; dizili: number }[]> {
  const { data, error } = await supabaseAdmin().from('etsy_jobs').select('*').like('id', 'bnd\\_%');
  if (error) throw new Error('Veritabani: ' + error.message);
  const acik = (data || []).filter((x: any) => x.result?.tamam && BUNDLELAR.some((b) => satirId(b.id) === x.id));
  if (!acik.length) return [];
  const a = await agacOku(), bas = Date.now(), o: { id: string; dizili: number }[] = [];
  for (const x of acik) {
    const kalan = sureMs - (Date.now() - bas);
    if (kalan < 15000) break;
    const id = x.id.slice(4);
    try { const s = await diz(id, Math.min(60000, kalan - 10000), 0, a); if (s.dizili > (x.result.dizili || 0)) o.push({ id, dizili: s.dizili - x.result.dizili }); } catch (e) { console.error('[bundle]', id, e); }
  }
  return o;
}

/**
 * PDF'e gomulecek link. SUZYFLOW ya da BUNDLES'in kendisi ASLA verilmez:
 * yanlis link bir paket fiyatina butun dukkani vermek demektir.
 */
export async function bundleLinki(klasorId: string, a: Agac): Promise<string> {
  const { anaId, kokId } = a;
  if (!klasorId || klasorId === anaId || klasorId === kokId) throw new Error('Paket linki yanlış, taslak açılmadı');
  if (!kokId || (await getDriveFolderParent(klasorId)) !== kokId) throw new Error('Paket klasörü BUNDLES içinde değil, taslak açılmadı');
  return 'https://drive.google.com/drive/folders/' + klasorId;
}

async function bolumBul(): Promise<number | undefined> {
  try {
    const d = await (await fetch(API + '/shops/' + getEtsyShopId('shop1') + '/sections', { headers: { 'x-api-key': getEtsyApiKeyHeader() }, signal: AbortSignal.timeout(15000) })).json();
    return (d.results || []).find((x: any) => /bundle/i.test(x.title))?.shop_section_id;
  } catch (e) { return undefined; }
}

/** Etsy taslagi: once bos taslak, sonra resimler, en son indirme dosyasi. Yarida kalirsa surer. */
export async function bundleTaslak(id: string, sureMs: number): Promise<{ devam: boolean; yazi: string; listingId: number }> {
  const b = bundleBul(id), bas = Date.now();
  const r = await kilitle(id);
  let hata: string | null = null;
  try {
    if (r.taslakTamam) throw new Error('Bu paketin taslağı zaten Etsy’de');
    const a = await agacOku(), p: Plan = planla(b, a.setler);
    if (!r.tamam) throw new Error('Önce kısayolları diz');
    if (p.cizim < b.vaat) throw new Error('Drive’da ' + p.cizim + ' çizim var, başlık ' + b.vaat + '+ diyor. Taslak açılmadı.');
    const link = await bundleLinki(r.klasorId, a);
    await serviceHerkeseAc(r.klasorId);

    const kok = a.klasorler.filter((x) => x.name.trim() === RESIM_AD).map((x) => x.id);
    const rk = a.klasorler.find((x) => x.name.trim() === b.ad && x.parents.some((y) => kok.includes(y)));
    // Sistemin yaptigi resimler numarasiyla, elle konanlar klasorden okunur
    const ana: string[] = r.ana || [], indir = ana.length ? oauthDosyaIndir : serviceDosyaIndir;
    const resim = ana.length ? ana.map((x) => ({ id: x })) : rk ? (await serviceIcerik(rk.id)).filter((x) => x.mimeType.startsWith('image/')).slice(0, 20) : [];
    if (!resim.length) throw new Error('Bu paketin resimleri daha hazır değil');

    const { data } = await supabaseAdmin().from('etsy_settings').select('pdf_template_b64').eq('id', 1).single();
    if (!data?.pdf_template_b64) throw new Error('PDF şablonu yok');
    if (!r.listingId) {
      r.listingId = await createDraftListing({
        title: b.baslik, description: bundleAciklama(b, p, AI_DISCLOSURE_NOTE), tags: b.etiket, price: b.fiyat,
        taxonomyId: await findTaxonomyIdForMode('clipart'), shopSectionId: await bolumBul(), materials: ['digital download', 'JPG', 'PNG'],
      });
      r.resim = 0;
      await satirYaz(satirId(id), 'mesgul', r);
    }
    for (let i = r.resim || 0; i < resim.length; i++) {
      if (Date.now() - bas > sureMs) return { devam: true, yazi: r.resim + '/' + resim.length + ' resim', listingId: r.listingId };
      const v = await indir(resim[i].id);
      await sharp(v).metadata();
      await uploadListingImage(r.listingId, v, i + 1, (b.baslik.split('|')[0].trim() + ', ' + b.etiket[i % b.etiket.length]).slice(0, 250), 'shop1');
      r.resim = i + 1;
      await satirYaz(satirId(id), 'mesgul', r);
    }
    // Video: yapilamazsa taslak yine tamamlanir, panelde "Videoyu hazirla" dugmesi kalir
    if (!r.video && !r.videoDenendi) {
      if (Date.now() - bas > 15000) return { devam: true, yazi: 'Video hazırlanıyor', listingId: r.listingId };
      r.videoDenendi = true;
      await satirYaz(satirId(id), 'mesgul', r);
      try {
        await uploadListingVideo(r.listingId, await bundleVideoHazirla(b, r.klasorId, await indir(resim[0].id), 1), b.id + '-bundle.mp4', 'shop1');
        r.video = true;
      } catch (e) { console.error('[bundle] video', id, e); }
    }
    await uploadListingFile(r.listingId, await rewritePdfDownloadLink(Buffer.from(data.pdf_template_b64, 'base64'), link), 'download.pdf', 'shop1');
    r.taslakTamam = true;
    return { devam: false, yazi: 'Taslak hazır', listingId: r.listingId };
  } catch (e: any) {
    hata = String(e.message || e).slice(0, 250);
    throw new Error(hata!);
  } finally {
    await satirYaz(satirId(id), 'bos', r, hata);
  }
}

// ---------------------------------------------------------------- Ana resimler (kapak, icinde, omur boyu, tarzlar)
// Sunucuda yapilir, telefon kapansa da surer.   bna_<paket>: durum (yapiliyor | hazir | hata) ve kucuk onizlemeler
const ANA_TAKILDI = 310000;
const anaSatir = (id: string) => 'bna_' + bundleBul(id).id;
export interface AnaDurumu { durum: 'yok' | 'yapiliyor' | 'hazir' | 'hata'; tohum: number; hata: string; adim: string; resimler: string[] }

export async function anaDurumu(id: string): Promise<AnaDurumu> {
  const x = await satirOku(anaSatir(id)), tohum = x?.result?.tohum || 0, adim = x?.result?.adim || '';
  if (!x) return { durum: 'yok', tohum, hata: '', adim, resimler: [] };
  if (x.status === 'yapiliyor' && Date.now() - new Date(x.updated_at).getTime() > ANA_TAKILDI) return { durum: 'hata', tohum, hata: 'Resimler yarıda kaldı' + (adim ? ' (' + adim + ')' : '') + ', yeniden bas', adim, resimler: [] };
  return { durum: x.status, tohum, hata: x.error || '', adim, resimler: x.status === 'hazir' ? x.result?.onizleme || [] : [] };
}

/** Dort resmi Drive'a koyar. Bundle Images klasorune yazma izni yoksa sistemin kendi klasorunu kullanir. */
async function anaYukle(ad: string, a: Agac, g: Buffer[]): Promise<string[]> {
  const kok = a.klasorler.find((x) => x.name.trim() === RESIM_AD), var_ = kok && a.klasorler.find((x) => x.name.trim() === ad && x.parents.includes(kok.id));
  const koy = async (klasor: string) => { const o: string[] = []; for (let i = 0; i < g.length; i++) o.push(await oauthUploadFileToDrive(klasor, ANA_ADLAR[i], g[i], 'image/jpeg')); return o; };
  if (kok) {
    let yeni = '';
    try { return await koy(var_ ? var_.id : (yeni = await oauthKlasorAc(ad, kok.id))); } catch (e) {
      console.error('[bundle-ana] Bundle Images yazilamadi', e);
      if (yeni) await oauthDeleteFile(yeni).catch(() => {});
    }
  }
  const { ayarOku } = await import('./uret');
  const yedek = 'Bundle Images - ' + ad, ust = (await ayarOku()).kokId;
  return koy(await oauthKlasorAc(yedek, ust || undefined).catch((e) => { if (!ust) throw e; return oauthKlasorAc(yedek); }));
}

/** Yapimi baslatir. is: arka planda bitecek is (yoksa zaten yapiliyor). */
export async function anaBaslat(id: string): Promise<{ durum: AnaDurumu; is?: Promise<void> }> {
  const b = bundleBul(id), r = await paketSatiri(id);
  if (r.listingId) throw new Error('Bu paketin taslağı açılmış. Resimleri değiştirmek için önce "Taslağı sildim"e bas.');
  const d = await anaDurumu(id);
  if (d.durum === 'yapiliyor') return { durum: d };
  const tohum = d.tohum + 1;
  await satirYaz(anaSatir(id), 'yapiliyor', { tohum });
  let yer = '';
  const adim = async (t: string) => { yer = t; await satirYaz(anaSatir(id), 'yapiliyor', { tohum, adim: t }); };
  const is = (async () => {
    try {
      await adim('Drive okunuyor');
      const a = await agacOku(), g = await anaResimler(b, planla(b, a.setler), r.klasorId, tohum, adim);
      await adim('Drive’a konuyor');
      const onizleme = await Promise.all(g.map(async (x) => 'data:image/jpeg;base64,' + (await sharp(x).resize(640, 640).jpeg({ quality: 74 }).toBuffer()).toString('base64')));
      const yeni = await anaYukle(b.ad, a, g);
      let s: any = null;
      for (let n = 0; !s; n++) { try { s = await kilitle(id); } catch (e) { if (n >= 8) throw e; await bekle(3000); } }
      const eski: string[] = s.ana || [];
      if (!s.listingId) s.ana = yeni;
      await satirYaz(satirId(b.id), 'bos', s);
      for (const x of s.listingId ? yeni : eski) await oauthDeleteFile(x).catch(() => {});
      await satirYaz(anaSatir(id), 'hazir', { tohum, onizleme });
    } catch (e: any) {
      console.error('[bundle-ana]', id, e);
      await satirYaz(anaSatir(id), 'hata', { tohum, adim: yer }, (yer ? yer + ': ' : '') + String(e.message || e).slice(0, 220));
    }
  })();
  return { durum: { durum: 'yapiliyor', tohum, hata: '', adim: '', resimler: [] }, is };
}

// ---------------------------------------------------------------- Alt klasor resimleri
const EN_COK_RESIM = 20; // Etsy siniri

async function paketSatiri(id: string): Promise<any> {
  const r = (await satirOku(satirId(bundleBul(id).id)))?.result || {};
  if (!r.klasorId || !r.tamam) throw new Error('Önce kısayolları diz');
  return r;
}

/** Hangi resimler yapilabilir, hangileri ilanda, kac yer var. */
export async function resimListesi(id: string): Promise<{ resimler: { id: string; ad: string; var: boolean }[]; yer: number }> {
  const r = await paketSatiri(id);
  if (!r.listingId) throw new Error('Önce Etsy taslağını aç');
  const [g, ilan] = await Promise.all([gruplar(r.klasorId), ilanOku(r.listingId)]);
  const ek: string[] = r.ek || [];
  return {
    resimler: [...g.map((x) => ({ id: x.id, ad: x.ad.replace(/^\d+ - /, '') })), { id: NASIL, ad: 'Nasıl indirilir' }].map((x) => ({ ...x, var: ek.includes(x.id) })),
    yer: Math.max(0, EN_COK_RESIM - ilan.resimler.length),
  };
}

/** Onizleme: Etsy'ye bir sey gitmez. Cizim numaralari geri doner, begenilirse ayni resim kurulur. */
export async function resimBak(id: string, grup: string, tohum: number): Promise<{ dosyalar: string[]; resim: string }> {
  const h = await resimHazirla((await paketSatiri(id)).klasorId, grup, tohum);
  return { dosyalar: h.dosyalar, resim: 'data:image/jpeg;base64,' + (await sharp(h.resim).resize(900, 900).jpeg({ quality: 78 }).toBuffer()).toString('base64') };
}

/** Kursat'in gordugu resmi ilanin sonuna ekler. Ayni alt klasorun resmi iki kez eklenmez. */
export async function resimEkle(id: string, grup: string, dosyalar: string[]): Promise<{ zaten: boolean }> {
  const b = bundleBul(id), r = await kilitle(id);
  let hata: string | null = null;
  try {
    if (!r.listingId || !r.klasorId) throw new Error('Önce Etsy taslağını aç');
    r.ek = r.ek || [];
    if (r.ek.includes(grup)) return { zaten: true };
    const sayi = (await ilanOku(r.listingId)).resimler.length;
    if (sayi >= EN_COK_RESIM) throw new Error('Etsy bir ilana en çok ' + EN_COK_RESIM + ' resim alıyor, yer kalmadı');
    const h = await resimHazirla(r.klasorId, grup, 0, dosyalar);
    const alt = grup === NASIL ? 'How to download the ' + b.baslik.split('|')[0].trim() : grupAdi(h.ad).toLowerCase() + ' clipart from the ' + b.baslik.split('|')[0].trim();
    await uploadListingImage(r.listingId, h.resim, sayi + 1, alt.slice(0, 250), 'shop1');
    r.ek.push(grup);
    return { zaten: false };
  } catch (e: any) {
    hata = String(e.message || e).slice(0, 250);
    throw new Error(hata!);
  } finally {
    await satirYaz(satirId(id), 'bos', r, hata);
  }
}

// ---------------------------------------------------------------- Video
const ilandaVideo = async (no: number): Promise<number> => ((await withEtsyTokenRetry('shop1', async (t) => cevap(await fetch(API + '/listings/' + no + '/videos', { headers: { 'x-api-key': getEtsyApiKeyHeader(), Authorization: 'Bearer ' + t }, cache: 'no-store', signal: AbortSignal.timeout(20000) })))).results || []).length;

/** Onizleme videosu: Etsy'ye bir sey gitmez. Kapak, ilandaki ilk resimdir. */
async function videoBak(id: string, tohum: number): Promise<Buffer> {
  const r = await paketSatiri(id);
  if (!r.listingId) throw new Error('Önce Etsy taslağını aç');
  const ilk = (await ilanOku(r.listingId)).resimler[0]?.url;
  if (!ilk) throw new Error('İlanda kapak resmi yok');
  const k = await fetch(ilk, { signal: AbortSignal.timeout(20000) });
  if (!k.ok) throw new Error('Kapak resmi okunamadı');
  return bundleVideoHazirla(bundleBul(id), r.klasorId, Buffer.from(await k.arrayBuffer()), tohum);
}

// Video sunucuda yapilir ve orada bekler: telefon kapansa, baska uygulamaya gecilse de is surer.
// bvd_<paket>: durum (yapiliyor | hazir | hata)   bvv_<paket>: videonun kendisi (ilana girince silinir)
const VIDEO_TAKILDI = 310000;
const durumId = (id: string) => 'bvd_' + bundleBul(id).id, veriId = (id: string) => 'bvv_' + bundleBul(id).id;
export interface VideoDurumu { durum: 'yok' | 'yapiliyor' | 'hazir' | 'hata'; tohum: number; hata: string }

export async function videoDurumu(id: string): Promise<VideoDurumu> {
  const x = await satirOku(durumId(id));
  if (!x || x.status === 'bitti') return { durum: 'yok', tohum: x?.result?.tohum || 0, hata: '' };
  if (x.status === 'yapiliyor' && Date.now() - new Date(x.updated_at).getTime() > VIDEO_TAKILDI) return { durum: 'hata', tohum: x.result?.tohum || 0, hata: 'Video yarıda kaldı, yeniden hazırla' };
  return { durum: x.status, tohum: x.result?.tohum || 0, hata: x.error || '' };
}

/** Yapimi baslatir. is: arka planda bitecek is (yoksa zaten yapiliyor). */
export async function videoBaslat(id: string): Promise<{ durum: VideoDurumu; is?: Promise<void> }> {
  const r = await paketSatiri(id);
  if (!r.listingId) throw new Error('Önce Etsy taslağını aç');
  const d = await videoDurumu(id);
  if (d.durum === 'yapiliyor') return { durum: d };
  const tohum = d.tohum + 1;
  await satirYaz(durumId(id), 'yapiliyor', { tohum });
  const is = (async () => {
    try {
      const v = await videoBak(id, tohum);
      await satirYaz(veriId(id), 'hazir', { v: v.toString('base64') });
      await satirYaz(durumId(id), 'hazir', { tohum });
    } catch (e: any) {
      console.error('[bundle-video]', id, e);
      await satirYaz(durumId(id), 'hata', { tohum }, String(e.message || e).slice(0, 250));
    }
  })();
  return { durum: { durum: 'yapiliyor', tohum, hata: '' }, is };
}

export async function videoOku(id: string): Promise<Buffer> {
  if ((await videoDurumu(id)).durum !== 'hazir') throw new Error('Video hazır değil');
  const v = Buffer.from(String((await satirOku(veriId(id)))?.result?.v || ''), 'base64');
  if (v.length < 10000 || v.toString('latin1', 4, 8) !== 'ftyp') throw new Error('Video dosyası bozuk, yeniden hazırla');
  return v;
}

/** Kursat'in izleyip begendigi videoyu ilana koyar. Ilanda video varsa ikincisi eklenmez. */
export async function videoEkle(id: string): Promise<{ zaten: boolean }> {
  const b = bundleBul(id), r = await kilitle(id);
  let hata: string | null = null;
  try {
    if (!r.listingId) throw new Error('Önce Etsy taslağını aç');
    const var_ = (await ilandaVideo(r.listingId)) > 0;
    if (!var_) await uploadListingVideo(r.listingId, await videoOku(id), b.id + '-bundle.mp4', 'shop1');
    r.video = true;
    await satirYaz(durumId(id), 'bitti', { tohum: (await videoDurumu(id)).tohum });
    await satirYaz(veriId(id), 'bitti', {});
    return { zaten: var_ };
  } catch (e: any) {
    hata = String(e.message || e).slice(0, 250);
    throw new Error(hata!);
  } finally {
    await satirYaz(satirId(id), 'bos', r, hata);
  }
}

/** Kursat taslagi Etsy'de sildiyse yeniden acabilsin. */
export async function taslakUnut(id: string): Promise<void> {
  const r = await kilitle(id);
  delete r.listingId; delete r.resim; delete r.taslakTamam; delete r.ek; delete r.video; delete r.videoDenendi;
  await satirYaz(satirId(bundleBul(id).id), 'bos', r);
}
