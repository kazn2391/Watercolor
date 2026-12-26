import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from './etsy-auth';
import { API, cevap } from './kapak-yenile';
import { satirOku, satirYaz } from './uret-satir';

// =====================================================================
// EN COK SATANLAR: son 12 ayin siparislerinden, Etsy'nin resmi arayuzuyle (kendi iznimizle).
// Etsy sayfasi taranmaz, hicbir sey degistirilmez. Alici bilgisi SAKLANMAZ: siparisten
// yalniz ilan numarasi, adet ve fiyat alinir.
// etsy_jobs: satan_liste (gunde bir tazelenir) | satan_ilk (Kursat'in istedigi ilk 5, bir kez)
// =====================================================================

export interface Satan { id: number; baslik: string; adet: number; fiyat: number; resim: string; goruntulenme: number; favori: number; neden: string }

/** Kursat'in istemedikleri: butun dukkan paketi ve buyuk quirky paketi. Bos: uygun. */
export function haricNeden(baslik: string, fiyat: number): string {
  if (/whole\s*shop|entire\s*shop|shop\s*bundle|full\s*shop|all\s*access/i.test(baslik)) return 'bütün dükkân paketi';
  const sayi = Math.max(0, ...Array.from(baslik.matchAll(/(?<![\d.])(\d{2,5})(?!\d|\s*(?:dpi|px))/gi)).map((m) => Number(m[1])).filter((n) => n < 2020 || n > 2035));
  // Tek setlerin basliginda da "Quirky ... Bundle" gecebiliyor: yalniz buyuk paket haric
  if (/quirky/i.test(baslik) && (sayi >= 60 || fiyat >= 8 || /mega|bundle of|collection/i.test(baslik))) return 'quirky paketi';
  if (/planner|bookmark/i.test(baslik)) return 'ajanda';
  if (/animated/i.test(baslik)) return 'zaten hareketli';
  return '';
}

async function siparisler(gun: number): Promise<any[]> {
  const basla = Math.floor(Date.now() / 1000) - gun * 86400;
  const al = (o: number) => withEtsyTokenRetry('shop1', async (t) => cevap(await fetch(API + '/shops/' + getEtsyShopId('shop1') + '/receipts?was_paid=true&limit=100&offset=' + o + '&min_created=' + basla, { headers: { 'x-api-key': getEtsyApiKeyHeader(), Authorization: 'Bearer ' + t }, cache: 'no-store', signal: AbortSignal.timeout(30000) })));
  const ilk = await al(0), o: any[] = [...(ilk.results || [])];
  const son = Math.min(100, Math.ceil((Number(ilk.count) || 0) / 100));
  for (let i = 1; i < son; i += 4) (await Promise.all(Array.from({ length: Math.min(4, son - i) }, (_, k) => al((i + k) * 100)))).forEach((x) => o.push(...(x.results || [])));
  return o;
}

export function topla(siparis: any[]): { id: number; adet: number; fiyat: number }[] {
  const m = new Map<number, { adet: number; fiyat: number }>();
  for (const r of siparis) {
    if (/cancel|fully refunded/i.test(String(r.status || ''))) continue;
    for (const x of r.transactions || []) {
      if (!x.listing_id) continue;
      const v = m.get(x.listing_id) || { adet: 0, fiyat: 0 };
      v.adet += Number(x.quantity) || 1;
      v.fiyat = Math.max(v.fiyat, x.price?.divisor ? x.price.amount / x.price.divisor : 0);
      m.set(x.listing_id, v);
    }
  }
  return Array.from(m, ([id, v]) => ({ id, ...v })).sort((a, b) => b.adet - a.adet);
}

/** En cok satan 15 yayindaki ilan; istenmeyenler nedeniyle birlikte listede kalir. */
export async function satanlar(tazele = false): Promise<{ tarih: string; liste: Satan[] }> {
  const eski = (await satirOku('satan_liste'))?.result;
  if (!tazele && eski && Date.now() - new Date(eski.tarih).getTime() < 20 * 3600000) return eski;
  let sip: any[];
  try { sip = await siparisler(365); } catch (e: any) {
    if (/40[13]|scope|permission/i.test(String(e.message))) throw new Error('Etsy satış kayıtlarını okumaya izin vermedi. Etsy bağlantısını panelden yenile, izin ekranında siparişleri okumayı da kabul et.');
    throw e;
  }
  const s = topla(sip).slice(0, 40);
  if (!s.length) throw new Error('Son 12 ayda satış kaydı gelmedi.');
  const d = await cevap(await fetch(API + '/listings/batch?includes=Images&listing_ids=' + s.map((x) => x.id).join(','), { headers: { 'x-api-key': getEtsyApiKeyHeader() }, cache: 'no-store', signal: AbortSignal.timeout(30000) }));
  const ilan = new Map<number, any>((d.results || []).map((x: any) => [Number(x.listing_id), x]));
  const liste: Satan[] = [];
  for (const x of s) {
    const i = ilan.get(x.id);
    if (!i || i.state !== 'active' || String(i.shop_id) !== String(getEtsyShopId('shop1'))) continue;
    const baslik = String(i.title || ''), fiyat = i.price?.divisor ? i.price.amount / i.price.divisor : x.fiyat;
    const im = [...(i.images || [])].sort((a: any, b: any) => (a.rank || 0) - (b.rank || 0))[0];
    liste.push({ id: x.id, baslik: baslik.slice(0, 160), adet: x.adet, fiyat, resim: String(im?.url_570xN || ''), goruntulenme: Number(i.views) || 0, favori: Number(i.num_favorers) || 0, neden: haricNeden(baslik, Math.max(fiyat, x.fiyat)) });
    if (liste.length === 15) break;
  }
  const o = { tarih: new Date().toISOString(), liste };
  await satirYaz('satan_liste', 'done', o);
  return o;
}
export const ilkBes = (l: Satan[]) => l.filter((x) => !x.neden).slice(0, 5);
