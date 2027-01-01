import { supabaseAdmin } from './supabase';
import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from './etsy-auth';
import { readDriveFolder, downloadDriveFile } from './drive-reader';
import { oauthDosyaDegistir, oauthKlasorAc, oauthKlasorVarMi, oauthUploadFileToDrive } from './drive-oauth-writer';
import { satirOku, satirYaz, durumKap } from './uret';
import { kapakDolu, kapakYap, zeminTemiz } from './kapak';
import { kapakIcinSec } from './kapak-sec';

// =====================================================================
// KAPAK YENILE: eski ilanin kendi resimlerinden neon kapak yapar.
// Etsy'ye yalniz Kursat dugmeye basinca dokunur. Eski kapak once Drive'a
// yedeklenir, geri alinabilir. Baslik, etiket, fiyat ve diger resimler degismez.
//
// etsy_jobs: kpk_<listingId> (bekliyor, yapiliyor, hazir, yukleniyor, degisti, hata) | kapak_ayar
// =====================================================================

export const API = 'https://api.etsy.com/v3/application';
export const EN_COK = 10;
export const kpkMi = (x: any): x is string => typeof x === 'string' && /^kpk_\d{6,12}$/.test(x);

export async function kapaklariOku(): Promise<any[]> {
  const { data, error } = await supabaseAdmin().from('etsy_jobs').select('id, status, result, error, updated_at').like('id', 'kpk\\_%').order('updated_at', { ascending: false }).limit(60);
  if (error) throw new Error('Veritabani: ' + error.message);
  return data || [];
}

/** Yapistirilan yazidan ilan numaralarini toplar: Etsy linki, duzenleme linki, kendi sitemizin linki ya da yalniz numara. */
export function numaralar(metin: string): number[] {
  const o: number[] = [];
  for (const p of String(metin || '').split(/[\s,;]+/)) {
    const m = p.match(/etsy\.com\/.*?(?:listing|edit|copy)\/(\d{6,12})/) || p.match(/watercolorclipart\.org\/listing\/.*?-(\d{9,12})(?:$|[?#/])/) || p.match(/^(\d{9,12})$/);
    if (m && !o.includes(Number(m[1]))) o.push(Number(m[1]));
  }
  return o;
}

export async function ekle(metin: string): Promise<{ eklenen: number; atlanan: string[] }> {
  const l = numaralar(metin);
  if (!l.length) throw new Error('İlan linki bulamadım. Etsy’de ilanı aç, Paylaş → Linki kopyala de, buraya yapıştır.');
  if (l.length > EN_COK) throw new Error('Bir seferde en çok ' + EN_COK + ' ilan. Şimdi ' + l.length + ' tane var.');
  const atlanan: string[] = [];
  let eklenen = 0;
  for (const no of l) {
    const v = await satirOku('kpk_' + no);
    if (v && v.status !== 'hata') { atlanan.push(String(no)); continue; }
    await satirYaz('kpk_' + no, 'bekliyor', { listingId: no, ...(v?.result?.drive ? { drive: v.result.drive } : {}) });
    eklenen++;
  }
  return { eklenen, atlanan };
}

// ---------------------------------------------------------------- Etsy
export interface Ilan { dukkan: 'shop1' | 'shop2'; baslik: string; aciklama: string; etiketler: string[]; resimler: { id: number; url: string }[]; goruntulenme: number; favori: number }

export async function cevap(r: Response): Promise<any> {
  const t = await r.text();
  if (!r.ok) throw new Error('Etsy ' + r.status + ': ' + t.slice(0, 200));
  return t ? JSON.parse(t) : {};
}

export async function ilanOku(no: number): Promise<Ilan> {
  const adres = API + '/listings/' + no + '?includes=Images';
  let d: any = null;
  // Yayindaki ilan icin izin gerekmez. Bozuk izin calisan istegi de dusurdugu icin once izinsiz sorulur.
  const r = await fetch(adres, { headers: { 'x-api-key': getEtsyApiKeyHeader() }, cache: 'no-store' });
  if (r.ok) d = await r.json();
  else {
    let son = 'Etsy ' + r.status;
    for (const k of ['shop1', 'shop2']) {
      try {
        d = await withEtsyTokenRetry(k, async (t) => cevap(await fetch(adres, { headers: { 'x-api-key': getEtsyApiKeyHeader(), Authorization: 'Bearer ' + t }, cache: 'no-store' })));
        break;
      } catch (e: any) { son = String(e.message || e); }
    }
    if (!d) throw new Error('İlan okunamadı. ' + son.slice(0, 160));
  }
  const dukkan = String(d.shop_id) === String(getEtsyShopId('shop1')) ? 'shop1' : String(d.shop_id) === String(getEtsyShopId('shop2')) ? 'shop2' : null;
  if (!dukkan) throw new Error('Bu ilan senin dükkânlarında değil.');
  const im = d.images || d.Images || [];
  return {
    dukkan, baslik: String(d.title || ''), aciklama: String(d.description || ''), etiketler: (d.tags || []).map(String), goruntulenme: Number(d.views) || 0, favori: Number(d.num_favorers) || 0,
    resimler: [...im].sort((a: any, b: any) => (a.rank || 0) - (b.rank || 0)).map((i: any) => ({ id: Number(i.listing_image_id), url: String(i.url_fullxfull || '') })).filter((i) => i.url.startsWith('https://i.etsystatic.com/')),
  };
}

/** Kapakta yazacak sayi: yalniz ilanda gercekten yazan sayi, yoksa bos kalir. */
export function sayiBul(baslik: string, aciklama: string): string {
  const uygun = (n: string) => Number(n) >= 2 && !(Number(n) >= 2020 && Number(n) <= 2035);
  for (const m of Array.from(baslik.matchAll(/(?<![\d.,x×$])(\d{1,5})(\+)?(?![\d.,]|\s*(?:dpi|px|x|×|inch|in\b|%|cm|"))/gi))) if (uygun(m[1])) return m[1] + (m[2] || '');
  const a = aciklama.match(/(?<![\d.,x×])(\d{1,4})(\+)?\s+(?:[a-z-]+\s+){0,3}?(?:png|jpe?g|designs?|images?|illustrations?|cliparts?)\b/i);
  return a && uygun(a[1]) ? a[1] + (a[2] || '') : '';
}
export function turBul(baslik: string, aciklama: string): string {
  if (/\bpngs?\b/i.test(baslik)) return 'PNG';
  if (/\bjpe?gs?\b/i.test(baslik)) return 'JPG';
  if (/\d\+?\s+(?:[a-z-]+\s+){0,2}?pngs?\b/i.test(aciklama)) return 'PNG';
  if (/\bjpe?gs?\b/i.test(aciklama)) return 'JPG';
  return /\bpngs?\b/i.test(aciklama) ? 'PNG' : 'IMAGES';
}

async function kaynakIndir(k: string, kucuk = false): Promise<Buffer> {
  if (k.startsWith('drive:')) return downloadDriveFile(k.slice(6));
  if (!k.startsWith('https://i.etsystatic.com/')) throw new Error('resim adresi');
  const r = await fetch(kucuk ? k.replace('/il_fullxfull.', '/il_570xN.') : k, { cache: 'no-store', signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('resim ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}

// ---------------------------------------------------------------- Drive
async function klasor(): Promise<string> {
  const a = (await satirOku('kapak_ayar'))?.result || {};
  if (a.klasorId && (await oauthKlasorVarMi(a.klasorId))) return a.klasorId;
  const id = await oauthKlasorAc('SuzyFlowArt Cover Refresh');
  await satirYaz('kapak_ayar', 'done', { ...a, klasorId: id });
  return id;
}

// ---------------------------------------------------------------- kapagi yap
async function ciz(r: any): Promise<void> {
  const l = await Promise.all((r.secilen as string[]).map((k) => kaynakIndir(k)));
  const g = { resimler: l, satir1: r.satir1, satir2: r.satir2, adet: r.adet, format: r.tur, marka: r.dukkan === 'shop2' ? 'SuzyLineArtStudio' : 'SuzyFlowArt' };
  const b = r.dolu ? await kapakDolu(g) : await kapakYap(g);
  if (r.yeniDosya) await oauthDosyaDegistir(r.yeniDosya, b, 'image/jpeg');
  else r.yeniDosya = await oauthUploadFileToDrive(await klasor(), r.listingId + ' - new cover.jpg', b, 'image/jpeg');
  r.surum = Date.now();
}

/** Tek ilanin kapagini hazirlar. Etsy'de hicbir seyi degistirmez. */
export async function kapakHazirla(id: string): Promise<void> {
  if (!(await durumKap(id, 'bekliyor', 'yapiliyor'))) return;
  const r = (await satirOku(id)).result;
  try {
    const i = await ilanOku(r.listingId);
    if (i.dukkan === 'shop2' && /planner|bookmark|journal/i.test(i.baslik)) throw new Error('Bu bir ajanda ilanı. Kapağını Ajanda sayfası yapıyor.');
    if (!i.resimler.length) throw new Error('İlanda resim yok.');
    // Eski kapak her zaman once yedeklenir
    if (r.eskiId !== i.resimler[0].id || !r.eskiDosya) {
      r.eskiDosya = await oauthUploadFileToDrive(await klasor(), r.listingId + ' - old cover.jpg', await kaynakIndir(i.resimler[0].url), 'image/jpeg');
      r.eskiId = i.resimler[0].id;
    }
    Object.assign(r, { dukkan: i.dukkan, baslik: i.baslik.slice(0, 160), goruntulenme: i.goruntulenme, favori: i.favori });
    if (r.adet === undefined) r.adet = sayiBul(i.baslik, i.aciklama);
    if (r.tur === undefined) r.tur = turBul(i.baslik, i.aciklama);

    const tum: string[] = r.drive ? (await readDriveFolder(r.drive)).images.slice(0, 30).map((f) => 'drive:' + f.id) : i.resimler.map((x) => x.url);
    let aday = tum.filter((k) => !(r.kullanilan || []).includes(k));
    if (aday.length < 4) { aday = tum; r.kullanilan = []; }
    const inen = (await Promise.all(aday.map(async (k) => { try { const b = await kaynakIndir(k, true); return { k, b, temiz: await zeminTemiz(b) }; } catch (e) { return null; } }))).filter((x): x is { k: string; b: Buffer; temiz: boolean } => !!x);
    // Yeterince beyaz zeminli resim varsa karakterler kesilir; yoksa tam sayfa duzeni
    const temiz = inen.filter((x) => x.temiz);
    let liste = temiz.length >= 4 ? temiz : inen;
    r.dolu = temiz.length < 4;
    const EK = 'Some pictures may be an old cover with big text, a mockup (mug, shirt, frame, tablet, hand), a collage of many small pictures, or an info or gift page. NEVER pick those. Pick only single artworks of this set. If fewer than 5 are suitable, return fewer.';
    let s = await kapakIcinSec(liste.map((x) => x.b), i.baslik.slice(0, 140), EK);
    if (!r.dolu && (s.sira.length < 3 || s.uyari) && inen.length > temiz.length) {
      liste = inen; r.dolu = true;
      s = await kapakIcinSec(liste.map((x) => x.b), i.baslik.slice(0, 140), EK);
    }
    if (s.uyari) throw new Error(s.uyari);
    if (s.sira.length < 3) throw new Error('Bu ilanda kapağa uygun yeterli resim yok (yazılı ya da mockup olabilir). Aşağıya setin Drive linkini yapıştır, oradan yapayım.');
    r.secilen = s.sira.map((n) => liste[n].k);
    r.kullanilan = [...(r.kullanilan || []), ...r.secilen];
    if (!r.elle) { r.satir1 = s.satir1 || 'WATERCOLOR'; r.satir2 = s.satir2 || 'CLIPART'; }
    await ciz(r);
    await satirYaz(id, 'hazir', r);
  } catch (e: any) {
    await satirYaz(id, 'hata', r, String(e.message || e).slice(0, 300));
  }
}

/** Yaziyi, sayiyi degistirir (ayni resimler) ya da baska resimler sectirir. */
export async function kapakDuzelt(id: string, y: { satir1?: string; satir2?: string; adet?: string; tur?: string; baska?: boolean; drive?: string }): Promise<void> {
  const v = await satirOku(id);
  if (!v || !['hazir', 'hata'].includes(v.status)) throw new Error('Bu kapak şu an değiştirilemez');
  const r = v.result;
  if (y.satir1 !== undefined && y.satir1.trim()) {
    const ayni = y.satir1 === r.satir1 && (y.satir2 || '') === r.satir2;
    r.satir1 = y.satir1.trim().slice(0, 18); r.satir2 = String(y.satir2 || '').trim().slice(0, 18);
    if (!ayni) r.elle = true;
  }
  if (y.adet !== undefined && /^\d{0,5}\+?$/.test(y.adet)) r.adet = y.adet;
  if (['PNG', 'JPG', 'IMAGES'].includes(String(y.tur))) r.tur = y.tur;
  if (y.drive) {
    if (!/drive\.google\.com|^[\w-]{20,}$/.test(y.drive)) throw new Error('Bu bir Drive linki değil');
    r.drive = y.drive; r.kullanilan = [];
  }
  if (!(await durumKap(id, v.status, 'yapiliyor'))) throw new Error('Bu kapak şu an işleniyor');
  if (y.baska || y.drive || !r.secilen) {
    await satirYaz(id, 'bekliyor', r);
    return kapakHazirla(id);
  }
  try { await ciz(r); await satirYaz(id, 'hazir', r); }
  catch (e: any) { await satirYaz(id, v.status, v.result, String(e.message || e).slice(0, 300)); throw e; }
}

// ---------------------------------------------------------------- Etsy'de degistir / geri al
export async function birinciYap(r: any, ek: (f: FormData) => void): Promise<number> {
  return withEtsyTokenRetry(r.dukkan, async (t) => {
    const f = new FormData();
    ek(f);
    f.append('rank', '1');
    f.append('overwrite', 'true');
    const d = await cevap(await fetch(API + '/shops/' + getEtsyShopId(r.dukkan) + '/listings/' + r.listingId + '/images', { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'x-api-key': getEtsyApiKeyHeader() }, body: f }));
    return Number(d.listing_image_id) || 0;
  });
}
export const dosyaEkle = (b: Buffer, alt: string) => (f: FormData) => { f.append('image', new Blob([new Uint8Array(b)], { type: 'image/jpeg' }), 'cover.jpg'); f.append('alt_text', alt); };
const altYazi = (r: any) => (r.baslik.split(/[|:–]/)[0].trim() + ', clipart set preview').slice(0, 250);

export async function kapakKoy(id: string): Promise<void> {
  if (!(await durumKap(id, 'hazir', 'yukleniyor'))) throw new Error('Bu kapak hazır değil ya da şu an yükleniyor');
  const r = (await satirOku(id)).result;
  try {
    const i = await ilanOku(r.listingId);
    if (i.resimler[0]?.id !== r.eskiId) throw new Error('İlanın ilk resmi bu arada değişmiş. “Başka resimler”e bas, yeni haliyle hazırlayayım.');
    r.yeniId = await birinciYap(r, dosyaEkle(await downloadDriveFile(r.yeniDosya, true), altYazi(r)));
    r.degisti = Date.now(); r.onceki = i.goruntulenme; r.oncekiFavori = i.favori; r.resimSayisi = i.resimler.length;
    await satirYaz(id, 'degisti', r);
  } catch (e: any) {
    // Cevap kaybolmus olabilir: resim gercekten degistiyse geri alma dugmesi kaybolmasin
    const son = await ilanOku(r.listingId).catch(() => null);
    const ilk = son?.resimler[0]?.id;
    if (ilk && ilk !== r.eskiId && !String(e.message).includes('bu arada')) {
      await satirYaz(id, 'degisti', { ...r, yeniId: ilk, degisti: r.degisti || Date.now(), onceki: son!.goruntulenme, oncekiFavori: son!.favori });
      return;
    }
    await satirYaz(id, 'hazir', r, String(e.message || e).slice(0, 300));
    throw e;
  }
}

export async function kapakGeriAl(id: string): Promise<void> {
  if (!(await durumKap(id, 'degisti', 'yukleniyor'))) throw new Error('Geri alınacak kapak yok');
  const r = (await satirOku(id)).result;
  try {
    const i = await ilanOku(r.listingId);
    if (r.yeniId && i.resimler[0]?.id !== r.yeniId) throw new Error('İlanın ilk resmini sonradan sen değiştirmişsin, dokunmadım.');
    try {
      // Etsy silinen resmi numarasiyla geri verebiliyor; olmazsa Drive'daki yedek yuklenir
      r.eskiId = (await birinciYap(r, (f) => f.append('listing_image_id', String(r.eskiId)))) || r.eskiId;
    } catch (e) {
      r.eskiId = await birinciYap(r, dosyaEkle(await downloadDriveFile(r.eskiDosya, true), r.baslik.slice(0, 250)));
    }
    delete r.degisti; delete r.yeniId;
    await satirYaz(id, 'hazir', r);
  } catch (e: any) {
    await satirYaz(id, 'degisti', r, String(e.message || e).slice(0, 300));
    throw e;
  }
}

export async function listedenCikar(id: string): Promise<void> {
  const { error } = await supabaseAdmin().from('etsy_jobs').delete().eq('id', id).in('status', ['bekliyor', 'hazir', 'hata']);
  if (error) throw new Error('Veritabani: ' + error.message);
}

/** 5 dakikadan uzun suren is yarida kalmistir. */
export async function takilanlariAc(l: any[]): Promise<void> {
  for (const x of l) {
    if (Date.now() - new Date(x.updated_at).getTime() < 300000) continue;
    if (x.status === 'yapiliyor' && (await durumKap(x.id, 'yapiliyor', 'hata'))) { x.status = 'hata'; x.error = 'Yarıda kaldı, tekrar dene'; }
    if (x.status === 'yukleniyor') {
      // Etsy'de ne oldugu bilinmez: gercek ilk resme bakilir
      const i = await ilanOku(x.result.listingId).catch(() => null);
      if (!i) continue;
      const ilk = i.resimler[0]?.id;
      const d = ilk && ilk !== x.result.eskiId ? 'degisti' : 'hazir';
      if (d === 'degisti' && !x.result.degisti) x.result = { ...x.result, yeniId: ilk, degisti: Date.now(), onceki: i.goruntulenme, oncekiFavori: i.favori };
      if (d === 'hazir') { x.result = { ...x.result }; delete x.result.degisti; delete x.result.yeniId; }
      await satirYaz(x.id, d, x.result);
      x.status = d;
    }
  }
}

/** Degisen ilanlarin simdiki goruntulenmesi. Okunamazsa sayfa yine acilir. */
export async function simdikiler(l: any[]): Promise<Record<string, { g: number; f: number }>> {
  const no = l.filter((x) => x.status === 'degisti').map((x) => x.result.listingId);
  if (!no.length) return {};
  try {
    const d = await cevap(await fetch(API + '/listings/batch?listing_ids=' + no.join(','), { headers: { 'x-api-key': getEtsyApiKeyHeader() }, cache: 'no-store', signal: AbortSignal.timeout(8000) }));
    return Object.fromEntries((d.results || []).map((x: any) => [String(x.listing_id), { g: Number(x.views) || 0, f: Number(x.num_favorers) || 0 }]));
  } catch (e) { return {}; }
}
