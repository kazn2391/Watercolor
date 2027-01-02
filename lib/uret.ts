import { supabaseAdmin } from './supabase';
import { durumKap, satirOku, satirYaz } from './uret-satir';
import { type HareketIs, EN_AZ, hareketBiten, hareketIlerle, hareketSay, hareketSil } from './hareket-is';
import { HIZLI, USTA, claudeJson } from './claude-json';
import { yuvaSec, yuvaTek } from './konu-liste';
import { kapakYap } from './kapak';
import { takimKapak, takimGorsel } from './takim';
import { denemeBul, denemeResim, ozelBaslik, ozelBul, ozelPrompt, ozelSoru } from './ozel-liste';
import { TAKIM_FIYAT, takimAd, takimBul, takimPrompt, takimSoru } from './takim-liste';
import { kapakIcinSec } from './kapak-sec';
import { KIT_BOY, KIT_FIYAT, KIT_SAYFA, kitBul, kitPrompt, kitSoru, sayfaDogru } from './efemera-liste';
import { kitGorsel, kitKapak, kitParcalari, kitPdf, kitSayfa, kitSec, parcaSay } from './efemera';
import { webhookImza } from './uret-yetki';
import { downloadDriveFile } from './drive-reader';
import {
  oauthKlasorAc,
  oauthKlasorPaylas,
  oauthKlasorVarMi,
  oauthCreateOrGetSubfolder,
  oauthUploadFileToDrive,
  oauthDeleteFile,
  oauthMoveFile,
  oauthDosyaDegistir,
} from './drive-oauth-writer';
import { harcamaYaz, RESIM_1024 } from './harcama';
import { upscaleToJpeg } from './image-upscaler';
import { removeBackground } from './photoroom';
import {
  ILK_NO, hedefSec, doluNumaralar, numaraAyir, klasorleriOku, numaraliKlasorAc, klasoruTasi, hedefDogrula,
} from './uret-hedef';

// =====================================================================
// OTOMATIK SET URETIMI
// konu sec -> sahneleri yaz -> fal.ai ciz -> neon kapak -> Drive -> (panel) Etsy draft
//
// Yeni tablo ACILMADI. Mevcut etsy_jobs tablosu kullaniliyor:
//   uret_ayar            ayarlar
//   uret_konular         haftalik konu listesi
//   uret_set_<id>        bir set  (status: plan, ciziliyor, kapak, hazir, hazirlik, taslak, tamamla, tamamlaniyor, bitti, hata)
//   uret_res_<id>_<no>   tek resim (status: bekliyor, tamam, hata)
// Her resim ayri satir: 30 geri donus ayni anda gelince birbirini ezmesin.
// =====================================================================

// 35 cizilir; ilanda, kapakta ve SEO'da 30 yazar. Kalan 5 resim musterinin klasorune FAZLADAN konur
// (yedekIcerde): biri kusurlu cikarsa musteri yine en az 30 iyi resim alir. 26 Aralik 2026 oncesi
// setlerde yedekler ayri 'Spare Images' klasorunde, onlar degismez.
export const CIZILEN = 35;
export const SATILAN = 30;

// 'gpt' sadece eski kayitlarda var; artik her sey Z-Image ile cizilir
export type ModelAdi = 'zimage' | 'gpt';

export interface Ayar {
  otomatik: boolean;
  otoTaslak: boolean; // elle uretilen hazir setlerin taslagi da kendiliginden acilir
  gunSinir: number; // 0: sinir yok, onayli konular bitene kadar cizer
  png: boolean;
  upscale: boolean;
  hareketli: boolean; // her yeni setten 10 resim hareketli de olur
  usta: boolean; // sahneleri ve ilan yazisini pahali model yazar
  denemeOnay: boolean;
  kokId: string;
  sonrakiNo: number | null;
  hedefId: string;
  hedefAd: string;
  claudeBakiye?: { tutar: number; tarih: string } | null;
  falBakiye?: { tutar: number; tarih: string } | null;
}

export interface Konu {
  id: string;
  ad: string;
  satir1: string;
  satir2: string;
  tarif: string;
  neden: string;
  tarz: 'suluboya' | 'murekkep';
  model: ModelAdi;
  tek?: boolean; // true: butun resimlerde ayni karakter
  kelime?: string; // Etsy'de aranan ana kelime (dog), basliga ve etiketlere girer
  cins?: string; // dar kelime (dachshund)
  takim?: string; // takim seti (lib/takim-liste.ts): giyinik, ayakta, ayni aileden karakterler
  ozel?: string; // kadin ya da soyut set (lib/ozel-liste.ts); 'deneme_...': 8 resimlik ornek, hazir tarifler aynen cizilir
  efemera?: string; // basmalik junk journal kiti (lib/efemera-liste.ts): 36 sayfa, PNG yok
  durum: 'bekliyor' | 'onayli' | 'uretildi' | 'red';
}

const VARSAYILAN: Ayar = {
  otomatik: false, otoTaslak: true, gunSinir: 0, png: true, upscale: false, hareketli: false, usta: false, denemeOnay: false, kokId: '', sonrakiNo: null,
  hedefId: '', hedefAd: '',
};

const KUYRUK = 'https://queue.fal.run/';
const ZIMAGE = 'fal-ai/z-image/turbo';

// www'suz adres yonlendirme yapiyor, POST geri donusu kaybolmasin diye www sart
const SITE = process.env.URET_SITE_URL || 'https://www.watercolorclipart.org';

/** Bu konudan kac resim cizilir: kitte 36 sayfa, diger setlerde 35. */
export const kacResim = (k: Konu): number => (kitBul(k.efemera) ? KIT_SAYFA : CIZILEN);
/** Kit basmalik sayfadir: genel ayar ne olursa olsun PNG ve hareketli yapilmaz, sayfalar hep baski boyuna gelir. */
const setAyar = (set: any, a: Ayar): Ayar => (kitBul(set?.konu?.efemera) ? { ...a, png: false, upscale: true, hareketli: false } : a);

export const tekMi = (k: Konu) => k.tek ?? k.model === 'gpt';

const simdi = () => new Date().toISOString();

// Telifli/markali konular: yapay zekanin kararina ek ikinci kilit
// Kisa adlar tam kelime aranir: 'nfl' yuzunden sunflower ve cornflower gecen sahneler atiliyordu
const YASAK =
  /disney|pixar|toy story|buzz lightyear|grinch|\bmarvel\b|avengers|spider-?man|batman|superman|hello kitty|sanrio|kuromi|pok[eé]mon|pikachu|nintendo|\bmario\b|harry potter|hogwarts|barbie|bluey|peppa|paw patrol|minions?\b|(?<!cross[ -])\bstitch\b|frozen elsa|mickey|minnie|winnie the pooh|snoopy|peanuts gang|garfield|smurf|totoro|ghibli|star wars|yoda|labubu|squishmallow|jellycat|care bears|my little pony|\blego\b|taylor swift|swiftie|\b(?:nfl|nba|mlb)\b|coca-?cola|starbucks|stanley cup|wednesday addams|addams family|stranger things|k-?pop demon/i;

export function yasakMi(...metin: string[]): boolean {
  return YASAK.test(metin.join(' '));
}

// ---------------------------------------------------------------- veri
export { satirOku, satirYaz, durumKap };

export async function ayarOku(): Promise<Ayar> {
  const r = await satirOku('uret_ayar');
  return { ...VARSAYILAN, ...((r && r.result) || {}) };
}

export async function ayarYaz(yama: Partial<Ayar>): Promise<Ayar> {
  const a = { ...(await ayarOku()), ...yama };
  a.gunSinir = [0, 1, 2, 4, 6].includes(a.gunSinir) ? a.gunSinir : 0;
  // Deneme begenilmeden otomatik calisma acilamaz
  if (!a.denemeOnay) a.otomatik = false;
  await satirYaz('uret_ayar', 'done', a);
  return a;
}

/**
 * 25 Aralik 2026 aksami denenip birakilan tarzlar (kadin, quirky, cocuk, esya).
 * O konular cizilmez, cizilmis setler kendiliginden Etsy taslagina gitmez.
 */
export const iptalTarz = (k: any): boolean => ['kadin', 'quirky', 'cocuk', 'diger'].includes(k?.grup);

export async function konularOku(): Promise<{ tarih: string; konular: Konu[] }> {
  const r = await satirOku('uret_konular');
  const v = (r && r.result) || { tarih: '', konular: [] };
  return { ...v, konular: v.konular.filter((k: Konu) => k.durum === 'uretildi' || k.durum === 'red' || !iptalTarz(k)) };
}

export async function konularYaz(v: { tarih: string; konular: Konu[] }) {
  await satirYaz('uret_konular', 'done', v);
}

const resId = (setId: string, no: number) => 'uret_res_' + setId.replace('uret_set_', '') + '_' + String(no).padStart(2, '0');

export async function resimleriOku(setId: string): Promise<any[]> {
  const { data, error } = await supabaseAdmin()
    .from('etsy_jobs')
    .select('id, status, result, error, updated_at')
    .like('id', 'uret\\_res\\_' + setId.replace('uret_set_', '') + '\\_%')
    .order('id');
  if (error) throw new Error('Veritabani: ' + error.message);
  return data || [];
}

export async function setleriOku(adet: number = 8): Promise<any[]> {
  const { data, error } = await supabaseAdmin()
    .from('etsy_jobs')
    .select('id, status, result, error, updated_at')
    .like('id', 'uret\\_set\\_%')
    .order('id', { ascending: false })
    .limit(adet);
  if (error) throw new Error('Veritabani: ' + error.message);
  return data || [];
}

/** Taslagi henuz acilmamis setler (panel icin: butun gecmisi okumadan). */
export async function acikSetler(): Promise<any[]> {
  const { data, error } = await supabaseAdmin()
    .from('etsy_jobs')
    .select('id, status, result, error, updated_at')
    .like('id', 'uret\\_set\\_%')
    .in('status', ['hazir', 'hazirlik', 'taslak', 'tamamla', 'tamamlaniyor'])
    .order('id', { ascending: false })
    .limit(80);
  if (error) throw new Error('Veritabani: ' + error.message);
  return data || [];
}

// ---------------------------------------------------------------- 1) konu secimi
/**
 * Konular elle arastirilmis listeden (lib/konu-liste.ts) gelir: hangi konu oldugunu KOD secer,
 * yapay zeka yalniz taze bir fikir yazar. Web aramasi yok, bir basis yaklasik 3 sent.
 * etsy_jobs: uret_pazar { verilen: daha once onerilen adlar, sayac: konu basina kac kez kullanildi }
 * istek: bos ise 7 konuluk karisim; listeden bir id ya da serbest yazi ise o konudan 3 fikir.
 */
export async function konuSec(istek: string = ''): Promise<Konu[]> {
  istek = istek.trim().slice(0, 60);
  if (istek && yasakMi(istek)) throw new Error('Bu kelime telifli görünüyor, başka bir şey yaz');
  const [eski, setler, r] = await Promise.all([konularOku(), setleriOku(40), satirOku('uret_pazar')]);
  const verilen: string[] = r?.result?.verilen || [];
  const sayac: Record<string, number> = { ...(r?.result?.sayac || {}) };
  const yuvalar = istek ? yuvaTek(istek) : yuvaSec(new Date(), sayac);
  const yapilan = Array.from(
    new Set([...setler.map((s) => s.result?.ad), ...eski.konular.map((k) => k.ad), ...verilen].filter(Boolean))
  ).slice(0, 120);

  const soru =
    'You write clipart set themes for the Etsy shop SuzyFlowArt. The subjects below are already chosen from search data. Your job: one fresh, specific, funny angle for each slot.\n' +
    'SLOTS:\n' + yuvalar.map((y, i) => (i + 1) + '. ' + y.en + '. ' + y.not).join('\n') + '\n' +
    (istek ? 'All slots share the subject: make the angles clearly different from each other.\n' : '') +
    'Shop look: funny, colorful, quirky animals and characters with huge glossy surprised eyes, scratchy ink plus vivid watercolor, white background. Every theme must work in that look.\n' +
    'HARD RULES: keep the subject of the slot. No trademarks, no film, TV, game, toy, sport, music or brand characters, no celebrities, nothing recognisable as someone else\'s character. No religious, political or adult themes. No theme that depends on written words or numbers in the picture.\n' +
    'Do not repeat these: ' + (yapilan.join('; ') || 'none') + '.\n' +
    'For each slot:\n' +
    '- yuva: the slot number\n' +
    '- ad: short Turkish name\n- satir1, satir2: English cover title in two lines, each max 13 letters, the subject word must be in it\n' +
    '- tarif: English, 1-2 sentences, what the 30 pictures show\n' +
    '- kelime: the main English noun a buyer types into Etsy search for this set, singular, max 2 words\n' +
    '- tarz: "suluboya" or "murekkep" (pure black ink on white, no color); at most one "murekkep" in the whole list\n' +
    '- tekKarakter: true if ONE recurring character appears in all scenes, false if every picture has a different animal\n' +
    'Answer: JSON only, {"konular":[{...' + yuvalar.length + ' items}]}';

  const j = await claudeJson(soru, { maxTokens: 3500, anahtar: 'konular', is: 'Konu bulma', model: USTA, efor: 'low' });
  const damga = Date.now().toString(36);
  const dolu = new Set<number>();
  const konular: Konu[] = [];
  (Array.isArray(j.konular) ? j.konular : []).forEach((k: any, i: number) => {
    const n = Number.isInteger(k?.yuva) ? k.yuva - 1 : i, y = yuvalar[n];
    if (!y || dolu.has(n) || !k.ad || !k.tarif || yasakMi(k.ad, k.satir1 || '', k.satir2 || '', k.tarif)) return;
    dolu.add(n);
    if (y.id) sayac[y.id] = (sayac[y.id] || 0) + 1;
    const kelime = y.kelime || (/^[a-z][a-z ]{1,17}$/i.test(String(k.kelime || '').trim()) ? String(k.kelime).trim().toLowerCase() : '');
    konular.push({
      id: damga + '_' + n,
      ad: String(k.ad).slice(0, 80),
      satir1: String(k.satir1 || '').slice(0, 18),
      satir2: String(k.satir2 || '').slice(0, 18),
      tarif: String(k.tarif).slice(0, 600),
      neden: y.neden,
      tarz: k.tarz === 'murekkep' ? 'murekkep' : 'suluboya',
      model: 'zimage',
      tek: k.tekKarakter === true,
      durum: 'bekliyor',
      ...(kelime ? { kelime } : {}),
      ...(y.cins ? { cins: y.cins } : {}),
    });
  });
  if (konular.length === 0) throw new Error('Uygun konu bulunamadi, tekrar dene');
  // Onaylanmis ama henuz cizilmemis konular kaybolmasin; tek kelimeyle aramada bekleyenler de kalir
  const kalan = eski.konular.filter((k) => k.durum === 'onayli' || ((istek || k.takim || k.ozel || k.efemera) && k.durum === 'bekliyor'));
  await konularYaz({ tarih: simdi(), konular: istek ? [...konular, ...kalan] : [...kalan, ...konular] });
  await satirYaz('uret_pazar', 'done', { verilen: [...konular.map((k) => k.ad), ...verilen].slice(0, 80), sayac });
  return konular;
}

/** Takim seti konusu: adi, renkleri ve tarifi listeden gelir, yapay zeka harcamaz. */
export function takimKonu(id: string): Konu {
  const t = takimBul(id);
  if (!t) throw new Error('Bu takım listede yok');
  return {
    id: Date.now().toString(36) + '_t', ad: t.tr + ' takımı: ' + takimAd(t), satir1: t.satir1, satir2: 'PAPER DOLLS',
    tarif: 'A matching family of dressed ' + t.cogul + ' standing upright, vintage paper doll style: ' + t.dunya,
    neden: 'Kesip deftere yapıştırmalık giyinik karakterler, hepsi aynı renklerde. Fiyatı ' + String(TAKIM_FIYAT).replace('.', ',') + ' yazılır.',
    tarz: 'suluboya', model: 'zimage', tek: false, kelime: t.kelime, takim: t.id, durum: 'bekliyor',
  };
}

/** Kadin ya da soyut set konusu: adi, kapagi ve tarifi listeden gelir, yapay zeka harcamaz. */
export function ozelKonu(id: string): Konu {
  const t = ozelBul(id);
  if (!t) throw new Error('Bu set listede yok');
  return {
    id: Date.now().toString(36) + '_k', ad: (t.grup === 'soyut' ? 'Soyut ' + t.tr.toLowerCase() : t.tr) + ' seti', satir1: t.satir1, satir2: t.satir2,
    tarif: (t.grup === 'soyut' ? 'Abstract watercolor splash portraits with flowers and ink lines: ' : 'Elegant ' + (t.cizgi ? 'ink line art' : 'watercolor') + ' clipart of ') + t.kim,
    neden: 'Etsy başlığı: ' + ozelBaslik(t, SATILAN, true),
    tarz: t.cizgi ? 'murekkep' : 'suluboya', model: 'zimage', tek: false, kelime: t.kelime, ozel: t.id, durum: 'bekliyor',
  };
}

/** Efemera kiti konusu: adi, renkleri ve ilan yazisi listeden gelir. */
export function kitKonu(id: string): Konu {
  const t = kitBul(id);
  if (!t) throw new Error('Bu kit listede yok');
  return {
    id: Date.now().toString(36) + '_f', ad: t.tr + ' efemera kiti', satir1: t.satir1, satir2: 'JUNK JOURNAL KIT',
    tarif: 'Printable junk journal ephemera pages in ' + t.renk + ': ' + t.icerik,
    neden: KIT_SAYFA + ' basmalık sayfa, sayfa başına 9 parça. PNG yok. Taslak fiyatı ' + String(KIT_FIYAT).replace('.', ',') + ' yazılır, indirimle müşteri 4,99 görür.',
    tarz: 'suluboya', model: 'zimage', tek: false, kelime: 'ephemera', efemera: t.id, durum: 'bekliyor',
  };
}

/** 8 resimlik deneme: yalniz ornek. Konu listesine girmez, 10 resimden az oldugu icin taslagi acilmaz. */
export function denemeKonu(id: string): Konu {
  const d = denemeBul(id);
  if (!d) throw new Error('Böyle bir deneme yok');
  return { id: Date.now().toString(36) + '_d', ad: d.ad, satir1: d.satir1, satir2: 'CLIPART', tarif: d.tarif, neden: '', tarz: 'suluboya', model: 'zimage', tek: false, ozel: id, durum: 'bekliyor' };
}

// ---------------------------------------------------------------- 2) sahneler
const TARZ_SULUBOYA =
  'Quirky whimsical storybook clipart, vivid watercolor with messy scratchy black pen and ink linework, wispy uneven ink fur strokes, bright saturated color splashes, visible pigment blooms, crisp fine detail.';
const TARZ_MUREKKEP =
  'Funny hand-inked style clipart, pure black pen and ink on white, dense scratchy cross-hatching, wild uneven fur strokes, strong contrast, no color, no gray wash.';
const GOZ =
  'Huge round glossy expressive eyes with bright highlights, hilarious and endearing expression, strong eye contact.';
const SON =
  'Whole subject fully visible, centered with wide empty margins, isolated on a plain pure white background, no text, no letters, no frame, no watermark.';

async function sahneYaz(konu: Konu, adet: number): Promise<{ karakter: string; sahneler: { tr: string; en: string }[] }> {
  if (denemeBul(konu.ozel)) return { karakter: '', sahneler: denemeResim(konu.ozel).slice(0, adet) };
  const tek = tekMi(konu), takim = takimBul(konu.takim), ozel = ozelBul(konu.ozel), kit = kitBul(konu.efemera);
  const soru = kit ? kitSoru(kit, adet) : takim ? takimSoru(takim, adet) : ozel ? ozelSoru(ozel, adet) :
    'Write ' + adet + ' clearly different clipart scenes for one Etsy set.\nTheme: ' + konu.tarif + '\n' +
    (tek
      ? 'One recurring character appears in every scene. "karakter": an exact, short English description of it (species, fur colors, markings, one signature accessory). Do not repeat that description inside the scenes, call it "the character". In about 6 scenes show 2 to 5 of them together.\n'
      : 'There is no recurring character: every scene shows a DIFFERENT animal or subject with a different face, mood and pose. "karakter": "". Describe the subject fully in each scene.\n') +
    'Mix emotions: fun, play, longing, calm, pride, love, mischief, surprise, teamwork. Simple readable poses, few props, max 35 words per scene. Nothing that could look like blood or injury. No text in the image. No trademarks or known characters.\n' +
    'JSON only: {"karakter":"","sahneler":[{"tr":"short Turkish title","en":"English scene"}]}';
  // Eksik, tekrar eden ya da cok kisa sahne gelirse siradaki model yazar: cizim parasi bosa gitmesin
  const dogru = (x: any) => {
    const l = (Array.isArray(x.sahneler) ? x.sahneler : []).map((s: any) => String(s?.en || '').trim().toLowerCase());
    const iyi = new Set(l.filter((e: string) => e.split(/\s+/).length >= 5 && !yasakMi(e) && (!kit || sayfaDogru(e))));
    return iyi.size >= (adet > 10 ? adet - 2 : adet);
  };
  const usta = (await ayarOku()).usta;
  const j = await claudeJson(soru, { maxTokens: kit ? 12000 : takim || ozel ? 8000 : 6000, anahtar: 'sahneler', is: 'Sahne yazma', model: usta ? USTA : HIZLI, efor: usta ? 'low' : 'medium', dogru });
  const sahneler = (Array.isArray(j.sahneler) ? j.sahneler : [])
    .filter((s: any) => s && s.en && !yasakMi(s.en) && (!kit || sayfaDogru(String(s.en))))
    .slice(0, adet)
    .map((s: any) => ({ tr: String(s.tr || '').slice(0, 80), en: String(s.en).slice(0, kit ? 900 : 500) }));
  if (sahneler.length < Math.min(3, adet)) throw new Error('Sahne yazilamadi, tekrar dene');
  return { karakter: takim || ozel || kit ? '' : String(j.karakter || '').slice(0, 400), sahneler };
}

function promptKur(konu: Konu, karakter: string, sahne: string): string {
  if (denemeBul(konu.ozel)) return sahne;
  const kit = kitBul(konu.efemera);
  if (kit) return kitPrompt(kit, sahne);
  const ozel = ozelBul(konu.ozel);
  if (ozel) return ozelPrompt(ozel, sahne);
  const takim = takimBul(konu.takim);
  if (takim) return takimPrompt(takim, sahne);
  return [
    konu.tarz === 'murekkep' ? TARZ_MUREKKEP : TARZ_SULUBOYA,
    karakter ? 'The character: ' + karakter + '.' : '',
    'Scene: ' + sahne,
    GOZ,
    SON,
  ].filter(Boolean).join(' ');
}

// ---------------------------------------------------------------- 3) cizim (fal.ai kuyrugu)
/** Kit sayfasi buyuk ve dik cizilir: 9 parca bir sayfada, her biri net kalsin. */
const cizimBoyu = (set: any) => (kitBul(set?.konu?.efemera) ? KIT_BOY : { width: 1024, height: 1024 });
async function resimGonder(setId: string, set: any, no: number, prompt: string, tr: string, onceki: any = {}) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error('FAL_KEY yok: Vercel ayarlarina ekle');
  const id = resId(setId, no);
  const temel = { ...onceki, no, prompt, tr, url: '', requestId: '', statusUrl: '', responseUrl: '', deneme: (onceki.deneme || 0) + 1 };
  // Once satiri ac: geri donus cok hizli gelirse karsiligi hazir olsun
  await satirYaz(id, 'bekliyor', temel);

  // 1024 cizilir, taslaktan once 4032'ye buyutulur
  const girdi = { prompt, image_size: cizimBoyu(set), output_format: 'jpeg', num_images: 1 };
  const geri = SITE + '/api/uret/webhook?s=' + encodeURIComponent(setId) + '&n=' + no + '&t=' + webhookImza(setId, no);
  const res = await fetch(KUYRUK + ZIMAGE + '?fal_webhook=' + encodeURIComponent(geri), {
    method: 'POST',
    headers: { Authorization: 'Key ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(girdi),
    cache: 'no-store',
  });
  const metin = await res.text();
  let d: any = {};
  try { d = JSON.parse(metin); } catch (e) {}
  if (!res.ok || !d.request_id) {
    const mesaj = 'fal.ai: ' + res.status + ' ' + metin.slice(0, 160);
    await satirYaz(id, 'hata', temel, mesaj);
    throw new Error(mesaj);
  }
  // Sadece hala bekliyorsa yaz: geri donus bizden once gelmis olabilir
  await supabaseAdmin()
    .from('etsy_jobs')
    .update({
      result: { ...temel, requestId: d.request_id, statusUrl: d.status_url || '', responseUrl: d.response_url || '' },
      updated_at: simdi(),
    })
    .eq('id', id)
    .eq('status', 'bekliyor');
}

export async function sirayla<T>(liste: T[], ayni: number, is: (x: T) => Promise<void>): Promise<string[]> {
  const hatalar: string[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(ayni, liste.length) }, async () => {
      while (i < liste.length) {
        const x = liste[i++];
        try { await is(x); } catch (e: any) { hatalar.push(String(e.message || e)); }
      }
    })
  );
  return hatalar;
}

/** Set satirini acar ve kimligini doner. Cizim setCiz ile baslar. */
export async function setAc(konu: Konu, adet: number): Promise<string> {
  if (yasakMi(konu.ad, konu.satir1, konu.satir2, konu.tarif)) throw new Error('Bu konu telifli gorunuyor, uretilmez');
  if (!process.env.FAL_KEY) throw new Error('FAL_KEY yok: Vercel ayarlarina ekle, sonra Redeploy yap');
  const setId = 'uret_set_' + Date.now();
  await satirYaz(setId, 'plan', {
    ad: konu.ad,
    konu: { ...konu, model: 'zimage', tek: tekMi(konu) },
    adet,
    satis: kitBul(konu.efemera) ? adet : Math.min(adet, SATILAN), // kitte butun sayfalar satilir
    klasorId: '', yedekKlasorId: '', kapakId: '', kusurlu: [], olusturma: simdi(),
  });
  return setId;
}

export async function setCiz(setId: string): Promise<void> {
  const satir = await satirOku(setId);
  if (!satir || satir.status !== 'plan') return;
  const set = satir.result;
  try {
    const { karakter, sahneler } = await sahneYaz(set.konu, set.adet);
    set.adet = sahneler.length;
    set.karakter = karakter;
    set.sahneler = sahneler;
    await satirYaz(setId, 'ciziliyor', set);
    const nolar = sahneler.map((_: any, i: number) => i + 1);
    const hatalar = await setResimleriGonder(setId, set, nolar);
    if (hatalar.length === nolar.length) throw new Error(hatalar[0]);
    if (hatalar.length > 0) await setIlerlet(setId);
  } catch (e: any) {
    await satirYaz(setId, 'hata', set, String(e.message || e).slice(0, 300));
  }
}

function setResimleriGonder(setId: string, set: any, nolar: number[]): Promise<string[]> {
  return sirayla(nolar, 6, async (no) => {
    const s = set.sahneler[no - 1];
    await resimGonder(setId, set, no, promptKur(set.konu, set.karakter, s.en), s.tr);
  });
}

function falAdresi(u: string): boolean {
  try {
    const h = new URL(u);
    return h.protocol === 'https:' && (/(^|\.)fal\.(media|ai|run)$/.test(h.hostname) || (h.hostname === 'storage.googleapis.com' && h.pathname.startsWith('/falserverless')));
  } catch (e) {
    return false;
  }
}

/** fal.ai'den gelen tek resim sonucu (geri donus ya da elle sorgu). */
export async function resimSonuc(setId: string, no: number, govde: any): Promise<void> {
  const id = resId(setId, no);
  const satir = await satirOku(id);
  if (!satir || satir.status !== 'bekliyor') return;
  const r = satir.result;
  if (r.requestId && govde.request_id && r.requestId !== govde.request_id) return; // eski cizimin gec kalan cevabi
  const setSatir = await satirOku(setId);
  if (!setSatir) return;
  const set = setSatir.result;

  if (govde.status !== 'ERROR') { const b = cizimBoyu(set); await harcamaYaz('fal', 'Resim çizme', (RESIM_1024 * b.width * b.height) / 1048576); }
  const url = govde.status !== 'ERROR' && govde.payload && govde.payload.images && govde.payload.images[0] && govde.payload.images[0].url;
  if (!url || !falAdresi(url)) {
    const neden = String(govde.error || (govde.payload && JSON.stringify(govde.payload.detail || '')) || 'resim gelmedi').slice(0, 200);
    if ((r.deneme || 1) < 3) {
      try {
        await resimGonder(setId, set, no, r.prompt, r.tr, r);
        return;
      } catch (e) {}
    }
    await satirYaz(id, 'hata', r, neden);
    await setIlerlet(setId);
    return;
  }

  await satirYaz(id, 'tamam', { ...r, url });

  // Tek resim yenilendi, set Drive'da: dosyayi orada da degistir
  if (setSatir.status === 'hazir' && set.klasorId) {
    const buf = await indir(url);
    const yeni = await oauthUploadFileToDrive(r.yedek && !set.yedekIcerde ? set.yedekKlasorId : set.klasorId, dosyaAdi(no, set), buf, 'image/jpeg');
    await copeAt(r.driveId, r.pngId, set.pdfId); // sayfa degisti: kitin PDF'i de yeniden yapilir
    delete set.pdfId; delete r.parca;
    await satirYaz(id, 'tamam', { ...r, url, driveId: yeni, pngId: '', buyuk: false });
    set.kusurlu = (set.kusurlu || []).filter((x: number) => x !== no);
    await hareketBoz(setId, set);
    set.kapakEski = true;
    await satirYaz(setId, 'hazir', set);
    return;
  }
  await setIlerlet(setId);
}

/** Butun resimler geldiyse kapak asamasina gecer. Yalniz bir cagri kazanir. */
export async function setIlerlet(setId: string): Promise<void> {
  const satir = await satirOku(setId);
  if (!satir || satir.status !== 'ciziliyor') return;
  const resimler = await resimleriOku(setId);
  if (resimler.length < satir.result.adet || resimler.some((x) => x.status === 'bekliyor')) return;
  if (!(await durumKap(setId, 'ciziliyor', 'kapak'))) return;
  await setBitir(setId);
}

async function indir(url: string): Promise<Buffer> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Resim indirilemedi: ' + res.status);
  return Buffer.from(await res.arrayBuffer());
}

async function copeAt(...idler: (string | undefined)[]) {
  for (const id of idler) if (id) { try { await oauthDeleteFile(id); } catch (e) {} }
}

const dosyaAdi = (no: number, set?: any) => (kitBul(set?.konu?.efemera) ? 'page-' : 'design-') + String(no).padStart(2, '0') + '.jpg';

// ---------------------------------------------------------------- 4) Drive + kapak
/** Drive'da gorunen ad: panelde ad Turkce, Drive'da kapak yazisindaki Ingilizce ad. */
export function ingilizceAd(set: any): string {
  const a = [set.konu?.satir1, set.konu?.satir2].filter(Boolean).join(' ').replace(/[^A-Za-z0-9 '-]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  return a ? a.replace(/(^|[ -])[a-z]/g, (x) => x.toUpperCase()) : 'Clipart Set';
}

async function kokKlasor(): Promise<string> {
  const a = await ayarOku();
  if (a.kokId && (await oauthKlasorVarMi(a.kokId))) return a.kokId;
  const id = await oauthKlasorAc('SuzyFlowArt Auto Sets');
  await oauthKlasorPaylas(id);
  await ayarYaz({ kokId: id });
  return id;
}

/** Set klasorunun yeri: '1- New Listings' icinde yalniz numara. Bulunamazsa otomatik klasor kalir. */
export async function hedefBul(tazele: boolean = false): Promise<{ id: string; ad: string } | null> {
  const a = await ayarOku();
  if (a.hedefId && !tazele) return { id: a.hedefId, ad: a.hedefAd };
  const h = hedefSec(await klasorleriOku());
  if (h) await ayarYaz({ hedefId: h.id, hedefAd: h.ad });
  return h;
}

export async function hedefElle(id: string) {
  const h = await hedefDogrula(id);
  await ayarYaz({ hedefId: h.id, hedefAd: h.ad });
  return h;
}

/**
 * Gercek sete numara verir ve klasorunu dogru yere koyar.
 * Klasor onceden baska yere acildiysa tasir. set nesnesini gunceller, kaydetmez.
 */
async function yerlestir(setId: string, set: any): Promise<void> {
  if (set.numara && set.klasorId && set.yerinde) return;
  const h = await hedefBul();
  if (!h) throw new Error('Drive\'da SUZYFLOW icindeki "1- New Listings" klasoru bulunamadi. Ayarlar bolumune klasorun linkini yapistir.');
  if (!set.numara) {
    const a = await ayarOku();
    set.numara = await numaraAyir(a.sonrakiNo || ILK_NO, doluNumaralar(await klasorleriOku()), setId);
    await ayarYaz({ sonrakiNo: set.numara + 1 });
    await satirYaz(setId, (await satirOku(setId)).status, set);
  }
  if (!set.klasorId) set.klasorId = await numaraliKlasorAc(set.numara, h.id);
  else await klasoruTasi(set.klasorId, await kokKlasor(), h.id, set.numara);
  set.yerinde = true;
}

/** Resimleri Drive'a koyar, kapagi yapar. Yarida kalirsa tekrar cagrilabilir. */
export async function setBitir(setId: string, elleSira?: number[], satir1?: string, satir2?: string): Promise<void> {
  const satir = await satirOku(setId);
  if (!satir) return;
  const set = satir.result;
  try {
    const iyi = (await resimleriOku(setId)).filter((x) => x.status === 'tamam');
    if (iyi.length === 0) throw new Error('Hic resim cizilemedi. fal.ai bakiyeni kontrol et.');

    if (!set.klasorId) {
      // 3'luk denemeler ana klasoru ve numaralari kirletmesin
      if (set.adet >= 10) {
        try {
          await yerlestir(setId, set);
        } catch (e: any) {
          // Klasor bulunamazsa resimler kaybolmasin: simdilik otomatik klasore, taslakta tasinir
          console.error('[uret] yer', e);
        }
      }
      if (!set.klasorId) set.klasorId = await oauthKlasorAc(ingilizceAd(set), await kokKlasor());
      await satirYaz(setId, 'kapak', set);
    }

    const buflar: Buffer[] = new Array(iyi.length);
    const inme = await sirayla(iyi.map((_, i) => i), 8, async (i) => {
      const x = iyi[i].result;
      try {
        buflar[i] = await indir(x.url);
      } catch (e) {
        // fal.ai resmi bir sure sonra silebilir, o zaman Drive'daki kopya
        if (!x.driveId) throw e;
        buflar[i] = await downloadDriveFile(x.driveId, true);
      }
    });
    if (inme.length > 0) throw new Error(inme.length + ' resim indirilemedi: ' + inme[0]);

    const kit = kitBul(set.konu.efemera), sec = () => (kit ? kitSec(buflar, set.konu.tarif) : kapakIcinSec(buflar, set.konu.tarif));
    // Ilk seferde: kusurlular ve fazlalar yedege ayrilir
    let secim: Awaited<ReturnType<typeof kapakIcinSec>> | null = null;
    if (!set.ayrildi) {
      secim = await sec();
      set.uyari = secim.uyari || '';
      // Kitte bozuk sayfa musteriye gitmesin: bir kez kendiliginden yeniden cizilir
      if (kit && !set.yenilendi) {
        for (let i = 0; i < iyi.length; i++) iyi[i].result.parca = await parcaSay(buflar[i]);
        const kotu = iyi.filter((x, i) => secim!.kusurlu.includes(i) || x.result.parca < 6);
        if (kotu.length > 0) {
          set.yenilendi = kotu.map((x) => x.result.no);
          // Once hepsi 'bekliyor' olur: ilk gelen resim seti erken bitirmesin
          for (const x of kotu) await satirYaz(x.id, 'bekliyor', { no: x.result.no, prompt: x.result.prompt, tr: x.result.tr, url: '', deneme: 0 });
          await satirYaz(setId, 'ciziliyor', set);
          const h = await sirayla(kotu, 6, (x) => resimGonder(setId, set, x.result.no, x.result.prompt, x.result.tr));
          if (h.length > 0) await setIlerlet(setId);
          return;
        }
      }
      const kusurlu = new Set(secim.kusurlu);
      const puanli = iyi.map((_, i) => i).sort((a, b) => Number(kusurlu.has(a)) - Number(kusurlu.has(b)) || a - b);
      // Kapaga secilen temiz resimler her zaman sette kalsin
      const kapakta = secim.sira.filter((i) => !kusurlu.has(i));
      const ana = Array.from(new Set([...kapakta, ...puanli])).slice(0, set.satis || SATILAN);
      iyi.forEach((x, i) => { x.result.yedek = !ana.includes(i); });
      set.kusurlu = secim.kusurlu.map((i) => iyi[i].result.no);
      set.ayrildi = true;
      set.yedekIcerde = !set.yedekKlasorId; // fazlalar musterinin klasorune gider
      for (const x of iyi) await satirYaz(x.id, 'tamam', x.result);
      await satirYaz(setId, 'kapak', set);
    }

    const hatalar = await sirayla(iyi.map((_, i) => i), 5, async (i) => {
      const x = iyi[i];
      if (!x.result.driveId) {
        const driveId = await oauthUploadFileToDrive(x.result.yedek && !set.yedekIcerde ? set.yedekKlasorId : set.klasorId, dosyaAdi(x.result.no, set), buflar[i], 'image/jpeg');
        x.result = { ...x.result, driveId };
        await satirYaz(x.id, 'tamam', x.result);
      }
    });
    if (hatalar.length > 0) throw new Error(hatalar.length + ' resim Drive\'a konamadi: ' + hatalar[0]);

    const satista = iyi.map((_, i) => i).filter((i) => !iyi[i].result.yedek);
    let sira: number[] = (elleSira || []).map((no) => iyi.findIndex((x) => x.result.no === no)).filter((i) => satista.includes(i));
    if (sira.length === 0) {
      const s = secim || (await sec());
      sira = s.sira.filter((i) => satista.includes(i) && !s.kusurlu.includes(i));
      if (sira.length === 0) sira = satista.slice(0, 5);
      if (!set.konu.satir1) { set.konu.satir1 = s.satir1; set.konu.satir2 = s.satir2; }
    }
    if (satir1 !== undefined) set.konu.satir1 = satir1.slice(0, 18);
    if (satir2 !== undefined) set.konu.satir2 = satir2.slice(0, 18);

    const a = await ayarOku();
    const takim = takimBul(set.konu.takim);
    const kapakGirdi = {
      resimler: sira.map((i) => buflar[i]),
      satir1: set.konu.satir1,
      satir2: set.konu.satir2,
      adet: satista.length,
      format: (a.png ? 'PNG' : 'JPG') as 'PNG' | 'JPG',
    };
    // Kit: ilandaki parca sayisi cizilmis sayfalardan tek tek sayilir. Zemini beyaz cikmayan sayfa kusurludur
    let parcalar: Awaited<ReturnType<typeof kitParcalari>> | null = null;
    if (kit) {
      for (let i = 0; i < iyi.length; i++) if (typeof iyi[i].result.parca !== 'number') { iyi[i].result.parca = await parcaSay(buflar[i]); await satirYaz(iyi[i].id, 'tamam', iyi[i].result); }
      set.kusurlu = Array.from(new Set([...(set.kusurlu || []), ...iyi.filter((x) => x.result.parca < 6).map((x) => x.result.no)]));
      set.parca = iyi.reduce((t, x) => t + (set.kusurlu.includes(x.result.no) ? 0 : x.result.parca), 0);
      const temiz = satista.filter((i) => !set.kusurlu.includes(iyi[i].result.no));
      sira = sira.filter((i) => temiz.includes(i) || (elleSira || []).includes(iyi[i].result.no));
      if (sira.length === 0) sira = temiz.slice(0, 5);
      parcalar = await kitParcalari(sira.map((i) => buflar[i]));
    }
    const kapak = kit && parcalar ? await kitKapak(kit, { ...parcalar, satir1: set.konu.satir1, satir2: set.konu.satir2, parca: set.parca }) : takim ? await takimKapak(kapakGirdi).catch(() => kapakYap(kapakGirdi)) : await kapakYap(kapakGirdi);
    // Ayri klasor: kapak urun resmi sayilmasin, PNG'ye cevrilmesin, sayiyi 31 yapmasin
    const kk = await oauthCreateOrGetSubfolder(await kokKlasor(), 'Covers');
    const yeni = await oauthUploadFileToDrive(kk, (set.numara ? set.numara + ' - ' : '') + ingilizceAd(set) + ' - cover.jpg', kapak, 'image/jpeg');
    if (set.kapakId) { try { await oauthDeleteFile(set.kapakId); } catch (e) {} }
    set.kapakId = yeni;
    // Takim seti: defterde, masada ve setin tamami. Olmazsa set yine hazir olur, ilana normal resimler gider
    if ((takim || kit) && satista.length >= 10) {
      try {
        const temiz = satista.filter((i) => !(set.kusurlu || []).includes(iyi[i].result.no));
        const g = kit && parcalar ? await kitGorsel(kit, { ...parcalar, parca: set.parca, sayfalar: satista.map((i) => buflar[i]), secili: sira.map((i) => buflar[i]) }) : await takimGorsel(takim!, [...sira].reverse().map((i) => buflar[i]), [...temiz.filter((i) => !sira.includes(i)), ...temiz.filter((i) => sira.includes(i)), ...satista.filter((i) => !temiz.includes(i))].map((i) => buflar[i]));
        const idler: string[] = [];
        for (let i = 0; i < g.length; i++) idler.push(await oauthUploadFileToDrive(kk, (set.numara ? set.numara + ' - ' : '') + ingilizceAd(set) + ' - mockup ' + (i + 1) + '.jpg', g[i], 'image/jpeg'));
        await copeAt(...(set.mockup || []));
        set.mockup = idler;
      } catch (e) { console.error('[uret] takim gorselleri', e); }
    }
    set.kapakSira = sira.map((i) => iyi[i].result.no);
    set.kapakEski = false;
    await satirYaz(setId, 'hazir', set);
  } catch (e: any) {
    await satirYaz(setId, 'hata', { ...set, asama: 'kapak' }, String(e.message || e).slice(0, 300));
  }
}

// ---------------------------------------------------------------- 5) elle islemler
export async function kapakYenile(setId: string, sira: number[], s1?: string, s2?: string) {
  const satir = await satirOku(setId);
  if (!satir) throw new Error('Set bulunamadi');
  const takildi = satir.status === 'kapak' && Date.now() - new Date(satir.updated_at).getTime() > 6 * 60000;
  const tekrar = satir.status === 'hata' && satir.result.asama === 'kapak';
  if (satir.status !== 'hazir' && !takildi && !tekrar) throw new Error('Set su an mesgul ya da kapak asamasinda degil');
  if (!(await durumKap(setId, satir.status, 'kapak'))) throw new Error('Set su an mesgul');
  return () => setBitir(setId, sira, s1, s2);
}

export async function resimYenile(setId: string, no: number) {
  const s = await satirOku(setId);
  const r = await satirOku(resId(setId, no));
  if (!s || !r) throw new Error('Resim bulunamadi');
  if (s.status !== 'hazir') throw new Error('Resmi yenilemek icin setin hazir olmasini bekle');
  if (r.status === 'bekliyor') throw new Error('Bu resim zaten ciziliyor');
  await resimGonder(setId, s.result, no, r.result.prompt, r.result.tr, { ...r.result, deneme: 0 });
}

/** Setteki bir resmi yedektekiyle degistirir. Drive'daki dosyalar da yer degistirir. */
export async function yedekleDegistir(setId: string, no: number, yedekNo: number) {
  const s = await satirOku(setId);
  if (!s || s.status !== 'hazir') throw new Error('Set hazir degil');
  const a = await satirOku(resId(setId, no));
  const y = await satirOku(resId(setId, yedekNo));
  if (!a || !y || a.status !== 'tamam' || y.status !== 'tamam' || a.result.yedek || !y.result.yedek) {
    throw new Error('Bu iki resim degistirilemiyor');
  }
  const set = s.result;
  if (set.yedekIcerde) {
    // Ikisi de musterinin klasorunde: yalniz ilanda gosterilenler degisir
    await satirYaz(y.id, 'tamam', { ...y.result, yedek: false });
    await satirYaz(a.id, 'tamam', { ...a.result, yedek: true });
  } else {
    await oauthMoveFile(y.result.driveId, set.yedekKlasorId, set.klasorId);
    await satirYaz(y.id, 'tamam', { ...y.result, yedek: false });
    await oauthMoveFile(a.result.driveId, set.klasorId, set.yedekKlasorId);
    await copeAt(a.result.pngId);
    await satirYaz(a.id, 'tamam', { ...a.result, yedek: true, pngId: '' });
  }
  if ((set.kapakSira || []).includes(no)) {
    set.kapakSira = set.kapakSira.map((x: number) => (x === no ? yedekNo : x));
    set.kapakEski = true;
  }
  await hareketBoz(setId, set);
  await satirYaz(setId, 'hazir', set);
}

/** Geri donusu kaybolan resimleri fal.ai'ye sorar. Sayfa acikken calisir. */
export async function takilanlariSor(setId: string): Promise<void> {
  const key = process.env.FAL_KEY;
  if (!key) return;
  const bekleyen = (await resimleriOku(setId)).filter(
    (x) => x.status === 'bekliyor' && x.result.statusUrl && Date.now() - new Date(x.updated_at).getTime() > 90000
  );
  await sirayla(bekleyen.slice(0, 10), 5, async (x) => {
    const h = { Authorization: 'Key ' + key };
    if (!falAdresi(x.result.statusUrl) || !falAdresi(x.result.responseUrl)) return;
    const st = await (await fetch(x.result.statusUrl, { headers: h, cache: 'no-store' })).json();
    if (st.status !== 'COMPLETED') return;
    const res = await fetch(x.result.responseUrl, { headers: h, cache: 'no-store' });
    const payload = await res.json();
    await resimSonuc(setId, x.result.no, { request_id: x.result.requestId, status: res.ok ? 'OK' : 'ERROR', payload });
  });
  await setIlerlet(setId);
}

// ---------------------------------------------------------------- 6) taslak kilidi (create-draft kullanir)
export async function taslakKilitle(setId: string): Promise<boolean> {
  return durumKap(setId, 'hazir', 'taslak');
}

/** Musteriye giden resim mi: ilandaki 30 ve (yeni setlerde) fazladan verilenler. */
const teslim = (set: any, x: any): boolean => !x.result.yedek || !!set?.yedekIcerde;

/** Taslaktan once: klasor yerinde mi, resimler buyuk mu, PNG'ler var mi. */
export async function tekResimHazirla(setId: string, no: number): Promise<void> {
  const s = await satirOku(setId);
  const x = await satirOku(resId(setId, no));
  if (!s || !x || (s.status !== 'taslak' && s.status !== 'hazirlik') || x.status !== 'tamam' || !teslim(s.result, x)) {
    throw new Error('Resim hazirlanamaz');
  }
  const r = x.result;
  const { png, upscale } = s.result.hazirAyar;
  if ((r.pngId || !png) && (r.buyuk || !upscale)) return;
  const asil = await downloadDriveFile(r.driveId, true);
  if (png && !r.pngId) {
    r.pngId = await oauthUploadFileToDrive(s.result.pngKlasorId, dosyaAdi(no).replace('.jpg', '.png'), await removeBackground(asil), 'image/png');
    await satirYaz(x.id, 'tamam', r);
  }
  if (upscale && !r.buyuk) {
    await oauthDosyaDegistir(r.driveId, await (kitBul(s.result.konu?.efemera) ? kitSayfa : upscaleToJpeg)(asil), 'image/jpeg');
    r.buyuk = true;
    await satirYaz(x.id, 'tamam', r);
  }
}

/**
 * Her resim AYRI bir sunucu cagrisinda buyutulur/PNG yapilir: 30 resim tek
 * cagriya (300 sn) sigmiyordu. Biten resim kayitli kalir, tekrar yapilmaz.
 * Set 'taslak' ya da 'hazirlik' durumunda olmali.
 */
export async function setHazirla(setId: string, sureMs: number): Promise<{ toplam: number; kalan: number; hata: string; hareket?: boolean }> {
  const bas = Date.now();
  const s = await satirOku(setId);
  if (!s) throw new Error('Set bulunamadi');
  const set = s.result;
  await yerlestir(setId, set);
  const a = setAyar(set, await ayarOku());
  set.hazirAyar = { png: a.png, upscale: a.upscale };
  if (a.png && !set.pngKlasorId) set.pngKlasorId = await oauthCreateOrGetSubfolder(set.klasorId, 'Png');
  await satirYaz(setId, s.status, set);

  const eksik = (x: any) => teslim(set, x) && x.status === 'tamam' && ((a.png && !x.result.pngId) || (a.upscale && !x.result.buyuk));
  let hata = '';
  for (let tur = 0; tur < 2; tur++) {
    const is = (await resimleriOku(setId)).filter(eksik).map((x) => x.result.no as number);
    if (is.length === 0) break;
    const hatalar = await sirayla(is, 8, async (no) => {
      const kalanSure = sureMs - (Date.now() - bas);
      if (kalanSure < 15000) return;
      const res = await fetch(SITE + '/api/uret/hazirla?s=' + encodeURIComponent(setId) + '&n=' + no + '&t=' + webhookImza(setId, no), {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(Math.min(kalanSure, 110000)),
      });
      if (!res.ok) throw new Error(String((await res.json().catch(() => ({}))).error || 'sunucu ' + res.status));
    });
    if (hatalar.length > 0) hata = hatalar[0];
  }
  const son = (await resimleriOku(setId)).filter((x) => teslim(set, x) && x.status === 'tamam');
  const kalan = son.filter(eksik).length;
  // Kit: sayfalar baski boyuna gelince hepsi tek PDF olur
  if (kalan === 0 && kitEksik(set)) {
    if (sureMs - (Date.now() - bas) < 75000) return { toplam: son.length, kalan: 1, hata };
    try {
      set.pdfId = await oauthUploadFileToDrive(set.klasorId, 'All pages - ready to print.pdf', await kitPdf(ingilizceAd(set), son.length, (i) => downloadDriveFile(son[i].result.driveId, true)), 'application/pdf');
      await satirYaz(setId, s.status, set);
    } catch (e: any) { return { toplam: son.length, kalan: 1, hata: 'PDF: ' + String(e.message || e).slice(0, 180) }; }
  }
  // Hareketliler en son: PNG'lerin hepsi hazir olunca
  if (kalan === 0 && hareketEksik(set, a)) {
    try {
      hata = (await setHareket(setId, s.status, set, sureMs - (Date.now() - bas))).hata;
    } catch (e: any) {
      hata = String(e.message || e).slice(0, 200);
    }
    if (hareketEksik(set, a)) return { toplam: son.length, kalan: 1, hata: hata ? 'Hareketliler: ' + hata : 'Hareketliler hazırlanıyor (' + (await hareketSay(isNo(setId))) + '/10)' , hareket: true };
  }
  return { toplam: son.length, kalan, hata };
}

// ---------------------------------------------------------------- hareketliler
const kitEksik = (set: any): boolean => !!kitBul(set?.konu?.efemera) && !set.pdfId;
const isNo = (setId: string) => setId.replace('uret_set_', '');
/** Bu set hareketli olacak mi: sette ayrica secilmediyse genel ayar gecerli. */
export const hareketIster = (set: any, a: Ayar): boolean => !kitBul(set?.konu?.efemera) && (typeof set.hareketli === 'boolean' ? set.hareketli : a.hareketli) && set.adet >= 10;
const hareketEksik = (set: any, a: Ayar) => hareketIster(set, a) && !set.hareket?.tamam;

/** Setin 10 resmini hareketli yapar (Drive'da 'Animated' klasoru). Yarida kalirsa surer. */
async function setHareket(setId: string, durum: string, set: any, sureMs: number): Promise<{ hata: string }> {
  if (sureMs < 45000) return { hata: '' };
  if (!set.hareket) set.hareket = { klasorId: await oauthCreateOrGetSubfolder(set.klasorId, 'Animated'), secili: [], kontrol: 0, tamam: false, adet: 0 } as HareketIs;
  const adaylar = async () => {
    const l = (await resimleriOku(setId)).filter((x) => x.status === 'tamam' && !x.result.yedek && !(set.kusurlu || []).includes(x.result.no));
    // Kapaktakiler (yuzu en iyi gorunenler) once
    const sira = (no: number) => { const i = (set.kapakSira || []).indexOf(no); return i < 0 ? 99 : i; };
    return l.sort((x, y) => sira(x.result.no) - sira(y.result.no) || x.result.no - y.result.no).map((x) => ({ no: x.result.no, kaynak: x.result.pngId || x.result.driveId, bak: x.result.driveId }));
  };
  return hareketIlerle(isNo(setId), set.hareket, adaylar, () => satirYaz(setId, durum, set), sureMs);
}

/** Setteki bir resim degisti ya da hareketli istenmiyor: hareketliler silinir, gerekirse yeniden yapilir. */
async function hareketBoz(setId: string, set: any): Promise<void> {
  if (!set.hareket) return;
  await hareketSil(isNo(setId), set.hareket.klasorId);
  delete set.hareket;
}

/** Tek set icin hareketli secimini degistirir. */
export async function setHareketli(setId: string, acik: boolean): Promise<void> {
  const s = await satirOku(setId);
  if (!s || s.status !== 'hazir') throw new Error('Bu set su an mesgul ya da taslagi acilmis');
  if (!acik || s.result.hareket?.adet === 0) await hareketBoz(setId, s.result);
  await satirYaz(setId, 'hazir', { ...s.result, hareketli: acik });
}

/** Buyutulmesi ya da PNG'si eksik kalan resim sayisi. 0 ise taslak hemen acilabilir. */
export async function eksikSay(setId: string): Promise<number> {
  const s = await satirOku(setId);
  const a = setAyar(s?.result, await ayarOku());
  const r = (await resimleriOku(setId)).filter((x) => teslim(s?.result, x) && x.status === 'tamam' && ((a.png && !x.result.pngId) || (a.upscale && !x.result.buyuk))).length;
  return r + (s && hareketEksik(s.result, a) ? 1 : 0) + (s && kitEksik(s.result) ? 1 : 0);
}

/** Taslak icin set bilgisi: Drive sayfasi okunmaz, kayitlardan gelir. */
export async function setDosyalari(setId: string) {
  const s = await satirOku(setId);
  if (!s) throw new Error('Set bulunamadi');
  const satista = (await resimleriOku(setId)).filter((x) => x.status === 'tamam' && !x.result.yedek);
  // Ilanda yazan sayi gercek dosya sayisidir
  const h = s.result.hareket;
  const hareketAdet = hareketIster(s.result, await ayarOku()) && h?.tamam && h.adet >= EN_AZ ? (await hareketBiten(isNo(setId))).length : 0;
  return {
    isNo: isNo(setId),
    hareketAdet,
    klasorId: s.result.klasorId as string,
    numara: s.result.numara ? String(s.result.numara) : '',
    tarif: String(s.result.konu.tarif || s.result.ad),
    satir1: String(s.result.konu.satir1 || ''),
    satir2: String(s.result.konu.satir2 || ''),
    kelime: String(s.result.konu.kelime || ''),
    cins: String(s.result.konu.cins || ''),
    takim: String(s.result.konu.takim || ''),
    ozel: ozelBul(s.result.konu.ozel)?.id || '',
    efemera: kitBul(s.result.konu.efemera)?.id || '',
    parca: Number(s.result.parca) || 0,
    kapakSira: (s.result.kapakSira || []) as number[],
    png: satista.length > 0 && satista.every((x) => x.result.pngId),
    resimler: satista.map((x) => ({ id: x.result.driveId as string, name: dosyaAdi(x.result.no, s.result), no: x.result.no as number, mimeType: 'image/jpeg' })),
  };
}

/** Aksamki taslaktan once hazir setlerin resimlerini buyutur (gunluk is). */
export async function hazirlikCalistir(setId: string, sureMs: number) {
  if (!(await durumKap(setId, 'hazir', 'hazirlik'))) return null;
  let sonuc: any;
  let hata: string | null = null;
  try {
    sonuc = await setHazirla(setId, sureMs);
  } catch (e: any) {
    hata = String(e.message || e).slice(0, 250);
  }
  await durumKap(setId, 'hazirlik', 'hazir');
  return sonuc || { hata };
}

/** Sunucu suresi dolup yarida kalan taslak kilidini acar. */
export async function taslakSifirla(setId: string): Promise<void> {
  const s = await satirOku(setId);
  if (!s || (s.status !== 'taslak' && s.status !== 'hazirlik')) throw new Error('Set taslak asamasinda degil');
  if (Date.now() - new Date(s.updated_at).getTime() < 8 * 60000) throw new Error('Taslak hala aciliyor olabilir, 8 dakika bekle');
  if (!(await durumKap(setId, s.status, 'hazir'))) throw new Error('Durum degisti, sayfayi yenile');
}

export async function taslakSonuc(setId: string, listingId: number | null, etsyUrl: string, hata: string | null, altBase: string = '') {
  const s = await satirOku(setId);
  if (!s) return;
  // Taslak acildi; resim, video ve dosya sonraki adimlarda yuklenir
  if (listingId) await satirYaz(setId, 'tamamla', { ...s.result, listingId, etsyUrl, altBase, yuklenen: [], bosAdim: 0, tamam: { resim: 0, video: false, pdf: false, hepsi: false } });
  else await satirYaz(setId, 'hazir', s.result, 'Taslak acilamadi: ' + (hata || '').slice(0, 250));
}
