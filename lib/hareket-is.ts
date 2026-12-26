import sharp from 'sharp';
import { supabaseAdmin } from './supabase';
import { satirOku, satirYaz } from './uret-satir';
import { downloadDriveFile } from './drive-reader';
import { oauthDeleteFile, oauthUploadFileToDrive } from './drive-oauth-writer';
import { zeminTemiz, zeminiKes } from './kapak';
import { webhookImza } from './uret-yetki';
import { type Nokta, hareketKontrol, hareketSec, hareketYap } from './hareket';

// =====================================================================
// HAREKETLI ISI: bir setin (ya da eski ilanin) resimlerinden 10 hareketli yapar.
// 1) Claude uygun 10 resmi ve yerlerini secer  2) her biri AYRI sunucu cagrisinda yapilir
// 3) Claude son hallerine bakar, bozuk duran gozu kirpmadan yeniden yapilir.
// Yarida kalirsa kaldigi yerden surer; biten dosya yeniden yapilmaz.
//
// etsy_jobs: hki_<isNo>_<sira>  (bekliyor, tamam, hata)
// =====================================================================

const SITE = process.env.URET_SITE_URL || 'https://www.watercolorclipart.org';
export const HEDEF = 10;
export const EN_AZ = 5; // daha azi cikarsa set hareketli diye satilmaz
const BAKILAN = 14;

export interface Aday { no: number; kaynak: string; bak: string } // kaynak: PNG (ya da beyaz zeminli JPG), bak: Claude'un bakacagi
export interface HareketIs { klasorId: string; secili: { no: number; kaynak: string; nokta: Nokta }[]; kontrol: number; tamam: boolean; adet: number; not?: string }

export const isNoMu = (x: string) => /^\d{6,20}$/.test(x);
const satirId = (isNo: string, no: number) => 'hki_' + isNo + '_' + String(no).padStart(3, '0');

async function sirayla<T>(l: T[], n: number, f: (x: T) => Promise<void>): Promise<string> {
  let i = 0, hata = '';
  await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length) { const x = l[i++]; try { await f(x); } catch (e: any) { hata = hata || String(e.message || e).slice(0, 200); } } }));
  return hata;
}

async function satirlar(isNo: string): Promise<any[]> {
  const { data, error } = await supabaseAdmin().from('etsy_jobs').select('id, status, result, error, updated_at').like('id', 'hki\\_' + isNo + '\\_%').order('id');
  if (error) throw new Error('Veritabani: ' + error.message);
  return data || [];
}
const cop = async (...l: (string | undefined)[]) => { for (const id of l) if (id) { try { await oauthDeleteFile(id); } catch (e) {} } };

/** Resmi 1000 piksele indirir; zemini beyazsa siler. Cerceve degismez, noktalar yerinde kalir. */
async function saydam(dosyaId: string, boy: number = 1000): Promise<Buffer> {
  const b = await sharp(await downloadDriveFile(dosyaId, true)).resize(boy, boy, { fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 1 }).toBuffer();
  if (!(await sharp(b).stats()).isOpaque) return b;
  if (!(await zeminTemiz(b))) throw new Error('zemini beyaz degil');
  return (await zeminiKes(b, boy, true)).data;
}

/** Tek hareketliyi yapar, Drive'a koyar. Kendi sunucu cagrisinda calisir. */
export async function hareketTek(isNo: string, no: number): Promise<void> {
  const s = await satirOku(satirId(isNo, no));
  if (!s || s.status === 'tamam') return;
  const r = s.result;
  try {
    const y = await hareketYap(await saydam(r.kaynak), r.nokta);
    const ad = 'animated-' + String(no).padStart(2, '0');
    const gif = await oauthUploadFileToDrive(r.klasorId, ad + '.gif', y.gif, 'image/gif');
    const mp4 = await oauthUploadFileToDrive(r.klasorId, ad + '.mp4', y.mp4, 'video/mp4');
    await satirYaz(s.id, 'tamam', { ...r, gif, mp4, bak: y.bak.toString('base64') });
  } catch (e: any) {
    const deneme = (r.deneme || 0) + 1;
    await satirYaz(s.id, deneme >= 2 ? 'hata' : 'bekliyor', { ...r, deneme }, String(e.message || e).slice(0, 200));
    throw e;
  }
}

/** Sure yettigince ilerler, 'is' nesnesini gunceller. Cagiran her adimdan sonra kaydeder. */
export async function hareketIlerle(isNo: string, is: HareketIs, adaylar: () => Promise<Aday[]>, kaydet: () => Promise<void>, sureMs: number): Promise<{ hata: string }> {
  const bas = Date.now(), kalan = () => sureMs - (Date.now() - bas);
  if (is.tamam) return { hata: '' };
  if (!is.secili.length) {
    if (kalan() < 60000) return { hata: '' };
    const l = (await adaylar()).slice(0, BAKILAN);
    const buf: Buffer[] = [];
    // Kucultup tutariz: 14 buyuk resim bellege sigmaz
    const h = await sirayla(l.map((_, i) => i), 4, async (i) => { buf[i] = await sharp(await downloadDriveFile(l[i].bak, true)).resize(1000, 1000, { fit: 'inside' }).png({ compressionLevel: 1 }).toBuffer(); });
    if (h) throw new Error('Resim indirilemedi: ' + h);
    const s = await hareketSec(buf, HEDEF + 2);
    is.secili = s.map((x) => ({ no: l[x.i].no, kaynak: l[x.i].kaynak, nokta: x.nokta }));
    if (s.length < EN_AZ) { is.tamam = true; is.adet = 0; is.not = 'Yüzü net görünen yeterli resim yok, normal set olarak devam etti'; await kaydet(); return { hata: '' }; }
    for (const x of is.secili) await satirYaz(satirId(isNo, x.no), 'bekliyor', { no: x.no, kaynak: x.kaynak, nokta: x.nokta, klasorId: is.klasorId });
    await kaydet();
  }

  let hata = '';
  for (let tur = 0; tur < 4; tur++) {
    const v = await satirlar(isNo);
    const biten = v.filter((x) => x.status === 'tamam').length;
    // Yedekler yalniz ilk 10'dan biri olmazsa yapilir
    const is_ = v.filter((x) => x.status === 'bekliyor').slice(0, Math.max(0, HEDEF - biten));
    if (is_.length === 0) {
      const l = v.filter((x) => x.status === 'tamam' && x.result.nokta.goz.length && !x.result.bakildi);
      if (is.kontrol < 2 && l.length > 0) {
        if (kalan() < 40000) return { hata };
        const kotu = await hareketKontrol(l.map((x) => Buffer.from(x.result.bak, 'base64')));
        for (const i of kotu) {
          const { gif, mp4, bak, ...r } = l[i].result;
          await cop(gif, mp4);
          const baska = r.nokta.kuyruk || r.nokta.kulak.length || r.nokta.ucan.length;
          // Goz kirpmasi bozuksa kirpmadan yapilir; baska hareketi yoksa birakilir
          await satirYaz(l[i].id, baska ? 'bekliyor' : 'hata', { ...r, deneme: 0, nokta: { ...r.nokta, goz: [] } }, baska ? null : 'göz kırpma bozuk çıktı');
        }
        for (let i = 0; i < l.length; i++) if (!kotu.includes(i)) await satirYaz(l[i].id, 'tamam', { ...l[i].result, bakildi: true });
        is.kontrol++;
        await kaydet();
        if (kotu.length) continue;
      }
      is.tamam = true; is.adet = biten;
      if (biten < EN_AZ) { is.adet = 0; is.not = 'Yeterli sayıda hareketli çıkmadı, normal set olarak devam etti'; await cop(...v.flatMap((x) => [x.result.gif, x.result.mp4])); }
      await kaydet();
      return { hata: '' };
    }
    if (kalan() < 45000) return { hata };
    hata = await sirayla(is_, 5, async (x) => {
      if (kalan() < 35000) return;
      const no = x.result.no as number;
      const res = await fetch(SITE + '/api/hareket/yap?i=' + isNo + '&n=' + no + '&t=' + webhookImza('hareket|' + isNo, no), { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(Math.min(kalan(), 110000)) });
      if (!res.ok) throw new Error(String((await res.json().catch(() => ({}))).error || 'sunucu ' + res.status));
    });
  }
  return { hata };
}

/** Biten hareketliler: video ve panel icin. Goz kirpanlar once gelir. */
export async function hareketBiten(isNo: string): Promise<{ no: number; kaynak: string; nokta: Nokta; gif: string; mp4: string }[]> {
  return (await satirlar(isNo)).filter((x) => x.status === 'tamam').map((x) => ({ no: x.result.no, kaynak: x.result.kaynak, nokta: x.result.nokta, gif: x.result.gif, mp4: x.result.mp4 }))
    .sort((a, b) => b.nokta.goz.length - a.nokta.goz.length || a.no - b.no);
}
export async function hareketSay(isNo: string): Promise<number> {
  return (await satirlar(isNo)).filter((x) => x.status === 'tamam').length;
}

/** Hepsini siler: dosyalar Drive copune, satirlar yok. */
export async function hareketSil(isNo: string, klasorId?: string): Promise<void> {
  if (!isNoMu(isNo)) return;
  const v = await satirlar(isNo);
  if (klasorId) await cop(klasorId); else await cop(...v.flatMap((x) => [x.result.gif, x.result.mp4]));
  if (v.length) await supabaseAdmin().from('etsy_jobs').delete().in('id', v.map((x) => x.id));
}

export interface VideoHareket { hareket: { r: string; n: Nokta }[]; yakin?: { r: string; n: Nokta } }
/** Videonun hareketli sahneleri: dort kucuk saydam resim + yakin cekim icin bir buyuk. */
export async function hareketVideoda(isNo: string): Promise<VideoHareket> {
  const l = await hareketBiten(isNo), o: VideoHareket = { hareket: [] };
  const paket = async (x: { kaynak: string; nokta: Nokta }, boy: number, kalite: number) => ({ r: (await sharp(await saydam(x.kaynak, boy)).webp({ quality: kalite, alphaQuality: 90 }).toBuffer()).toString('base64'), n: x.nokta });
  for (const x of l.slice(0, 6)) {
    if (o.hareket.length === 4) break;
    try { o.hareket.push(await paket(x, 640, 84)); } catch (e) { console.error('[hareket] video resmi', x.no, e); }
  }
  // Yakin cekim: iki gozu de kirpan, yuzu en buyuk olan
  const ara = (n: Nokta) => (n.goz.length > 1 ? Math.hypot(n.goz[0][0] - n.goz[1][0], n.goz[0][1] - n.goz[1][1]) : 0);
  const y = [...l].sort((a, b) => ara(b.nokta) - ara(a.nokta))[0];
  if (y && ara(y.nokta) > 0) try { o.yakin = await paket(y, 1700, 80); } catch (e) { console.error('[hareket] yakin', e); }
  return o;
}
