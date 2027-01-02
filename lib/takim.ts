import sharp from 'sharp';
import zemin from './takim-zemin.json';
import { PEMBE, SIYAH, YESIL, genislik, kutu, sigdir, temizle } from './kapak';
import type { Takim } from './takim-liste';

// =====================================================================
// TAKIM SETI GORSELLERI: cizimleri kesilmis kagit bebek gibi gosterir.
//   takimKapak  : kapak, karakterler bir arada (telefonda gorunen orta %80 icinde)
//   takimGorsel : deftere yapistirilmis hali, masada kesilmis hali, setin tamami
// Fotograf gibi duran zeminler dijitaldir (lib/takim-zemin.json), aciklamada soylenir.
// =====================================================================
const BOY = 3000;
export interface Kagit { data: Buffer; w: number; h: number }

/** Kare uzaklik (Felzenszwalb): dolu noktalara en yakin mesafe. Yuvarlak genisletme icin. */
function uzaklik(dolu: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e12, d = new Float32Array(w * h), m = Math.max(w, h);
  const f = new Float64Array(m), o = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  const tek = (n: number) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; o[q] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = dolu[y * w + x] ? 0 : 1e9; tek(h); for (let y = 0; y < h; y++) d[y * w + x] = o[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = d[y * w + x]; tek(w); for (let x = 0; x < w; x++) d[y * w + x] = o[x]; }
  return d;
}
export const buyut = (a: Uint8Array, w: number, h: number, r: number) => { const d = uzaklik(a, w, h), o = new Uint8Array(a.length); for (let i = 0; i < o.length; i++) o[i] = d[i] <= r * r ? 1 : 0; return o; };
const ters = (a: Uint8Array) => a.map((x) => 1 - x) as Uint8Array;
export const kucult = (a: Uint8Array, w: number, h: number, r: number) => ters(buyut(ters(a), w, h, r));

/** Baslangic noktalarindan bagli alan. */
function doldur(gecer: (i: number) => boolean, bas: number[], w: number, h: number): { alan: Uint8Array; say: number } {
  const alan = new Uint8Array(w * h), y = new Int32Array(w * h); let n = 0, say = 0;
  const ekle = (i: number) => { if (!alan[i] && gecer(i)) { alan[i] = 1; y[n++] = i; } };
  bas.forEach(ekle);
  while (n) { const i = y[--n], x = i % w; say++; if (x) ekle(i - 1); if (x < w - 1) ekle(i + 1); if (i >= w) ekle(i - w); if (i < w * (h - 1)) ekle(i + w); }
  return { alan, say };
}
const kenarlar = (w: number, h: number) => { const o: number[] = []; for (let x = 0; x < w; x++) o.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) o.push(y * w, y * w + w - 1); return o; };
export const delikKapat = (a: Uint8Array, w: number, h: number) => ters(doldur((i) => !a[i], kenarlar(w, h), w, h).alan);

/** Beyaz zeminli cizimi, cevresinde beyaz kagit payi olan kesilmis bebege cevirir. Yerdeki cizikler atilir. */
export async function kagitKes(girdi: Buffer): Promise<Kagit> {
  const P = 44, S = 1024;
  const { data: a, info } = await sharp(girdi).flatten({ background: '#ffffff' }).resize(S, S, { fit: 'inside' }).removeAlpha().toColourspace('srgb')
    .extend({ top: P, bottom: P, left: P, right: P, background: '#ffffff' }).raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, n = w * h;
  // Zemin hafif krem gelebilir: ust seridin rengine gore beyaza cekilir
  const orta = [0, 1, 2].map((k) => { const l: number[] = []; for (let y = P + 4; y < P + 30; y += 3) for (let x = P + 4; x < w - P - 4; x += 5) l.push(a[(y * w + x) * 3 + k]); l.sort((p, q) => p - q); return l[l.length >> 1]; });
  const kaz = orta.map((x) => (x > 225 ? 255 / x : 1));
  const enAz = new Uint8Array(n), m = new Uint8Array(n), koyu = new Uint8Array(n), dik = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let k = 255, u = 0; for (let c = 0; c < 3; c++) { const v = Math.min(255, a[i * 3 + c] * kaz[c]); a[i * 3 + c] = v; if (v < k) k = v; if (v > u) u = v; }
    enAz[i] = k; m[i] = k < 239 ? 1 : 0; dik[i] = k < 105 || u - k > 60 ? 1 : 0;
  }
  if (m.reduce((t: number, x) => t + x, 0) > n * 0.8) throw new Error('Zemini beyaz değil');
  // Ayak hizasi: tek tuk noktalar sayilmasin
  let alt = h - 1; for (; alt > 0; alt--) { let s = 0; for (let x = 0; x < w; x++) s += m[alt * w + x]; if (s > 20) break; }
  const y0 = Math.max(0, alt - 97);
  const { data: bul } = await sharp(Buffer.from(enAz), { raw: { width: w, height: h, channels: 1 } }).blur(3.5).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < n; i++) koyu[i] = bul[i] < 180 ? 1 : 0;
  const govde = buyut(kucult(koyu, w, h, 9), w, h, 11);
  let dolu = delikKapat(kucult(buyut(m, w, h, 4), w, h, 4), w, h);
  // Ayak hizasinda ince yatay cizikler gider; semsiye ucu, baston gibi dik parcalar kalir
  for (let x = 0; x < w; x++) for (let y = y0; y < h;) {
    if (!dik[y * w + x]) { if (!govde[y * w + x]) dolu[y * w + x] = 0; y++; continue; }
    let ust = y, son = y; while (ust > 0 && dik[(ust - 1) * w + x]) ust--; while (son < h - 1 && dik[(son + 1) * w + x]) son++;
    for (; y <= son; y++) if (!govde[y * w + x] && son - ust < 34) dolu[y * w + x] = 0;
  }
  dolu = delikKapat(kucult(buyut(dolu, w, h, 5), w, h, 5), w, h);
  // En buyuk parca
  const gor = new Uint8Array(n); let en: Uint8Array | null = null, enS = 0;
  for (let i = 0; i < n; i++) if (dolu[i] && !gor[i]) { const p = doldur((k) => dolu[k] === 1, [i], w, h); for (let k = 0; k < n; k++) if (p.alan[k]) gor[k] = 1; if (p.say > enS) { enS = p.say; en = p.alan; } if (p.say > n * 0.12) break; }
  if (!en || enS < n * 0.03) throw new Error('Karakter bulunamadı');
  dolu = en;
  const pay = delikKapat(kucult(buyut(dolu, w, h, 26), w, h, 14), w, h);
  const yumusat = async (x: Uint8Array, s: number) => (await sharp(Buffer.from(x.map((k) => k * 255)), { raw: { width: w, height: h, channels: 1 } }).blur(s).extractChannel(0).raw().toBuffer());
  const kenar = await yumusat(pay, 4), ic = await yumusat(dolu, 0.8);
  const o = Buffer.alloc(n * 4); let x0 = w, x1 = 0, yy0 = h, yy1 = 0;
  for (let i = 0; i < n; i++) {
    const al = Math.max(0, Math.min(255, (kenar[i] - 128) * 7 + 128)), t = ic[i] / 255;
    for (let c = 0; c < 3; c++) o[i * 4 + c] = Math.min([254, 252, 248][c], a[i * 3 + c] * t + 255 * (1 - t));
    o[i * 4 + 3] = al;
    if (al > 20) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < yy0) yy0 = y; if (y > yy1) yy1 = y; }
  }
  const kw = x1 - x0 + 1, kh = yy1 - yy0 + 1;
  return { data: await sharp(o, { raw: { width: w, height: h, channels: 4 } }).extract({ left: x0, top: yy0, width: kw, height: kh }).png({ compressionLevel: 1 }).toBuffer(), w: kw, h: kh };
}

export interface Yer { cx: number; alt?: number; cy?: number; h: number; enG: number; aci: number }
export const svg = (s: string, w: number, h = w) => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '">' + s + '</svg>');

/** Bir parcayi golgesiyle birlikte koyar. alt: ayaginin geldigi yer, cy: orta noktasi. sinir: tasamayacagi sol ve sag. */
export async function koy(liste: sharp.OverlayOptions[], tuval: number, k: { data: Buffer; w: number; h: number }, y: Yer, golge = 1, sinir?: [number, number]) {
  const o = Math.min(y.h / k.h, y.enG / k.w), W = Math.round(k.w * o), H = Math.round(k.h * o), oran = tuval / 2000, P = Math.round(60 * oran);
  const { data, info } = await sharp(await sharp(k.data).resize(W, H, { fit: 'fill' }).png({ compressionLevel: 1 }).toBuffer())
    .rotate(y.aci, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).extend({ top: P, bottom: P, left: P, right: P, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 1 }).toBuffer({ resolveWithObject: true });
  let sol = Math.round(y.cx - info.width / 2);
  if (sinir) sol = Math.round(Math.min(Math.max(sol, sinir[0] - P), sinir[1] + P - info.width));
  const tepe = Math.round(y.alt !== undefined ? y.alt - info.height + P : (y.cy || 0) - info.height / 2);
  const alfa = await sharp(data).extractChannel(3).raw().toBuffer();
  const g = async (blur: number, kat: number) => {
    const bul = await sharp(alfa, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(blur).extractChannel(0).raw().toBuffer();
    const b = Buffer.alloc(bul.length * 4);
    for (let i = 0; i < bul.length; i++) { b[i * 4] = 28; b[i * 4 + 1] = 18; b[i * 4 + 2] = 12; b[i * 4 + 3] = Math.round(bul[i] * kat * golge); }
    return sharp(b, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 1 }).toBuffer();
  };
  const [g1, g2] = await Promise.all([g(16 * oran, 0.42), g(3.5 * oran, 0.34)]);
  // Tuvalden tasan kisim kirpilir (sharp tasmaya izin vermez)
  const ekle = async (b: Buffer, x: number, yy: number) => {
    const l = Math.max(0, -x), t = Math.max(0, -yy), gw = Math.min(info.width - l, tuval - Math.max(0, x)), gh = Math.min(info.height - t, tuval - Math.max(0, yy));
    if (gw > 1 && gh > 1) liste.push({ input: await sharp(b).extract({ left: l, top: t, width: gw, height: gh }).png({ compressionLevel: 1 }).toBuffer(), left: Math.max(0, x), top: Math.max(0, yy) });
  };
  await ekle(g1, sol + Math.round(10 * oran), tepe + Math.round(14 * oran)); await ekle(g2, sol + Math.round(3 * oran), tepe + Math.round(4 * oran)); await ekle(data, sol, tepe);
}
/** Hafif krem gelen zemini beyaza ceker (kare iz kalmasin). */
async function beyazlat(b: Buffer): Promise<Buffer> {
  const o = await sharp(b).flatten({ background: '#ffffff' }).toColourspace('srgb').resize(1024, 1024, { fit: 'inside' }).toBuffer();
  const k = (await sharp(await sharp(o).extract({ left: 0, top: 0, width: 200, height: 24 }).png().toBuffer()).stats()).channels.slice(0, 3).map((c) => (c.mean > 225 ? 256.5 / c.mean : 1));
  return sharp(o).removeAlpha().linear(k, [0, 0, 0]).toBuffer();
}
const kesHepsi = async (l: Buffer[], en: number): Promise<Kagit[]> => { const o: Kagit[] = []; for (const b of l) { if (o.length >= en) break; try { o.push(await kagitKes(b)); } catch (e) {} } return o; };

const YERLER: Record<number, Yer[]> = {
  1: [{ cx: 1500, alt: 2150, h: 2030, enG: 1700, aci: -1 }],
  2: [{ cx: 960, alt: 2150, h: 1900, enG: 1200, aci: 2 }, { cx: 2060, alt: 2150, h: 1900, enG: 1200, aci: -2 }],
  3: [{ cx: 760, alt: 2140, h: 1640, enG: 960, aci: 3 }, { cx: 2240, alt: 2140, h: 1640, enG: 960, aci: -3 }, { cx: 1500, alt: 2190, h: 1980, enG: 1180, aci: -1 }],
  4: [{ cx: 1010, alt: 1640, h: 1540, enG: 1050, aci: 3 }, { cx: 1990, alt: 1640, h: 1540, enG: 1050, aci: -3 }, { cx: 860, alt: 2190, h: 1420, enG: 1060, aci: 2 }, { cx: 2130, alt: 2190, h: 1420, enG: 1060, aci: -2 }],
  5: [{ cx: 985, alt: 1640, h: 1540, enG: 1050, aci: 3 }, { cx: 2010, alt: 1640, h: 1560, enG: 1050, aci: -3 }, { cx: 700, alt: 2170, h: 1340, enG: 900, aci: 3 }, { cx: 2290, alt: 2170, h: 1340, enG: 900, aci: -2 }, { cx: 1490, alt: 2200, h: 1400, enG: 900, aci: -1 }],
};

/** Kapak: aile bir arada, yazi altta (ust sag kalp, alt sag oynat dugmesi yaziya binmez). Son resim onde ortada. */
export async function takimKapak(g: { resimler: Buffer[]; satir1: string; satir2: string; adet: number; format: string }): Promise<Buffer> {
  const K = await kesHepsi(g.resimler, 5);
  if (K.length === 0) throw new Error('Kapak için kullanılabilir resim yok');
  const p: sharp.OverlayOptions[] = [], y = YERLER[K.length];
  for (let i = 0; i < K.length; i++) await koy(p, BOY, K[i], y[i], 1, [335, 2665]);
  const s1 = temizle(g.satir1.toUpperCase()) || 'PAPER DOLLS', s2 = temizle(g.satir2.toUpperCase());
  const b1 = sigdir(s1, 340, 2260), b2 = s2 ? sigdir(s2, 230, 2000) : 0, a = (g.adet ? g.adet + ' ' : '') + g.format, c = 'COMMERCIAL USE', b3 = 135;
  let u = 2835 - (b1 * 0.94 + (s2 ? b2 * 0.94 - 6 : 0) + b3 * 0.94 + 4);
  const k1 = kutu(s1, 1500, u, b1, PEMBE, SIYAH, -1); let yazi = k1.svg; u += k1.kh - 6;
  if (s2) { const k2 = kutu(s2, 1500, u, b2, PEMBE, '#ffffff', -1); yazi += k2.svg; u += k2.kh; }
  u += 8;
  const A = (genislik(a) + 0.22) * b3, C = (genislik(c) + 0.22) * b3, bas = 1500 - (A + C + 26) / 2;
  yazi += kutu(a, bas + A / 2, u, b3, YESIL, SIYAH, -1).svg + kutu(c, bas + A + 26 + C / 2, u, b3, YESIL, SIYAH, -1).svg + kutu('SuzyFlowArt', 1500, 2882, 88, SIYAH, '#ffffff', 0).svg;
  p.push({ input: svg(yazi, BOY), left: 0, top: 0 });
  const fon = svg('<defs><radialGradient id="g" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#faf4e8"/><stop offset="1" stop-color="#e6dbc7"/></radialGradient></defs><rect width="3000" height="3000" fill="url(#g)"/>', BOY);
  return sharp(fon).flatten({ background: '#f6efe0' }).composite(p).withMetadata({ density: 300 }).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer();
}

/** Kenarlari testere gibi kesilmis cizgili kagit. */
function desenliKagit(w: number, h: number, renk: string, capraz: boolean): Buffer {
  const D = 22, n: string[] = [];
  for (let y = 0; y <= h; y += D) n.push((((y / D) % 2) * 14).toFixed(0) + ',' + y);
  for (let y = Math.floor(h / D) * D; y >= 0; y -= D) n.push((w - ((y / D) % 2) * 14).toFixed(0) + ',' + y);
  let c = ''; for (let x = capraz ? -h : 24; x < w; x += 44) c += '<path d="M' + x + ' 0 L' + (x + (capraz ? h : 0)) + ' ' + h + '" stroke="#ffffff" stroke-opacity=".3" stroke-width="4"/>';
  return svg('<defs><clipPath id="k"><polygon points="' + n.join(' ') + '"/></clipPath></defs><g clip-path="url(#k)"><rect width="' + w + '" height="' + h + '" fill="' + renk + '"/>' + c + '</g>', w, h);
}

/** Uc gorsel: defterde, masada, setin tamami. secili: kapaga giren temiz resimler, hepsi: satistaki 30. */
export async function takimGorsel(t: Takim, secili: Buffer[], hepsi: Buffer[]): Promise<Buffer[]> {
  const K = await kesHepsi([...secili, ...hepsi], 6);
  if (K.length < 6) throw new Error('Yeterli temiz karakter yok');
  const S = 2000, B = (n: 'defter' | 'masa') => sharp(Buffer.from((zemin as any)[n], 'base64')).resize(S, S, { kernel: 'cubic' }).toBuffer();
  const bitir = (b: Buffer, p: sharp.OverlayOptions[]) => sharp(b).composite(p).withMetadata({ density: 300 }).jpeg({ quality: 91, chromaSubsampling: '4:4:4' }).toBuffer();
  const cikti: Buffer[] = [];
  { // 1) deftere yapistirilmis iki karakter
    const p: sharp.OverlayOptions[] = [];
    const kagit = async (r: string, c: boolean) => ({ data: await sharp(desenliKagit(620, 890, r, c)).png().toBuffer(), w: 620, h: 890 });
    await koy(p, S, await kagit(t.renk[0], false), { cx: 600, cy: 985, h: 890, enG: 640, aci: -2 }, 0.6);
    await koy(p, S, await kagit(t.renk[1], true), { cx: 1375, cy: 965, h: 880, enG: 640, aci: 2 }, 0.6);
    const bant = { data: await sharp(svg('<rect width="250" height="64" fill="' + t.renk[2] + '" fill-opacity=".84"/>', 250, 64)).png().toBuffer(), w: 250, h: 64 };
    await koy(p, S, bant, { cx: 395, cy: 585, h: 64, enG: 250, aci: -24 }, 0.35); await koy(p, S, bant, { cx: 1580, cy: 565, h: 64, enG: 250, aci: 22 }, 0.35);
    await koy(p, S, K[0], { cx: 610, cy: 1030, h: 1030, enG: 690, aci: -3 }); await koy(p, S, K[1], { cx: 1370, cy: 1010, h: 1030, enG: 690, aci: 3 });
    cikti.push(await bitir(await B('defter'), p));
  }
  { // 2) masada kesilmis dort karakter
    const p: sharp.OverlayOptions[] = [], y: [number, number, number][] = [[1240, 590, 4], [680, 600, -4], [670, 1420, -3], [1210, 1430, 3]];
    for (let i = 0; i < 4; i++) await koy(p, S, K[i + 2], { cx: y[i][0], cy: y[i][1], h: 830, enG: 620, aci: y[i][2] });
    cikti.push(await bitir(await B('masa'), p));
  }
  { // 3) setin tamami: alici ne aldigini gorur
    const l = hepsi.slice(0, 30), sut = l.length > 20 ? 6 : 5, sat = Math.ceil(l.length / sut), ust = 420, H = Math.floor(Math.min((BOY - 60) / sut, (BOY - ust - 40) / sat)), sol = (BOY - H * sut) / 2, bosY = (BOY - ust - 30 - H * sat) / 2;
    const p: sharp.OverlayOptions[] = [];
    for (let i = 0; i < l.length; i++) {
      const r = await sharp(await beyazlat(l[i])).trim({ threshold: 18 }).resize(H - 26, H - 26, { fit: 'contain', background: '#ffffff' }).jpeg({ quality: 92 }).toBuffer();
      p.push({ input: r, left: Math.round(sol + (i % sut) * H + 13), top: Math.round(ust + bosY + Math.floor(i / sut) * H + 13) });
    }
    const a = 'ALL ' + l.length + ' DESIGNS', c = temizle(t.satir1);
    p.push({ input: svg(kutu(a, 1500, 70, sigdir(a, 210, 2200), PEMBE, SIYAH, -1).svg + kutu(c, 1500, 268, sigdir(c, 120, 2000), YESIL, SIYAH, -1).svg, BOY), left: 0, top: 0 });
    cikti.push(await sharp({ create: { width: BOY, height: BOY, channels: 3, background: '#ffffff' } }).composite(p).withMetadata({ density: 300 }).jpeg({ quality: 91 }).toBuffer());
  }
  return cikti;
}
