import crypto from 'crypto';
import sharp from 'sharp';
import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import { supabaseAdmin } from './supabase';
import { USTA, claudeJson } from './claude-json';
import { harcamaYaz, RESIM_1024 } from './harcama';
import { downloadDriveFile, extractFolderId, readDriveFolder } from './drive-reader';
import { getDriveFolderName, serviceKlasorIci } from './drive-writer';
import { oauthAdDegistir, oauthAltKlasorAdi, oauthCreateOrGetSubfolder, oauthDeleteFile, oauthKlasorAc, oauthKlasorPaylas, oauthKlasorVarMi, oauthUploadFileToDrive } from './drive-oauth-writer';
import { createDraftListing, kategoriBul, uploadListingFile, uploadListingImage, uploadListingVideo } from './etsy-listing';
import { zeminTemiz, zeminiKes } from './kapak';
import { durumKap, ingilizceAd, resimleriOku, setleriOku, satirOku, satirYaz, sirayla, yasakMi } from './uret';
import { imzaDogru, webhookImza } from './uret-yetki';
import { PdfTuval, resimSvg, svgCiz, veri, yaziSvg, zeminli, type Gorsel, type Tema, MUREKKEP, ZEMIN } from './paket-tuval';
import { ajandaCiz, ajandaYili, AH, AW } from './paket-ajanda';
import { cikartma, desenler, kitSayfalari, letterPdf, okumaSayfalari, type Malzeme } from './paket-baski';
import { ajandaGorselleri, buyukKapak, kitGorselleri, okumaGorselleri, paketKapagi } from './paket-kapak';
import { videoYap } from './paket-video';
import { adimlar, kilavuzYap } from './paket-kilavuz';
import { modelPdf, modelSunum } from './paket-model-sunum';
import { modelleriOku } from './paket-arastir';
import { bolumNo, bolumler, ilanBolumle } from './dukkan-yazi';
import { zipAc, zipYap } from './paket-zip';
import { aciklama, modelAciklama, modelYazisi, yazilariYaz, type Bilgi, type Urun, type Yazi } from './paket-seo';

// =====================================================================
// AJANDA PAKETI (ikinci dukkan)
// Bir cizim setinden ajanda + okuma seti + susleme kiti + 3'u 1 arada paket.
// Kaynak: otomatik uretilen set YA DA Drive'daki eski bir cizim klasoru.
//
// etsy_jobs satirlari:
//   pk_ayar                    ayarlar
//   paket_<zaman>              paket (status: bak, uygunsuz, yapiliyor, hazir, taslak, bitti, hata)
//   pparca_<zaman>_<kod>       parcalar; her biri ayri sunucu cagrisi, biten tekrar yapilmaz
// =====================================================================

const DUKKAN = 'shop2';
const SITE = process.env.URET_SITE_URL || 'https://www.watercolorclipart.org';
const ETSY_DOSYA_SINIRI = 20 * 1024 * 1024;

export interface PaketAyar {
  otomatik: boolean;
  otoTaslak: boolean; // hazir olanlarin taslagi gun icinde kendiliginden acilir
  fiyat: Record<Urun | 'model', number>;
  kullanimAjanda: string;
  kullanimBaski: string; // okuma seti
  kullanimKit: string;
  kokId: string;
}
const VARSAYILAN: PaketAyar = {
  otomatik: false, otoTaslak: true,
  fiyat: { ajanda: 9.99, okuma: 4.99, kit: 5.99, paket: 14.99, buyuk: 29.99, model: 6.99 },
  kullanimAjanda: '', kullanimBaski: '', kullanimKit: '', kokId: '',
};

const simdi = () => new Date().toISOString();
export const paketMi = (x: any): x is string => typeof x === 'string' && /^paket_\d{10,16}$/.test(x);

export async function pAyarOku(): Promise<PaketAyar> {
  const r = await satirOku('pk_ayar');
  const k = (r && r.result) || {};
  return { ...VARSAYILAN, ...k, fiyat: { ...VARSAYILAN.fiyat, ...(k.fiyat || {}) } };
}
export async function pAyarYaz(y: Partial<PaketAyar>): Promise<PaketAyar> {
  const a = { ...(await pAyarOku()), ...y };
  await satirYaz('pk_ayar', 'done', a);
  return a;
}

const parcaId = (id: string, kod: string) => 'pparca_' + id.replace('paket_', '') + '_' + kod;
async function benzer(on: string, adet = 200): Promise<any[]> {
  const { data, error } = await supabaseAdmin().from('etsy_jobs').select('id, status, result, error, updated_at')
    .like('id', on.replace(/_/g, '\\_') + '%').order('id', { ascending: false }).limit(adet);
  if (error) throw new Error('Veritabani: ' + error.message);
  return data || [];
}
export const paketleriOku = (adet = 12) => benzer('paket_', adet);
export async function parcalariOku(id: string): Promise<Record<string, any>> {
  const on = 'pparca_' + id.replace('paket_', '') + '_';
  const o: Record<string, any> = {};
  for (const r of await benzer(on)) o[r.id.slice(on.length)] = r;
  return o;
}

/** Drive resmini panelde gostermek icin imzali adres (dosyalar herkese acik degil). */
const resimImza = (f: string) => crypto.createHmac('sha256', 'resim|' + (process.env.FAL_KEY || '')).update(f).digest('hex').slice(0, 32);
export const resimAdres = (f: string) => (f && process.env.FAL_KEY ? '/api/paket/resim?f=' + encodeURIComponent(f) + '&t=' + resimImza(f) : '');
export const resimIzni = (f: string, t: string) => !!process.env.FAL_KEY && /^[a-zA-Z0-9_-]{10,}$/.test(f) && t === resimImza(f);

// ---------------------------------------------------------------- 1) kaynak
interface Aday { no: number; id: string; url: string; ad: string }

async function klasorResimleri(klasorId: string): Promise<{ id: string; name: string }[]> {
  const resimMi = (f: any) => /^image\/(png|jpe?g|webp)$/.test(f.mimeType) || /\.(png|jpe?g|webp)$/i.test(f.name);
  let ic: { id: string; name: string; mimeType: string }[] = [];
  let hata = '';
  try { ic = await serviceKlasorIci(klasorId); } catch (e: any) { hata = String(e.message || e).slice(0, 80); }
  if (ic.length === 0) {
    try { ic = (await readDriveFolder('https://drive.google.com/drive/folders/' + klasorId)).files; } catch (e: any) { hata = String(e.message || e).slice(0, 80); }
  }
  let r = ic.filter(resimMi);
  // Resimler alt klasordeyse (ornek: Png) en dolu olana bak
  if (r.length < 5) {
    for (const k of ic.filter((f) => f.mimeType === 'application/vnd.google-apps.folder').slice(0, 6)) {
      try { const x = (await serviceKlasorIci(k.id)).filter(resimMi); if (x.length > r.length) r = x; } catch (e) {}
    }
  }
  if (r.length === 0) throw new Error('Klasorde resim goremedim. Klasoru "Linke sahip herkes" olarak ac, linki tekrar yapistir.' + (hata ? ' (' + hata + ')' : ''));
  // Mockup ve kapak dosyalari cizim sayilmasin
  const t = r.filter((f) => !/mock ?up|cover|kapak|preview|thumb/i.test(f.name));
  return t.length >= 5 ? t : r;
}

async function kucukIndir(a: Aday): Promise<Buffer> {
  if (a.url) {
    try { const r = await fetch(a.url, { cache: 'no-store', signal: AbortSignal.timeout(15000) }); if (r.ok) return Buffer.from(await r.arrayBuffer()); } catch (e) {}
  }
  try {
    const r = await fetch('https://drive.google.com/thumbnail?id=' + a.id + '&sz=w600', { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (r.ok && (r.headers.get('content-type') || '').startsWith('image/')) return Buffer.from(await r.arrayBuffer());
  } catch (e) {}
  return downloadDriveFile(a.id, true);
}

const parlak = (h: string) => { const c = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const karsitlik = (a: string, b: string) => { const [x, y] = [parlak(a), parlak(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Yazi okunacak kadar koyulastirir; pastel renk camurlasmasin diye canliligi korur. */
export function koyulastir(h: any, yedek: string): string {
  const r = /^#[0-9a-f]{6}$/i.test(String(h)) ? String(h) : yedek;
  if (karsitlik(r, ZEMIN) >= 4.8) return r;
  const [R, G, B] = [1, 3, 5].map((k) => parseInt(r.slice(k, k + 2), 16) / 255);
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn;
  if (d < 0.06) return yedek; // gri: tema rengi olmaz
  let l = (mx + mn) / 2;
  const ton = 60 * (mx === R ? ((G - B) / d + 6) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4);
  const s = Math.min(0.68, Math.max(0.42, d / (1 - Math.abs(2 * l - 1))));
  let o = yedek;
  for (; l > 0.1; l -= 0.02) {
    const x = s * Math.min(l, 1 - l);
    o = '#' + [0, 8, 4].map((n) => { const k = (n + ton / 30) % 12; return Math.round(255 * (l - x * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
    if (karsitlik(o, ZEMIN) >= 4.8) break;
  }
  return o;
}

export async function paketAc(kaynak: { setId?: string; link?: string }): Promise<string> {
  let k: any;
  if (kaynak.setId) {
    const s = await satirOku(kaynak.setId);
    if (!s || !['hazir', 'bitti'].includes(s.status)) throw new Error('Set henuz hazir degil');
    k = { tur: 'set', setId: kaynak.setId, ad: s.result.ad, no: s.result.numara || '', konu: s.result.konu?.tarif || s.result.ad, tarz: s.result.konu?.tarz || 'suluboya' };
  } else {
    const id = extractFolderId(String(kaynak.link || ''));
    if (!id) throw new Error('Bu bir Drive klasor linki degil');
    let ad = 'Eski cizimler';
    try { ad = (await getDriveFolderName(id)) || ad; } catch (e) {}
    k = { tur: 'drive', klasorId: id, ad: ad.slice(0, 90), no: (ad.match(/^\s*(\d{3,5})(?!\d)/) || [])[1] || '', konu: '', tarz: '' };
  }
  const id = 'paket_' + Date.now();
  await satirYaz(id, 'bak', { tip: 'tema', kaynak: k, ad: k.ad, no: k.no, olusturma: simdi() });
  return id;
}

/** Cizimlere bakar: uygun mu, hangileri, tema adi, renkler, sozler. */
async function analiz(id: string, p: any): Promise<boolean> {
  let adaylar: Aday[];
  if (p.kaynak.tur === 'set') {
    adaylar = (await resimleriOku(p.kaynak.setId)).filter((x) => x.status === 'tamam' && x.result.driveId)
      .sort((a, b) => Number(!!a.result.yedek) - Number(!!b.result.yedek))
      .map((x, i) => ({ no: i + 1, id: x.result.driveId, url: x.result.url || '', ad: x.result.tr || '' }));
  } else {
    const l = await klasorResimleri(p.kaynak.klasorId);
    const adim = Math.max(1, l.length / 40); // cok doluysa esit aralikla 40 tane
    adaylar = Array.from({ length: Math.min(40, l.length) }, (_, i) => l[Math.floor(i * adim)]).map((f, i) => ({ no: i + 1, id: f.id, url: '', ad: f.name }));
  }
  const kareler: (Buffer | null)[] = new Array(adaylar.length).fill(null);
  const temiz: boolean[] = new Array(adaylar.length).fill(false);
  await sirayla(adaylar.map((_, i) => i), 6, async (i) => {
    const b = await kucukIndir(adaylar[i]);
    temiz[i] = await zeminTemiz(b);
    kareler[i] = await sharp(b).resize(300, 300, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' }).jpeg({ quality: 82 }).toBuffer();
  });
  const uygunNo = adaylar.map((_, i) => i).filter((i) => kareler[i] && temiz[i]);
  p.adaylar = adaylar.filter((_, i) => kareler[i]).map((a) => ({ no: a.no, id: a.id, dolu: !temiz[a.no - 1] }));
  if (uygunNo.length < 5) {
    p.neden = 'Beyaz ya da saydam zeminli yeterli cizim yok (' + uygunNo.length + ' tane buldum, en az 5 lazim). Dolu arka planli cizimler ajandada kare gibi durur.';
    await satirYaz(id, 'uygunsuz', p);
    return false;
  }
  const levhalar: Buffer[] = [];
  for (let b = 0; b < uygunNo.length; b += 20) {
    const l = uygunNo.slice(b, b + 20), sat = Math.ceil(l.length / 5);
    levhalar.push(await sharp({ create: { width: 1550, height: sat * 340, channels: 3, background: '#dddddd' } }).composite(l.flatMap((i, k) => [
      { input: kareler[i]!, left: 5 + (k % 5) * 310, top: 35 + Math.floor(k / 5) * 340 },
      { input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="32">' + yaziSvg(String(adaylar[i].no), 8, 26, 'B', 28, '#c00000') + '</svg>'), left: 5 + (k % 5) * 310, top: 2 + Math.floor(k / 5) * 340 },
    ])).jpeg({ quality: 85 }).toBuffer());
  }
  const j = await claudeJson([
    ...levhalar.map((b) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b.toString('base64') } })),
    { type: 'text', text:
      'These are numbered clipart drawings from one folder' + (p.kaynak.konu ? ' (theme: ' + p.kaynak.konu + ')' : '') + '. We want to build a cozy digital planner, printable bookmarks and a journal kit from them.\n' +
      'Judge honestly if they suit that. Not suitable: no common theme, unpleasant or adult or violent content, characters that look like a known film, game, toy or brand character, real celebrities, drawings with text in them.\n' +
      'Return JSON only:\n' +
      '{"uygun":true,"neden":"short Turkish reason if not suitable, else empty","telif":false,"tema":"2 or 3 English words, max 20 letters, like Mushroom Kittens","konu":"one English sentence: who or what is shown, style, props","secim":[8 or 9 numbers, best first: clean, complete, charming, clearly different from each other; number one should be the strongest cover picture, a group if there is one],"kusurlu":[numbers with extra limbs, broken faces, cut off parts or text],"renk1":"#hex main accent color taken from the art, strong and rather dark","renk2":"#hex second accent, clearly different hue, rather dark","motifler":["3 tiny props that fit the theme and appear in or near the art, for example: a single ripe strawberry with leaf"],"sozler":["5 original short lowercase bookmark lines, 2 to 4 words, about reading or coziness, fitting the theme, no famous quotes, no song or book titles"]}' },
  ], { maxTokens: 1500, anahtar: 'tema', is: 'Ajanda cizim secimi', model: USTA, efor: 'low' });

  const kus = new Set((Array.isArray(j.kusurlu) ? j.kusurlu : []).map(Number));
  const izinli = new Set(uygunNo.map((i) => adaylar[i].no));
  let sec: number[] = Array.from(new Set((Array.isArray(j.secim) ? j.secim : []).map(Number).filter((n: number) => izinli.has(n) && !kus.has(n)))) as number[];
  for (const i of uygunNo) if (sec.length < 7 && !sec.includes(adaylar[i].no) && !kus.has(adaylar[i].no)) sec.push(adaylar[i].no);
  sec = sec.slice(0, 9);
  const temizAd = (s: any) => String(s || '').normalize('NFD').replace(/[^A-Za-z0-9 '-]/g, '').replace(/\s+/g, ' ').trim();
  let ad = temizAd(j.tema).split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  if (!ad || ad.length > 24) ad = ad.slice(0, 24).replace(/\s\S*$/, '') || 'Cozy Friends';
  p.tema = { ad, r: koyulastir(j.renk1, '#C62F35'), g: koyulastir(j.renk2, '#4B7332') } as Tema;
  p.konu = String(j.konu || p.kaynak.konu || ad).slice(0, 300);
  p.secim = sec;
  p.motifler = (Array.isArray(j.motifler) ? j.motifler : []).map((x: any) => String(x).slice(0, 120)).filter((x: string) => x && !yasakMi(x)).slice(0, 3);
  const YS = ['one more chapter', 'rainy day reader', 'late night pages', 'sweet little stories', 'book club'];
  p.sozler = YS.map((y, i) => { const s = String((j.sozler || [])[i] || '').toLowerCase().replace(/[^a-z0-9 ',.!?-]/g, '').trim(); return s && s.length <= 32 && !yasakMi(s) ? s : y; });
  const telif = j.telif === true || yasakMi(ad, p.konu);
  if (telif || j.uygun === false || sec.length < 5) {
    p.telif = telif;
    p.neden = telif ? 'Cizimler bilinen bir karaktere benziyor, telif riski var. ' + String(j.neden || '') : String(j.neden || 'Yeterli temiz cizim yok.').slice(0, 300);
    await satirYaz(id, 'uygunsuz', p);
    return false;
  }
  return true;
}

// ---------------------------------------------------------------- 2) malzeme
/** Saydam resmi oldugu gibi kirpar, beyaz zeminliyi keser. */
export async function cizimKes(b: Buffer): Promise<Gorsel> {
  const m = await sharp(b).metadata();
  if (m.hasAlpha) {
    const k = await sharp(b).ensureAlpha().resize(200, 200, { fit: 'fill' }).extractChannel(3).raw().toBuffer();
    let bos = 0;
    for (const v of k) if (v < 20) bos++;
    if (bos > k.length * 0.08) {
      const { data, info } = await sharp(b).resize(1500, 1500, { fit: 'inside', withoutEnlargement: true }).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 12 }).png({ compressionLevel: 3 }).toBuffer({ resolveWithObject: true });
      return { png: data, w: info.width, h: info.height };
    }
  }
  const k = await zeminiKes(b);
  return { png: k.data, w: k.w, h: k.h };
}
async function boyla(g: Gorsel, boy: number): Promise<Gorsel> {
  const { data, info } = await sharp(g.png).resize(boy, boy, { fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 7 }).toBuffer({ resolveWithObject: true });
  return { png: data, w: info.width, h: info.height };
}

/** Desenler icin kucuk susler: yalniz Z-Image. Olmazsa desenler cizimlerle yapilir. */
async function motifCiz(tarif: string, murekkep: boolean): Promise<Gorsel | null> {
  const key = process.env.FAL_KEY;
  if (!key) return null;
  try {
    const r = await fetch('https://fal.run/fal-ai/z-image/turbo', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(60000),
      headers: { Authorization: 'Key ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: (murekkep ? 'Black pen and ink clipart, no color. ' : 'Vivid watercolor clipart with fine ink outline. ') + 'One small object only: ' + tarif + '. Centered, whole object visible, wide empty margins, plain pure white background, no shadow, no text.',
        image_size: { width: 1024, height: 1024 }, output_format: 'jpeg', num_images: 1,
      }),
    });
    const d = await r.json();
    const u = d.images && d.images[0] && d.images[0].url;
    if (!r.ok || !u) return null;
    await harcamaYaz('fal', 'Resim çizme', RESIM_1024);
    const b = Buffer.from(await (await fetch(u, { cache: 'no-store' })).arrayBuffer());
    if (!(await zeminTemiz(b))) return null;
    return boyla(await cizimKes(b), 460);
  } catch (e) {
    console.error('[paket] motif', e);
    return null;
  }
}

const KOK_AD = 'Planner Bundles (Shop 2)';
const CALISMA_AD = 'Covers and Working Files';
const BUYUK_AD = 'Mega Bundles';

/** Ilk surumde Turkce adla acilan klasor ve dosyalari bir kez Ingilizceye cevirir. Kimlik ve linkler degismez. */
export async function drivesiIngilizce(): Promise<void> {
  const a: any = await pAyarOku();
  if (a.adIngilizce) return;
  const is: [string, string][] = [];
  const paketler = await paketleriOku(200);
  if (paketler.some((x) => ['bak', 'yapiliyor'].includes(x.status) && Date.now() - new Date(x.updated_at).getTime() < 6 * 60000)) return; // is bitince
  if (a.kokId) { is.push([a.kokId, KOK_AD]); await oauthAltKlasorAdi(a.kokId, 'Buyuk paketler', BUYUK_AD); }
  for (const s of paketler) {
    const p = s.result || {};
    if (p.calismaId) is.push([p.calismaId, CALISMA_AD]);
    (p.malzeme?.cizim || []).forEach((x: any, i: number) => is.push([x.id, 'art-' + (i + 1) + '.png']));
    (p.malzeme?.motif || []).forEach((x: any, i: number) => is.push([x.id, 'motif-' + (i + 1) + '.png']));
    const pr = await parcalariOku(s.id);
    for (const [k, on] of [['gajanda', 'planner'], ['gokuma', 'reading'], ['gkit', 'journal'], ['gpaket', 'bundle']]) (pr[k]?.result?.gorsel || []).forEach((g: any, i: number) => is.push([g.id, on + '-' + (i + 1) + '.jpg']));
    if (pr.video?.result?.video) is.push([pr.video.result.video.id, 'planner-video.mp4']);
    const b = pr.bkapak?.result?.gorsel?.[0];
    if (b) is.push([b.id, p.temalar.map((t: any) => t.ad.split(' ')[0]).join('-') + '-cover.jpg']);
  }
  const u = await satirOku('uret_ayar');
  if (u?.result?.kokId) {
    is.push([u.result.kokId, 'SuzyFlowArt Auto Sets']);
    await oauthAltKlasorAdi(u.result.kokId, 'Yedekler', 'Spare Images');
    await oauthAltKlasorAdi(u.result.kokId, 'Kapaklar', 'Covers');
  }
  for (const s of await setleriOku(200)) {
    const r = s.result || {}, on = (r.numara ? r.numara + ' - ' : '') + ingilizceAd(r);
    if (r.yedekKlasorId) is.push([r.yedekKlasorId, on]);
    if (r.kapakId) is.push([r.kapakId, on + ' - cover.jpg']);
    if (r.klasorId && !r.numara && s.status !== 'bitti') is.push([r.klasorId, ingilizceAd(r)]);
  }
  const hatalar = await sirayla(is, 6, async ([id, ad]) => {
    try { await oauthAdDegistir(id, ad); } catch (e: any) { if ((e.code || e.status) !== 404) throw e; } // silinmis dosya
  });
  if (hatalar.length) throw new Error(hatalar.length + ' ad degismedi: ' + hatalar[0]);
  await pAyarYaz({ adIngilizce: true } as any);
}

async function kok(): Promise<string> {
  const a = await pAyarOku();
  if (a.kokId && (await oauthKlasorVarMi(a.kokId))) return a.kokId;
  // Bilerek PAYLASILMAZ: urun dosyalari clipart alicilarina gorunmesin
  const id = await oauthKlasorAc(KOK_AD);
  await pAyarYaz({ kokId: id });
  return id;
}
async function klasorler(p: any): Promise<void> {
  if (p.klasorId && p.musteriId && p.calismaId) return;
  p.klasorId = await oauthKlasorAc((p.no ? p.no + ' - ' : '') + p.tema.ad, await kok());
  p.musteriId = await oauthKlasorAc(p.tema.ad + ' Planner Bundle', p.klasorId);
  p.calismaId = await oauthKlasorAc(CALISMA_AD, p.klasorId);
}

async function malzemeYap(p: any): Promise<void> {
  await klasorler(p);
  const kaynak = new Map<number, any>(p.adaylar.map((a: any) => [a.no, a]));
  const cizim: { id: string; w: number; h: number }[] = [];
  const o: (any | null)[] = new Array(p.secim.length).fill(null);
  const hatalar = await sirayla(p.secim.map((n: number, i: number) => [n, i]), 3, async ([n, i]: any) => {
    const g = await boyla(await cizimKes(await downloadDriveFile(kaynak.get(n).id, true)), 1000);
    o[i] = { id: await oauthUploadFileToDrive(p.calismaId, 'art-' + (i + 1) + '.png', g.png), w: g.w, h: g.h };
  });
  for (const x of o) if (x) cizim.push(x);
  if (cizim.length < 5) throw new Error('Cizimler hazirlanamadi: ' + (hatalar[0] || ''));
  const motif: { id: string; w: number; h: number }[] = [];
  const ml = await Promise.all((p.motifler || []).map((t: string) => motifCiz(t, p.kaynak.tarz === 'murekkep')));
  for (const g of ml) if (g) motif.push({ id: await oauthUploadFileToDrive(p.calismaId, 'motif-' + (motif.length + 1) + '.png', g.png), w: g.w, h: g.h });
  p.malzeme = { cizim, motif };
}

async function malzemeAl(p: any): Promise<Malzeme> {
  const al = async (x: any): Promise<Gorsel> => ({ png: await downloadDriveFile(x.id, true), w: x.w, h: x.h });
  const [cizim, motif] = await Promise.all([Promise.all(p.malzeme.cizim.map(al)), Promise.all(p.malzeme.motif.map(al))]);
  return { tema: p.tema, cizim: cizim as Gorsel[], motif: motif as Gorsel[], sozler: p.sozler };
}

// ---------------------------------------------------------------- 3) parcalar
export const PARCALAR = ['pazar', 'pazartesi', 'okuma', 'kit', 'cikartma', 'gajanda', 'gokuma', 'gkit', 'gpaket', 'video'] as const;
export const URUNLER: Urun[] = ['ajanda', 'okuma', 'kit', 'paket'];
const B_PARCA = ['bkapak', 'bpdf'];

const dosyaAd = (p: any, son: string) => p.tema.ad.replace(/[^A-Za-z0-9]+/g, '-') + '-' + son;

async function ajandaPdf(m: Malzeme, yil: number | null, ilk: 0 | 1) {
  const J = await Promise.all(m.cizim.map((g) => zeminli(g)));
  const t = await PdfTuval.ac(AW, AH, J, (yil || 'Any Year') + ' ' + m.tema.ad + ' Planner');
  ajandaCiz(t, m.tema, J.length, yil, ilk);
  return t.bitir();
}

async function kaydet(p: any, kl: 'musteriId' | 'calismaId', ad: string, b: Buffer, tur: string): Promise<{ id: string; ad: string; boy: number; tur: string }> {
  return { id: await oauthUploadFileToDrive(p[kl], ad, b, tur), ad, boy: b.length, tur };
}

async function parcaUret(p: any, kod: string): Promise<any> {
  const yil: number = p.yil;
  if (kod === 'bkapak' || kod === 'bpdf') return buyukParca(p, kod);
  const m = await malzemeAl(p);
  const PDF = 'application/pdf';
  const gorseller = async (l: Buffer[], on: string) => {
    const o: any[] = [];
    for (let i = 0; i < l.length; i++) o.push(await kaydet(p, 'calismaId', on + '-' + (i + 1) + '.jpg', l[i], 'image/jpeg'));
    return { gorsel: o };
  };
  switch (kod) {
    case 'pazar':
    case 'pazartesi': {
      const g = kod === 'pazar' ? 0 : 1, ek = g ? 'Monday-start' : 'Sunday-start';
      const dosya: any[] = [], say: number[] = [];
      for (const y of [yil, ...(p.yil2 ? [p.yil2] : []), null]) {
        const a = await ajandaPdf(m, y, g);
        dosya.push(await kaydet(p, 'musteriId', dosyaAd(p, (y || 'Any-Year') + '-' + ek + '.pdf'), a.pdf, PDF));
        say.push(a.sayfa);
      }
      return { dosya, tarihli: say[0], tarihli2: p.yil2 ? say[1] : 0, tarihsiz: say[say.length - 1] };
    }
    case 'okuma':
      return { dosya: [await kaydet(p, 'musteriId', dosyaAd(p, 'Reading-Set.pdf'), await letterPdf(await okumaSayfalari(m), m.tema.ad + ' Reading Set'), PDF)] };
    case 'kit':
      return { dosya: [await kaydet(p, 'musteriId', dosyaAd(p, 'Journal-Kit.pdf'), await letterPdf(await kitSayfalari(m, await desenler(m)), m.tema.ad + ' Journal Kit'), PDF)] };
    case 'cikartma': {
      const l: { ad: string; veri: Buffer }[] = [];
      for (let i = 0; i < Math.min(9, m.cizim.length); i++) l.push({ ad: 'sticker-' + (i + 1) + '.png', veri: (await cikartma(m.cizim[i])).png });
      return { dosya: [await kaydet(p, 'musteriId', dosyaAd(p, 'Stickers.zip'), zipYap(l), 'application/zip')], adet: l.length };
    }
    case 'gajanda': return gorseller(await ajandaGorselleri(m, yil, p.sayfaTop, p.yil2 || null), 'planner');
    case 'gokuma': return gorseller(await okumaGorselleri(m), 'reading');
    case 'gkit': return gorseller(await kitGorselleri(m), 'journal');
    case 'gpaket': return gorseller([await paketKapagi(m, yil)], 'bundle');
    case 'video': return { video: await kaydet(p, 'calismaId', 'planner-video.mp4', await videoYap(m, yil, p.sayfaTop, p.yil2 || null), 'video/mp4') };
  }
  if (kod.startsWith('m_')) {
    const md = (await modelleriOku()).find((x) => x.kod === kod.slice(2));
    if (!md) throw new Error('Model bulunamadi');
    const a = await pAyarOku();
    const pdf = await modelPdf(m, md), s = await modelSunum(m, md, adimlar(a.kullanimAjanda));
    // Musteri klasorune KONMAZ: buyuk paket alan o klasoru goruyor, bu urunler ayri satiliyor
    const dosya: any[] = [await kaydet(p, 'calismaId', dosyaAd(p, md.ad.replace(/[^A-Za-z0-9]+/g, '-') + '.pdf'), pdf, PDF)];
    if (s.kilavuz) dosya.unshift({ ...(await kaydet(p, 'calismaId', 'How-To-Use-' + md.kod + '.pdf', s.kilavuz, PDF)), ad: 'Start-Here-How-To-Use.pdf' });
    const { gorsel } = await gorseller(s.resimler, md.kod);
    return { dosya, gorsel, video: await kaydet(p, 'calismaId', md.kod + '-video.mp4', s.video, 'video/mp4'), ad: md.ad, tr: md.tr, kilavuz: !!s.kilavuz };
  }
  if (kod === 'kilavuz') {
    const a = await pAyarOku();
    const k = await kilavuzYap({ m, yil, yil2: p.yil2 || null, ajanda: adimlar(a.kullanimAjanda), baski: adimlar(a.kullanimBaski), kit: adimlar(a.kullanimKit) });
    const dosya: any[] = [{ ...(await kaydet(p, 'musteriId', 'Start-Here-How-To-Use.pdf', k.tam, PDF)), kim: 'tam' }];
    if (k.ajanda) dosya.push({ ...(await kaydet(p, 'calismaId', 'How-To-Use-Planner.pdf', k.ajanda, PDF)), ad: 'Start-Here-How-To-Use.pdf', kim: 'ajanda' });
    if (k.baski) dosya.push({ ...(await kaydet(p, 'calismaId', 'How-To-Print.pdf', k.baski, PDF)), ad: 'Start-Here-How-To-Print.pdf', kim: 'baski' });
    if (k.kit) dosya.push({ ...(await kaydet(p, 'calismaId', 'How-To-Use-Journal-Kit.pdf', k.kit, PDF)), ad: 'Start-Here-How-To-Use.pdf', kim: 'kit' });
    const gorsel: any[] = [];
    for (const r of k.resimler) gorsel.push({ ...(await kaydet(p, 'calismaId', 'how-to-' + { ajanda: 'planner', baski: 'print', kit: 'journal-kit' }[r.tur] + '.jpg', r.jpg, 'image/jpeg')), kim: r.tur });
    return { dosya, gorsel, ozet: metinOzeti(a) };
  }
  throw new Error('Bilinmeyen parca: ' + kod);
}

const metinOzeti = (a: PaketAyar) => crypto.createHash('sha256').update(['2', a.kullanimAjanda, a.kullanimBaski, a.kullanimKit].map((x) => x.trim()).join('|')).digest('hex').slice(0, 16);

/** Kilavuzu yapar; metin degismediyse yeniden yapmaz. Metin bossa kilavuz hic olmaz. */
export async function kilavuzHazirla(id: string, bitis: number): Promise<boolean> {
  const a = await pAyarOku(), s = await satirOku(id);
  if (!s || !s.result.malzeme || !adimlar([a.kullanimAjanda, a.kullanimBaski, a.kullanimKit].join('\n')).length) return false;
  const pid = parcaId(id, 'kilavuz'), eski = await satirOku(pid);
  if (eski && eski.status === 'tamam') {
    if (eski.result.ozet === metinOzeti(a)) return true;
    for (const f of [...(eski.result.dosya || []), ...(eski.result.gorsel || [])]) { try { await oauthDeleteFile(f.id); } catch (e) {} }
    await satirYaz(pid, 'hata', {}, 'yenileniyor');
  }
  const b = await parcalariCalistir(id, ['kilavuz'], 1, bitis);
  if (b.kalan.length) throw new Error('Nasil kullanilir dosyasi yapilamadi. ' + b.hata);
  return true;
}

const kodMu = (k: string) => k === 'kilavuz' || /^(taslak_)?m_[a-z0-9]{2,16}$/.test(k) || (PARCALAR as readonly string[]).includes(k) || B_PARCA.includes(k) || /^taslak_(ajanda|okuma|kit|paket|buyuk)$/.test(k);

/** Parcayi kilitler: ayni parca iki cagrida birden yapilmaz (iki Etsy taslagi acilmasin). */
async function parcaKilitle(pid: string): Promise<{ onceki: any } | null> {
  const r = await satirOku(pid);
  if (!r) {
    const { error } = await supabaseAdmin().from('etsy_jobs').insert({ id: pid, status: 'calisiyor', result: {}, steps: [], updated_at: simdi() });
    if (!error) return { onceki: {} };
    if (error.code === '23505') return null;
    throw new Error('Veritabani: ' + error.message);
  }
  if (r.status === 'calisiyor') {
    if (Date.now() - new Date(r.updated_at).getTime() < 5.5 * 60000) return null;
    const { data } = await supabaseAdmin().from('etsy_jobs').update({ updated_at: simdi() }).eq('id', pid).eq('updated_at', r.updated_at).select('id');
    return data && data.length ? { onceki: r.result || {} } : null;
  }
  return (await durumKap(pid, r.status, 'calisiyor')) ? { onceki: r.result || {} } : null;
}

export async function parcaYap(id: string, kod: string): Promise<void> {
  if (!paketMi(id) || !kodMu(kod)) throw new Error('Gecersiz parca');
  const s = await satirOku(id);
  if (!s) throw new Error('Paket bulunamadi');
  const pid = parcaId(id, kod);
  const var_ = await satirOku(pid);
  if (var_ && var_.status === 'tamam') return;
  const k = await parcaKilitle(pid);
  if (!k) throw new Error('Bu parca su an calisiyor');
  try {
    const r = kod.startsWith('taslak_') ? kod.startsWith('taslak_m_') ? await modelTaslak(id, s.result, kod.slice(9), pid, k.onceki) : await taslakParca(id, s.result, kod.slice(7) as Urun, pid, k.onceki) : await parcaUret(s.result, kod);
    await satirYaz(pid, 'tamam', r);
  } catch (e: any) {
    const son = await satirOku(pid);
    await satirYaz(pid, 'hata', (son && son.result) || {}, String(e.message || e).slice(0, 300));
    throw e;
  }
}

const imzaAd = (id: string, kod: string) => id + ':' + kod;
export const parcaImzaDogru = (id: string, kod: string, t: string) => paketMi(id) && kodMu(kod) && imzaDogru(imzaAd(id, kod), 1, t);

/** Parcalari ayri sunucu cagrilarinda calistirir; kalanlari doner. */
async function parcalariCalistir(id: string, kodlar: string[], ayni: number, bitis: number): Promise<{ kalan: string[]; hata: string }> {
  const var_ = await parcalariOku(id);
  const eksik = kodlar.filter((k) => !var_[k] || var_[k].status !== 'tamam');
  const hatalar = await sirayla(eksik, ayni, async (kod) => {
    const sure = bitis - Date.now();
    if (sure < 20000) return;
    const r = await fetch(SITE + '/api/paket/parca?s=' + id + '&k=' + kod + '&t=' + webhookImza(imzaAd(id, kod), 1), { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(sure) });
    if (!r.ok) throw new Error(String((await r.json().catch(() => ({}))).error || kod + ': sunucu ' + r.status));
  });
  const son = await parcalariOku(id);
  return { kalan: kodlar.filter((k) => !son[k] || son[k].status !== 'tamam'), hata: hatalar[0] || '' };
}

/** Paketi bastan ya da kaldigi yerden yapar. */
export async function paketYurut(id: string, sureMs = 270000): Promise<void> {
  const bitis = Date.now() + sureMs;
  const s = await satirOku(id);
  if (!s) return;
  const p = s.result;
  try {
    if (p.tip === 'buyuk') {
      await satirYaz(id, 'yapiliyor', p);
      const b = await parcalariCalistir(id, B_PARCA, 2, bitis);
      if (b.kalan.length) throw new Error(b.hata || 'Yarim kaldi, "Devam et"e bas');
      await satirYaz(id, 'hazir', p);
      return;
    }
    if (!p.secim) {
      await satirYaz(id, 'bak', p);
      if (!(await analiz(id, p))) return;
    }
    await satirYaz(id, 'yapiliyor', p);
    if (!p.malzeme) {
      p.yil = ajandaYili();
      p.yil2 = p.yil + 1;
      await malzemeYap(p);
      await satirYaz(id, 'yapiliyor', p);
    }
    if (!p.sayfaTop) {
      // Kapaktaki sayfa sayisi gercek dosyadan gelsin
      const c = await parcalariCalistir(id, ['pazar'], 1, bitis);
      if (c.kalan.length) throw new Error(c.hata || 'Ajanda yapilamadi');
      const a = (await parcalariOku(id)).pazar.result;
      p.tarihli = a.tarihli; p.tarihli2 = a.tarihli2; p.tarihsiz = a.tarihsiz; p.sayfaTop = a.tarihli + a.tarihli2 + a.tarihsiz;
      await satirYaz(id, 'yapiliyor', p);
    }
    const b = await parcalariCalistir(id, [...PARCALAR], 4, bitis);
    if (b.kalan.length) throw new Error(b.kalan.length + ' parca kaldi, "Devam et"e bas. ' + b.hata);
    await satirYaz(id, 'hazir', p);
  } catch (e: any) {
    await satirYaz(id, 'hata', p, String(e.message || e).slice(0, 300));
  }
}

const takildi = (s: any) => Date.now() - new Date(s.updated_at).getTime() > 6 * 60000;

/** Yarim kalani surdurmek icin durumu kapar. */
export async function devamEt(id: string): Promise<void> {
  const s = await satirOku(id);
  if (!s) throw new Error('Paket bulunamadi');
  const olur = s.status === 'hata' || (['bak', 'yapiliyor'].includes(s.status) && takildi(s));
  if (!olur) throw new Error('Paket su an calisiyor ya da zaten hazir');
  if (!(await durumKap(id, s.status, 'yapiliyor'))) throw new Error('Durum degisti, sayfayi yenile');
}

/** Kullanici cizimleri kendisi secti: her sey yeni secimle yapilir. */
export async function secimDegistir(id: string, secim: number[], tema?: { ad?: string; r?: string; g?: string }): Promise<void> {
  const s = await satirOku(id);
  if (!s || !['uygunsuz', 'hazir', 'hata'].includes(s.status) || s.result.tip === 'buyuk') throw new Error('Paket su an degistirilemez');
  const p = s.result;
  const eski = await parcalariOku(id);
  if (Object.keys(eski).some((k) => k.startsWith('taslak_') && eski[k].result?.listingId)) throw new Error('Bu paketin Etsy taslagi acilmis. Yeni paket baslat.');
  if (p.telif) throw new Error('Telif riski olan cizimlerle paket yapilmaz');
  const var_ = new Set((p.adaylar || []).map((a: any) => a.no));
  const sec = Array.from(new Set(secim.filter((n) => var_.has(n)))).slice(0, 9);
  if (sec.length < 5) throw new Error('En az 5 cizim sec');
  if (!(await durumKap(id, s.status, 'yapiliyor'))) throw new Error('Durum degisti, sayfayi yenile');
  for (const k of Object.keys(eski)) {
    for (const f of [...(eski[k].result?.dosya || []), ...(eski[k].result?.gorsel || []), ...(eski[k].result?.video ? [eski[k].result.video] : [])]) { try { await oauthDeleteFile(f.id); } catch (e) {} }
  }
  await supabaseAdmin().from('etsy_jobs').delete().like('id', ('pparca_' + id.replace('paket_', '') + '_').replace(/_/g, '\\_') + '%');
  p.secim = sec;
  const ad = String(tema?.ad || '').replace(/[^A-Za-z0-9 '-]/g, '').trim().slice(0, 24);
  if (ad && yasakMi(ad)) throw new Error('Bu ad telifli gorunuyor');
  p.tema = { ad: ad || p.tema?.ad || 'Cozy Friends', r: koyulastir(tema?.r || p.tema?.r, '#C62F35'), g: koyulastir(tema?.g || p.tema?.g, '#4B7332') };
  p.konu ||= p.tema.ad;
  p.sozler ||= ['one more chapter', 'rainy day reader', 'late night pages', 'sweet little stories', 'book club'];
  delete p.malzeme; delete p.sayfaTop; delete p.yazilar; delete p.neden;
  delete p.klasorId; delete p.musteriId; delete p.calismaId;
  await satirYaz(id, 'yapiliyor', p);
}

// ---------------------------------------------------------------- 4) Etsy taslaklari
const YOL: Record<Urun, string[][]> = {
  ajanda: [['Templates', 'Planner Templates'], ['Planner Templates'], ['Calendars & Planners']],
  paket: [['Templates', 'Planner Templates'], ['Planner Templates'], ['Calendars & Planners']],
  buyuk: [['Templates', 'Planner Templates'], ['Planner Templates'], ['Calendars & Planners']],
  okuma: [['Book Accessories', 'Bookmarks'], ['Bookmarks']],
  kit: [['Scrapbooking Ephemera'], ['Ephemera'], ['Scrapbooking'], ['Clip Art']],
};
export const kategoriler = async () => Object.fromEntries(await Promise.all((Object.keys(YOL) as Urun[]).map(async (u) => [u, (await kategoriBul(YOL[u]))?.yol || '']))) as Record<Urun, string>;

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function dene<T>(f: () => Promise<T>): Promise<T> {
  let h: any;
  for (let i = 0; i < 3; i++) { try { return await f(); } catch (e) { h = e; await bekle(1200 * (i + 1)); } }
  throw h;
}

async function taslakParca(id: string, p: any, urun: Urun, pid: string, r: any): Promise<any> {
  const a = await pAyarOku();
  const pr = await parcalariOku(id);
  const d = (k: string) => (pr[k]?.result?.dosya || []) as any[];
  const g = (k: string) => (pr[k]?.result?.gorsel || []) as any[];
  const y: Yazi = p.yazilar[urun];
  const bilgi: Bilgi = { yil: p.yil, yil2: p.yil2 || null, tarihli2: p.tarihli2 || 0, tarihli: p.tarihli, tarihsiz: p.tarihsiz, cikartma: p.cikartma || pr.cikartma?.result?.adet || 0, kilavuz: false };

  // Kilavuzlu/kilavuzsuz dizilis taslak acilirken belli olur, sonra degismez (yarim kalan taslakta dosyalar karismasin)
  const kim = urun === 'ajanda' ? 'ajanda' : urun === 'okuma' ? 'baski' : urun === 'kit' ? 'kit' : 'tam';
  const kd = d('kilavuz').find((f) => f.kim === kim);
  const kl = r.listingId ? !!r.kilavuz : urun === 'buyuk' ? !!p.kilavuz : !!kd;
  const kg = (t: string) => (kl ? g('kilavuz').filter((x) => x.kim === t) : []);
  bilgi.kilavuz = kl;

  let dosya: any[] = [], gorsel: any[] = [];
  // Etsy ilan basina 5 dosya alir: 2 yilli pakette pazartesi baslangicli olanlar tek zip'te
  const zip = (son: string, ...k: string[]) => ({ ad: dosyaAd(p, son), tur: 'application/zip', ic: k.flatMap(d) });
  const pzt = zip('Monday-start.zip', 'pazartesi');
  if (urun === 'ajanda') { dosya = p.yil2 ? [...d('pazar'), pzt, ...d('cikartma')] : [...d('pazar'), ...d('pazartesi'), ...d('cikartma')]; gorsel = g('gajanda'); }
  if (urun === 'okuma') { dosya = d('okuma'); gorsel = g('gokuma'); }
  if (urun === 'kit') { dosya = d('kit'); gorsel = g('gkit'); }
  if (urun === 'paket') {
    dosya = p.yil2 ? [...d('pazar'), zip('Reading-Set-and-Journal-Kit.zip', 'okuma', 'kit'), zip('Monday-start-and-Stickers.zip', 'pazartesi', 'cikartma')] : [...d('pazar'), ...d('okuma'), ...d('kit'), { ad: dosyaAd(p, 'Extras.zip'), tur: 'application/zip', ic: [...d('pazartesi'), ...d('cikartma')] }];
    const J = g('gajanda'), O = g('gokuma'), K = g('gkit');
    gorsel = [...g('gpaket'), J[1], J[2], J[5], J[6], O[1], O[3], K[1], K[2], K[3]].filter(Boolean);
  }
  if (urun === 'buyuk') { dosya = d('bpdf'); gorsel = g('bkapak'); }
  if (kl && kd) {
    if (urun === 'ajanda') { dosya = [kd, ...d('pazar'), zip('Monday-start-and-Stickers.zip', 'pazartesi', 'cikartma')]; gorsel = [...gorsel.slice(0, 6), ...kg('ajanda'), ...gorsel.slice(6)]; }
    if (urun === 'okuma' || urun === 'kit') { dosya = [...dosya, kd]; gorsel = [...gorsel, ...kg(kim)]; }
    if (urun === 'paket') {
      const pz = d('pazar'), bas = zip('Reading-Set-Journal-Kit-and-Stickers.zip', 'okuma', 'kit', 'cikartma');
      dosya = p.yil2
        ? [kd, pz[0], pz[2], { ad: dosyaAd(p, p.yil2 + '-and-Monday-start.zip'), tur: 'application/zip', ic: [pz[1], ...d('pazartesi')] }, bas]
        : [kd, ...pz, pzt, bas];
      gorsel = [...gorsel.slice(0, 5), ...kg('ajanda'), ...gorsel.slice(5, 9)];
    }
  }
  if (!dosya.length || !gorsel.length) throw new Error('Urun dosyalari eksik');

  // Taslak bir kez acilir; yarida kalirsa kaldigi yerden surer
  if (!r.listingId) {
    const kat = await kategoriBul(YOL[urun]);
    if (!kat) throw new Error('Etsy kategorisi bulunamadi');
    const kullanim = [urun === 'ajanda' || urun === 'paket' || urun === 'buyuk' ? a.kullanimAjanda : '', urun !== 'ajanda' && urun !== 'kit' ? a.kullanimBaski : '', urun !== 'ajanda' && urun !== 'okuma' ? a.kullanimKit : ''].filter((x) => x.trim()).join('\n\n');
    const fiyat = a.fiyat[urun];
    r = {
      listingId: await createDraftListing({
        title: y.baslik, description: aciklama(urun, y, bilgi, kullanim, p.temalar?.map((t: any) => t.ad)), tags: y.etiketler,
        taxonomyId: kat.id, materials: ['digital file', 'pdf', 'png'], price: fiyat, isSupply: urun === 'kit', shopSectionId: await bolumNo(urun),
      }, DUKKAN),
      kategori: kat.yol, fiyat, resim: 0, dosya: 0, video: false, kilavuz: kl,
    };
    r.etsyUrl = 'https://www.etsy.com/your/shops/me/listing-editor/edit/' + r.listingId;
    await satirYaz(pid, 'calisiyor', r);
  }
  return yukle(r, pid, dosya, gorsel, y.alt, urun === 'ajanda' || urun === 'paket' ? pr.video?.result?.video : null);
}

/** Resim, dosya ve videoyu taslaga yukler; yarida kalirsa kaldigi yerden surer. */
async function yukle(r: any, pid: string, dosya: any[], gorsel: any[], alt: string, v: any): Promise<any> {
  for (let i = r.resim; i < Math.min(10, gorsel.length); i++) {
    const b = await downloadDriveFile(gorsel[i].id, true);
    await dene(() => uploadListingImage(r.listingId, b, i + 1, (alt + (i ? ', picture ' + (i + 1) : '')).slice(0, 250), DUKKAN));
    r.resim = i + 1;
    await satirYaz(pid, 'calisiyor', r);
  }
  for (let i = r.dosya; i < dosya.length; i++) {
    const f = dosya[i];
    const b = f.ic
      ? zipYap((await Promise.all(f.ic.map(async (x: any) => {
          const v = await downloadDriveFile(x.id, true);
          return x.tur === 'application/zip' ? zipAc(v) : [{ ad: x.ad, veri: v }]; // zip icinde zip olmasin
        }))).flat())
      : await downloadDriveFile(f.id, true);
    if (b.length > ETSY_DOSYA_SINIRI) throw new Error(f.ad + ' 20 MB sinirini asiyor');
    await dene(() => uploadListingFile(r.listingId, b, f.ad.slice(-68), DUKKAN, f.tur));
    r.dosya = i + 1;
    await satirYaz(pid, 'calisiyor', r);
  }
  if (!r.video && v) {
    try {
      const b = await downloadDriveFile(v.id, true);
      await dene(() => uploadListingVideo(r.listingId, b, 'planner-video.mp4', DUKKAN));
      r.video = true;
      delete r.videoHata;
    } catch (e: any) { r.videoHata = String(e.message || e).slice(0, 160); } // video yuzunden taslak dusmesin
  }
  return r;
}

async function modelTaslak(id: string, p: any, kod: string, pid: string, r: any): Promise<any> {
  const a = await pAyarOku(), pr = await parcalariOku(id), urun = pr['m_' + kod];
  const md = (await modelleriOku()).find((x) => x.kod === kod);
  if (!md || !urun || urun.status !== 'tamam') throw new Error('Once modeli hazirla');
  const cik = pr.cikartma?.result?.dosya || [], son = (pr.gajanda?.result?.gorsel || []).slice(6, 8); // uyumluluk ve cikartma resimleri ortak
  if (!r.listingId) {
    const y = await modelYazisi(p.tema.ad, p.konu, md);
    const kat = await kategoriBul(YOL.ajanda);
    if (!kat) throw new Error('Etsy kategorisi bulunamadi');
    const kul = adimlar(a.kullanimAjanda).filter((s) => !/\bdays\b/i.test(s)).join('\n');
    r = {
      listingId: await createDraftListing({
        title: y.baslik, description: modelAciklama(y, md, pr.cikartma?.result?.adet || 0, !!urun.result.kilavuz, kul), tags: y.etiketler,
        taxonomyId: kat.id, materials: ['digital file', 'pdf', 'png'], price: a.fiyat.model, isSupply: false, shopSectionId: await bolumNo('m_' + kod),
      }, DUKKAN),
      kategori: kat.yol, fiyat: a.fiyat.model, resim: 0, dosya: 0, video: false, alt: y.alt, ad: md.ad,
    };
    r.etsyUrl = 'https://www.etsy.com/your/shops/me/listing-editor/edit/' + r.listingId;
    await satirYaz(pid, 'calisiyor', r);
  }
  return yukle(r, pid, [...urun.result.dosya, ...cik], [...urun.result.gorsel, ...son], r.alt, urun.result.video);
}

/** Pakete en cok satan modellerden birini ekler ya da taslagini acar. Kilit parcanin icindedir. */
export async function modelIsi(id: string, kod: string, taslak: boolean, sureMs = 280000): Promise<void> {
  const s = await satirOku(id);
  if (!s || !['hazir', 'bitti', 'taslak'].includes(s.status) || s.result.tip === 'buyuk' || !s.result.malzeme) throw new Error('Once paketin hazir olmasi lazim');
  const k = (taslak ? 'taslak_m_' : 'm_') + kod;
  if (!kodMu(k)) throw new Error('Gecersiz model');
  if (taslak) await bolumler(true).catch((e) => console.error('[paket] bolumler', e));
  const b = await parcalariCalistir(id, [k], 1, Date.now() + sureMs);
  if (b.kalan.length) throw new Error(b.hata || 'Model tamamlanmadi');
}

/** Hazir bekleyen bir isi taslaga cevirir. Yeni hazir olana yarim saat tanir: Kursat bakip degistirmek isteyebilir. */
export async function siradakiTaslak(sureMs = 280000): Promise<string> {
  const eski = (x: any) => Date.now() - new Date(x.updated_at).getTime() > 30 * 60000;
  const paketler = (await paketleriOku(100)).reverse();
  // 2028'i olmayan ilk surum paketler beklesin: once yenilenmeli
  const p = paketler.find((x) => x.status === 'hazir' && eski(x) && (x.result.tip === 'buyuk' || x.result.yil2) && (x.result.otoDeneme || 0) < 3);
  if (p) {
    await satirYaz(p.id, 'hazir', { ...p.result, otoDeneme: (p.result.otoDeneme || 0) + 1 }, p.error || undefined);
    await taslakBasla(p.id);
    await taslaklariAc(p.id, sureMs);
    return 'paket ' + p.id;
  }
  for (const x of paketler.filter((q) => ['hazir', 'bitti'].includes(q.status) && q.result.tip !== 'buyuk')) {
    const pr = await parcalariOku(x.id);
    for (const [k, v] of Object.entries(pr)) {
      if (!k.startsWith('m_') || v.status !== 'tamam' || !eski(v)) continue;
      const t = pr['taslak_' + k];
      // Hata veren ertesi gune kalir, hep ayni ise takilmasin
      if (t && (t.status !== 'hata' || Date.now() - new Date(t.updated_at).getTime() < 20 * 3600000)) continue;
      await modelIsi(x.id, k.slice(2), true, sureMs);
      return 'model ' + k + ' ' + x.id;
    }
  }
  return '';
}

/** Daha once acilan taslaklari dogru dukkan bolumune koyar. */
export async function taslaklariBolumle(): Promise<number> {
  const b = await bolumler(true);
  let n = 0;
  for (const x of await paketleriOku(30)) for (const [k, v] of Object.entries(await parcalariOku(x.id))) {
    if (!k.startsWith('taslak_') || !v.result?.listingId) continue;
    try { await ilanBolumle(v.result.listingId, k.slice(7), b); n++; } catch (e) { console.error('[paket] bolum', k, e); } // silinmis ilan digerlerini durdurmasin
  }
  return n;
}

export async function taslakBasla(id: string): Promise<void> {
  const s = await satirOku(id);
  if (!s) throw new Error('Paket bulunamadi');
  if (s.status !== 'hazir' && !(s.status === 'taslak' && takildi(s))) throw new Error('Paket hazir degil');
  if (!(await durumKap(id, s.status, 'taslak'))) throw new Error('Taslaklar zaten aciliyor');
}

/** Dort taslagi (buyuk pakette bir) acar. Yalniz TASLAK: hicbir sey yayinlanmaz. */
export async function taslaklariAc(id: string, sureMs = 270000): Promise<void> {
  const bitis = Date.now() + sureMs;
  const s = await satirOku(id);
  if (!s) return;
  const p = s.result;
  const urunler: Urun[] = p.tip === 'buyuk' ? ['buyuk'] : URUNLER;
  try {
    if (!p.yazilar) {
      p.yazilar = await yazilariYaz(p.tip === 'buyuk' ? p.temalar.map((t: any) => t.ad).join(', ') : p.tema.ad, p.konu, p.yil, urunler, p.yil2 || null);
      await satirYaz(id, 'taslak', p);
    }
    await bolumler(true).catch((e) => console.error('[paket] bolumler', e));
    if (p.tip === 'buyuk') {
      let hepsi = true;
      for (const t of p.temalar) hepsi = (await kilavuzHazirla(t.id, bitis)) && hepsi;
      p.kilavuz = hepsi;
      await satirYaz(id, 'taslak', p);
    } else await kilavuzHazirla(id, bitis);
    const b = await parcalariCalistir(id, urunler.map((u) => 'taslak_' + u), 2, bitis);
    if (b.kalan.length) throw new Error(b.kalan.length + ' taslak tamamlanmadi, tekrar bas (acilan yeniden acilmaz). ' + b.hata);
    await satirYaz(id, 'bitti', p);
  } catch (e: any) {
    await satirYaz(id, 'hazir', p, String(e.message || e).slice(0, 300));
  }
}

// ---------------------------------------------------------------- 5) uc temadan buyuk paket
export function buyukIcinBos(paketler: any[]): any[] {
  const kullanilan = new Set(paketler.filter((x) => x.result?.tip === 'buyuk').flatMap((x) => (x.result.temalar || []).map((t: any) => t.id)));
  return paketler.filter((x) => x.result?.tip !== 'buyuk' && (x.status === 'bitti' || x.status === 'hazir') && !kullanilan.has(x.id));
}

export async function buyukAc(): Promise<string> {
  const l = buyukIcinBos(await paketleriOku(60)).reverse().slice(0, 3);
  if (l.length < 3) throw new Error('Buyuk paket icin 3 hazir tema lazim, simdi ' + l.length + ' tane var');
  const son = l[0].result;
  const id = 'paket_' + Date.now();
  await satirYaz(id, 'yapiliyor', {
    tip: 'buyuk', ad: 'Buyuk paket: ' + l.map((x) => x.result.tema.ad).join(' + '), no: '', tema: { ...son.tema, ad: 'Mega Bundle' },
    temalar: l.map((x) => ({ id: x.id, ad: x.result.tema.ad, musteriId: x.result.musteriId })),
    konu: l.map((x) => x.result.konu).join(' | ').slice(0, 700), yil: son.yil, tarihli: son.tarihli, tarihsiz: son.tarihsiz,
    // 2. yil yalniz uc temada da varsa soylenir
    yil2: l.every((x) => x.result.yil2 && x.result.yil2 === son.yil2) ? son.yil2 : null, tarihli2: son.tarihli2 || 0,
    klasorId: await oauthCreateOrGetSubfolder(await kok(), BUYUK_AD),
    cikartma: Math.min(...l.map((x) => x.result.malzeme.cizim.length)), olusturma: simdi(),
  });
  return id;
}

async function buyukParca(p: any, kod: string): Promise<any> {
  const kl = p.klasorId || (await oauthCreateOrGetSubfolder(await kok(), BUYUK_AD));
  const kapaklar = await Promise.all(p.temalar.map(async (t: any) => {
    const g = (await parcalariOku(t.id)).gpaket?.result?.gorsel?.[0];
    if (!g) throw new Error(t.ad + ' kapagi yok');
    return { id: g.id, b: await downloadDriveFile(g.id, true) };
  }));
  const damga = p.temalar.map((t: any) => t.ad.split(' ')[0]).join('-');
  if (kod === 'bkapak') {
    const b = await buyukKapak(kapaklar.map((k: any) => k.b), p.tema);
    const ilk = { id: await oauthUploadFileToDrive(kl, damga + '-cover.jpg', b, 'image/jpeg'), ad: 'kapak', boy: b.length, tur: 'image/jpeg' };
    const ek: any[] = [];
    for (const t of p.temalar) { const q = await parcalariOku(t.id); ek.push(q.gajanda?.result?.gorsel?.[1], q.gkit?.result?.gorsel?.[1]); }
    return { gorsel: [ilk, ...kapaklar.map((k: any) => ({ id: k.id })), ...ek.filter(Boolean)] };
  }
  // Indirme PDF'i: her temanin klasorune link. Klasor yalniz bu pakette paylasilir.
  for (const t of p.temalar) await oauthKlasorPaylas(t.musteriId);
  const W = 612, H = 792;
  const u = await Promise.all(kapaklar.map(async (k: any) => veri(await sharp(k.b).resize(500, 500).jpeg({ quality: 86 }).toBuffer(), 'jpeg')));
  let s = '<rect width="612" height="792" fill="' + ZEMIN + '"/>' + yaziSvg('Thank you!', W / 2, 74, 'T', 44, p.tema.r, 'orta') + yaziSvg('Tap a theme to open its files', W / 2, 104, 'K', 16, MUREKKEP, 'orta');
  p.temalar.forEach((t: any, i: number) => {
    const y = 132 + i * 206;
    s += '<rect x="46" y="' + y + '" width="520" height="190" rx="16" fill="#fff" stroke="#E2D3BD" stroke-width="1.5"/>' + resimSvg(u[i], 58, y + 10, 170, 170) +
      yaziSvg(t.ad, 250, y + 66, 'T', Math.min(28, 620 / t.ad.length), MUREKKEP) + yaziSvg('Planners, stickers, reading set, journal kit', 250, y + 92, 'K', 13, MUREKKEP) +
      '<rect x="250" y="' + (y + 112) + '" width="190" height="44" rx="22" fill="' + p.tema.g + '"/>' + yaziSvg('Open the files', 345, y + 140, 'B', 17, '#ffffff', 'orta');
  });
  s += yaziSvg('Files are for personal use. Please do not share this page.', W / 2, 766, 'K', 12, '#8a7763', 'orta');
  const doc = await PDFDocument.create();
  doc.setTitle('Your planner bundle');
  const sayfa = doc.addPage([W, H]);
  sayfa.drawImage(await doc.embedJpg(await svgCiz(s, W, H, 2.5).flatten().jpeg({ quality: 90 }).toBuffer()), { x: 0, y: 0, width: W, height: H });
  sayfa.node.set(PDFName.of('Annots'), doc.context.obj(p.temalar.map((t: any, i: number) => ({
    Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0], Rect: [46, H - (132 + i * 206) - 190, 566, H - (132 + i * 206)],
    A: { Type: 'Action', S: 'URI', URI: PDFString.of('https://drive.google.com/drive/folders/' + t.musteriId) },
  })) as any));
  const pdf = Buffer.from(await doc.save());
  return { dosya: [{ id: await oauthUploadFileToDrive(kl, damga + '-Download.pdf', pdf, 'application/pdf'), ad: 'Planner-Bundle-Download.pdf', boy: pdf.length, tur: 'application/pdf' }] };
}
