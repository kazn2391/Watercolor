import sharp from 'sharp';
import { type Agac, agacOku } from './bundle';
import { araMi } from './bundle-liste';
import { bundleVideoYap } from './bundle-video';
import { downloadDriveFile } from './drive-reader';
import { oauthDeleteFile, oauthKlasorAc, oauthUploadFileToDrive } from './drive-oauth-writer';
import { serviceResimSayimi } from './drive-writer';
import { videoKoy, videoNo, videoSil, yaziKoy } from './hareket-ilan';
import { genislik, kutu, SIYAH } from './kapak';
import { birinciYap, dosyaEkle, ilanOku } from './kapak-yenile';
import { durumKap, satirOku, satirYaz } from './uret-satir';

// =====================================================================
// WHOLE SHOP 40000+: cok satan butun dukkan ilaninin sayisini yeniler.
// Once Drive'daki resimler GERCEKTEN sayilir; 40.000 dosya yoksa hicbir sey hazirlanmaz.
// Kapagin duzeni aynen kalir, yalniz sayisi degisir. Yeni video, baslik ve aciklama
// hazirlanir, gosterilir. Etsy'ye yalniz Kursat dugmeye basinca dokunur, geri alinabilir.
// Fiyat, etiket, diger resimler ve dosyalar degismez.
//
// etsy_jobs: wsb_<listingId> (bekliyor, yapiliyor, hazir, yukleniyor, degisti, hata)
// =====================================================================

export const ILAN = 4393187360;
export const HEDEF = 40000;
const NO = 'wsb_' + ILAN;
const YESIL = '#bfff70'; // kapaktaki kutunun kendi yesili
const TEMALAR = ['Animals', 'Quirky & Whimsical', 'Women', 'Birthday', 'Cat Lovers', 'Dog Lovers', 'Christmas', 'Easter', 'Line Art', 'Flowers', 'Celestial', 'Spiritual', 'Vintage & Retro', 'Nursery'];

export interface Sayim { dosya: number; jpg: number; png: number; gif: number; cizim: number; set: number }

/** Whole Shop klasorundeki gercek resimler. BUNDLES kisayollari ve sistemin ilan resimleri sayilmaz. */
export function say(a: Agac, l: { ust: string; tur: string }[]): Sayim {
  const m = new Map(a.klasorler.map((x) => [x.id, x]));
  const bellek = new Map<string, string>(); // klasor -> set klasoru, '' = sayilmaz
  const setBul = (id: string): string => {
    if (bellek.has(id)) return bellek.get(id)!;
    let set = '', icinde = false, x = m.get(id);
    for (let n = 0; x && n < 14; n++) {
      if (x.id === a.kokId || /^Bundle Images/.test(x.name.trim())) break;
      if (x.id === a.anaId) { icinde = true; break; }
      if (!set && !araMi(x.name)) set = x.id;
      if (x.parents.includes(a.anaId)) { icinde = true; if (!set) set = id; break; }
      x = m.get(x.parents[0]);
    }
    const s = icinde && id !== a.anaId ? set || id : '';
    bellek.set(id, s);
    return s;
  };
  const o: Sayim = { dosya: 0, jpg: 0, png: 0, gif: 0, cizim: 0, set: 0 }, setler = new Map<string, { jpg: number; png: number }>();
  for (const f of l) {
    const s = setBul(f.ust), t = f.tur === 'jpeg' || f.tur === 'jpg' ? 'jpg' : f.tur === 'png' ? 'png' : f.tur === 'gif' ? 'gif' : '';
    if (!s || !t) continue;
    if (t === 'gif') { o.gif++; continue; } // hareketli hali ayri tasarim degildir, sayiya katilmaz
    o.dosya++; o[t]++;
    const v = setler.get(s) || { jpg: 0, png: 0 };
    v[t]++; setler.set(s, v);
  }
  // Ayni cizimin JPG ve PNG hali tek cizim sayilir
  setler.forEach((v) => { o.cizim += Math.max(v.jpg, v.png); o.set++; });
  return o;
}

// ---------------------------------------------------------------- yazi
const BIN = (n: number) => n.toLocaleString('en-US');
const ESKI = /(?<![\d.,])(?:30|35)(?:[.,]?000)(?![\d.,]*\d)/g;
/** Baslikta ve aciklamada yalniz sayi degisir. Ayri cizim 40.000 degilse cumle dosya sayisini soyler. */
export function yaziYap(baslik: string, aciklama: string, s: Sayim): { baslik: string; aciklama: string } {
  const koy = (t: string) => t.replace(ESKI, (x) => (/[.,]/.test(x) ? BIN(HEDEF) : String(HEDEF)));
  let a = koy(aciklama);
  if (s.cizim < HEDEF) a = a.replace(/40,000\+ premium cliparts\b/, '40,000+ premium clipart files');
  if (s.jpg < HEDEF) a = a.replace(/40,000\+ JPG and some collections PNG/, '40,000+ JPG and PNG files in total, some collections come in both formats');
  return { baslik: koy(baslik), aciklama: a };
}

// ---------------------------------------------------------------- kapak
/** Kapakta yalniz "30000" silinip "40000" yazilir. Duzen degistiyse dokunmaz. */
export async function kapakSayi(eski: Buffer): Promise<Buffer> {
  const d = await sharp(eski).metadata();
  if (d.width !== 3000 || d.height !== 3000) throw new Error('Kapak değişmiş, sayıyı yerine koyamadım');
  const { data } = await sharp(eski).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const renk = (x: number, y: number) => [0, 1, 2].map((i) => data[(y * 3000 + x) * 3 + i]);
  const yesil = (x: number, y: number) => { const [r, g, b] = renk(x, y); return Math.abs(r - 191) < 26 && g > 225 && Math.abs(b - 112) < 40; };
  if (![[700, 1850], [1520, 1850], [1520, 2100], [1300, 2080]].every(([x, y]) => yesil(x, y))) throw new Error('Kapak değişmiş, sayıyı yerine koyamadım');
  // Yalniz 3 silinir, yerine ayni kalinlikta 4 gelir: sifirlar, arti ve kedinin tuyleri oldugu gibi kalir
  const boy = 290, en = 0.74, w = genislik('4') * boy * en, sag = 802, taban = 2056;
  const dort = '<g transform="translate(' + (sag - w / 2) + ' 0) scale(' + en + ' 1)">' + kutu('4', 0, taban - boy * 0.82, boy, 'none', SIYAH, 0).svg + '</g>';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="3000">' +
    '<rect x="630" y="1853" width="35" height="208" fill="#ffffff"/><path d="M664.6 1840H793V1914L790 1960V2062H664.6Z" fill="' + YESIL + '"/>' + dort + '</svg>';
  return sharp(eski).composite([{ input: Buffer.from(svg) }]).withMetadata({ density: 300 }).jpeg({ quality: 93, chromaSubsampling: '4:4:4' }).toBuffer();
}

// ---------------------------------------------------------------- hazirla
const VIDEO_SIRA = [5, 2, 7, 1, 8, 0, 6, 3, 4]; // ilanin 6. ile 14. resimleri: Kursat'in sectigi tek cizimler
async function indir(url: string): Promise<Buffer> {
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('İlanın resmi indirilemedi (' + r.status + ')');
  return Buffer.from(await r.arrayBuffer());
}

export async function wsDurum(): Promise<any> {
  const x = await satirOku(NO);
  if (!x) return { durum: 'yok' };
  // 6 dakikadan uzun suren is yarida kalmistir
  if (['yapiliyor', 'bekliyor'].includes(x.status) && Date.now() - new Date(x.updated_at).getTime() > 360000 && (await durumKap(NO, x.status, 'hata'))) { x.status = 'hata'; x.error = 'Yarıda kaldı, yeniden bas'; }
  if (x.status === 'yukleniyor' && Date.now() - new Date(x.updated_at).getTime() > 300000) {
    // Etsy'ye giderken kalmis: gercek kapaga bakilir
    const i = await ilanOku(ILAN).catch(() => null);
    if (i) { const d = i.resimler[0]?.id !== x.result.eskiId ? 'degisti' : 'hazir'; if (await durumKap(NO, 'yukleniyor', d)) { x.status = d; x.error = 'Etsy’ye giderken yarıda kaldı. İlana bak, gerekirse geri al.'; } }
  }
  const r = x.result || {};
  return { durum: x.status, hata: x.error || '', adim: r.adim || '', sayim: r.sayim || null, baslik: r.yazi?.baslik || '', aciklama: r.yazi?.aciklama || '', surum: r.surum || 0, ilan: ILAN };
}

/** Isi baslatir; yapilacak is ayri doner (sunucu arkada surdurur). */
export async function wsBaslat(): Promise<{ durum: any; is?: Promise<void> }> {
  const x = await satirOku(NO);
  if (!x) await satirYaz(NO, 'bekliyor', {});
  else if (['hazir', 'hata'].includes(x.status)) { if (!(await durumKap(NO, x.status, 'bekliyor'))) return { durum: await wsDurum() }; }
  else return { durum: await wsDurum() };
  return { durum: { durum: 'yapiliyor', adim: 'Drive’daki resimler sayılıyor' }, is: wsHazirla() };
}

export async function wsHazirla(): Promise<void> {
  if (!(await durumKap(NO, 'bekliyor', 'yapiliyor'))) return;
  const r = (await satirOku(NO)).result || {};
  const adim = async (t: string) => { r.adim = t; await satirYaz(NO, 'yapiliyor', r); };
  try {
    await adim('Drive’daki resimler sayılıyor');
    const i = await ilanOku(ILAN);
    // Bir saat icindeki sayim yeniden yapilmaz
    if (!r.sayim || Date.now() - (r.sayildi || 0) > 3600000) { r.sayim = say(await agacOku(), await serviceResimSayimi()); r.sayildi = Date.now(); }
    const s: Sayim = r.sayim;
    if (s.dosya < HEDEF) throw new Error('Drive’da şu an ' + s.dosya.toLocaleString('tr-TR') + ' resim dosyası var, 40.000 olmadan ilana 40000+ yazmıyorum.');
    r.yazi = yaziYap(i.baslik, i.aciklama, s);
    if (r.yazi.baslik === i.baslik && r.yazi.aciklama === i.aciklama) throw new Error('İlanda değişecek 30000 yazısı bulamadım. Belki zaten değişmiş.');

    await adim('Kapak hazırlanıyor');
    const eski = await indir(i.resimler[0].url), yeni = await kapakSayi(eski);
    if (!r.klasorId) r.klasorId = await oauthKlasorAc('SuzyFlowArt Whole Shop 40000');
    const eskiler = [r.kapak, r.video].filter(Boolean);
    if (r.eskiId !== i.resimler[0].id) { r.eskiDosya = await oauthUploadFileToDrive(r.klasorId, 'old cover.jpg', eski, 'image/jpeg'); r.eskiId = i.resimler[0].id; }
    r.kapak = await oauthUploadFileToDrive(r.klasorId, 'cover 40000.jpg', yeni, 'image/jpeg');

    await adim('Video hazırlanıyor');
    const tek = i.resimler.slice(5, 14), sira = VIDEO_SIRA.filter((n) => tek[n]);
    if (sira.length < 4) throw new Error('Video için ilanda yeterli çizim yok');
    const cizim = await Promise.all(sira.map((n) => indir(tek[n].url.replace('/il_fullxfull.', '/il_1140xN.'))));
    const v = await bundleVideoYap({ kapak: yeni, konu: s.cizim >= HEDEF ? 'CLIPART DESIGNS' : 'CLIPART FILES', vaat: HEDEF, gruplar: TEMALAR, cizim, grupBaslik: 'THEMES INSIDE', altYazi: 'THE WHOLE SHOP' });
    r.video = await oauthUploadFileToDrive(r.klasorId, 'video 40000.mp4', v, 'video/mp4');
    for (const e of eskiler) { try { await oauthDeleteFile(e); } catch (x) { /* kalirsa zararsiz */ } }
    r.surum = Date.now(); delete r.adim;
    await satirYaz(NO, 'hazir', r);
  } catch (e: any) {
    delete r.adim;
    await satirYaz(NO, 'hata', r, String(e.message || e).slice(0, 300));
  }
}

export async function wsDosya(ne: string): Promise<{ b: Buffer; tur: string }> {
  const r = (await satirOku(NO))?.result || {};
  const id = ne === 'video' ? r.video : r.kapak;
  if (!id) throw new Error('Henüz hazır değil');
  const b = await downloadDriveFile(id, true);
  return ne === 'video' ? { b, tur: 'video/mp4' } : { b: await sharp(b).resize(1000).jpeg({ quality: 86 }).toBuffer(), tur: 'image/jpeg' };
}

// ---------------------------------------------------------------- Etsy
/** Kapak, video, baslik, aciklama. Biri olmazsa hepsi eskiye doner. */
export async function wsKoy(): Promise<void> {
  if (!(await durumKap(NO, 'hazir', 'yukleniyor'))) throw new Error('Hazır değil ya da şu an yükleniyor');
  const r = (await satirOku(NO)).result;
  const e = { listingId: ILAN, dukkan: 'shop1' };
  let kapakKondu = false, videoSilindi = false;
  try {
    const [kapak, video, i] = await Promise.all([downloadDriveFile(r.kapak, true), downloadDriveFile(r.video, true), ilanOku(ILAN)]);
    if (i.dukkan !== 'shop1') throw new Error('Bu ilan SuzyFlowArt’ta değil');
    if (i.resimler[0]?.id !== r.eskiId) throw new Error('İlanın ilk resmi bu arada değişmiş. “Yeniden hazırla”ya bas.');
    const y = yaziYap(i.baslik, i.aciklama, r.sayim);
    r.eski = { baslik: i.baslik, aciklama: i.aciklama, video: await videoNo(e) };
    r.yeni = y;
    await satirYaz(NO, 'yukleniyor', r);
    kapakKondu = true; // cevap kaybolsa da geri alirken gercek resme bakilir
    r.yeniId = await birinciYap(e, dosyaEkle(kapak, (y.baslik.split(' - ')[0] + ', watercolor clipart collection').slice(0, 250)));
    videoSilindi = true;
    if (r.eski.video) await videoSil(e, r.eski.video);
    r.yeniVideo = await videoKoy(e, (f) => { f.append('video', new Blob([new Uint8Array(video)], { type: 'video/mp4' }), 'whole-shop.mp4'); f.append('name', 'whole-shop.mp4'); });
    await yaziKoy(e, { title: y.baslik, description: y.aciklama });
    r.degisti = Date.now();
    await satirYaz(NO, 'degisti', r);
  } catch (x: any) {
    const m = String(x.message || x).slice(0, 200);
    try {
      if (videoSilindi) await videoGeri(e, r);
      if (kapakKondu) await kapakGeri(e, r);
      await satirYaz(NO, 'hazir', r, m);
    } catch (z) { await satirYaz(NO, 'degisti', r, 'Etsy yarıda kaldı, ilana bak ya da “Geri al”a bas. ' + m); }
    throw x;
  }
}
async function videoGeri(e: any, r: any): Promise<void> {
  const simdi = await videoNo(e);
  if (simdi && simdi === r.eski.video) { delete r.yeniVideo; return; }
  if (r.yeniVideo && simdi && simdi !== r.yeniVideo) return; // sonradan elle konan videoya dokunulmaz
  if (simdi) await videoSil(e, simdi);
  if (r.eski.video) await videoKoy(e, (f) => f.append('video_id', String(r.eski.video)));
  delete r.yeniVideo;
}
async function kapakGeri(e: any, r: any): Promise<void> {
  const i = await ilanOku(ILAN);
  if (i.resimler[0]?.id === r.eskiId) { delete r.yeniId; return; }
  if (r.yeniId && i.resimler[0]?.id !== r.yeniId) throw new Error('İlanın ilk resmini sonradan sen değiştirmişsin, dokunmadım.');
  // Etsy silinen resmi numarasiyla geri verebiliyor; olmazsa Drive'daki yedek yuklenir
  try { r.eskiId = (await birinciYap(e, (f) => f.append('listing_image_id', String(r.eskiId)))) || r.eskiId; } catch (x) { r.eskiId = await birinciYap(e, dosyaEkle(await downloadDriveFile(r.eskiDosya, true), r.eski.baslik.slice(0, 250))); }
  delete r.yeniId;
}

export async function wsGeri(): Promise<void> {
  if (!(await durumKap(NO, 'degisti', 'yukleniyor'))) throw new Error('Geri alınacak bir şey yok');
  const r = (await satirOku(NO)).result, e = { listingId: ILAN, dukkan: 'shop1' };
  try {
    const i = await ilanOku(ILAN), y: any = {};
    // Sonradan elle degistirdigi yaziya dokunulmaz
    if (i.baslik === r.yeni.baslik) y.title = r.eski.baslik;
    if (i.aciklama.trim() === r.yeni.aciklama.trim()) y.description = r.eski.aciklama;
    if (Object.keys(y).length) await yaziKoy(e, y);
    await videoGeri(e, r);
    await kapakGeri(e, r);
    delete r.degisti;
    await satirYaz(NO, 'hazir', r);
  } catch (x: any) { await satirYaz(NO, 'degisti', r, String(x.message || x).slice(0, 300)); throw x; }
}
