import { supabaseAdmin } from './supabase';
import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from './etsy-auth';
import { durumKap, satirOku, satirYaz } from './uret-satir';
import { downloadDriveFile, extractFolderId, readDriveFolder } from './drive-reader';
import { type DriveKlasor, serviceIcerik } from './drive-writer';
import { oauthCreateOrGetSubfolder, oauthDeleteFile, oauthKlasorAc, oauthKlasorVarMi, oauthUploadFileToDrive } from './drive-oauth-writer';
import { klasorleriOku } from './uret-hedef';
import { API, cevap, ilanOku, kapakDuzelt, kapakGeriAl, kapakHazirla, kapakKoy, numaralar, sayiBul, turBul } from './kapak-yenile';
import { ilkBes, satanlar } from './satanlar';
import { setVideoHazirla, setVideoIste } from './set-video';
import { hareketYazi } from './hareket';
import { type Aday, EN_AZ, hareketBiten, hareketIlerle, hareketSay, hareketSil, hareketVideoda } from './hareket-is';

// =====================================================================
// ESKI ILANI HAREKETLI YAP: ilanin Drive klasorunden 10 hareketli, yeni video ve
// sonuna hareketli eklenmis baslik/etiket/aciklama hazirlar. Etsy'ye yalniz Kursat
// dugmeye basinca dokunur; eski yazi ve eski video saklanir, geri alinabilir.
// Fiyat, resimler, kapak ve kategori degismez.
//
// etsy_jobs: hrk_<listingId> (bekliyor, yapiliyor, hazir, yukleniyor, degisti, hata) | hareket_ayar
// =====================================================================

const SITE = process.env.URET_SITE_URL || 'https://www.watercolorclipart.org';
export const EN_COK = 10;
export const hrkMi = (x: any): x is string => typeof x === 'string' && /^hrk_\d{6,12}$/.test(x);

export async function ilanlariOku(): Promise<any[]> {
  const { data, error } = await supabaseAdmin().from('etsy_jobs').select('id, status, result, error, updated_at').like('id', 'hrk\\_%').order('updated_at', { ascending: false }).limit(60);
  if (error) throw new Error('Veritabani: ' + error.message);
  return data || [];
}

export async function ilanEkle(metin: string, kapakli: boolean = false): Promise<{ eklenen: number; atlanan: number }> {
  const l = numaralar(metin);
  if (!l.length) throw new Error('İlan linki bulamadım. Etsy’de ilanı aç, Paylaş → Linki kopyala de, buraya yapıştır.');
  if (l.length > EN_COK) throw new Error('Bir seferde en çok ' + EN_COK + ' ilan. Şimdi ' + l.length + ' tane var.');
  let eklenen = 0, atlanan = 0;
  for (const no of l) {
    const v = await satirOku('hrk_' + no);
    if (v && v.status !== 'hata') { atlanan++; continue; }
    await satirYaz('hrk_' + no, 'bekliyor', { ...(v?.result || {}), listingId: no, tur: 0, kapakli });
    eklenen++;
  }
  return { eklenen, atlanan };
}

// ---------------------------------------------------------------- Drive klasoru
const duz = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Aciklamadaki klasor numarasi ("1155" gibi) ya da klasor adindaki baslikla Drive klasorunu bulur. */
export function klasorSec(klasorler: DriveKlasor[], baslik: string, aciklama: string): string | null {
  const no = aciklama.match(/search\s+(?:for\s+)?["“”']?(\d{2,5})["“”']?\s+in\s+your\s+Google\s+Drive/i)?.[1];
  const ayni = (l: DriveKlasor[]) => {
    if (l.length < 2) return l[0]?.id || null;
    // Ayni numarada birden cok klasor varsa adi basliga benzeyen alinir, belirsizse sorulur
    const k = new Set(duz(baslik).split(' ').filter((x) => x.length > 3));
    const p = l.map((x) => ({ id: x.id, n: duz(x.name).split(' ').filter((w) => k.has(w)).length })).sort((a, b) => b.n - a.n);
    return p[0].n > p[1].n ? p[0].id : null;
  };
  if (no) {
    const s = ayni(klasorler.filter((k) => new RegExp('^\\s*' + no + '(?!\\d)').test(k.name)));
    if (s) return s;
  }
  const b = duz(baslik);
  return b.length < 15 ? null : ayni(klasorler.filter((k) => { const a = duz(k.name).replace(/^\d+ /, ''), c = b.replace(/^\d+ /, ''); return a.length >= 15 && (a === c || a === b); }));
}

/** Klasordeki satilan resimler: beyaz zeminli JPG'ler ve varsa saydam PNG'ler. */
async function klasorResimleri(klasorId: string): Promise<{ jpg: string[]; png: string[] }> {
  const resim = (l: { id: string; name: string; mimeType: string }[], t: RegExp) => l.filter((f) => t.test(f.mimeType) && !/cover|mockup|preview|thumb|kapak/i.test(f.name)).map((f) => f.id);
  let ic: Awaited<ReturnType<typeof serviceIcerik>> = [];
  try { ic = await serviceIcerik(klasorId); } catch (e) { console.error('[hareket] klasor', e); }
  // Servis hesabiyla paylasilmamis klasor: herkese acik sayfasindan okunur
  if (!ic.length) ic = (await readDriveFolder('https://drive.google.com/drive/folders/' + klasorId)).images;
  const alt = ic.find((f) => f.mimeType.endsWith('.folder') && /^\s*pngs?\s*$/i.test(f.name));
  return { jpg: resim(ic, /jpe?g/), png: alt ? resim(await serviceIcerik(alt.id), /png/) : resim(ic, /png/) };
}

async function videoKlasoru(): Promise<string> {
  const a = (await satirOku('hareket_ayar'))?.result || {};
  if (a.klasorId && (await oauthKlasorVarMi(a.klasorId))) return a.klasorId;
  const id = await oauthKlasorAc('SuzyFlowArt Listing Videos');
  await satirYaz('hareket_ayar', 'done', { ...a, klasorId: id });
  return id;
}

// ---------------------------------------------------------------- hazirla
/** Videonun basligi: ilanin ilk bolumunden, sayi ve tur kelimeleri olmadan. */
export function videoAdi(baslik: string): [string, string] {
  const k = baslik.split(/[|:–—,]| - /)[0].replace(/[^A-Za-z' ]/g, ' ').split(/\s+/).filter((x) => x && !/^(watercolou?r|cliparts?|clip|art|png|jpe?g|svg|set|bundle|digital|designs?|images?|files?|commercial|use|of|and|the|with|in|for)$/i.test(x));
  let a = '';
  while (k.length && (a + ' ' + k[0]).trim().length <= 18) a = (a + ' ' + k.shift()).trim();
  const kalan = k.join(' ');
  return [a || 'CLIPART', kalan && kalan.length <= 18 ? kalan : a ? 'CLIPART' : 'SET'];
}

const kpk = (r: any) => 'kpk_' + r.listingId;
/** Ana resmi hazirlar. Olmazsa hareketliler yine kullanilir, nedeni kartta yazar. */
async function kapakYap_(r: any): Promise<void> {
  const k = await satirOku(kpk(r));
  if (k && ['hazir', 'degisti'].includes(k.status)) return;
  await satirYaz(kpk(r), 'bekliyor', { ...(k?.result || {}), listingId: r.listingId });
  await kapakHazirla(kpk(r));
  // Ilan resimleri kapaga uygun degilse Drive klasorunden denenir
  if ((await satirOku(kpk(r)))?.status === 'hata' && r.klasor) await kapakDuzelt(kpk(r), { drive: 'https://drive.google.com/drive/folders/' + r.klasor }).catch(() => {});
}

/** Bir ilani bir adim ilerletir. true: is bitmedi, yeniden cagir. */
export async function ilanIlerle(id: string): Promise<boolean> {
  if (!(await durumKap(id, 'bekliyor', 'yapiliyor'))) return false;
  const bas = Date.now(), SURE = 270000;
  const r = (await satirOku(id)).result, isNo = String(r.listingId);
  const kaydet = () => satirYaz(id, 'yapiliyor', r);
  try {
    r.tur = (r.tur || 0) + 1;
    if (r.tur > 8) throw new Error('Çok uzun sürdü, tekrar dene');
    const i = await ilanOku(r.listingId);
    if (i.dukkan === 'shop2' && /planner|bookmark|journal/i.test(i.baslik)) throw new Error('Bu bir ajanda ilanı, içinde hareketli olacak karakter yok.');
    if (/animated/i.test(i.baslik) && !r.hareket) throw new Error('Bu ilanın başlığında zaten hareketli yazıyor.');
    Object.assign(r, { dukkan: i.dukkan, baslik: i.baslik.slice(0, 160), goruntulenme: i.goruntulenme, favori: i.favori, kapak: i.resimler[0]?.url.replace('/il_fullxfull.', '/il_570xN.') || '' });
    if (!r.klasor) {
      const kl = r.drive ? extractFolderId(r.drive) : klasorSec(await klasorleriOku(), i.baslik, i.aciklama);
      if (!kl) throw new Error('Bu ilanın Drive klasörünü bulamadım. Setin Drive linkini aşağıya yapıştır, oradan yapayım.');
      r.klasor = kl;
    }
    await kaydet();

    const k = await klasorResimleri(r.klasor);
    if (Math.max(k.jpg.length, k.png.length) < 3) throw new Error('Drive klasöründe yeterli resim yok. Doğru setin linkini aşağıya yapıştır.');
    if (!r.hareket) r.hareket = { klasorId: await oauthCreateOrGetSubfolder(r.klasor, 'Animated'), secili: [], kontrol: 0, tamam: false, adet: 0 };
    const adaylar = async (): Promise<Aday[]> => {
      // Kaynak ve bakilan AYNI dosya: iki klasorun sirasi farkli olabilir
      const l = k.png.length >= EN_AZ ? k.png : k.jpg, adim = Math.max(1, l.length / 14);
      return Array.from({ length: Math.min(14, l.length) }, (_, n) => Math.floor(n * adim)).map((n) => ({ no: n + 1, kaynak: l[n], bak: l[n] }));
    };
    const { hata } = await hareketIlerle(isNo, r.hareket, adaylar, kaydet, SURE - 15000 - (Date.now() - bas));
    if (!r.hareket.tamam) {
      r.durum = (await hareketSay(isNo)) + '/10 hareketli hazır';
      if (hata && r.tur >= 4) throw new Error(hata);
      await satirYaz(id, 'bekliyor', r);
      return true;
    }
    const l = await hareketBiten(isNo);
    if (!r.hareket.adet || l.length < EN_AZ) throw new Error(r.hareket.not ? 'Bu sette yüzü net görünen yeterli resim yok, hareketli olmaz.' : 'Yeterli hareketli çıkmadı');
    r.adet = l.length;

    // Video ayri adimda: sure yetmezse sonraki cagriya kalir
    if (!r.video) {
      const kalan = SURE - (Date.now() - bas);
      if (kalan < 110000) { r.durum = 'Video hazırlanıyor'; await satirYaz(id, 'bekliyor', r); return true; }
      const tum = k.jpg.length >= 3 ? k.jpg : k.png, [a, b] = videoAdi(i.baslik);
      const sayi = Number(sayiBul(i.baslik, i.aciklama).replace('+', '')) || tum.length;
      const girdi = await setVideoHazirla(Math.min(16, tum.length), (n) => downloadDriveFile(tum[n], true), {
        satir1: a, satir2: b, adet: sayi, png: k.png.length > 0 && turBul(i.baslik, i.aciklama) === 'PNG',
        // Hediye sahnesi yalniz ilanda gercekten yaziyorsa
        hediye: /100\+/.test(i.aciklama) && /bonus/i.test(i.aciklama), ...(await hareketVideoda(isNo)), hareketAdet: r.adet,
      });
      const v = await setVideoIste(girdi, Math.min(115000, SURE + 15000 - (Date.now() - bas)));
      r.video = await oauthUploadFileToDrive(await videoKlasoru(), r.listingId + ' - animated video.mp4', v, 'video/mp4');
    }
    // Yeni ana resim (istendiyse): Kapak Yenile ile ayni is, ayni kayit
    if (r.kapakli && !r.kapakTamam) {
      if (SURE - (Date.now() - bas) < 120000) { r.durum = 'Ana resim hazırlanıyor'; await satirYaz(id, 'bekliyor', r); return true; }
      await kapakYap_(r);
      r.kapakTamam = true;
    }
    const y = hareketYazi({ title: i.baslik, tags: i.etiketler, description: i.aciklama }, r.adet, false);
    r.yeni = { baslik: y.title, etiketler: y.tags };
    r.eski = { baslik: i.baslik, etiketler: i.etiketler };
    delete r.durum;
    await satirYaz(id, 'hazir', r);
    return false;
  } catch (e: any) {
    await satirYaz(id, 'hata', r, String(e.message || e).slice(0, 300));
    return false;
  }
}

/** Siradaki ilani isler. Sayfa kapali olsa da zincir surer. */
export async function siraIsle(): Promise<boolean> {
  const l = await ilanlariOku();
  const yas = (x: any) => Date.now() - new Date(x.updated_at).getTime();
  // Sunucu suresi dolup yarida kalan is kaldigi yerden surer
  for (const x of l) if (x.status === 'yapiliyor' && yas(x) > 330000 && (await durumKap(x.id, 'yapiliyor', 'bekliyor'))) x.status = 'bekliyor';
  if (l.some((x) => x.status === 'yapiliyor')) return false;
  const s = l.filter((x) => x.status === 'bekliyor').pop();
  if (!s) return false;
  const surer = await ilanIlerle(s.id);
  return surer || l.some((x) => x.status === 'bekliyor' && x.id !== s.id);
}
export async function zincir(adim: number): Promise<void> {
  const gizli = process.env.CRON_SECRET;
  if (!gizli) throw new Error('CRON_SECRET yok');
  try { await fetch(SITE + '/api/hareket/sira?z=' + adim, { headers: { authorization: 'Bearer ' + gizli }, cache: 'no-store', signal: AbortSignal.timeout(5000) }); } catch (e) { /* cevap beklenmez */ }
}

/** Kursat'in istedigi: en cok satan 5 ilan bir kez kendiliginden HAZIRLANIR (Etsy'de degismez). */
export async function ilkSatanlar(): Promise<void> {
  const v = (await satirOku('satan_ilk'))?.result || { deneme: 0 };
  if (v.bitti || v.deneme >= 3) return;
  await satirYaz('satan_ilk', 'done', { ...v, deneme: v.deneme + 1 });
  try {
    const l = ilkBes((await satanlar(true)).liste);
    if (l.length) await ilanEkle(l.map((x) => x.id).join(' '), true);
    await satirYaz('satan_ilk', 'done', { bitti: true, deneme: v.deneme + 1, idler: l.map((x) => x.id) });
  } catch (e: any) {
    await satirYaz('satan_ilk', 'done', { deneme: v.deneme + 1, hata: String(e.message || e).slice(0, 250) });
  }
}
export async function satanBaslat(): Promise<void> {
  const v = (await satirOku('satan_ilk'))?.result;
  if (v?.bitti || v?.deneme >= 3 || !process.env.CRON_SECRET) return;
  try { await fetch(SITE + '/api/hareket/sira?satan=1', { headers: { authorization: 'Bearer ' + process.env.CRON_SECRET }, cache: 'no-store', signal: AbortSignal.timeout(5000) }); } catch (e) { /* cevap beklenmez */ }
}

export async function ilanTekrar(id: string, drive?: string): Promise<void> {
  const v = await satirOku(id);
  if (!v || !['hata', 'hazir'].includes(v.status)) throw new Error('Bu ilan şu an işleniyor');
  if (drive) {
    if (!extractFolderId(drive)) throw new Error('Bu bir Drive klasör linki değil');
    await temizle(v);
  }
  const r = drive ? { listingId: v.result.listingId, drive, kapakli: !!v.result.kapakli } : { ...v.result, ...(v.result.hareket?.tamam && !v.result.hareket.adet ? { hareket: undefined } : {}) };
  if (!drive && v.result.hareket?.tamam && !v.result.hareket.adet) await temizle(v);
  await satirYaz(id, 'bekliyor', { ...r, tur: 0 });
}
/** Etsy'ye konmamis hareketlileri musterinin klasorunden kaldirir. */
async function temizle(v: any): Promise<void> {
  await hareketSil(String(v.result.listingId), v.result.hareket?.klasorId);
  if (v.result.video) { try { await oauthDeleteFile(v.result.video); } catch (e) {} }
}
export async function ilanCikar(id: string): Promise<void> {
  const v = await satirOku(id);
  if (!v || !['bekliyor', 'hazir', 'hata'].includes(v.status)) throw new Error('Bu ilan şu an çıkarılamaz');
  // Daha once Etsy'ye konup geri alinmissa dosyalar kalir: o arada alan musteri olabilir
  if (!v.result.konmustu) await temizle(v);
  const { error } = await supabaseAdmin().from('etsy_jobs').delete().eq('id', id).eq('status', v.status);
  if (error) throw new Error('Veritabani: ' + error.message);
}

// ---------------------------------------------------------------- Etsy
const bas_ = (t: string) => ({ Authorization: 'Bearer ' + t, 'x-api-key': getEtsyApiKeyHeader() });
export async function yaziKoy(r: any, y: { title?: string; tags?: string[]; description?: string }): Promise<void> {
  await withEtsyTokenRetry(r.dukkan, async (t) => {
    const b = new URLSearchParams();
    if (y.title !== undefined) b.append('title', y.title);
    if (y.tags !== undefined) b.append('tags', y.tags.join(','));
    if (y.description !== undefined) b.append('description', y.description);
    await cevap(await fetch(API + '/shops/' + getEtsyShopId(r.dukkan) + '/listings/' + r.listingId, { method: 'PATCH', headers: { ...bas_(t), 'Content-Type': 'application/x-www-form-urlencoded' }, body: b.toString() }));
  });
}
export async function videoNo(r: any): Promise<number> {
  return withEtsyTokenRetry(r.dukkan, async (t) => {
    const d = await cevap(await fetch(API + '/listings/' + r.listingId + '/videos', { headers: bas_(t), cache: 'no-store' }));
    return Number((d.results || []).find((v: any) => !v.video_state || v.video_state === 'active')?.video_id) || 0;
  });
}
export const videoSil = (r: any, no: number) => withEtsyTokenRetry(r.dukkan, async (t) => {
  const s = await fetch(API + '/shops/' + getEtsyShopId(r.dukkan) + '/listings/' + r.listingId + '/videos/' + no, { method: 'DELETE', headers: bas_(t) });
  if (!s.ok && s.status !== 404) throw new Error('Etsy ' + s.status + ': ' + (await s.text()).slice(0, 150));
});
export const videoKoy = (r: any, ek: (f: FormData) => void) => withEtsyTokenRetry(r.dukkan, async (t) => {
  const f = new FormData();
  ek(f);
  const d = await cevap(await fetch(API + '/shops/' + getEtsyShopId(r.dukkan) + '/listings/' + r.listingId + '/videos', { method: 'POST', headers: bas_(t), body: f }));
  return Number(d.video_id) || 0;
});

/** kapakDa: hazir olan yeni ana resim de konur. Donen yazi varsa ana resim konamamistir. */
export async function ilanaKoy(id: string, kapakDa: boolean = false): Promise<string> {
  if (!(await durumKap(id, 'hazir', 'yukleniyor'))) throw new Error('Bu ilan hazır değil ya da şu an yükleniyor');
  const r = (await satirOku(id)).result;
  let videoDegisti = false;
  try {
    const dosya = await downloadDriveFile(r.video, true);
    const i = await ilanOku(r.listingId);
    const y = hareketYazi({ title: i.baslik, tags: i.etiketler, description: i.aciklama }, r.adet, false);
    // Eski hali basilan andaki halidir, geri alma ona doner
    r.eski = { baslik: i.baslik, etiketler: i.etiketler, aciklama: i.aciklama, video: await videoNo(r) };
    r.yeni = { baslik: y.title, etiketler: y.tags, aciklama: y.description };
    await satirYaz(id, 'yukleniyor', r);
    // Etsy ilan basina tek video tutar. Silinen video numarasiyla geri baglanabilir.
    if (r.eski.video) await videoSil(r, r.eski.video);
    videoDegisti = true;
    r.yeniVideo = await videoKoy(r, (f) => { f.append('video', new Blob([new Uint8Array(dosya)], { type: 'video/mp4' }), 'listing-video.mp4'); f.append('name', 'listing-video.mp4'); });
    await yaziKoy(r, { title: y.title, tags: y.tags, description: y.description });
    r.degisti = Date.now(); r.konmustu = true; r.goruntulenme = i.goruntulenme; r.favori = i.favori;
    await satirYaz(id, 'degisti', r);
    if (!kapakDa) return '';
    try { await kapakKoy(kpk(r)); return ''; } catch (e: any) { return 'Video ve yazı kondu, ana resim konamadı: ' + String(e.message || e).slice(0, 160); }
  } catch (e: any) {
    // Yarim kalmasin: video degistiyse eskisi geri baglanir
    if (videoDegisti) {
      try {
        if (r.yeniVideo) await videoSil(r, r.yeniVideo);
        if (r.eski.video) await videoKoy(r, (f) => f.append('video_id', String(r.eski.video)));
        delete r.yeniVideo;
      } catch (x: any) { await satirYaz(id, 'hazir', r, 'Etsy yarıda kaldı, ilanın videosunu kontrol et. ' + String(e.message || e).slice(0, 200)); throw e; }
    }
    await satirYaz(id, 'hazir', r, String(e.message || e).slice(0, 300));
    throw e;
  }
}

export async function ilanGeriAl(id: string): Promise<void> {
  if (!(await durumKap(id, 'degisti', 'yukleniyor'))) throw new Error('Geri alınacak bir şey yok');
  const r = (await satirOku(id)).result;
  try {
    const i = await ilanOku(r.listingId);
    // Sonradan elle degistirdigi yaziya dokunulmaz
    const y: any = {};
    if (i.baslik === r.yeni.baslik) y.title = r.eski.baslik;
    if (i.etiketler.join() === r.yeni.etiketler.join()) y.tags = r.eski.etiketler;
    if (i.aciklama.trim() === r.yeni.aciklama.trim()) y.description = r.eski.aciklama;
    if (Object.keys(y).length) await yaziKoy(r, y);
    const simdi = await videoNo(r);
    if (!r.yeniVideo || simdi === r.yeniVideo) {
      if (simdi) await videoSil(r, simdi);
      if (r.eski.video) await videoKoy(r, (f) => f.append('video_id', String(r.eski.video)));
    }
    if ((await satirOku(kpk(r)))?.status === 'degisti' && r.kapakli) await kapakGeriAl(kpk(r));
    delete r.degisti; delete r.yeniVideo;
    await satirYaz(id, 'hazir', r);
  } catch (e: any) {
    await satirYaz(id, 'degisti', r, String(e.message || e).slice(0, 300));
    throw e;
  }
}

/** 5 dakikadan uzun suren yukleme yarida kalmistir: ilanin gercek haline bakilir. */
export async function takilanlariAc(l: any[]): Promise<void> {
  for (const x of l) {
    if (x.status !== 'yukleniyor' || Date.now() - new Date(x.updated_at).getTime() < 300000) continue;
    const i = await ilanOku(x.result.listingId).catch(() => null);
    if (!i || !x.result.yeni) continue;
    const kondu = i.baslik === x.result.yeni.baslik && i.etiketler.join() === x.result.yeni.etiketler.join();
    x.status = kondu ? 'degisti' : 'hazir';
    x.result = { ...x.result, ...(kondu ? { degisti: x.result.degisti || Date.now(), konmustu: true } : {}) };
    x.error = kondu ? null : 'Etsy’ye giderken yarıda kaldı. İlanın videosuna bak, sonra tekrar bas.';
    await satirYaz(x.id, x.status, x.result, x.error);
  }
}

export async function ilanVideosu(id: string): Promise<Buffer> {
  const v = await satirOku(id);
  if (!v?.result.video) throw new Error('Video yok');
  return downloadDriveFile(v.result.video, true);
}
