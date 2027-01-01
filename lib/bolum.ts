import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from './etsy-auth';
import { BOLUMLER, bolumSec, EMEKLI } from './bolum-kural';
import { claudeJson } from './claude-json';
import { etsy } from './etsy';
import { API } from './kapak-yenile';
import { durumKap, satirOku, satirYaz } from './uret-satir';

// =====================================================================
// DUKKAN BOLUMLERI (SuzyFlowArt): butun yayindaki ilanlari 20 aranabilir bolume dagitir.
// 1) denetle: okur, plan yapar, gosterir. Etsy'ye dokunmaz.
// 2) uygula: yalniz Kursat dugmeye basinca bolum adlarini degistirir, eksikleri acar, ilanlari tasir.
// 3) geri: eski adlara ve eski yerlere doner.
// Ilanin basligi, etiketi, fiyati, kategorisi ve resmi DEGISMEZ; yalniz bolumu degisir.
//
// Satirlar: blm_plan (plan, yalniz bastan yazilir) | blm_is (durum ve ilerleme)
// blm_is: okunuyor, hazir, uygulaniyor, durdu, bitti, geri, hata
// =====================================================================

const SITE = process.env.URET_SITE_URL || 'https://www.watercolorclipart.org';
const PLAN = 'blm_plan', IS = 'blm_is', DUK = 'shop1', SINIR = 20;
type Ilan = [no: number, baslik: string, eski: number, yeni: string, emin: 0 | 1];
interface Yer { id: string; no: number; eskiAd: string; acildi?: boolean }
export interface Plan { zaman: number; yerler: Yer[]; eskiler: { no: number; ad: string; adet: number }[]; ilanlar: Ilan[]; para: number }

const bas = (t: string) => ({ Authorization: 'Bearer ' + t, 'x-api-key': getEtsyApiKeyHeader() });
const kok = () => API + '/shops/' + getEtsyShopId(DUK);
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Etsy istegi. Cok hizli gidince ("429") bekleyip yeniden dener; gunluk sinir dolduysa durur. */
async function istek(yol: string, method: string, alan?: Record<string, string>): Promise<any> {
  for (let d = 0; ; d++) {
    const c = await withEtsyTokenRetry(DUK, async (t) => {
      const r = await fetch(kok() + yol, { method, headers: { ...bas(t), ...(alan ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, ...(alan ? { body: new URLSearchParams(alan).toString() } : {}), cache: 'no-store', signal: AbortSignal.timeout(25000) });
      const m = await r.text();
      if (r.status === 401) throw new Error('Etsy 401: ' + m.slice(0, 120));
      return { kod: r.status, m, gun: r.headers.get('x-remaining-today') };
    });
    if (c.kod < 300) return c.m ? JSON.parse(c.m) : {};
    if (c.kod === 429 && c.gun === '0') throw new Error('GUNLUK: Etsy’nin günlük istek sınırı doldu');
    if ((c.kod === 429 || c.kod >= 500) && d < 4) { await bekle(1500 * (d + 1)); continue; }
    throw new Error('Etsy ' + c.kod + ': ' + c.m.slice(0, 160));
  }
}
async function bolumleriOku(): Promise<{ no: number; ad: string; adet: number }[]> {
  const r = await fetch(kok() + '/sections', { headers: { 'x-api-key': getEtsyApiKeyHeader() }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('Bölümler okunamadı (' + r.status + ')');
  return ((await r.json()).results || []).map((x: any) => ({ no: Number(x.shop_section_id), ad: String(x.title || '').replace(/&amp;/g, '&').replace(/&#39;/g, "'"), adet: Number(x.active_listing_count) || 0 }));
}

// ---------------------------------------------------------------- plan
/** Var olan bolumleri yeni adlara esler: once adi benzeyen, sonra icindekilerin cogu ayni konuda olan. */
export function esle(eskiler: { no: number; ad: string }[], ilanlar: Ilan[]): Yer[] {
  const bos = new Set(eskiler.map((x) => x.no)), yer = new Map<string, Yer>();
  const koy = (id: string, e: { no: number; ad: string }) => { yer.set(id, { id, no: e.no, eskiAd: e.ad }); bos.delete(e.no); };
  for (const b of BOLUMLER) { const e = eskiler.find((x) => bos.has(x.no) && x.ad === b.ad); if (e) koy(b.id, e); }
  for (const b of BOLUMLER) if (!yer.has(b.id)) { const e = eskiler.find((x) => bos.has(x.no) && b.eski?.test(x.ad.trim())); if (e) koy(b.id, e); }
  const say = new Map<string, number>();
  for (const [, , e, y] of ilanlar) say.set(e + '|' + y, (say.get(e + '|' + y) || 0) + 1);
  for (;;) {
    let en: [number, string, { no: number; ad: string }] | null = null;
    for (const e of eskiler) if (bos.has(e.no)) for (const b of BOLUMLER) if (!yer.has(b.id)) { const n = say.get(e.no + '|' + b.id) || 0; if (!en || n > en[0]) en = [n, b.id, e]; }
    if (!en) break;
    koy(en[1], en[2]);
  }
  return BOLUMLER.map((b) => yer.get(b.id) || { id: b.id, no: 0, eskiAd: '' });
}

/** Basligi konusunu soylemeyen az sayida ilan icin ucuz modele tek soru (bir sentten az). */
async function sor(l: { i: number; t: string; e: string[] }[]): Promise<Map<number, string>> {
  const o = new Map<number, string>(), secenek = BOLUMLER.filter((b) => b.id !== 'portre'), id = new Set(secenek.map((b) => b.id));
  for (let k = 0; k < l.length; k += 80) {
    const p = l.slice(k, k + 80);
    try {
      const j = await claudeJson('Sort Etsy clipart listings into shop sections. Sections (key: name):\n' + secenek.map((b) => b.id + ': ' + b.ad).join('\n') +
        '\nPick the section where a buyer would look for the main subject. Holidays win over subjects. Old papers, vintage objects, textures and abstract patterns go to defter.\n\nListings:\n' + p.map((x, n) => n + 1 + '. ' + x.t.slice(0, 120) + (x.e.length ? ' [' + x.e.slice(0, 5).join(', ') + ']' : '')).join('\n') +
        '\n\nJSON only: {"s":["key for 1","key for 2",...]}', { maxTokens: 1500, anahtar: 's', is: 'Bölüm seçimi', dogru: (x) => Array.isArray(x.s) && x.s.length === p.length });
      (j.s || []).forEach((x: any, n: number) => { if (p[n] && id.has(String(x))) o.set(p[n].i, String(x)); });
    } catch (e) { console.error('[bolum] soru', e); }
  }
  return o;
}

export async function planYap(): Promise<void> {
  try {
    const eskiPlan: Plan | undefined = (await satirOku(PLAN))?.result, elle = (await satirOku('blm_elle'))?.result || {};
    const eskiler = await bolumleriOku(), l = await etsy.getAllActiveListingsLight();
    if (l.length < 20) throw new Error('Etsy yalnız ' + l.length + ' ilan verdi, biraz sonra yeniden dene');
    // Yeni duzen kurulduktan sonra: yeri belli olan ilana dokunulmaz (elle tasidiysan oyle kalir), yalniz bolumsuzler yerlesir
    const adNo = new Map(eskiler.map((x) => [x.no, BOLUMLER.find((b) => b.ad === x.ad)?.id]));
    const kurulu = BOLUMLER.filter((b) => eskiler.some((x) => x.ad === b.ad)).length >= 15;
    const gor = new Set<number>(), ilanlar: Ilan[] = [], sorulacak: { i: number; t: string; e: string[] }[] = [];
    for (const x of l) {
      if (gor.has(x.listing_id)) continue;
      gor.add(x.listing_id);
      const t = String(x.title || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'"), eski = Number(x.shop_section_id) || 0;
      if (kurulu && adNo.get(eski)) { ilanlar.push([x.listing_id, t.slice(0, 130), eski, adNo.get(eski)!, 1]); continue; }
      const s = BOLUMLER.some((b) => b.id === elle[x.listing_id]) ? { id: elle[x.listing_id], emin: true } : bolumSec(t, x.tags || []);
      if (!s.emin) sorulacak.push({ i: ilanlar.length, t, e: x.tags || [] });
      ilanlar.push([x.listing_id, t.slice(0, 130), eski, s.id, s.emin ? 1 : 0]);
    }
    const c = sorulacak.length ? await sor(sorulacak) : new Map<number, string>();
    c.forEach((id, i) => { ilanlar[i][3] = id; });
    const yerler = esle(eskiler, ilanlar);
    if (eskiler.length + yerler.filter((y) => !y.no).length > SINIR) throw new Error('Etsy en çok 20 bölüme izin veriyor. Şu an ' + eskiler.length + ' bölüm var, birkaçını birleştirmek gerekiyor.');
    // Hic ipucu yoksa oldugu yerde kalir
    for (const x of ilanlar) if (!x[3]) x[3] = yerler.find((y) => y.no && y.no === x[2])?.id || 'defter';
    const plan: Plan = { zaman: Date.now(), yerler, eskiler, ilanlar, para: sorulacak.length };
    // Ilk duzen yedekte kalir: sonraki denetlemeler onu ezmez
    if (eskiPlan && kurulu && !(await satirOku('blm_ilk'))) await satirYaz('blm_ilk', 'done', eskiPlan);
    await satirYaz(PLAN, 'done', plan);
    await satirYaz(IS, 'hazir', { toplam: ilanlar.filter((x) => tasinir(plan, x)).length, n: 0 });
  } catch (e: any) { await satirYaz(IS, 'hata', {}, String(e.message || e).slice(0, 300)); }
}
const yerNo = (p: Plan, id: string) => p.yerler.find((y) => y.id === id)?.no || 0;
const tasinir = (p: Plan, x: Ilan) => { const n = yerNo(p, x[3]); return !n || n !== x[2]; };

// ---------------------------------------------------------------- durum
/** hafif: is surerken yalniz ilerleme okunur, koca plan her seferinde indirilmez. */
export async function bolumDurum(hafif = false): Promise<any> {
  const i = await satirOku(IS);
  if (!i) return { durum: 'yok' };
  const yas = Date.now() - new Date(i.updated_at).getTime();
  if (i.status === 'okunuyor' && yas > 320000 && (await durumKap(IS, 'okunuyor', 'hata'))) { i.status = 'hata'; i.error = 'Yarıda kaldı, yeniden bas'; }
  // Sunucu kesildiyse: devam dugmesi ciksin
  if (['uygulaniyor', 'geri'].includes(i.status) && yas > 120000) i.durmus = true;
  const o: any = { durum: i.status, hata: i.error || '', ...(i.result || {}), durmus: !!i.durmus };
  if (hafif || ['okunuyor', 'hata'].includes(i.status)) return o;
  const p: Plan | undefined = (await satirOku(PLAN))?.result;
  if (!p) return { durum: 'yok' };
  return {
    ...o, zaman: p.zaman, ilan: p.ilanlar.length, sorulan: p.para, eskiler: p.eskiler, bolumsuz: p.ilanlar.filter((x) => !x[2]).length,
    bolumler: p.yerler.map((y) => { const b = [...BOLUMLER, ...EMEKLI].find((q) => q.id === y.id)!, l = p.ilanlar.filter((x) => x[3] === y.id); return { id: b.id, ad: b.ad, tr: b.tr, eskiAd: y.eskiAd, yeni: !y.no || !!y.acildi, adet: l.length, gelen: l.filter((x) => tasinir(p, x)).length }; }),
  };
}
export async function bolumIci(id: string): Promise<{ no: number; t: string; emin: boolean }[]> {
  const p: Plan | undefined = (await satirOku(PLAN))?.result;
  return (p?.ilanlar || []).filter((x) => x[3] === id).sort((a, b) => a[4] - b[4]).map((x) => ({ no: x[0], t: x[1], emin: !!x[4] }));
}
export async function degistir(no: number, id: string): Promise<void> {
  if (!BOLUMLER.some((b) => b.id === id)) throw new Error('Bölüm yok');
  const i = await satirOku(IS);
  if (i?.status !== 'hazir') throw new Error('Şu an değiştirilemez');
  const p: Plan = (await satirOku(PLAN)).result, x = p.ilanlar.find((q) => q[0] === no);
  if (!x) throw new Error('İlan listede yok');
  x[3] = id; x[4] = 1;
  await satirYaz(PLAN, 'done', p);
  await satirYaz('blm_elle', 'done', { ...((await satirOku('blm_elle'))?.result || {}), [no]: id });
  await satirYaz(IS, 'hazir', { ...i.result, toplam: p.ilanlar.filter((q) => tasinir(p, q)).length });
}

// ---------------------------------------------------------------- Etsy
export async function planBaslat(): Promise<boolean> {
  const i = await satirOku(IS);
  if (i && ['okunuyor', 'uygulaniyor', 'geri', 'durdu'].includes(i.status)) return false;
  if (!i) await satirYaz(IS, 'okunuyor', {}); else if (!(await durumKap(IS, i.status, 'okunuyor'))) return false;
  return true;
}
/** Uygulamayi ya da geri almayi baslatir; yarida kalani surdurur. */
export async function baslat(yon: 'ileri' | 'geri'): Promise<void> {
  const i = await satirOku(IS);
  if (!i) throw new Error('Önce denetle');
  const r = i.result || {}, hedef = yon === 'ileri' ? 'uygulaniyor' : 'geri';
  const vazgec = yon === 'geri' && i.status === 'durdu' && r.yon !== 'geri';
  const surer = (i.status === 'durdu' && !vazgec) || (['uygulaniyor', 'geri'].includes(i.status) && Date.now() - new Date(i.updated_at).getTime() > 120000);
  if (surer) { if (!(await durumKap(IS, i.status, r.yon === 'geri' ? 'geri' : 'uygulaniyor'))) throw new Error('Şu an çalışıyor'); return; }
  if (!vazgec && (yon === 'ileri' ? i.status !== 'hazir' : i.status !== 'bitti')) throw new Error(yon === 'ileri' ? 'Önce denetle' : 'Geri alınacak bir şey yok');
  if (!(await durumKap(IS, i.status, hedef))) throw new Error('Şu an çalışıyor');
  await satirYaz(IS, hedef, { yon, n: 0, toplam: 0, atlanan: [] });
}

async function adlariKur(p: Plan): Promise<void> {
  for (const y of p.yerler) {
    const b = BOLUMLER.find((q) => q.id === y.id)!;
    if (!y.no) { y.no = Number((await istek('/sections', 'POST', { title: b.ad })).shop_section_id); y.acildi = true; if (!y.no) throw new Error('Etsy bölüm açmadı: ' + b.ad); await satirYaz(PLAN, 'done', p); }
    else if (!y.acildi && y.eskiAd !== b.ad) await istek('/sections/' + y.no, 'PUT', { title: b.ad });
  }
}

/** Sure dolana kadar tasir. true: daha is var. */
export async function ilerle(sureMs: number): Promise<boolean> {
  const bit = Date.now() + sureMs, i = await satirOku(IS);
  if (!i || !['uygulaniyor', 'geri'].includes(i.status)) return false;
  const r = i.result, geri = i.status === 'geri', p: Plan = (await satirOku(PLAN)).result;
  r.atlanan ||= [];
  const yaz = (s: string, h: string | null = null) => satirYaz(IS, s, r, h);
  try {
    if (!r.ad) {
      r.adim = geri ? 'Eski adlar konuyor' : 'Bölüm adları konuyor'; await yaz(i.status);
      if (geri) { for (const y of p.yerler) if (!y.acildi && y.eskiAd) await istek('/sections/' + y.no, 'PUT', { title: y.eskiAd }); } else await adlariKur(p);
      r.ad = true;
    }
    // Ayni sira, ayni liste: n kaldigi yerdir
    const l = p.ilanlar.filter((x) => x[2] !== yerNo(p, x[3]) && (!geri || x[2]));
    r.toplam = l.length; r.adim = geri ? 'İlanlar eski yerine dönüyor' : 'İlanlar yerleşiyor'; r.n ||= 0;
    await yaz(i.status);
    let ust = 0;
    while (r.n < l.length && Date.now() < bit) {
      const grup = l.slice(r.n, r.n + 4), t0 = Date.now();
      const c = await Promise.all(grup.map(async (x) => { try { await istek('/listings/' + x[0], 'PATCH', { shop_section_id: String(geri ? x[2] : yerNo(p, x[3])) }); return ''; } catch (e: any) { return String(e.message || e); } }));
      const dur = c.find((x) => /^GUNLUK|Etsy 403|not connected|refresh token/i.test(x));
      if (dur) throw new Error(dur);
      c.forEach((x, k) => { if (x) { ust++; r.atlanan.push([grup[k][0], x.slice(0, 80)]); } else ust = 0; });
      // Art arda cok hata: bir sey bozuk, dur
      if (ust >= 12) { r.atlanan = r.atlanan.slice(0, -ust); throw new Error(c.find(Boolean) || 'Etsy cevap vermiyor'); }
      r.n += grup.length;
      if (r.n % 20 < 4) { const s = await satirOku(IS); if (s?.status !== i.status) return false; await yaz(i.status); }
      // Etsy saniyede en cok 5 istek ister
      await bekle(Math.max(0, 1000 - (Date.now() - t0)));
    }
    if (r.n < l.length) { await yaz(i.status); return true; }
    if (geri) for (const y of p.yerler) if (y.acildi) { try { await istek('/sections/' + y.no, 'DELETE'); } catch (e) { /* bos bolum dukkanda gorunmez */ } }
    delete r.adim;
    await yaz(geri ? 'geri_alindi' : 'bitti');
    return false;
  } catch (e: any) {
    const m = String(e.message || e);
    await yaz('durdu', m.startsWith('GUNLUK') ? 'Etsy’nin günlük sınırı doldu. Yarın “Devam et”e bas, kaldığı yerden sürer.' : /403/.test(m) ? 'Etsy izin vermedi. Etsy bağlantısını panelden yenile, sonra “Devam et”e bas.' : m.slice(0, 250));
    return false;
  }
}
/** Sayfa kapali olsa da is surer. */
export async function zincir(adim: number): Promise<void> {
  const gizli = process.env.CRON_SECRET;
  if (!gizli) return;
  try { await fetch(SITE + '/api/bolum/sira?z=' + adim, { headers: { authorization: 'Bearer ' + gizli }, cache: 'no-store', signal: AbortSignal.timeout(5000) }); } catch (e) { /* cevap beklenmez */ }
}

/** Yeni taslak dogru bolumde acilir. Yeni duzen daha kurulmadiysa bolumsuz kalir. */
export async function taslakBolumu(baslik: string, etiketler: string[]): Promise<number | undefined> {
  try {
    const s = bolumSec(baslik, etiketler), ad = BOLUMLER.find((b) => b.id === s.id)?.ad;
    return ad ? (await bolumleriOku()).find((x) => x.ad === ad)?.no : undefined;
  } catch (e) { console.error('[bolum] taslak', e); return undefined; }
}
