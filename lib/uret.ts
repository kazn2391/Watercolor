import { supabaseAdmin } from './supabase';
import { claudeJson } from './claude-json';
import { kapakYap } from './kapak';
import { dukkanOzeti, mevsimlikMi, GRUPLAR, type Grup } from './uret-dukkan';
import { kapakIcinSec } from './kapak-sec';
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
//   uret_set_<id>        bir set  (status: plan, ciziliyor, kapak, hazir, hazirlik, taslak, bitti, hata)
//   uret_res_<id>_<no>   tek resim (status: bekliyor, tamam, hata)
// Her resim ayri satir: 30 geri donus ayni anda gelince birbirini ezmesin.
// =====================================================================

// 35 cizilir, en iyi 30 satilir. Kalan 5 yedek; kapakta ve SEO'da 30 yazar.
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
  grup?: Grup; // cizim tarzini belirler; eski kayitlarda yok, hayvan sayilir
  mevsimlik?: boolean;
  model: ModelAdi;
  tek?: boolean; // true: butun resimlerde ayni karakter
  durum: 'bekliyor' | 'onayli' | 'uretildi' | 'red';
}

const VARSAYILAN: Ayar = {
  otomatik: false, otoTaslak: true, gunSinir: 0, png: true, upscale: false, denemeOnay: false, kokId: '', sonrakiNo: null,
  hedefId: '', hedefAd: '',
};

const KUYRUK = 'https://queue.fal.run/';
const ZIMAGE = 'fal-ai/z-image/turbo';

// www'suz adres yonlendirme yapiyor, POST geri donusu kaybolmasin diye www sart
const SITE = process.env.URET_SITE_URL || 'https://www.watercolorclipart.org';

export const tekMi = (k: Konu) => k.tek ?? k.model === 'gpt';

const simdi = () => new Date().toISOString();

// Telifli/markali konular: yapay zekanin kararina ek ikinci kilit
const YASAK =
  /disney|pixar|toy story|buzz lightyear|grinch|marvel|avengers|spider-?man|batman|superman|hello kitty|sanrio|kuromi|pok[eé]mon|pikachu|nintendo|mario|harry potter|hogwarts|barbie|bluey|peppa|paw patrol|minions?\b|stitch\b|frozen elsa|mickey|minnie|winnie the pooh|snoopy|peanuts gang|garfield|smurf|totoro|ghibli|star wars|yoda|labubu|squishmallow|jellycat|care bears|my little pony|lego|taylor swift|swiftie|nfl|nba|mlb|coca-?cola|starbucks|stanley cup|wednesday addams|addams family|stranger things|k-?pop demon/i;

export function yasakMi(...metin: string[]): boolean {
  return YASAK.test(metin.join(' '));
}

// ---------------------------------------------------------------- veri
export async function satirOku(id: string): Promise<any | null> {
  const { data, error } = await supabaseAdmin().from('etsy_jobs').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error('Veritabani: ' + error.message);
  return data;
}

export async function satirYaz(id: string, status: string, result: any, error: string | null = null) {
  const { error: e } = await supabaseAdmin()
    .from('etsy_jobs')
    .upsert({ id, status, result, error, steps: [], updated_at: simdi() });
  if (e) throw new Error('Veritabani: ' + e.message);
}

/** Durumu SADECE beklenen durumdaysa degistirir. Iki islemden yalniz biri true alir. */
export async function durumKap(id: string, eski: string, yeni: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin()
    .from('etsy_jobs')
    .update({ status: yeni, error: null, updated_at: simdi() })
    .eq('id', id)
    .eq('status', eski)
    .select('id');
  if (error) throw new Error('Veritabani: ' + error.message);
  return !!data && data.length > 0;
}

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

export async function konularOku(): Promise<{ tarih: string; konular: Konu[] }> {
  const r = await satirOku('uret_konular');
  return (r && r.result) || { tarih: '', konular: [] };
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
    .in('status', ['hazir', 'hazirlik', 'taslak'])
    .order('id', { ascending: false })
    .limit(40);
  if (error) throw new Error('Veritabani: ' + error.message);
  return data || [];
}

// ---------------------------------------------------------------- 1) konu secimi
export type KonuTuru = 'karisik' | 'yilboyu' | Exclude<Grup, 'diger'>;
export const TURLER: KonuTuru[] = ['karisik', 'yilboyu', 'hayvan', 'kadin', 'quirky', 'cocuk'];
// Karisik listede her turden en cok kac konu: liste hep hayvana kaymasin
const KOTA: Record<Grup, number> = { hayvan: 3, kadin: 2, quirky: 2, cocuk: 2, diger: 1 };
const GRUP_ANLAT: Record<Grup, string> = {
  hayvan: 'animals: funny colorful quirky animals with huge glossy surprised eyes',
  kadin: 'grown women: elegant whimsical fashion-sketch women, floral, boho, birthday, travel, hobby, profession, self-care and friendship scenes, varied skin tones, hair and ages',
  quirky: '"Quirky Girls": funny eccentric grown women in a scratchy storybook look, messy hair, big glasses, odd outfits, everyday comedy such as coffee, books, cats, sewing, plants, scooters',
  cocuk: "children's birthday party: sweet picture-book little kids with cake, balloons, paper crowns, games and party costumes of generic kinds (pirate, explorer, astronaut), plus party props; wholesome, for invitations and party decor",
  diger: 'other strong clipart subjects without people or animals as the hero: flowers, food, cozy objects, journaling ephemera, garden, kitchen, sewing',
};

/**
 * Konu onerir: disarida pazarda satani arastirir, icerde kendi dukkanimizin
 * satis kayitlarina bakar. etsy.com BILEREK engelli: Etsy, sayfalarinin izinsiz
 * otomatik taranmasini yasakliyor. Kendi satislarimiz resmi arayuzden gelir.
 */
export async function konuSec(tur: KonuTuru = 'karisik'): Promise<Konu[]> {
  const eski = await konularOku();
  const [setler, dukkan] = await Promise.all([setleriOku(40), dukkanOzeti()]);
  const yapilan = Array.from(
    new Set([...setler.map((s) => s.result?.ad), ...eski.konular.map((k) => k.ad)].filter(Boolean))
  ).slice(0, 80);
  const tekGrup = (GRUPLAR as readonly string[]).includes(tur) ? (tur as Grup) : null;
  const adet = tekGrup ? 7 : 10;
  const enCokMevsim = tur === 'yilboyu' ? 0 : tekGrup ? 1 : 2;

  const bizde = dukkan
    ? 'OUR OWN SHOP DATA (last ' + dukkan.gun + ' days, from our own sales records' + (dukkan.satisVar ? '' : '; sales could not be read, use favorites only') + '):\n' +
      GRUPLAR.map((g) => '- ' + g + ': ' + dukkan.gruplar[g].ilan + ' listings' + (dukkan.satisVar ? ', ' + dukkan.gruplar[g].satis + ' sold' : '')).join('\n') +
      '\nOur strongest listings (group | sold | favorites | title):\n' +
      dukkan.enler.filter((x) => !tekGrup || x.g === tekGrup).filter((x) => x.s > 0 || x.f > 5).slice(0, 60)
        .map((x) => x.g + ' | ' + (dukkan.satisVar ? x.s : '?') + ' | ' + x.f + ' | ' + x.b).join('\n') +
      '\nLearn from it: build a NEW angle next to what already sells for us, never the same set again. A group with few listings but good sales per listing is a gap worth filling.\n'
    : '';

  const soru =
    'Today is ' + new Date().toISOString().slice(0, 10) + '. You choose clipart set themes for the Etsy shop SuzyFlowArt.\n' +
    'Research what is selling NOW on Etsy among the top clipart and digital illustration shops: bestseller rankings from Etsy research tools (EtsyHunt / eHunt, Alura, eRank, EverBee blogs), Etsy trend reports, year-round (evergreen) niches for card makers, party planners, sublimation, planners and junk journals.' +
    (tekGrup ? ' Focus your searches on this kind: ' + GRUP_ANLAT[tekGrup] + '.' : ' Search separately for women / girl clipart, kids birthday party clipart, and evergreen year-round clipart niches, not only animals.') + '\n' +
    bizde +
    'Then choose ' + adet + ' themes.\n' +
    (tekGrup
      ? 'ALL themes must be of the kind "' + tekGrup + '".\n'
      : 'Required mix: ' + GRUPLAR.map((g) => KOTA[g] + ' ' + g).join(', ') + '.\n') +
    'The kinds:\n' + (tekGrup ? [tekGrup] : GRUPLAR).map((g) => '- ' + g + ' = ' + GRUP_ANLAT[g as Grup]).join('\n') + '\n' +
    (enCokMevsim === 0
      ? 'Every theme must sell ALL YEAR: no holiday, no season, no single date.\n'
      : 'At least ' + (adet - enCokMevsim) + ' themes must sell ALL YEAR, tied to no holiday or season (birthday, hobbies, professions, coffee, books, friendship, garden, pets and so on). At most ' + enCokMevsim + ' may be seasonal, and only if the date is 4 to 10 weeks away.\n') +
    'Shop look: colorful whimsical ink plus vivid watercolor on a white background. Every theme must work as 30 separate pictures.\n' +
    'HARD RULES: no trademarks, no film, TV, game, toy, sport, music or brand characters, no celebrities, nothing recognisable as someone else\'s character. Never copy one seller\'s design; take only the subject. At most 2 themes with the same animal. No religious, political or adult themes. Women are grown adults in tasteful full outfits; children are only shown fully dressed in innocent play and party scenes.\n' +
    'Do not repeat these: ' + (yapilan.join('; ') || 'none') + '.\n' +
    'For each theme:\n' +
    '- ad: short Turkish name\n- grup: one of ' + GRUPLAR.join(', ') + '\n- mevsimlik: true only if tied to a holiday or season\n' +
    '- satir1, satir2: English cover title in two lines, each max 13 letters\n' +
    '- tarif: English, 1-2 sentences, what the 30 pictures show\n' +
    '- neden: Turkish, one short sentence with the concrete evidence (our own sales or what you found), honest if it is weak\n' +
    '- tarz: "suluboya" or "murekkep" (pure black ink on white, no color)\n' +
    '- tekKarakter: true if ONE recurring character appears in all scenes, false if every picture has a different animal or person\n' +
    'Final answer: JSON only, {"konular":[{...' + adet + ' items}]}';

  const j = await claudeJson(soru, {
    maxTokens: 8000,
    anahtar: 'konular',
    is: 'Konu arama',
    tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 7, blocked_domains: ['etsy.com'] }],
  });
  const damga = Date.now().toString(36);
  const say: Record<string, number> = {};
  let mevsim = 0;
  const secilen: Konu[] = [];
  for (const k of Array.isArray(j.konular) ? j.konular : []) {
    if (!k || !k.ad || !k.tarif || yasakMi(k.ad, k.satir1 || '', k.satir2 || '', k.tarif)) continue;
    const grup: Grup = tekGrup || ((GRUPLAR as readonly string[]).includes(k.grup) ? k.grup : 'diger');
    const mevsimlik = k.mevsimlik === true || mevsimlikMi([k.satir1, k.satir2, k.tarif].join(' '));
    // Kotalar yapay zekaya birakilmaz
    if (secilen.length >= adet || (!tekGrup && (say[grup] || 0) >= KOTA[grup] + (tur === 'yilboyu' ? 1 : 0)) || (mevsimlik && mevsim >= enCokMevsim)) continue;
    say[grup] = (say[grup] || 0) + 1;
    if (mevsimlik) mevsim++;
    secilen.push({
      id: damga + '_' + secilen.length,
      ad: String(k.ad).slice(0, 80),
      satir1: String(k.satir1 || '').slice(0, 18),
      satir2: String(k.satir2 || '').slice(0, 18),
      tarif: String(k.tarif).slice(0, 600),
      neden: String(k.neden || '').slice(0, 300),
      tarz: k.tarz === 'murekkep' ? 'murekkep' : 'suluboya',
      grup, mevsimlik,
      model: 'zimage',
      tek: k.tekKarakter === true,
      durum: 'bekliyor',
    });
  }
  if (secilen.length === 0) throw new Error('Uygun konu bulunamadi, tekrar dene');
  // Turler donusumlu dizilir: otomatik cizim listeyi bastan alir, ust uste hep ayni tur cikmasin
  const konular: Konu[] = [];
  for (let i = 0; konular.length < secilen.length; i++) for (const g of GRUPLAR) { const x = secilen.filter((k) => k.grup === g)[i]; if (x) konular.push(x); }
  // Onaylanmis ama henuz cizilmemis konular kaybolmasin. Arama surerken verilen onaylar icin liste yeniden okunur
  const kalan = (await konularOku()).konular.filter((k) => k.durum === 'onayli');
  await konularYaz({ tarih: simdi(), konular: [...kalan, ...konular] });
  return konular;
}

// ---------------------------------------------------------------- 2) sahneler
const TARZ_SULUBOYA =
  'Quirky whimsical storybook clipart, vivid watercolor with messy scratchy black pen and ink linework, wispy uneven ink fur strokes, bright saturated color splashes, visible pigment blooms, crisp fine detail.';
const TARZ_MUREKKEP =
  'Funny hand-inked style clipart, pure black pen and ink on white, dense scratchy cross-hatching, wild uneven fur strokes, strong contrast, no color, no gray wash.';
const GOZ =
  'Huge round glossy expressive eyes with bright highlights, hilarious and endearing expression, strong eye contact.';
// Kisi cizimleri: hayvan tarifi (kurk, dev goz) insanda cirkin durur
const KISI: Partial<Record<Grup, { renkli: string; siyah: string; yuz: string }>> = {
  kadin: {
    renkli: 'Elegant whimsical fashion-sketch clipart of grown women, loose vivid watercolor washes with confident fine black ink linework, flowing fabric, soft pigment blooms, bright accents, crisp detail.',
    siyah: 'Elegant hand-inked style fashion-sketch clipart of grown women, pure black pen lines on white, flowing fabric, fine hatching, no color, no gray wash.',
    yuz: 'Grown adult woman with natural adult proportions, beautiful expressive face, clear friendly eyes, correct hands with five fingers, tasteful full outfit.',
  },
  quirky: {
    renkli: 'Funny quirky storybook clipart of an eccentric grown woman, messy scratchy black pen and ink linework, wild tangled hair, vivid watercolor splashes, visible pigment blooms, crisp fine detail.',
    siyah: 'Funny quirky storybook clipart of an eccentric grown woman, pure black scratchy pen and ink on white, wild tangled hair, dense cross-hatching, no color, no gray wash.',
    yuz: 'Clearly an adult woman, big round expressive eyes, hilarious endearing expression, long thin legs, correct hands with five fingers, full playful outfit.',
  },
  cocuk: {
    renkli: "Sweet picture-book clipart for a children's birthday party, soft bright watercolor with fine ink outlines, cheerful candy colors, gentle pigment blooms, crisp detail.",
    siyah: "Sweet picture-book clipart for a children's birthday party, clean black ink outlines on white, no color, no gray wash.",
    yuz: 'Innocent joyful expression, rosy cheeks, happy eyes, correct hands with five fingers, children fully dressed in cute everyday party clothes.',
  },
  diger: {
    renkli: 'Whimsical storybook clipart, vivid watercolor with loose black pen and ink linework, bright color splashes, visible pigment blooms, crisp fine detail.',
    siyah: 'Whimsical hand-inked style clipart, pure black pen and ink on white, fine cross-hatching, no color, no gray wash.',
    yuz: '',
  },
};
const SON =
  'Whole subject fully visible, centered with wide empty margins, isolated on a plain pure white background, no text, no letters, no frame, no watermark.';

async function sahneYaz(konu: Konu, adet: number): Promise<{ karakter: string; sahneler: { tr: string; en: string }[] }> {
  const tek = tekMi(konu);
  const soru =
    'Write ' + adet + ' clearly different clipart scenes for one Etsy set.\nTheme: ' + konu.tarif + '\n' +
    (tek
      ? 'One recurring character appears in every scene. "karakter": an exact, short English description of it (species, fur colors, markings, one signature accessory). Do not repeat that description inside the scenes, call it "the character". In about 6 scenes show 2 to 5 of them together.\n'
      : 'There is no recurring character: every scene shows a DIFFERENT animal or subject with a different face, mood and pose. "karakter": "". Describe the subject fully in each scene.\n') +
    (konu.grup === 'kadin' || konu.grup === 'quirky'
      ? 'Every person is a grown adult woman in a tasteful full outfit; say "woman" in the scene. ' + (tek ? '' : 'Vary skin tones, hair, body types and ages. ') + 'Mostly one woman per picture.\n'
      : konu.grup === 'cocuk'
        ? 'Little kids at an innocent birthday party, always fully dressed in party clothes or generic costumes: cake, balloons, gifts, games, music, dancing. ' + (tek ? '' : 'Mix boys and girls, skin tones and hair. ') + 'About 8 of the pictures show only party objects without a child. No water, bath, bed or swim scenes.\n'
        : konu.grup === 'diger' ? 'The objects are the hero: no people, no animals as main subject.\n' : '') +
    'Mix emotions: fun, play, longing, calm, pride, love, mischief, surprise, teamwork. Simple readable poses, few props, max 35 words per scene. Nothing that could look like blood or injury. No text in the image. No trademarks or known characters.\n' +
    'JSON only: {"karakter":"","sahneler":[{"tr":"short Turkish title","en":"English scene"}]}';
  const j = await claudeJson(soru, { maxTokens: 6000, anahtar: 'sahneler', is: 'Sahne yazma' });
  const sahneler = (Array.isArray(j.sahneler) ? j.sahneler : [])
    .filter((s: any) => s && s.en && !yasakMi(s.en))
    .slice(0, adet)
    .map((s: any) => ({ tr: String(s.tr || '').slice(0, 80), en: String(s.en).slice(0, 500) }));
  if (sahneler.length < Math.min(3, adet)) throw new Error('Sahne yazilamadi, tekrar dene');
  return { karakter: String(j.karakter || '').slice(0, 400), sahneler };
}

function promptKur(konu: Konu, karakter: string, sahne: string): string {
  const kisi = konu.grup ? KISI[konu.grup] : undefined;
  return [
    kisi ? (konu.tarz === 'murekkep' ? kisi.siyah : kisi.renkli) : konu.tarz === 'murekkep' ? TARZ_MUREKKEP : TARZ_SULUBOYA,
    karakter ? 'The character: ' + karakter + '.' : '',
    'Scene: ' + sahne,
    kisi ? kisi.yuz : GOZ,
    SON,
  ].filter(Boolean).join(' ');
}

// ---------------------------------------------------------------- 3) cizim (fal.ai kuyrugu)
async function resimGonder(setId: string, set: any, no: number, prompt: string, tr: string, onceki: any = {}) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error('FAL_KEY yok: Vercel ayarlarina ekle');
  const id = resId(setId, no);
  const temel = { ...onceki, no, prompt, tr, url: '', requestId: '', statusUrl: '', responseUrl: '', deneme: (onceki.deneme || 0) + 1 };
  // Once satiri ac: geri donus cok hizli gelirse karsiligi hazir olsun
  await satirYaz(id, 'bekliyor', temel);

  // 1024 cizilir, taslaktan once 4032'ye buyutulur
  const girdi = { prompt, image_size: { width: 1024, height: 1024 }, output_format: 'jpeg', num_images: 1 };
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
    satis: Math.min(adet, SATILAN),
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

  if (govde.status !== 'ERROR') await harcamaYaz('fal', 'Resim çizme', RESIM_1024);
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
    const yeni = await oauthUploadFileToDrive(r.yedek ? set.yedekKlasorId : set.klasorId, dosyaAdi(no), buf, 'image/jpeg');
    await copeAt(r.driveId, r.pngId);
    await satirYaz(id, 'tamam', { ...r, url, driveId: yeni, pngId: '', buyuk: false });
    set.kusurlu = (set.kusurlu || []).filter((x: number) => x !== no);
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

const dosyaAdi = (no: number) => 'design-' + String(no).padStart(2, '0') + '.jpg';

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

    // Ilk seferde: kusurlular ve fazlalar yedege ayrilir
    let secim: Awaited<ReturnType<typeof kapakIcinSec>> | null = null;
    if (!set.ayrildi) {
      secim = await kapakIcinSec(buflar, set.konu.tarif);
      set.uyari = secim.uyari || '';
      const kusurlu = new Set(secim.kusurlu);
      const puanli = iyi.map((_, i) => i).sort((a, b) => Number(kusurlu.has(a)) - Number(kusurlu.has(b)) || a - b);
      // Kapaga secilen temiz resimler her zaman sette kalsin
      const kapakta = secim.sira.filter((i) => !kusurlu.has(i));
      const ana = Array.from(new Set([...kapakta, ...puanli])).slice(0, set.satis || SATILAN);
      iyi.forEach((x, i) => { x.result.yedek = !ana.includes(i); });
      set.kusurlu = secim.kusurlu.map((i) => iyi[i].result.no);
      set.ayrildi = true;
      if (iyi.some((x) => x.result.yedek) && !set.yedekKlasorId) {
        const yk = await oauthCreateOrGetSubfolder(await kokKlasor(), 'Spare Images');
        set.yedekKlasorId = await oauthKlasorAc((set.numara ? set.numara + ' - ' : '') + ingilizceAd(set), yk);
      }
      for (const x of iyi) await satirYaz(x.id, 'tamam', x.result);
      await satirYaz(setId, 'kapak', set);
    }

    const hatalar = await sirayla(iyi.map((_, i) => i), 5, async (i) => {
      const x = iyi[i];
      if (!x.result.driveId) {
        const driveId = await oauthUploadFileToDrive(x.result.yedek ? set.yedekKlasorId : set.klasorId, dosyaAdi(x.result.no), buflar[i], 'image/jpeg');
        await satirYaz(x.id, 'tamam', { ...x.result, driveId });
      }
    });
    if (hatalar.length > 0) throw new Error(hatalar.length + ' resim Drive\'a konamadi: ' + hatalar[0]);

    const satista = iyi.map((_, i) => i).filter((i) => !iyi[i].result.yedek);
    let sira: number[] = (elleSira || []).map((no) => iyi.findIndex((x) => x.result.no === no)).filter((i) => satista.includes(i));
    if (sira.length === 0) {
      const s = secim || (await kapakIcinSec(buflar, set.konu.tarif));
      sira = s.sira.filter((i) => satista.includes(i) && !s.kusurlu.includes(i));
      if (sira.length === 0) sira = satista.slice(0, 5);
      if (!set.konu.satir1) { set.konu.satir1 = s.satir1; set.konu.satir2 = s.satir2; }
    }
    if (satir1 !== undefined) set.konu.satir1 = satir1.slice(0, 18);
    if (satir2 !== undefined) set.konu.satir2 = satir2.slice(0, 18);

    const a = await ayarOku();
    const kapak = await kapakYap({
      resimler: sira.map((i) => buflar[i]),
      satir1: set.konu.satir1,
      satir2: set.konu.satir2,
      adet: satista.length,
      format: a.png ? 'PNG' : 'JPG',
    });
    // Ayri klasor: kapak urun resmi sayilmasin, PNG'ye cevrilmesin, sayiyi 31 yapmasin
    const kk = await oauthCreateOrGetSubfolder(await kokKlasor(), 'Covers');
    const yeni = await oauthUploadFileToDrive(kk, (set.numara ? set.numara + ' - ' : '') + ingilizceAd(set) + ' - cover.jpg', kapak, 'image/jpeg');
    if (set.kapakId) { try { await oauthDeleteFile(set.kapakId); } catch (e) {} }
    set.kapakId = yeni;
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
  await oauthMoveFile(y.result.driveId, set.yedekKlasorId, set.klasorId);
  await satirYaz(y.id, 'tamam', { ...y.result, yedek: false });
  await oauthMoveFile(a.result.driveId, set.klasorId, set.yedekKlasorId);
  await copeAt(a.result.pngId);
  await satirYaz(a.id, 'tamam', { ...a.result, yedek: true, pngId: '' });
  if ((set.kapakSira || []).includes(no)) {
    set.kapakSira = set.kapakSira.map((x: number) => (x === no ? yedekNo : x));
    set.kapakEski = true;
  }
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

/** Taslaktan once: klasor yerinde mi, resimler buyuk mu, PNG'ler var mi. */
export async function tekResimHazirla(setId: string, no: number): Promise<void> {
  const s = await satirOku(setId);
  const x = await satirOku(resId(setId, no));
  if (!s || !x || (s.status !== 'taslak' && s.status !== 'hazirlik') || x.status !== 'tamam' || x.result.yedek) {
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
    await oauthDosyaDegistir(r.driveId, await upscaleToJpeg(asil), 'image/jpeg');
    r.buyuk = true;
    await satirYaz(x.id, 'tamam', r);
  }
}

/**
 * Her resim AYRI bir sunucu cagrisinda buyutulur/PNG yapilir: 30 resim tek
 * cagriya (300 sn) sigmiyordu. Biten resim kayitli kalir, tekrar yapilmaz.
 * Set 'taslak' ya da 'hazirlik' durumunda olmali.
 */
export async function setHazirla(setId: string, sureMs: number): Promise<{ toplam: number; kalan: number; hata: string }> {
  const bas = Date.now();
  const s = await satirOku(setId);
  if (!s) throw new Error('Set bulunamadi');
  const set = s.result;
  await yerlestir(setId, set);
  const a = await ayarOku();
  set.hazirAyar = { png: a.png, upscale: a.upscale };
  if (a.png && !set.pngKlasorId) set.pngKlasorId = await oauthCreateOrGetSubfolder(set.klasorId, 'Png');
  await satirYaz(setId, s.status, set);

  const eksik = (x: any) => !x.result.yedek && x.status === 'tamam' && ((a.png && !x.result.pngId) || (a.upscale && !x.result.buyuk));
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
  const son = (await resimleriOku(setId)).filter((x) => !x.result.yedek && x.status === 'tamam');
  return { toplam: son.length, kalan: son.filter(eksik).length, hata };
}

/** Buyutulmesi ya da PNG'si eksik kalan resim sayisi. 0 ise taslak hemen acilabilir. */
export async function eksikSay(setId: string): Promise<number> {
  const a = await ayarOku();
  return (await resimleriOku(setId)).filter((x) => !x.result.yedek && x.status === 'tamam' && ((a.png && !x.result.pngId) || (a.upscale && !x.result.buyuk))).length;
}

/** Taslak icin set bilgisi: Drive sayfasi okunmaz, kayitlardan gelir. */
export async function setDosyalari(setId: string) {
  const s = await satirOku(setId);
  if (!s) throw new Error('Set bulunamadi');
  const satista = (await resimleriOku(setId)).filter((x) => x.status === 'tamam' && !x.result.yedek);
  return {
    klasorId: s.result.klasorId as string,
    numara: s.result.numara ? String(s.result.numara) : '',
    tarif: String(s.result.konu.tarif || s.result.ad),
    satir1: String(s.result.konu.satir1 || ''),
    satir2: String(s.result.konu.satir2 || ''),
    png: satista.length > 0 && satista.every((x) => x.result.pngId),
    resimler: satista.map((x) => ({ id: x.result.driveId as string, name: dosyaAdi(x.result.no), mimeType: 'image/jpeg' })),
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

export async function taslakSonuc(setId: string, listingId: number | null, etsyUrl: string, hata: string | null) {
  const s = await satirOku(setId);
  if (!s) return;
  if (listingId) await satirYaz(setId, 'bitti', { ...s.result, listingId, etsyUrl });
  else await satirYaz(setId, 'hazir', s.result, 'Taslak acilamadi: ' + (hata || '').slice(0, 250));
}
