import sharp from 'sharp';
import type { Bundle, Plan } from './bundle-liste';
import { grupAdi, gruplar, kutucuk, sade, sec } from './bundle-resim';
import { claudeJson } from './claude-json';
import { serviceDosyaIndir, serviceKisayollar } from './drive-writer';
import { genislik, kutu, PEMBE, sigdir, SIYAH, temizle, YESIL, zeminiKes, zeminTemiz, type Kesik } from './kapak';

// =====================================================================
// PAKETIN 4 ANA RESMI: kapak, icinde ne var, omur boyu, tarzlar.
// Cizimler musterinin gordugu klasorden gelir: resimde gorunen her sey pakettedir.
// Hangi cizimin nereye uygun oldugunu ucuz model secer (yarim sentten az); cevap gelmezse kod secer.
// =====================================================================
const B = 3000, YG = 2260; // YG: Etsy telefonda kapagin yalniz orta %80'ini gosterir
type P = sharp.OverlayOptions;
export interface Aday { id: string; grup: string; k: Buffer; beyaz: boolean; yan: boolean; alt: boolean }
export const ANA_ADLAR = ['1 Cover.jpg', '2 Inside.jpg', '3 Lifetime.jpg', '4 Styles.jpg'];

const svg = (s: string) => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + B + '" height="' + B + '">' + s + '</svg>');
const bas = (p: P[], zemin: string) => sharp({ create: { width: B, height: B, channels: 3, background: zemin } }).composite(p).withMetadata({ density: 300 }).jpeg({ quality: 91, chromaSubsampling: '4:4:4' }).toBuffer();
const marka = (y: number, boy: number) => kutu('SuzyFlowArt', 1500, y, boy, SIYAH, '#ffffff', 0).svg;

/** Cizim resmin kenarinda kesiliyor mu: yan (sol, sag, ust) ve alt. Kesik cizim kapakta yarim durur. */
export async function kenarda(k: Buffer): Promise<{ yan: boolean; alt: boolean }> {
  const N = 240, { data: d } = await sharp(k).resize(N, N, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const dolu = (x: number, y: number) => Math.min(d[(y * N + x) * 3], d[(y * N + x) * 3 + 1], d[(y * N + x) * 3 + 2]) < 205;
  const oran = (f: (i: number) => boolean) => { let s = 0; for (let i = 0; i < N; i++) if (f(i)) s++; return s / N; };
  return { yan: Math.max(oran((i) => dolu(2, i)), oran((i) => dolu(N - 3, i)), oran((i) => dolu(i, 2))) > 0.04, alt: oran((i) => dolu(i, N - 3)) > 0.04 };
}

/** Her alt klasorden birkac cizim. */
export async function adaylar(klasorId: string, tohum: number): Promise<Aday[]> {
  const g = await gruplar(klasorId), kac = Math.min(6, Math.max(3, Math.ceil(30 / Math.max(1, g.length)))), o: Aday[][] = [];
  const bas = Date.now();
  for (let i = 0; i < g.length; i += 2) {
    // Drive yavassa kalan klasorlerden daha az cizim alinir: is sunucu suresine sigar
    const n = Date.now() - bas > 60000 ? 1 : kac;
    o.push(...(await Promise.all(g.slice(i, i + 2).map(async (x) => {
      const l = await sec(await serviceKisayollar(x.id), n, 'ana' + x.id + tohum), c: Aday[] = [];
      for (const y of l) c.push({ ...y, grup: x.ad, beyaz: await zeminTemiz(y.k), ...(await kenarda(y.k)) });
      return c;
    }))));
  }
  return o.flat();
}

export interface Secim { karakter: number[]; kutu: Map<string, number>; tarz: number[] }

/** Adaylari numarali levhalarda gosterip sectirir, kurallari kod uygular. */
export async function anaSec(b: Bundle, a: Aday[]): Promise<Secim> {
  const adlar = [...new Set(a.map((x) => x.grup))];
  let j: any = {};
  try {
    const levha: any[] = [];
    for (let i = 0; i < a.length; i += 12) {
      const l = a.slice(i, i + 12);
      const p: P[] = await Promise.all(l.map(async (x, n) => ({ input: await sharp(x.k).resize(464, 440, { fit: 'contain', background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer(), left: (n % 4) * 480 + 8, top: Math.floor(n / 4) * 500 + 52 })));
      const no = l.map((_, n) => kutu(String(i + n + 1), (n % 4) * 480 + 60, Math.floor(n / 4) * 500 + 4, 46, SIYAH, '#ffffff', 0).svg).join('');
      const h = Math.ceil(l.length / 4) * 500;
      p.push({ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="' + h + '">' + no + '</svg>'), left: 0, top: 0 });
      levha.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await sharp({ create: { width: 1920, height: h, channels: 3, background: '#e9e4f5' } }).composite(p).jpeg({ quality: 86 }).toBuffer()).toString('base64') } });
    }
    // Bir dakikada cevap gelmezse beklenmez, kod secer
    j = await Promise.race([new Promise((_, r) => setTimeout(() => r(new Error('Secim gec kaldi')), 60000)), claudeJson([...levha, { type: 'text', text:
      'These numbered drawings come from an Etsy clipart bundle called "' + b.ad + '". The number is above each drawing. Folders:\n' + a.map((x, i) => i + 1 + ': ' + x.grup.replace(/^\d+ - /, '')).join('\n') + '\n\n' +
      'Pick drawings for the listing pictures.\n' +
      '"yildiz": up to 14 numbers, best first, for the main cover. Each is ONE charming, colorful, complete subject on a plain white background, clearly readable when small, fits the bundle theme at first glance, no letters or words, not a pattern, page, frame or sheet of many small items. Make them as different from each other as possible: different subjects, colors and folders.\n' +
      '"kutu": for each folder the ONE number that shows best what the folder name says.\n' +
      '"tarz": 6 numbers in the most different art styles (ink, soft watercolor, bold color, vintage, folk art, cute), any background. Each must clearly show the bundle theme and have no letters or writing of any alphabet.\n' +
      '"kotu": every number that must not be used anywhere: a visible watermark or logo, even a faint one, broken or ugly anatomy, half cut subject, blurry, a mockup or advert, readable brand names, or a famous copyrighted character or real celebrity.\n' +
      'JSON only: {"yildiz":[],"kutu":{"folder name":0},"tarz":[],"kotu":[]}' }],
    { maxTokens: 1200, anahtar: 'yildiz', is: 'Paket resmi seçimi', dogru: (x) => Array.isArray(x.yildiz) && x.yildiz.length >= 6 })]);
  } catch (e) { console.error('[bundle-ana] secim', e); }
  const sayi = (l: any): number[] => [...new Set((Array.isArray(l) ? l : []).map((x: any) => Math.round(Number(x)) - 1).filter((n: number) => n >= 0 && n < a.length))] as number[];
  const kotu = new Set(sayi(j.kotu)), iyi = a.map((_, i) => i).filter((i) => !kotu.has(i));
  // Kapak: beyaz zeminli, kenarda kesilmeyen; once her klasorden bir tane
  const uygun = (i: number) => !kotu.has(i) && a[i].beyaz && !a[i].yan;
  const sira = [...sayi(j.yildiz), ...iyi].filter((x, i, l) => l.indexOf(x) === i && uygun(x));
  const gor = new Set<string>(), once = sira.filter((i) => !gor.has(a[i].grup) && gor.add(a[i].grup));
  const kutular = new Map<string, number>();
  const temiz = (s: string) => s.toLowerCase().replace(/^\d+ - /, '').replace(/[^a-z]/g, '');
  for (const ad of adlar) {
    const y = Object.entries(j.kutu && typeof j.kutu === 'object' ? j.kutu : {}).find((x) => temiz(x[0]) === temiz(ad)), n = y ? Math.round(Number(y[1])) - 1 : -1;
    const son = a[n]?.grup === ad && !kotu.has(n) ? n : iyi.find((i) => a[i].grup === ad) ?? a.findIndex((x) => x.grup === ad);
    kutular.set(ad, son);
  }
  return { karakter: [...once, ...sira.filter((i) => !once.includes(i))], kutu: kutular, tarz: [...sayi(j.tarz).filter((i) => !kotu.has(i)), ...iyi].filter((x, i, l) => l.indexOf(x) === i) };
}

/** "9000+ Animals" -> iki satir. Uzun adda ilk kelime ustte kalir. */
export function kapakYazi(ad: string): [string, string] {
  const t = temizle(ad.toUpperCase());
  if (t.length <= 18) return [t, 'MEGA BUNDLE'];
  const k = t.split(' ');
  return [k.slice(0, 2).join(' '), k.slice(2).join(' ') + ' MEGA BUNDLE'];
}

/** Bir sirayi ayni boyda dizer. alt: ayak cizgisi. */
async function diz(K: Kesik[], alt: number, yuk: number): Promise<P[]> {
  const alan = 2620, or = K.map((k) => k.w / k.h), h = Math.min(yuk, (alan - 60) / or.reduce((x, y) => x + y, 0)), w = or.map((o) => o * h), top = w.reduce((x, y) => x + y, 0);
  const bos = K.length > 1 ? Math.min(200, (alan - top) / (K.length - 1)) : 0, o: P[] = [];
  let x = (B - top - bos * (K.length - 1)) / 2;
  for (let i = 0; i < K.length; i++) {
    o.push({ input: await sharp(K[i].data).resize(Math.round(w[i]), Math.round(h), { fit: 'fill' }).png({ compressionLevel: 1 }).toBuffer(), left: Math.round(x), top: Math.max(0, Math.round(alt - h)) });
    x += w[i] + bos;
  }
  return o;
}

/** Sira bu genislikte en cok ne kadar yuksek olur. */
const siraBoy = (K: Kesik[]) => 2560 / K.reduce((t, k) => t + k.w / k.h, 0);

export async function anaKapak(ad: string, ust: Kesik[], alt: Kesik[]): Promise<Buffer> {
  const [s1, s2] = kapakYazi(ad), b1 = sigdir(s1, 470, YG), b2 = sigdir(s2, Math.min(270, b1 * 0.85), YG * 0.92), a = 'GROWING COLLECTION', c = 'LIFETIME ACCESS';
  const dar = Math.min(170, (YG - 30) / (genislik(a) + genislik(c) + 0.44)), genis = Math.min(185, YG / (genislik(a) + 0.22));
  // Cizimler yer birakiyorsa alt yazilar iki satir ve buyuk olur, kalan bosluk ustle alta esit dagilir
  const hU = Math.min(siraBoy(ust), 1240), hA = Math.min(siraBoy(alt), 1240), yer = 2960 - 60 - hU - hA + 30, ana = (b1 + b2) * 0.94 + 14, iki = yer - ana - genis * 1.9 > 40;
  const yaziH = ana + (iki ? genis * 1.9 : dar * 0.94), bos = yer - yaziH, u = bos > 0 ? 60 + hU + bos * 0.5 - 30 : 1500 - yaziH / 2 - 60;
  const k1 = kutu(s1, 1500, u, b1, PEMBE, SIYAH, -1), k2 = kutu(s2, 1500, u + k1.kh - 6, b2, PEMBE, '#ffffff', -1), y3 = u + k1.kh + k2.kh + 4;
  const W = (genislik(a) + 0.22) * dar, C = (genislik(c) + 0.22) * dar, sol = 1500 - (W + C + 30) / 2;
  const alti = iki
    ? kutu(a, 1500, y3, genis, YESIL, SIYAH, -1).svg + kutu(c, 1500, y3 + genis * 0.95, genis, YESIL, SIYAH, -1).svg
    : kutu(a, sol + W / 2, y3, dar, YESIL, SIYAH, -1).svg + kutu(c, sol + W + 30 + C / 2, y3, dar, YESIL, SIYAH, -1).svg;
  const son = y3 + (iki ? genis * 1.95 : dar) + 20;
  return bas([...(await diz(ust, u + 30, u - 10)), ...(await diz(alt, 2960, 2960 - son)), { input: svg(k1.svg + k2.svg + alti + marka(2872, 104)), left: 0, top: 0 }], '#ffffff');
}

const SIRA: Record<number, number[]> = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [4, 3], 8: [4, 4], 9: [3, 3, 3], 10: [4, 3, 3], 11: [4, 4, 3], 12: [4, 4, 4] };
export async function anaIcinde(setSayi: number, kutular: { ad: string; sayi: number; k: Buffer }[]): Promise<Buffer> {
  const l = kutular.slice(0, 12), sut = SIRA[l.length], ust = 560, g = 40, h = Math.floor((B - ust - g * sut.length) / sut.length), p: P[] = [];
  let s = '', i = 0;
  for (let r = 0; r < sut.length; r++) {
    const w = Math.floor((B - g * (sut[r] + 1)) / sut[r]), y = ust + r * (h + g);
    for (let c = 0; c < sut[r]; c++, i++) {
      const x = g + c * (w + g), t = grupAdi(l[i].ad), bt = Math.min(110, (w - 50) / (genislik(t) + 0.22));
      p.push({ input: { create: { width: w, height: h, channels: 3, background: '#ffffff' } }, left: x, top: y }, { input: await kutucuk(l[i].k, w, h - 170), left: x, top: y });
      s += kutu(t, x + w / 2, y + h - 158 + (130 - bt) / 2, bt, '#ffffff', SIYAH, 0).svg;
      if (l[i].sayi >= 20) { const n = sade(l[i].sayi) + '+', bn = 115; s += kutu(n, x + w - 20 - ((genislik(n) + 0.22) * bn) / 2, y + 26, bn, YESIL, SIYAH, 3).svg; }
    }
  }
  const b1 = sigdir("WHAT'S INSIDE", 330, 2500), alt = sade(setSayi) + '+ SETS IN ' + l.length + ' FOLDERS';
  s += kutu("WHAT'S INSIDE", 1500, 60, b1, PEMBE, SIYAH, -1).svg + kutu(alt, 1500, 66 + b1 * 0.94, 150, YESIL, SIYAH, -1).svg;
  return bas([...p, { input: svg(s), left: 0, top: 0 }], '#f3ecff');
}

export async function anaOmur(b: Bundle, png: number, K: Kesik[]): Promise<Buffer> {
  const pngSayi = png >= 1000 ? Math.floor(png / 500) * 500 : Math.floor(png / 100) * 100;
  const satir = [b.vaat + '+ DESIGNS TODAY', 'NEW SETS ADDED FOR FREE', 'SAME LINK - NOTHING TO REBUY', b.yalnizPng ? 'TRANSPARENT PNG FILES' : pngSayi >= 100 ? 'JPG FILES + ' + pngSayi + '+ IN PNG' : 'HIGH RESOLUTION JPG FILES', 'COMMERCIAL USE'];
  let s = kutu('BUY ONCE', 1500, 110, 430, PEMBE, SIYAH, -1).svg + kutu('KEEP IT FOR LIFE', 1500, 515, 290, PEMBE, '#ffffff', -1).svg, y = 930;
  for (const m of satir) { s += kutu(m, 1500, y, Math.min(170, 2600 / (genislik(m) + 0.22)), YESIL, SIYAH, 0).svg; y += 195; }
  return bas([...(await diz(K, 2960, 1010)), { input: svg(s + marka(2872, 104)), left: 0, top: 0 }], '#ffffff');
}

export async function anaTarz(k: Buffer[]): Promise<Buffer> {
  const y: [number, number, number, number][] = [[0, 0, 1490, 1490], [1510, 0, 1490, 1490], [0, 1510, 990, 1490], [1010, 1510, 980, 1490], [2010, 1510, 990, 1490]];
  const p: P[] = await Promise.all(k.slice(0, 5).map(async (x, i) => ({ input: await kutucuk(x, y[i][2], y[i][3]), left: y[i][0], top: y[i][1] }))), t = 'MANY STYLES INSIDE';
  return bas([...p, { input: svg(kutu(t, 1500, 1340, sigdir(t, 290, 2800), PEMBE, SIYAH, -1).svg), left: 0, top: 0 }], '#f3ecff');
}

/** Asil dosyadan keser: kapakta buyuk durur, kucuk resim bulanik kalir. */
async function kes(x: Aday): Promise<Kesik | null> {
  try {
    const asil = await serviceDosyaIndir(x.id).catch(() => x.k);
    const b = await sharp(asil).rotate().flatten({ background: '#ffffff' }).resize(1932, 1932, { fit: 'inside' }).toColourspace('srgb').jpeg({ quality: 96 }).toBuffer();
    const k = await zeminiKes(b, 1500), o = k.w / k.h;
    return o < 0.3 || o > 2.1 || k.h < 350 ? null : k;
  } catch (e) { console.error('[bundle-ana] kesim', x.id, e); return null; }
}

/** Dort ana resim, Etsy'deki sirasiyla. */
export async function anaResimler(b: Bundle, p: Plan, klasorId: string, tohum: number, adim: (t: string) => Promise<void> = async () => {}): Promise<Buffer[]> {
  await adim('Çizimler toplanıyor');
  const a = await adaylar(klasorId, tohum);
  if (a.length < 8) throw new Error('Yeterli çizim bulunamadı, yeniden dene');
  await adim('En güzelleri seçiliyor');
  const s = await anaSec(b, a);
  await adim('Kapak yapılıyor');
  const K: { k: Kesik; alt: boolean }[] = [];
  for (let i = 0; i < s.karakter.length && K.length < 9; i += 2) {
    const l = s.karakter.slice(i, i + 2), r = await Promise.all(l.map((n) => kes(a[n])));
    r.forEach((k, n) => { if (k) K.push({ k, alt: a[l[n]].alt }); });
  }
  if (K.length < 4) throw new Error('Kapak için beyaz zeminli yeterli çizim çıkmadı, yeniden dene');
  // Ayaklari kesik cizim ust siraya: alti yazinin arkasinda kalir
  const ilk = K.slice(0, 6), kac = Math.ceil(ilk.length / 2), dizili = [...ilk.filter((x) => x.alt), ...ilk.filter((x) => !x.alt)];
  const ust = dizili.slice(0, kac).map((x) => x.k), altS = dizili.slice(kac).map((x) => x.k), omur = [...K.slice(6), ...K.slice(0, 6)].filter((x, i, l) => l.indexOf(x) === i && !x.alt).slice(0, 3).map((x) => x.k);
  const sayi = new Map(p.gruplar.map((g) => [g.ad, g.setler.reduce((t, x) => t + (x.adet || 5), 0)]));
  const kapak = await anaKapak(b.ad, ust, altS);
  const icinde = await anaIcinde(p.set, [...s.kutu].map(([ad, i]) => ({ ad, sayi: sayi.get(ad) || 0, k: a[i].k })));
  const lifetime = await anaOmur(b, p.png, omur.length ? omur : ust);
  // Tarzlar: kapaktakiler tekrar etmesin
  const kapakta = new Set(s.karakter.slice(0, 6)), tarz = [...s.tarz.filter((i) => !kapakta.has(i)), ...s.tarz.filter((i) => kapakta.has(i))].slice(0, 5);
  return [kapak, icinde, lifetime, await anaTarz(tarz.map((i) => a[i].k))];
}
