import sharp from 'sharp';
import { supabaseAdmin } from './supabase';
import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from './etsy-auth';
import { API, cevap } from './kapak-yenile';
import { uploadListingFile, uploadListingImage, uploadListingVideo } from './etsy-listing';
import { downloadDriveFile } from './drive-reader';
import { rewritePdfDownloadLink } from './pdf-rewrite';
import { setVideoHazirla, setVideoIste } from './set-video';
import { hareketVideoda } from './hareket-is';
import { klasorAdla } from './uret-hedef';
import { durumKap, satirOku, satirYaz } from './uret-satir';
import { setDosyalari, setleriOku } from './uret';
import { takimAlt } from './takim-liste';
import { kitAlt } from './efemera-liste';
import { kitParcalari } from './efemera';
import { kitVideoHazirla } from './efemera-video';

// =====================================================================
// TASLAK TAMAMLA: acilmis Etsy taslagina kapak, 10 resim, hediye resmi, video ve
// indirme dosyasini yukler. Hepsi tek sunucu cagrisina (300 sn) sigmadigi icin
// yarim taslaklar kaliyordu: artik her sey ayri adimlarda, kaldigi yerden surer.
// Neyin eksik oldugu Etsy'deki GERCEK taslaga bakilarak bulunur. Yeni taslak acmaz,
// yayindaki ilana dokunmaz, tamam denmis taslaga bir daha dokunmaz.
//
// set durumu: tamamla (sirada), tamamlaniyor (o an yukleniyor), bitti
// =====================================================================

export const BONUS_IMAGE_URL = 'https://qugrildnvbvrtxcltefy.supabase.co/storage/v1/object/public/etsy-videos/suzypic.jpg';
const KAPAK_ALT = 'cover preview';
const HEDIYE_ALT = '100 plus bonus pack included free gift watercolor clipart designs';
const TASARIM = 10;
export const TAM_RESIM = TASARIM + 2;

export function buildAltText(altBase: string, rank: number, total: number): string {
  const variants = [
    altBase + ' high resolution clipart design',
    altBase + ' printable digital download',
    altBase + ' for crafts cards and scrapbooking',
    altBase + ' commercial use clipart set',
    altBase + ' watercolor style design element',
    altBase + ' digital art file',
    altBase + ' for sublimation and print projects',
    altBase + ' instant download craft supply',
    altBase + ' digital clipart illustration',
    altBase + ' design ' + rank + ' of ' + total,
  ];
  return variants[(rank - 1) % variants.length].slice(0, 250);
}

// ---------------------------------------------------------------- Etsy'deki gercek hal
export interface Taslak { id: number; durum: string; baslik: string; aciklama: string; resim: { rank: number; alt: string }[]; video: boolean }
const oku = (yol: string) => withEtsyTokenRetry('shop1', async (t) => cevap(await fetch(API + yol, { headers: { 'x-api-key': getEtsyApiKeyHeader(), Authorization: 'Bearer ' + t }, cache: 'no-store', signal: AbortSignal.timeout(30000) })));
const cevir = (d: any): Taslak => ({
  id: Number(d.listing_id), durum: String(d.state || ''), baslik: String(d.title || ''), aciklama: String(d.description || ''),
  resim: (d.images || d.Images || []).map((i: any) => ({ rank: Number(i.rank) || 0, alt: String(i.alt_text || '') })).sort((a: any, b: any) => a.rank - b.rank),
  video: (d.videos || d.Videos || []).some((v: any) => !v.video_state || v.video_state === 'active'),
});

/** Tek taslagin kesin hali. Resim ve video kendi adreslerinden okunur: listede bilgi eksik gelirse
 *  dolu taslaga ikinci kez yukleme yapilmasin. */
async function taslakOku(no: number): Promise<Taslak | null> {
  try {
    const [d, r, v] = await Promise.all([oku('/listings/' + no), oku('/listings/' + no + '/images'), oku('/listings/' + no + '/videos')]);
    if (!Array.isArray(r.results) || !Array.isArray(v.results)) throw new Error('Etsy taslağın resim bilgisini vermedi');
    return cevir({ ...d, images: r.results, videos: v.results });
  } catch (e: any) {
    if (/Etsy 404/.test(String(e.message))) return null;
    throw e;
  }
}
async function taslaklar(): Promise<Taslak[]> {
  const o: Taslak[] = [];
  for (let s = 0; s < 6; s++) {
    const d = await oku('/shops/' + getEtsyShopId('shop1') + '/listings?state=draft&limit=100&offset=' + s * 100 + '&includes=Images,Videos');
    o.push(...(d.results || []).map(cevir));
    if ((d.results || []).length < 100) break;
  }
  return o;
}
const dosyaVar = async (no: number): Promise<boolean> => ((await oku('/shops/' + getEtsyShopId('shop1') + '/listings/' + no + '/files')).results || []).length > 0;

/** Taslagin hangi sete ait oldugu: aciklamadaki klasor numarasi. */
export const klasorNo = (aciklama: string): number => Number(aciklama.match(/search\s+["“”']?(\d{3,5})["“”']?\s+in\s+your\s+Google\s+Drive/i)?.[1]) || 0;

const hediyeVar = (t: Taslak) => t.resim.some((r) => /bonus pack/i.test(r.alt));
/** Yukleme sirasi hep ayni: resimler, video, dosya. Sonraki varsa oncekiler tamamdir (Kursat resim silmis olabilir, geri konmaz). */
export const resimTamam = (t: Taslak, pdf: boolean) => t.video || pdf || hediyeVar(t) || t.resim.length >= TAM_RESIM;

export interface Yuk { ne: 'kapak' | 'resim' | 'hediye'; i: number; rank: number }
/** Eksik resimler, sirasiyla. yuklenen: bizim kaydettigimiz tasarim siralari (eski taslakta yok). */
export function eksikResimler(t: Taslak, toplam: number, yuklenen?: number[]): Yuk[] {
  const n = t.resim.length, altVar = t.resim.some((r) => r.alt), o: Yuk[] = [];
  const kapak = n > 0 && (!altVar || t.resim.some((r) => r.alt.includes(KAPAK_ALT)));
  const konan = Math.max(0, n - (kapak ? 1 : 0) - (hediyeVar(t) ? 1 : 0));
  if (!kapak) o.push({ ne: 'kapak', i: 0, rank: 1 });
  const var_ = new Set(yuklenen && yuklenen.length === konan ? yuklenen : Array.from({ length: konan }, (_, i) => i));
  let rank = n + (kapak ? 0 : 1);
  for (let i = 0; i < Math.min(TASARIM, toplam); i++) if (!var_.has(i)) o.push({ ne: 'resim', i, rank: ++rank });
  if (!hediyeVar(t)) o.push({ ne: 'hediye', i: 0, rank: ++rank });
  return o;
}

// ---------------------------------------------------------------- tamamla
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function uc<T>(f: () => Promise<T>): Promise<T> {
  for (let d = 1; ; d++) try { return await f(); } catch (e) { if (d >= 3) throw e; await bekle(1500 * d); }
}

/** Kit videosu icin parcalar: kapaktaki sayfalardan kesilir. */
async function kitGirdi(d: Awaited<ReturnType<typeof setDosyalari>>) {
  const al = (id: string) => downloadDriveFile(id, true), onde = d.kapakSira.map((no) => d.resimler.find((x) => x.no === no)).filter((x): x is (typeof d.resimler)[number] => !!x);
  const l = [...onde, ...d.resimler.filter((x) => !onde.includes(x))].slice(0, 9), sayfalar: Buffer[] = [];
  for (const x of l) sayfalar.push(await al(x.id));
  return { kit: await kitVideoHazirla({ kit: d.efemera, satir1: d.satir1, satir2: d.satir2, parca: d.parca, sayfa: d.resimler.length, ...(await kitParcalari(sayfalar.slice(0, 4))), sayfalar }) };
}

/** Bir taslagi sure yettigince tamamlar. true: bitmedi, yeniden cagir. */
export async function tamamla(setId: string, sureMs: number): Promise<{ devam: boolean; yazi: string }> {
  if (!(await durumKap(setId, 'tamamla', 'tamamlaniyor'))) return { devam: false, yazi: 'mesgul' };
  const bas = Date.now(), kalan = () => sureMs - (Date.now() - bas);
  const r = (await satirOku(setId)).result;
  let hata = '', ilerledi = false;
  const kaydet = () => satirYaz(setId, 'tamamlaniyor', r);
  try {
    const t = await taslakOku(r.listingId);
    if (!t || t.durum !== 'draft') {
      r.tamam = { ...(r.tamam || {}), hepsi: true };
      await satirYaz(setId, 'bitti', r);
      return { devam: true, yazi: t ? 'ilan taslak degil, dokunulmadi' : 'taslak Etsy’de yok, silinmiş' };
    }
    const d = await setDosyalari(setId);
    const pdf = await dosyaVar(t.id);
    r.tamam = { resim: t.resim.length, video: t.video, pdf, hepsi: false };
    await kaydet();

    // 1) resimler (Etsy ayni ilana ayni anda tek resim alir)
    if (!resimTamam(t, pdf)) {
      const altBase = String(r.altBase || t.baslik.split(/[|:]/)[0].replace(/^\s*\d+\s*/, '')).trim();
      // Takim setinde kapaktan sonra defter, masa ve 'hepsi' gorselleri gelir, ardindan tasarimlar
      const mockup: string[] = Array.isArray(r.mockup) ? r.mockup : [], mAlt = takimAlt(altBase), dosya = [...mockup, ...d.resimler.map((x) => x.id)];
      for (const y of eksikResimler(t, dosya.length, r.yuklenen)) {
        if (kalan() < 45000) break;
        try {
          const b = y.ne === 'kapak' ? await downloadDriveFile(r.kapakId, true)
            : y.ne === 'resim' ? await downloadDriveFile(dosya[y.i], true)
            : Buffer.from(await (await fetch(BONUS_IMAGE_URL, { signal: AbortSignal.timeout(20000) })).arrayBuffer());
          await sharp(b).metadata();
          const alt = y.ne === 'kapak' ? (altBase + (d.efemera ? ' ' : ' clipart set ') + KAPAK_ALT).slice(0, 250) : y.ne === 'hediye' ? HEDIYE_ALT : d.efemera ? kitAlt(altBase, y.i) : y.i < mockup.length ? mAlt[y.i] : buildAltText(altBase, y.i + 1, TASARIM);
          await uc(() => uploadListingImage(t.id, b, y.rank, alt, 'shop1'));
          ilerledi = true;
          r.tamam.resim++;
          if (y.ne === 'resim') r.yuklenen = [...(r.yuklenen || Array.from({ length: y.i }, (_, i) => i)), y.i];
          if (y.ne === 'hediye') r.tamam.resimler = true;
          await kaydet();
        } catch (e: any) {
          hata = 'Resim: ' + String(e.message || e).slice(0, 150);
          // Tek resim yuzunden video ve indirme dosyasi eksik kalmasin
          if (y.ne === 'hediye') { r.tamam.resimler = true; break; }
          if (r.bosAdim >= 2) continue; // iki adimdir ayni resim yuklenmiyor: o atlanir, kalanlar konur
          break; // gecici hata olabilir, sonraki adimda ayni yerden denenir
        }
      }
    } else r.tamam.resimler = true;

    // 2) indirme dosyasi: kisa surer, videodan once
    if (r.tamam.resimler && !r.tamam.pdf && kalan() > 20000) {
      try {
        const { data } = await supabaseAdmin().from('etsy_settings').select('pdf_template_b64').eq('id', 1).single();
        if (!data?.pdf_template_b64) throw new Error('PDF şablonu yok');
        const p = await rewritePdfDownloadLink(Buffer.from(data.pdf_template_b64, 'base64'), 'https://drive.google.com/drive/folders/' + d.klasorId);
        await uploadListingFile(t.id, p, 'download.pdf', 'shop1');
        r.tamam.pdf = true; ilerledi = true;
        await kaydet();
      } catch (e: any) { hata = 'İndirme dosyası: ' + String(e.message || e).slice(0, 150); }
    }

    // 3) video: yeterli sure yoksa bir sonraki adima kalir
    if (r.tamam.resimler && !r.tamam.video && kalan() > 150000) {
      try {
        const sure = () => Math.min(118000, kalan() - 25000);
        const hareket = d.hareketAdet > 0 && /animated GIF/i.test(t.aciklama) ? { ...(await hareketVideoda(d.isNo)), hareketAdet: d.hareketAdet } : {};
        const girdi = d.efemera ? await kitGirdi(d) : await setVideoHazirla(d.resimler.length, (i) => downloadDriveFile(d.resimler[i].id, true), {
          satir1: d.satir1 || 'CLIPART', satir2: d.satir1 ? d.satir2 : 'SET', adet: d.resimler.length, png: d.png, ...hareket,
        });
        const v = await setVideoIste(girdi, sure());
        await uc(() => uploadListingVideo(t.id, v, 'listing-video.mp4', 'shop1'));
        r.tamam.video = true; ilerledi = true;
      } catch (e: any) { hata = 'Video: ' + String(e.message || e).slice(0, 150); }
    }

    const hepsi = r.tamam.resimler && r.tamam.pdf && r.tamam.video;
    if (hepsi) {
      if (r.numara) try { await klasorAdla(d.klasorId, r.numara + ' - ' + t.baslik); } catch (e) { console.error('[tamamla] klasor adi', e); }
      r.tamam.hepsi = true; delete r.bosAdim;
      await satirYaz(setId, 'bitti', r);
      return { devam: true, yazi: 'taslak tamam ✓' };
    }
    // Uc adim hic ilerlemezse birakilir: sirayi tikamaz, neyin eksik kaldigi panelde yazar
    r.bosAdim = ilerledi ? 0 : (r.bosAdim || 0) + 1;
    const birak = r.bosAdim >= 3;
    r.sonDeneme = ilerledi ? 0 : Date.now();
    if (birak) { r.bosAdim = 0; r.birakildi = true; }
    await satirYaz(setId, birak ? 'bitti' : 'tamamla', r, birak || hata ? hata || 'süre yetmedi' : null);
    return { devam: true, yazi: r.tamam.resim + '/' + TAM_RESIM + ' resim' + (hata ? '. ' + hata : '') };
  } catch (e: any) {
    const m = String(e.message || e).slice(0, 200);
    r.sonDeneme = Date.now();
    await satirYaz(setId, 'tamamla', r, m);
    return { devam: true, yazi: m };
  }
}

/** Son denemesi az once bosa giden taslak siranin sonuna kalir. */
export const denenebilir = (x: any) => x.status === 'tamamla' && Date.now() - (x.result.sonDeneme || 0) > 20 * 60000;

/** Dugmeye basilinca: daha once birakilanlar da yeniden denenir. */
export async function birakilanlariAc(): Promise<void> {
  for (const s of await setleriOku(200)) {
    if (s.result?.birakildi && s.status === 'bitti') await satirYaz(s.id, 'bitti', { ...s.result, birakildi: false });
    else if (s.status === 'tamamla' && s.result.sonDeneme) await satirYaz(s.id, 'tamamla', { ...s.result, sonDeneme: 0 }, s.error);
  }
}

// ---------------------------------------------------------------- yarim taslaklari bul
/** Etsy'deki taslaklari setlerle eslestirir; eksigi olani 'tamamla' sirasina koyar. */
export async function yarimlariBul(): Promise<{ eksik: number; cift: { no: number; idler: number[] }[] }> {
  const l = new Map<number, Taslak[]>();
  for (const t of await taslaklar()) { const no = klasorNo(t.aciklama); if (no) l.set(no, [...(l.get(no) || []), t]); }
  let eksik = 0;
  const cift: { no: number; idler: number[] }[] = [];
  const url = (id: number) => 'https://www.etsy.com/your/shops/me/listing-editor/edit/' + id;
  for (const s of await setleriOku(200)) {
    const r = s.result, yas = Date.now() - new Date(s.updated_at).getTime();
    if (!r?.numara || r.adet < 10) continue;
    const b = l.get(r.numara) || [];
    if (b.length > 1) cift.push({ no: r.numara, idler: b.map((x) => x.id) });
    if (s.status === 'tamamlaniyor' && yas > 9 * 60000) { await durumKap(s.id, 'tamamlaniyor', 'tamamla'); eksik++; continue; }
    const yarida = s.status === 'taslak' && yas > 9 * 60000;
    if (!yarida && s.status !== 'hazir' && !(s.status === 'bitti' && !r.tamam?.hepsi && !r.birakildi)) continue;
    // Taslak acilirken kesildi ve Etsy'de taslagi yok: bastan acilabilir
    if (!b.length) { if (yarida) await durumKap(s.id, 'taslak', 'hazir'); continue; }
    // Ayni setin birden cok taslagi varsa en doluya devam edilir, digerine dokunulmaz
    const kesin = (await Promise.all(b.map((x) => taslakOku(x.id)))).filter((x): x is Taslak => !!x && x.durum === 'draft');
    if (!kesin.length) continue;
    const t = kesin.sort((x, y) => Number(y.video) * 50 + y.resim.length - (Number(x.video) * 50 + x.resim.length))[0];
    const pdf = await dosyaVar(t.id), tam = resimTamam(t, pdf) && t.video && pdf;
    if (!(await durumKap(s.id, s.status, 'tamamlaniyor'))) continue;
    await satirYaz(s.id, tam ? 'bitti' : 'tamamla', { ...r, listingId: t.id, etsyUrl: url(t.id), bosAdim: 0, sonDeneme: 0, tamam: { resim: t.resim.length, resimler: resimTamam(t, pdf), video: t.video, pdf, hepsi: tam } });
    if (!tam) eksik++;
  }
  await satirYaz('uret_tara', 'done', { zaman: new Date().toISOString(), eksik, cift });
  return { eksik, cift };
}
