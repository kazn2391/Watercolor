import sharp from 'sharp';
import { adetBul } from './bundle-liste';
import { DriveResim, serviceDosyaIndir, serviceIcerik, serviceKisayollar, serviceResimler } from './drive-writer';
import { genislik, kutu, PEMBE, SIYAH, sigdir, temizle, YESIL, zeminTemiz } from './kapak';

// =====================================================================
// BUNDLE RESIMLERI: her alt klasor icin bir tanitim resmi (9 ayri setten 9 gercek cizim)
// ve bir "nasil indirilir" resmi. Yapay zeka cagrisi yok, para harcamaz.
// Kaynak, musterinin gordugu klasorun kendisidir: resimde gorunen her cizim pakettedir.
// =====================================================================

const B = 3000;
const FM = 'application/vnd.google-apps.folder';
export const NASIL = 'nasil';
export interface Grup { id: string; ad: string }
export interface Hazir { ad: string; dosyalar: string[]; resim: Buffer }

/** Paketin alt klasorleri, sirasiyla. */
export async function gruplar(klasorId: string): Promise<Grup[]> {
  return (await serviceIcerik(klasorId)).filter((x) => x.mimeType === FM).map((x) => ({ id: x.id, ad: x.name }));
}

/** Ayni tohum hep ayni sirayi verir. */
function zar(tohum: string): () => number {
  let a = 2166136261;
  for (const c of tohum) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function karistir<T>(l: T[], r: () => number): T[] {
  const o = [...l];
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}

const KOTU = /mock ?up|cover|kapak|preview|thumb|logo|banner|screenshot|whatsapp|listing|etsy|collage/i;
const resimMi = (x: DriveResim) => /^image\/(jpeg|png|webp)$/.test(x.mimeType) && !KOTU.test(x.name);

/** Setin cizimleri. Kapak ve tanitim resimleri karismasin diye en cok gorulen olcudekiler alinir. */
export async function setCizimleri(setId: string): Promise<DriveResim[]> {
  const l = await serviceResimler(setId);
  let r = l.filter(resimMi);
  if (r.length < 3) {
    const alt = l.filter((x) => x.mimeType === FM && !/low|video|gif|mp4|mov|anim|mock/i.test(x.name)).sort((a, b) => Number(/png/i.test(a.name)) - Number(/png/i.test(b.name)));
    for (const a of alt.slice(0, 3)) { const q = (await serviceResimler(a.id)).filter(resimMi); if (q.length > r.length) { r = q; break; } }
  }
  const s = new Map<string, DriveResim[]>();
  for (const x of r) { const k = x.en + 'x' + x.boy; s.set(k, [...(s.get(k) || []), x]); }
  const cok = [...s.values()].sort((a, b) => b.length - a.length)[0] || [];
  return cok.length >= 3 ? cok : r;
}

/** Kucuk hali yeter: once Drive'in kucuk resmi (hizli), olmazsa dosyanin kendisi. Saydam PNG hep aslindan. */
async function indir(x: { id: string; mimeType?: string; kucuk?: string }): Promise<Buffer> {
  if (x.kucuk && x.mimeType === 'image/jpeg' && /^https:\/\/[\w.-]+\.googleusercontent\.com\//.test(x.kucuk)) {
    try {
      const r = await fetch(x.kucuk.replace(/=s\d+$/, '=s1100'), { signal: AbortSignal.timeout(12000) });
      if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); if (((await sharp(b).metadata()).width || 0) >= 700) return b; }
    } catch (e) { /* asli indirilir */ }
  }
  return serviceDosyaIndir(x.id);
}

const EN = 946, BOY = 742, ARA = 40, UST = 555;
/** Kenari tek renk mi (acik gri, krem, siyah): oyleyse cizim kesilmeden o renge oturtulur. */
async function tekZemin(k: Buffer, w: number, h: number): Promise<{ r: number; g: number; b: number } | null> {
  const p = Math.round(Math.min(w, h) * 0.025), n = Math.max(4, Math.round(Math.min(w, h) * 0.02));
  const ser = [[p, p, w - 2 * p, n], [p, h - p - n, w - 2 * p, n], [p, p, n, h - 2 * p], [w - p - n, p, n, h - 2 * p]];
  const d = await Promise.all(ser.map(async ([left, top, width, height]) => (await sharp(await sharp(k).extract({ left, top, width, height }).png().toBuffer()).stats()).channels.slice(0, 3)));
  const ort = [0, 1, 2].map((c) => d.reduce((t, x) => t + x[c].mean, 0) / 4);
  if (d.some((x) => x.some((c, i) => c.stdev > 7 || Math.abs(c.mean - ort[i]) > 9))) return null;
  return { r: Math.round(ort[0]), g: Math.round(ort[1]), b: Math.round(ort[2]) };
}

/** Cizimin kucuk, duz hali. Bos ya da cok uzun resim alinmaz (null). */
export async function sadelestir(b: Buffer): Promise<Buffer | null> {
  const k = await sharp(b).rotate().resize(1100, 1100, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).toColourspace('srgb').png({ compressionLevel: 1 }).toBuffer();
  const m = await sharp(k).metadata(), oran = m.width! / m.height!;
  if (oran > 2 || oran < 0.45) return null;
  if ((await sharp(k).stats()).channels.every((c) => c.stdev < 9)) return null;
  return k;
}

/** Bir kutucuk: beyaz zeminli cizim ortalanir, dolu resim kutuyu doldurur. k: sadelestir() cikisi. */
export async function kutucuk(k: Buffer, EN = 946, BOY = 742): Promise<Buffer> {
  const m = await sharp(k).metadata();
  const temiz = await zeminTemiz(k), zemin = temiz ? null : await tekZemin(k, m.width!, m.height!);
  if (zemin) {
    const p = Math.round(Math.min(m.width!, m.height!) * 0.025); // kenardaki cerceve cizgisi atilir
    const ic = await sharp(k).extract({ left: p, top: p, width: m.width! - 2 * p, height: m.height! - 2 * p }).resize(EN, BOY, { fit: 'contain', background: zemin }).png({ compressionLevel: 1 }).toBuffer();
    return ic;
  }
  if (!temiz) return sharp(k).resize(EN, BOY, { fit: 'cover', position: 'attention' }).png({ compressionLevel: 1 }).toBuffer();
  const kirp = await sharp(k).trim({ background: '#ffffff', threshold: 14 }).toBuffer().catch(() => k);
  const bx = Math.round(EN * 0.037), by = Math.round(BOY * 0.04);
  const ic = await sharp(kirp).resize(EN - 2 * bx, BOY - 2 * by, { fit: 'contain', background: '#ffffff' }).png({ compressionLevel: 1 }).toBuffer();
  return sharp({ create: { width: EN, height: BOY, channels: 3, background: '#ffffff' } }).composite([{ input: ic, left: bx, top: by }]).png({ compressionLevel: 1 }).toBuffer();
}

const svg = (s: string) => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + B + '" height="' + B + '">' + s + '</svg>');
async function bas(zemin: string, p: sharp.OverlayOptions[]): Promise<Buffer> {
  return sharp({ create: { width: B, height: B, channels: 3, background: zemin } }).composite(p).withMetadata({ density: 300 }).jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toBuffer();
}

export const sade = (n: number) => (n >= 100 ? Math.floor(n / 50) * 50 : Math.floor(n / 10) * 10);
export const grupAdi = (ad: string) => temizle(ad.replace(/^\s*\d+\s*-\s*/, '').toUpperCase());

export async function grupResmiCiz(ad: string, sayi: number, set: number, kutular: Buffer[]): Promise<Buffer> {
  const p: sharp.OverlayOptions[] = kutular.slice(0, 9).map((input, i) => ({ input, left: ARA + (i % 3) * (EN + ARA + 1), top: UST + Math.floor(i / 3) * (BOY + ARA) }));
  const t = grupAdi(ad), alt = (sayi >= 20 ? sade(sayi) + '+ DESIGNS IN ' : '') + set + (set === 1 ? ' SET' : ' SETS');
  const b1 = sigdir(t, 300, 2780), y = 60 + Math.round((300 - b1) * 0.35);
  const s = kutu(t, 1500, y, b1, PEMBE, SIYAH, -1).svg + kutu(alt, 1500, y + b1 * 0.94 + 10, 160, YESIL, SIYAH, -1).svg + kutu('SuzyFlowArt', 1500, 2884, 104, SIYAH, '#ffffff', 0).svg;
  return bas('#f3ecff', [...p, { input: svg(s), left: 0, top: 0 }]);
}

export async function nasilResmiCiz(kutular: Buffer[]): Promise<Buffer> {
  const ust = 2170;
  const p: sharp.OverlayOptions[] = kutular.slice(0, 3).map((input, i) => ({ input, left: ARA + i * (EN + ARA + 1), top: ust }));
  let s = kutu('HOW TO DOWNLOAD', 1500, 70, sigdir('HOW TO DOWNLOAD', 330, 2780), PEMBE, SIYAH, -1).svg, y = 510;
  const M = ['GET THE PDF FROM ETSY', 'CLICK THE BUTTON INSIDE', 'OPEN A FOLDER, THEN A SET', 'PRESS DOWNLOAD ALL IN THE SET'];
  const boy = Math.min(190, ...M.map((m) => 2380 / (genislik(m) + 0.22)));
  M.forEach((m, i) => {
    s += kutu(String(i + 1), 235, y - 18, 250, PEMBE, '#ffffff', -4).svg;
    s += kutu(m, 430 + ((genislik(m) + 0.22) * boy) / 2, y + (200 - boy) / 2, boy, YESIL, SIYAH, 0).svg;
    y += 300;
  });
  s += kutu('NO GOOGLE ACCOUNT NEEDED', 1500, 1790, sigdir('NO GOOGLE ACCOUNT NEEDED', 200, 2700), SIYAH, '#ffffff', -1).svg;
  return bas('#ffffff', [...p, { input: svg(s), left: 0, top: 0 }]);
}

/** Farkli tarzlar yan yana gelsin: adi ayni kelimelerle baslayan setler sona kalir. */
function sirala(l: { name: string; hedef: string }[], r: () => number) {
  const anahtar = (ad: string) => ad.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\b(cute|the|and|clipart|watercolor|whimsical|jpg|png|set|art)\b/g, ' ').trim().split(/\s+/).slice(0, 3).join(' ');
  const gor = new Set<string>(), once: typeof l = [], sonra: typeof l = [];
  for (const x of karistir(l, r)) { const k = anahtar(x.name); if (gor.has(k) || /stationery|paper|pages|svg|hook yarn|frame/i.test(x.name)) sonra.push(x); else { gor.add(k); once.push(x); } }
  return [...once, ...sonra];
}

export async function sec(sets: { name: string; hedef: string }[], kac: number, tohum: string): Promise<{ id: string; k: Buffer }[]> {
  const r = zar(tohum), sira = sirala(sets, r), o: ({ id: string; k: Buffer } | null)[] = [], bas = Date.now();
  const kullan = new Set<string>();
  // Set azsa ikinci turda ayni setten baska cizim alinir
  const is = [...sira, ...sira, ...sira].map((s) => ({ s, z: r() }));
  let i = 0;
  while (i < is.length && o.filter(Boolean).length < kac && Date.now() - bas < 70000) {
    const eksik = kac - o.filter(Boolean).length, parti = is.slice(i, i + Math.min(4, Math.max(2, eksik)));
    i += parti.length;
    o.push(...(await Promise.all(parti.map(async ({ s, z }) => {
      try {
        const l = (await setCizimleri(s.hedef)).filter((x) => !kullan.has(x.id));
        if (!l.length) return null;
        const x = l[Math.floor(z * l.length)];
        kullan.add(x.id);
        const k = await sadelestir(await indir(x));
        return k && { id: x.id, k };
      } catch (e) { console.error('[bundle-resim]', s.name, e); return null; }
    }))));
  }
  return o.filter((x): x is { id: string; k: Buffer } => !!x).slice(0, kac);
}

/**
 * Bir resmi hazirlar. dosyalar verilirse tam o cizimlerle kurar: Kursat'in gorup begendigi resim ilana gider.
 */
export async function resimHazirla(klasorId: string, grupId: string, tohum: number, dosyalar?: string[]): Promise<Hazir> {
  const g = await gruplar(klasorId);
  if (dosyalar && (!dosyalar.length || dosyalar.length > 9 || dosyalar.some((x) => !/^[\w-]{10,}$/.test(x)))) throw new Error('Çizim listesi hatalı');
  const eski = dosyalar ? (await Promise.all(dosyalar.map(async (id) => ({ id, k: await sadelestir(await serviceDosyaIndir(id)) })))).filter((x): x is { id: string; k: Buffer } => !!x.k) : null;
  if (grupId === NASIL) {
    let l = eski;
    if (!l) { l = []; for (const x of karistir(g, zar(NASIL + tohum)).slice(0, 5)) { if (l.length >= 3) break; l.push(...(await sec(await serviceKisayollar(x.id), 1, x.id + tohum))); } }
    if (l.length < 3) throw new Error('Yeterli çizim bulunamadı');
    return { ad: 'Nasıl indirilir', dosyalar: l.map((x) => x.id), resim: await nasilResmiCiz(await Promise.all(l.map((x) => kutucuk(x.k)))) };
  }
  const x = g.find((y) => y.id === grupId);
  if (!x) throw new Error('Alt klasör bulunamadı, sayfayı yenile');
  const s = await serviceKisayollar(x.id);
  const l = eski || (await sec(s, 9, x.id + tohum));
  if (l.length < 9) throw new Error(x.ad + ': yeterli çizim bulunamadı');
  return { ad: x.ad, dosyalar: l.map((y) => y.id), resim: await grupResmiCiz(x.ad, s.reduce((t, y) => t + (adetBul(y.name) || 5), 0), s.length, await Promise.all(l.map((y) => kutucuk(y.k)))) };
}
