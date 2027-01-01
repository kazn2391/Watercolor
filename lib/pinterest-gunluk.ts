import sharp from 'sharp';
import { supabaseAdmin } from './supabase';
import { claudeJson } from './claude-json';
import { getEtsyApiKeyHeader, getEtsyShopId } from './etsy-auth';
import { getValidPinterestToken } from './pinterest-auth';
import { createPinterestPin } from './pinterest-pin';
import { satirOku, satirYaz, yasakMi } from './uret';
import { webhookImza, imzaDogru } from './uret-yetki';
import { PEMBE, SIYAH, YESIL, kutu, sigdir, temizle } from './kapak';

// =====================================================================
// GUNLUK PINTEREST: her gun az sayida, birbirinden farkli paylasim hazirlar.
// Kursat tek dokunusla paylasir. Pinterest "Standard access" verince ayni liste
// gun icine dagitilarak kendisi de paylasilabilir (otomatik ayari, baslangicta kapali).
//
// etsy_jobs: pin_ayar | pinp_<gun>_<sira> (bekliyor, calisiyor, paylasildi, gecildi, hata) | ping_<gun> kilit
// =====================================================================

/** Etsy API sartlari (Kasim 2026) baglantinin pazarlama platformlarina baglanmasini yasaklar; liste Etsy'den geldigi icin durdu. Resim ve ad Drive'dan gelince false yapilir. */
export const PIN_DURDU: boolean = true;
const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.watercolorclipart.org';
export interface PinAyar { adet: number; otomatik: boolean; hedef: 'etsy' | 'site' }
const VARSAYILAN: PinAyar = { adet: 4, otomatik: false, hedef: 'etsy' };
export const PANOLAR = ['Cute Cat Clipart', 'Whimsical Animal Clipart', 'Watercolor Women Art', 'Flower Clipart', 'Junk Journal Ideas', 'Birthday Craft Ideas', 'Seasonal Clipart', 'Digital Planner Ideas', 'Watercolor Clipart'];

export async function pinAyarOku(): Promise<PinAyar> { const r = await satirOku('pin_ayar'); return { ...VARSAYILAN, ...((r && r.result) || {}) }; }
export async function pinAyarYaz(y: Partial<PinAyar>): Promise<void> { await satirYaz('pin_ayar', 'done', { ...(await pinAyarOku()), ...y }); }

/** Kibris/Turkiye gunu */
export const bugun = () => new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');
export const pinMi = (x: any): x is string => typeof x === 'string' && /^pinp_\d{8}_\d{1,2}$/.test(x);

export async function pinleriOku(gun: string): Promise<any[]> {
  const { data, error } = await supabaseAdmin().from('etsy_jobs').select('id, status, result, error, updated_at').like('id', 'pinp\\_' + gun + '\\_%').order('id');
  if (error) throw new Error('Veritabani: ' + error.message);
  return data || [];
}

interface Aday { id: number; dukkan: 1 | 2; baslik: string; resimler: string[]; etsy: string; site: string; yeni: boolean }
const buyut = (u: string) => u.replace(/\/il_\d+x(N|\d+)\./, '/il_1140xN.').replace(/\/il_fullxfull\./, '/il_1140xN.');
const resimler = (l: any): string[] => Array.from(new Set([...(Array.isArray(l.images) ? l.images : []).map((i: any) => i.url_full || i.url), l.main_image_url].filter((u: any) => typeof u === 'string' && u.startsWith('https://i.etsystatic.com/')).map(buyut)));

async function adaylar(): Promise<Aday[]> {
  const db = supabaseAdmin();
  const once = new Date(Date.now() - 200 * 86400000).toISOString();
  const { data: eski, error: h } = await db.from('etsy_jobs').select('id, status, result').like('id', 'pinp\\_%').gte('updated_at', once).order('updated_at', { ascending: false }).limit(1000);
  if (h) throw new Error('Veritabani: ' + h.message);
  const kullanildi = new Set((eski || []).filter((x) => x.status !== 'hata').map((x) => Number(x.result?.listingId)));

  const S = 'id, slug, title, main_image_url, images, etsy_url';
  const sor = () => db.from('listings').select(S).eq('state', 'active').not('main_image_url', 'is', null);
  const { count } = await db.from('listings').select('id', { count: 'exact', head: true }).eq('state', 'active');
  const rast = Math.floor(Math.random() * Math.max(1, (count || 1) - 40)), rast2 = Math.floor(Math.random() * 120);
  const [yeni, sevilen, karisik] = await Promise.all([
    sor().order('etsy_created_at', { ascending: false }).limit(25),
    sor().order('num_favorers', { ascending: false }).range(rast2, rast2 + 24),
    sor().order('id').range(rast, rast + 29),
  ]);
  if (yeni.error) throw new Error('Veritabani: ' + yeni.error.message);
  const o = new Map<number, Aday>();
  const ekle = (l: any[] | null, y: boolean) => (l || []).forEach((x) => {
    const r = resimler(x);
    if (!o.has(x.id) && !kullanildi.has(Number(x.id)) && r.length) o.set(x.id, { id: x.id, dukkan: 1, baslik: x.title, resimler: r.slice(0, 8), etsy: 'https://www.etsy.com/listing/' + x.id, site: SITE + '/listing/' + x.slug, yeni: y });
  });
  ekle(yeni.data, true); ekle(sevilen.data, false); ekle(karisik.data, false);

  // Ikinci dukkan: yayindaki ilanlar herkese acik bilgiyle okunur, izin gerekmez
  try {
    const r = await fetch('https://api.etsy.com/v3/application/shops/' + getEtsyShopId('shop2') + '/listings/active?limit=40&sort_on=created&includes=Images', { headers: { 'x-api-key': getEtsyApiKeyHeader() }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const d = await r.json();
    for (const x of d.results || []) {
      const im = Array.from(new Set((x.images || []).map((i: any) => i.url_fullxfull).filter((u: any) => typeof u === 'string' && u.startsWith('https://i.etsystatic.com/')).map(buyut))) as string[];
      const ad = String(x.title || '');
      if (im.length && !kullanildi.has(Number(x.listing_id)) && /planner|journal|bookmark/i.test(ad)) o.set(x.listing_id, { id: x.listing_id, dukkan: 2, baslik: ad, resimler: im.slice(0, 8), etsy: 'https://www.etsy.com/listing/' + x.listing_id, site: '', yeni: true });
    }
  } catch (e) { console.error('[pin] ikinci dukkan', e); }
  return Array.from(o.values()).filter((a) => !yasakMi(a.baslik));
}

const ABARTI = /\b(best ?sell|hand[- ]?(painted|drawn|made)|#1|guaranteed|limited time|free shipping)/i;
const duz = (x: any, n: number) => String(x || '').replace(/[#<>"]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Gunun listesini bir kez hazirlar. yeniden: bekleyenlerin yerine yenilerini koyar. */
export async function gunHazirla(yeniden = false): Promise<number> {
  if (PIN_DURDU) throw new Error('Pinterest paylaşımı durduruldu');
  const gun = bugun(), db = supabaseAdmin(), ayar = await pinAyarOku();
  const var_ = await pinleriOku(gun);
  const biten = var_.filter((x) => x.status === 'paylasildi' || x.status === 'calisiyor').length;
  if (var_.length && !yeniden) return var_.length;
  const eksik = ayar.adet - biten;
  if (eksik <= 0) throw new Error('Bugunluk yeter: ' + biten + ' paylasim yapildi. Fazlasi hesaba zarar verebilir.');
  // Iki dokunus iki kez para harcamasin
  const { error: kilit } = await db.from('etsy_jobs').insert({ id: 'ping_' + gun, status: 'calisiyor', result: {}, steps: [], updated_at: new Date().toISOString() });
  if (kilit) {
    const once = new Date(Date.now() - (yeniden ? 60 : 180) * 1000).toISOString();
    const { data } = await db.from('etsy_jobs').update({ updated_at: new Date().toISOString() }).eq('id', 'ping_' + gun).lt('updated_at', once).select('id');
    if (!data || !data.length) throw new Error('Liste az once hazirlandi ya da hazirlaniyor, bir dakika bekle');
  }
  const l = (await adaylar()).slice(0, 90);
  if (l.length < eksik) throw new Error('Paylasilacak yeni ilan kalmadi');
  const j = await claudeJson(
    'Today is ' + new Date().toISOString().slice(0, 10) + '. Pick ' + eksik + ' Etsy products for today\'s Pinterest posts of a small cute watercolor art shop and write each post.\n' +
    'Pick rules: clearly different themes from each other. Think about what people search on Pinterest in the next 30 to 60 days, skip holidays that are already over. Prefer a mix of new and loved items. If there are planners or journals (shop 2), include exactly one.\n' +
    'Products (number, shop, title):\n' + l.map((a, i) => i + 1 + '. shop ' + a.dukkan + (a.yeni ? ' new' : '') + ': ' + a.baslik.slice(0, 120)).join('\n') + '\n' +
    'For each: "no", "baslik": natural post title, 40 to 90 characters, starts with the words people search; "aciklama": 2 natural sentences, 120 to 300 characters, what it is and what to make with it, like a friendly person would write, no hashtags, no hype; "pano": one of ' + JSON.stringify(PANOLAR) + '; "satir1" and "satir2": short picture headline, each at most 14 letters, plain words such as CUTE CATS and FOR CRAFTS; "alt": what the picture shows, max 120 characters.\n' +
    'Only claim what the title says. Never say handmade, hand-painted, bestseller or free. No brand or character names. English.\n' +
    'JSON only: {"secim":[{"no":1,"baslik":"","aciklama":"","pano":"","satir1":"","satir2":"","alt":""}]}',
    { maxTokens: 2500, anahtar: 'secim', is: 'Pinterest yazıları' });

  const satirlar: any[] = [], alinan = new Set<number>();
  const kullanilanNo = new Set(var_.filter((x) => x.status === 'paylasildi' || x.status === 'calisiyor').map((x) => x.id));
  for (const s of Array.isArray(j.secim) ? j.secim : []) {
    const a = l[Number(s?.no) - 1];
    if (!a || alinan.has(a.id) || satirlar.length >= eksik) continue;
    let baslik = duz(s.baslik, 100), aciklama = duz(s.aciklama, 480);
    if (baslik.length < 15 || ABARTI.test(baslik) || yasakMi(baslik)) baslik = duz(a.baslik.split(/[|:–]/)[0], 100);
    if (aciklama.length < 40 || ABARTI.test(aciklama) || yasakMi(aciklama)) aciklama = duz(a.baslik, 200) + '. A digital download for your craft projects.';
    const sat = (x: any) => temizle(String(x || '').toUpperCase()).slice(0, 18).trim();
    alinan.add(a.id);
    satirlar.push({ listingId: a.id, dukkan: a.dukkan, urun: a.baslik.slice(0, 140), baslik, aciklama, pano: PANOLAR.includes(s.pano) ? s.pano : 'Watercolor Clipart', satir1: sat(s.satir1) || 'WATERCOLOR', satir2: sat(s.satir2) || 'CLIPART', alt: duz(s.alt, 200) || baslik, etsy: a.etsy, site: a.site, resimler: a.resimler });
  }
  if (!satirlar.length) throw new Error('Yazilar hazirlanamadi, tekrar dene');
  // Eski bekleyenlerin yerine yenileri yazilir, paylasilanlara dokunulmaz
  for (const x of var_) if (!kullanilanNo.has(x.id)) await db.from('etsy_jobs').delete().eq('id', x.id).in('status', ['bekliyor', 'gecildi', 'hata']);
  let no = 1;
  const g = Math.floor(Date.now() / 86400000);
  for (const [i, r] of Array.from(satirlar.entries())) {
    while (kullanilanNo.has('pinp_' + gun + '_' + no)) no++;
    await satirYaz('pinp_' + gun + '_' + no, 'bekliyor', { ...r, sablon: (g + i) % 3, surum: Date.now() });
    no++;
  }
  return satirlar.length;
}

// ---------------------------------------------------------------- dik resim (1000 x 1500)
export const pinResimAdres = (id: string, surum: number) => SITE + '/pin/' + id + '-' + surum + '-' + webhookImza('pin|' + id + '|' + surum, 1) + '.jpg';
export function pinResimCoz(ad: string): string | null {
  const m = ad.match(/^(pinp_\d{8}_\d{1,2})-(\d+)-([0-9a-f]{40})\.jpg$/);
  return m && imzaDogru('pin|' + m[1] + '|' + m[2], 1, m[3]) ? m[1] : null;
}
async function indir(u: string): Promise<Buffer> {
  if (!u.startsWith('https://i.etsystatic.com/')) throw new Error('resim adresi');
  const r = await fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('resim ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}
export async function pinResmi(p: any): Promise<Buffer> {
  const W = 1000, H = 1500, l: string[] = p.resimler;
  // Ilk resim kapak; sonrakiler urunun kendisi. Son resim cogu ilanda ortak hediye resmi: disarida
  const ic = l.length > 3 ? l.slice(1, -1) : l;
  // Kapakta zaten yazi var: yeterli resim varsa urunun kendisi kullanilir. Ajandalarda kapak daha anlatici
  const s = l.length < 4 || p.dukkan === 2 ? 0 : p.sablon;
  const adr = s === 0 ? [l.length < 4 || p.dukkan === 2 ? l[0] : ic[0]] : s === 1 ? [ic[0], ic[1], ic[2] || ic[0]] : [ic[0], ic[1], ic[2] || l[0], ic[3] || ic[0]];
  const b = await Promise.all(adr.map(indir));
  const kare = (x: Buffer, w: number, h: number) => sharp(x).resize(w, h, { fit: 'cover' }).flatten({ background: '#ffffff' }).toBuffer();
  const yer: [number, number, number, number][] = s === 0 ? [[0, 330, 1000, 1000]] : s === 1 ? [[0, 0, 1000, 1000], [0, 1006, 497, 494], [503, 1006, 497, 494]] : [[0, 0, 497, 600], [503, 0, 497, 600], [0, 900, 497, 600], [503, 900, 497, 600]];
  const kat: sharp.OverlayOptions[] = await Promise.all(b.map(async (x, i) => ({ input: await kare(x, yer[i][2], yer[i][3]), left: yer[i][0], top: yer[i][1] })));
  const boy = (t: string, en: number) => sigdir(t, en, 900);
  const y1 = s === 0 ? 26 : s === 1 ? 868 : 612;
  const b1 = boy(p.satir1, s === 1 ? 128 : 140), k1 = kutu(p.satir1, W / 2, y1, b1, PEMBE, SIYAH, -1.5);
  const b2 = boy(p.satir2, s === 1 ? 118 : 130), k2 = kutu(p.satir2, W / 2, y1 + k1.kh + 6, b2, YESIL, SIYAH, 1);
  const alt = 'DIGITAL DOWNLOAD', b3 = sigdir(alt, 62, 620);
  const k3 = kutu(alt, W / 2, s === 0 ? 1385 : s === 1 ? 1418 : 1412, b3, SIYAH, '#ffffff', -1);
  kat.push({ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">' + k1.svg + k2.svg + k3.svg + '</svg>'), left: 0, top: 0 });
  return sharp({ create: { width: W, height: H, channels: 3, background: p.dukkan === 2 ? '#FFF9EE' : '#ffffff' } }).composite(kat).jpeg({ quality: 90 }).toBuffer();
}

// ---------------------------------------------------------------- paylasma
export const pinLink = (p: any, hedef: string) => (hedef === 'site' && p.site ? p.site : p.etsy);

export async function pinDurum(id: string, durum: 'paylasildi' | 'gecildi' | 'bekliyor'): Promise<void> {
  const { data, error } = await supabaseAdmin().from('etsy_jobs').update({ status: durum, error: null, updated_at: new Date().toISOString() }).eq('id', id).neq('status', 'calisiyor').select('id');
  if (error || !data || !data.length) throw new Error('Paylasim bulunamadi');
}

async function panoBul(ad: string): Promise<string> {
  const token = await getValidPinterestToken(), h = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  let isaret = '';
  for (let i = 0; i < 8; i++) {
    const r = await fetch('https://api.pinterest.com/v5/boards?page_size=100' + (isaret ? '&bookmark=' + encodeURIComponent(isaret) : ''), { headers: h, cache: 'no-store' });
    const d = await r.json();
    if (!r.ok) throw new Error('Pinterest panolari: ' + JSON.stringify(d).slice(0, 160));
    const b = (d.items || []).find((x: any) => String(x.name).toLowerCase() === ad.toLowerCase());
    if (b) return b.id;
    isaret = d.bookmark || '';
    if (!isaret) break;
  }
  const r = await fetch('https://api.pinterest.com/v5/boards', { method: 'POST', headers: h, body: JSON.stringify({ name: ad, privacy: 'PUBLIC' }) });
  const d = await r.json();
  if (!r.ok) throw new Error('Pano acilamadi: ' + JSON.stringify(d).slice(0, 160));
  return d.id;
}

/** Siradaki bekleyeni Pinterest'e kendisi koyar (yalniz otomatik acikken cagrilir). */
export async function siradakiniPaylas(): Promise<string> {
  if (PIN_DURDU) return 'durduruldu';
  const a = await pinAyarOku();
  const x = (await pinleriOku(bugun())).find((r) => r.status === 'bekliyor');
  if (!x) return 'bekleyen yok';
  const { data } = await supabaseAdmin().from('etsy_jobs').update({ status: 'calisiyor', updated_at: new Date().toISOString() }).eq('id', x.id).eq('status', 'bekliyor').select('id');
  if (!data || !data.length) return 'baskasi aldi';
  const p = x.result;
  try {
    const r = await createPinterestPin({ boardId: await panoBul(p.pano), title: p.baslik, description: p.aciklama, link: pinLink(p, a.hedef), imageUrl: pinResimAdres(x.id, p.surum), altText: p.alt });
    if (!r.success) throw new Error(r.error || 'Pinterest kabul etmedi');
    await satirYaz(x.id, 'paylasildi', { ...p, pinId: r.pinId });
    return r.pinId || 'tamam';
  } catch (e: any) {
    await satirYaz(x.id, 'hata', p, String(e.message || e).slice(0, 300));
    throw e;
  }
}
