import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from './etsy-auth';
import { satirOku, satirYaz } from './uret';

// =====================================================================
// KENDI DUKKANIMIZIN VERISI (SuzyFlowArt): konu secerken "bizde ne satiyor" sorusunun cevabi.
// Etsy sayfasi taranmaz; kendi iznimizle Etsy'nin resmi arayuzunden okunur. Hicbir seyi degistirmez.
// Alici bilgisi SAKLANMAZ: siparisten yalniz ilan numarasi, basligi ve adedi alinir.
// etsy_jobs: uret_dukkan (gunde bir tazelenir)
// =====================================================================

export const GRUPLAR = ['hayvan', 'kadin', 'quirky', 'cocuk', 'diger'] as const;
export type Grup = (typeof GRUPLAR)[number];
export const GRUP_AD: Record<Grup, string> = { hayvan: 'Hayvanlar', kadin: 'Kadınlar', quirky: 'Quirky Girls', cocuk: 'Çocuk partisi', diger: 'Diğer' };

const MEVSIM = /christmas|xmas|santa|advent|halloween|spooky|pumpkin|valentine|easter|thanksgiving|st\.? ?patrick|4th of july|new year|hanukkah|mother'?s day|father'?s day|graduation|back to school|autumn|\bfall\b|winter|\bsnow/i;
export const mevsimlikMi = (t: string) => MEVSIM.test(t);
export function grupBul(b: string): Grup {
  if (/\b(kids?|child(ren)?|bab(y|ies)|toddlers?|boys?|little girls?|nursery)\b/i.test(b)) return 'cocuk';
  const kisi = /\b(wom[ae]n|girls?|lad(y|ies)|female|fashion|afro|goddess|ballerinas?|brides?|mermaids?|fair(y|ies)|nurses?|mom)\b/i.test(b);
  if (kisi && /quirky|funny|messy|sassy/i.test(b)) return 'quirky';
  if (kisi) return 'kadin';
  if (/\b(animals?|cats?|kittens?|kitty|dogs?|pupp(y|ies)|birds?|owls?|cows?|sheep|goats?|horses?|pigs?|hens?|chickens?|ducks?|geese|goose|rabbits?|bunn(y|ies)|fox(es)?|bears?|frogs?|mouse|mice|elephants?|giraffes?|sloths?|raccoons?|hedgehogs?|deer|butterfl(y|ies)|bees?|bugs?|dragons?|turtles?|penguins?|fish|octopus|safari|woodland|llamas?|monkeys?|pandas?|koalas?)\b/i.test(b)) return 'hayvan';
  return 'diger';
}

export interface DukkanOzet {
  tarih: string; gun: number; satisVar: boolean;
  gruplar: Record<Grup, { ilan: number; satis: number }>;
  enler: { b: string; s: number; f: number; g: Grup; m: boolean }[];
}
const API = 'https://api.etsy.com/v3/application/shops/';
const GUN = 120;

async function sayfa(yol: string, token: string): Promise<any> {
  const r = await fetch(API + getEtsyShopId('shop1') + yol, { headers: { 'x-api-key': getEtsyApiKeyHeader(), Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(20000) });
  const t = await r.text();
  if (!r.ok) throw new Error(r.status + ' ' + t.slice(0, 160));
  return JSON.parse(t);
}
async function hepsi(yol: string, token: string, enCok: number): Promise<any[]> {
  const ilk = await sayfa(yol + '&limit=100&offset=0', token);
  const o: any[] = [...(ilk.results || [])];
  const son = Math.min(enCok, Math.ceil((ilk.count || 0) / 100));
  for (let i = 1; i < son; i += 4) {
    const l = await Promise.all(Array.from({ length: Math.min(4, son - i) }, (_, k) => sayfa(yol + '&limit=100&offset=' + (i + k) * 100, token)));
    l.forEach((x) => o.push(...(x.results || [])));
  }
  return o;
}

/** Son 4 ayda kendi dukkanimizda ne satti. Okunamazsa eski kayit, o da yoksa null: konu arama yine calisir. */
export async function dukkanOzeti(): Promise<DukkanOzet | null> {
  const eski: DukkanOzet | null = (await satirOku('uret_dukkan'))?.result || null;
  if (eski && Date.now() - new Date(eski.tarih).getTime() < 20 * 3600000) return eski;
  try {
    const ilanlar = await withEtsyTokenRetry('shop1', (t) => hepsi('/listings?state=active', t, 40));
    const satis = new Map<number, { b: string; s: number }>();
    let satisVar = true;
    try {
      const basla = Math.floor(Date.now() / 1000) - GUN * 86400;
      const sip = await withEtsyTokenRetry('shop1', (t) => hepsi('/receipts?min_created=' + basla, t, 40));
      for (const r of sip) for (const x of r.transactions || []) if (x.listing_id) {
        const v = satis.get(x.listing_id) || { b: String(x.title || ''), s: 0 };
        v.s += Number(x.quantity) || 1;
        satis.set(x.listing_id, v);
      }
    } catch (e) { satisVar = false; console.error('[uret] satis okunamadi', e); }
    const gruplar = Object.fromEntries(GRUPLAR.map((g) => [g, { ilan: 0, satis: 0 }])) as DukkanOzet['gruplar'];
    const tek = new Map<number, { b: string; s: number; f: number }>();
    for (const l of ilanlar) tek.set(l.listing_id, { b: String(l.title || ''), s: satis.get(l.listing_id)?.s || 0, f: Number(l.num_favorers) || 0 });
    satis.forEach((v, id) => { if (!tek.has(id)) tek.set(id, { b: v.b, s: v.s, f: 0 }); });
    const enler: DukkanOzet['enler'] = [];
    tek.forEach((x) => {
      if (/whole shop|shop bundle|entire/i.test(x.b)) return; // butun dukkan paketi bir konu degil
      const g = grupBul(x.b);
      gruplar[g].ilan++; gruplar[g].satis += x.s;
      enler.push({ b: x.b.slice(0, 90), s: x.s, f: x.f, g, m: mevsimlikMi(x.b) });
    });
    enler.sort((a, b) => b.s - a.s || b.f - a.f);
    const say: Record<string, number> = {};
    const o: DukkanOzet = { tarih: new Date().toISOString(), gun: GUN, satisVar, gruplar, enler: enler.filter((x) => (say[x.g] = (say[x.g] || 0) + 1) <= 14) };
    await satirYaz('uret_dukkan', 'done', o);
    return o;
  } catch (e) {
    console.error('[uret] dukkan okunamadi', e);
    return eski;
  }
}
