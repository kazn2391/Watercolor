import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import zemin from './takim-zemin.json';
import { PEMBE, SIYAH, YESIL, kutu, sigdir, temizle } from './kapak';
import { buyut, delikKapat, koy, kucult, svg } from './takim';
import { claudeJson } from './claude-json';
import { type Kit, parcaYazi } from './efemera-liste';

// =====================================================================
// EFEMERA KITI GORSELLERI: 9 parcalik sayfalari parcalarina ayirir, sayar, kapak ve tanitim gorsellerini yapar.
//   parcalariKes : sayfadaki parcalar, cevresinde beyaz kagit payi olan kesilmis halde
//   parcaSay     : sayfada gercekten kac ayri parca var (ilandaki sayi buradan gelir)
//   kitSayfa     : basilacak US Letter sayfa, 300 DPI
//   kitKapak / kitGorsel / kitPdf
// Fotograf gibi duran zeminler dijitaldir, aciklamada soylenir.
// =====================================================================
export interface Parca { data: Buffer; w: number; h: number; bos: boolean }
const EN = 1344, BOYU = 1728, SAYFA_W = 2550, SAYFA_H = 3300;

/** Sayfayi kucultup zeminden ayirir. oran: 1 tam boy, 0.5 yalniz sayim icin. */
async function ayir(girdi: Buffer, oran: number) {
  const { data: a, info } = await sharp(girdi).flatten({ background: '#ffffff' }).resize(Math.round(EN * oran), Math.round(BOYU * oran), { fit: 'inside' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, n = w * h;
  const bg = [0, 1, 2].map((k) => { const l: number[] = []; for (const y of [0, 1, 2, 3, h - 4, h - 3, h - 2, h - 1]) for (let x = 0; x < w; x += 3) l.push(a[(y * w + x) * 3 + k]); l.sort((p, q) => p - q); return l[l.length >> 1]; });
  const bo = (bg[0] + bg[1] + bg[2]) / 3, zem = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = a[i * 3], g = a[i * 3 + 1], b = a[i * 3 + 2], d = Math.max(Math.abs(r - bg[0]), Math.abs(g - bg[1]), Math.abs(b - bg[2])), koyu = bo - (r + g + b) / 3;
    zem[i] = d < 9 || (Math.max(r, g, b) - Math.min(r, g, b) < 14 && koyu < 26 && koyu > -9) ? 1 : 0; // ikinci kosul: yumusak golge
  }
  // Kenardan baslayip zeminde gezilen yer disaridir; parcanin icindeki beyazlar parcaya ait kalir
  const dis = new Uint8Array(n), y_ = new Int32Array(n); let s = 0;
  const ekle = (i: number) => { if (!dis[i] && zem[i]) { dis[i] = 1; y_[s++] = i; } };
  for (let x = 0; x < w; x++) { ekle(x); ekle((h - 1) * w + x); } for (let y = 0; y < h; y++) { ekle(y * w); ekle(y * w + w - 1); }
  while (s) { const i = y_[--s], x = i % w; if (x) ekle(i - 1); if (x < w - 1) ekle(i + 1); if (i >= w) ekle(i - w); if (i < n - w) ekle(i + w); }
  let m = dis.map((x) => 1 - x) as Uint8Array;
  m = delikKapat(buyut(kucult(m, w, h, 2 * oran), w, h, 2 * oran), w, h);
  // Yakin parcaciklar (ip, yaprak) ayni parcadir
  const g = buyut(m, w, h, 7 * oran), et = new Int32Array(n), kutular: { no: number; alan: number; x0: number; y0: number; x1: number; y1: number }[] = [];
  let no = 0;
  for (let b = 0; b < n; b++) {
    if (!g[b] || et[b]) continue;
    const k = { no: ++no, alan: 0, x0: w, y0: h, x1: 0, y1: 0 }; let t = 0; y_[t++] = b; et[b] = no;
    while (t) {
      const i = y_[--t], x = i % w, y = (i / w) | 0;
      if (m[i]) { k.alan++; if (x < k.x0) k.x0 = x; if (x > k.x1) k.x1 = x; if (y < k.y0) k.y0 = y; if (y > k.y1) k.y1 = y; }
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && g[j] && !et[j]) { et[j] = no; y_[t++] = j; }
    }
    if (k.alan > n * 0.0035 && k.alan < n * 0.45) kutular.push(k);
  }
  return { a, m, et, w, h, bg, kutular };
}

export const parcaSay = async (sayfa: Buffer): Promise<number> => (await ayir(sayfa, 0.5)).kutular.length;

/** Sayfadaki parcalari keser. Sayfanin kenarina degen (yarim kalmis) parcalar alinmaz. */
export async function parcalariKes(sayfa: Buffer): Promise<Parca[]> {
  const { a, m, et, w, h, bg, kutular } = await ayir(sayfa, 1), K = 34, o: Parca[] = [];
  const kaz = bg.map((x) => (x > 225 ? 255 / x : 1));
  for (const k of kutular) {
    if (k.x0 < 3 || k.y0 < 3 || k.x1 > w - 4 || k.y1 > h - 4) continue;
    const W = k.x1 - k.x0 + 1 + 2 * K, H = k.y1 - k.y0 + 1 + 2 * K, ic = new Uint8Array(W * H);
    for (let y = k.y0; y <= k.y1; y++) for (let x = k.x0; x <= k.x1; x++) { const i = y * w + x; if (m[i] && et[i] === k.no) ic[(y - k.y0 + K) * W + x - k.x0 + K] = 1; }
    const pay = buyut(delikKapat(kucult(buyut(ic, W, H, 14), W, H, 14), W, H), W, H, 11);
    const yum = async (q: Uint8Array, s: number) => sharp(Buffer.from(q.map((x) => x * 255)), { raw: { width: W, height: H, channels: 1 } }).blur(s).extractChannel(0).raw().toBuffer();
    const [kenar, dolu] = await Promise.all([yum(pay, 1.3), yum(ic, 0.9)]);
    const r = Buffer.alloc(W * H * 4); let acik = 0, say = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const j = y * W + x, sx = x + k.x0 - K, sy = y + k.y0 - K, t = dolu[j] / 255, i = (sy * w + sx) * 3, var_ = sx >= 0 && sy >= 0 && sx < w && sy < h;
      for (let c = 0; c < 3; c++) r[j * 4 + c] = var_ ? Math.min(255, a[i + c] * kaz[c]) * t + 255 * (1 - t) : 255;
      r[j * 4 + 3] = kenar[j];
      if (ic[j] && var_) { say++; if (Math.min(a[i], a[i + 1], a[i + 2]) > 196) acik++; }
    }
    o.push({ data: await sharp(r, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 1 }).toBuffer(), w: W, h: H, bos: say > W * H * 0.34 && acik > say * 0.56 });
  }
  return o;
}

/** Secilen sayfalarin parcalari: resimli olanlar sayfalardan sirayla karisik, bos etiketler ayri. */
export async function kitParcalari(sayfalar: Buffer[]): Promise<{ resimli: Parca[]; bos: Parca[] }> {
  const l: Parca[][] = [];
  for (const s of sayfalar) try { l.push(await parcalariKes(s)); } catch (e) { console.error('[efemera] kes', e); }
  const sirali: Parca[] = [];
  for (let i = 0; i < Math.max(0, ...l.map((x) => x.length)); i++) for (const x of l) if (x[i]) sirali.push(x[i]);
  return { resimli: sirali.filter((x) => !x.bos), bos: sirali.filter((x) => x.bos) };
}

/** Basilacak sayfa: US Letter, 300 DPI, zemin tam beyaz. */
export async function kitSayfa(girdi: Buffer): Promise<Buffer> {
  const d = await sharp(girdi).flatten({ background: '#ffffff' }).toColourspace('srgb').removeAlpha().toBuffer();
  const m = await sharp(d).metadata();
  const k = (await sharp(await sharp(d).extract({ left: 0, top: 0, width: m.width!, height: 6 }).png().toBuffer()).stats()).channels.slice(0, 3).map((c) => (c.mean > 225 ? 256.5 / c.mean : 1));
  return sharp(d).linear(k, [0, 0, 0]).resize(SAYFA_W, SAYFA_H, { fit: 'contain', background: '#ffffff', kernel: 'lanczos3' }).sharpen({ sigma: 0.9, m1: 0.4, m2: 1.4 })
    .withMetadata({ density: 300 }).jpeg({ quality: 90, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
}

/** Butun sayfalar tek PDF'te, US Letter. */
export async function kitPdf(ad: string, sayi: number, al: (i: number) => Promise<Buffer>): Promise<Buffer> {
  const p = await PDFDocument.create();
  p.setTitle(ad); p.setAuthor('SuzyFlowArt');
  for (let i = 0; i < sayi; i++) p.addPage([612, 792]).drawImage(await p.embedJpg(await al(i)), { x: 0, y: 0, width: 612, height: 792 });
  return Buffer.from(await p.save());
}

/** Kapaga girecek sayfalari sectirir, kusurlu sayfalari buldurur (iki buyuk numarali tabaka). */
export async function kitSec(sayfalar: Buffer[], konu: string): Promise<{ sira: number[]; satir1: string; satir2: string; kusurlu: number[]; uyari?: string }> {
  const n = sayfalar.length, W = 380, H = 489, SUT = 6, TEK = 18, tabaka: Buffer[] = [];
  const yedek = { sira: sayfalar.map((_, i) => i).slice(0, 4).concat(n > 5 ? [n - 1] : []), satir1: '', satir2: '', kusurlu: [] as number[] };
  try {
    for (let b = 0; b < n; b += TEK) {
      const l = sayfalar.slice(b, b + TEK);
      const p = await Promise.all(l.map(async (x, i) => ({ input: await sharp(x).flatten({ background: '#fff' }).resize(W - 8, H - 8, { fit: 'contain', background: '#fff' }).jpeg({ quality: 82 }).toBuffer(), left: (i % SUT) * W + 4, top: Math.floor(i / SUT) * H + 4 })));
      tabaka.push(await sharp({ create: { width: SUT * W, height: Math.ceil(l.length / SUT) * H, channels: 3, background: '#333333' } }).composite(p).jpeg({ quality: 82 }).toBuffer());
    }
    const j = await claudeJson([
      ...tabaka.map((d) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: d.toString('base64') } })),
      { type: 'text', text: 'These contact sheets show ' + n + ' printable pages of one junk journal ephemera kit (' + konu + '). Pages are numbered 1 to ' + n + ', left to right, top to bottom, ' + SUT + ' per row; the second picture starts with page ' + (TEK + 1) + '.\n' +
        'Pick the 5 prettiest and most colorful pages for the shop cover: 4 pages with pictures and 1 page with blank labels or tags, all different in content.\n' +
        'Also list pages with clear defects: readable or garbled letters or words, pieces that overlap each other or are cut off at the page edge, broken animals, a photographed background instead of plain white, anything that looks like blood. Numbers on a clock face are fine.\n' +
        'Answer with JSON only: {"pick":[n,n,n,n,n],"defects":[n]}' },
    ], { maxTokens: 500, anahtar: 'pick', is: 'Resim kontrolü ve kapak' });
    const say = (a: any): number[] => Array.from(new Set((Array.isArray(a) ? a : []).map((x: any) => Number(x) - 1).filter((x: number) => Number.isInteger(x) && x >= 0 && x < n))) as number[];
    const sira = say(j.pick).slice(0, 5);
    return { ...yedek, sira: sira.length ? sira : yedek.sira, kusurlu: say(j.defects) };
  } catch (e: any) { return { ...yedek, uyari: String(e.message || e).slice(0, 200) }; }
}

// ---------------------------------------------------------------- kapak: ustte ve altta ikiser sira, ortada yazi
const YER: [number, number, number, number, boolean][] = [
  [150, 230, 430, -9, true], [560, 240, 450, 6, false], [960, 210, 440, -7, false], [1400, 250, 470, 5, false], [1830, 220, 450, -5, false], [2240, 300, 450, 7, true],
  [160, 690, 430, 7, false], [600, 660, 430, -6, false], [930, 590, 380, 12, false], [1215, 580, 410, -8, false], [1640, 640, 440, 8, false], [2080, 690, 450, -7, false],
  [170, 1730, 430, 6, true], [570, 1750, 450, -6, false], [1010, 1790, 450, 5, false], [1420, 1760, 420, -8, true], [1830, 1740, 440, 6, false], [2240, 1710, 420, 9, false],
  [160, 2170, 440, -6, false], [560, 2200, 440, 7, true], [960, 2200, 450, -5, false], [1330, 2190, 430, 8, false], [1700, 2190, 440, -9, false], [2080, 2200, 430, 6, true], [2330, 2170, 380, -12, false],
];
const fon = (k: Kit, S: number) => svg('<defs><radialGradient id="a"><stop offset="0" stop-color="' + k.zemin[0] + '"/><stop offset="1" stop-color="' + k.zemin[1] + '"/></radialGradient></defs><rect width="' + S + '" height="' + S + '" fill="url(#a)"/>', S);
const jpg = (b: Buffer, p: sharp.OverlayOptions[]) => sharp(b).composite(p).flatten({ background: '#ffffff' }).withMetadata({ density: 300 }).jpeg({ quality: 91, chromaSubsampling: '4:4:4' }).toBuffer();

/** Sirasi gelen parca; biri biterse oburunden, ikisi de biterse bastan alir. */
function dagit(r: Parca[], b: Parca[]) {
  let i = 0, j = 0;
  return (bos: boolean): Parca => { const bitti = bos ? j >= b.length : i >= r.length, l = bos !== bitti ? b : r; if (!l.length) return l === b ? r[i++ % r.length] : b[j++ % b.length]; return l === b ? b[j++ % b.length] : r[i++ % r.length]; };
}

export async function kitKapak(k: Kit, g: { resimli: Parca[]; bos: Parca[]; satir1: string; satir2: string; parca: number }): Promise<Buffer> {
  if (!g.resimli.length && !g.bos.length) throw new Error('Kapak için parça bulunamadı');
  const S = 2400, p: sharp.OverlayOptions[] = [], al = dagit(g.resimli, g.bos);
  for (const [cx, cy, en, aci, bos] of YER) await koy(p, S, al(bos), { cx, cy, h: en, enG: en, aci }, 0.8);
  const Y = (t: string, ust: number, boy: number, z: string, r: string, gen = 1880) => kutu(t, S / 2, ust, sigdir(t, boy, gen), z, r, -1.5);
  const s1 = temizle(g.satir1.toUpperCase()) || 'EPHEMERA', s2 = temizle(g.satir2.toUpperCase()) || 'JUNK JOURNAL KIT';
  const h1 = Y(s1, 0, 330, PEMBE, SIYAH).kh, h2 = Y(s2, 0, 240, PEMBE, '#ffffff').kh, h3 = Y('300+ PIECES', 0, 230, YESIL, SIYAH, 1350).kh;
  const u = Math.round(1180 - (h1 + h2 + h3) / 2);
  p.push({ input: svg(Y(s1, u, 330, PEMBE, SIYAH).svg + Y(s2, u + h1 - 4, 240, PEMBE, '#ffffff').svg + Y(parcaYazi(g.parca) + ' PIECES', u + h1 + h2 - 4, 230, YESIL, SIYAH, 1350).svg, S), left: 0, top: 0 });
  return jpg(fon(k, S), p);
}

/** Dort tanitim gorseli: ne aliyorsun, defterde, masada, butun sayfalar. */
export async function kitGorsel(k: Kit, g: { resimli: Parca[]; bos: Parca[]; parca: number; sayfalar: Buffer[]; secili: Buffer[] }): Promise<Buffer[]> {
  const o: Buffer[] = [], n = g.sayfalar.length;
  const sayfa = async (b: Buffer, w: number, h: number) => sharp(b).flatten({ background: '#ffffff' }).resize(w, h, { fit: 'contain', background: '#ffffff' }).toBuffer();
  const Z = (a: 'defter' | 'masa') => sharp(Buffer.from((zemin as any)[a], 'base64')).resize(2000, 2000, { kernel: 'cubic' }).toBuffer();
  { // 1) ne aliyorsun
    const S = 2400, p: sharp.OverlayOptions[] = [], l = [...g.secili, ...g.sayfalar].slice(0, 5), W = 850, H = 1093;
    const yer = [[480, 910, -11], [1920, 910, 11], [790, 840, -6], [1610, 840, 6], [1200, 810, 0]];
    for (let i = 0; i < l.length; i++) { const d = l.length - 1 - i; await koy(p, S, { data: await sharp(await sayfa(l[d], W, H)).png({ compressionLevel: 1 }).toBuffer(), w: W, h: H }, { cx: yer[i + 5 - l.length][0], cy: yer[i + 5 - l.length][1], h: H, enG: W, aci: yer[i + 5 - l.length][2] }, 1); }
    const sat: [string, number, string, string, number][] = [[n + ' PAGES TO PRINT', 290, PEMBE, SIYAH, 2000], [parcaYazi(g.parca) + ' PIECES TO CUT', 270, PEMBE, '#ffffff', 2000], ['JPG + PDF - US LETTER', 210, YESIL, SIYAH, 1750], ['BLANK LABELS TO WRITE ON', 170, SIYAH, '#ffffff', 1750]];
    let u = 1520, y = '';
    for (const [t, b, z, r, gen] of sat) { const q = kutu(t, S / 2, u, sigdir(t, b, gen), z, r, -1); y += q.svg; u += q.kh + 14; }
    p.push({ input: svg(y, S), left: 0, top: 0 });
    o.push(await jpg(fon(k, S), p));
  }
  { // 2) deftere yapistirilmis: altta bos kagitlar, ustunde resimler
    const S = 2000, p: sharp.OverlayOptions[] = [], al = dagit(g.resimli, g.bos);
    const yer: [number, number, number, number, boolean][] = [[570, 850, 620, -4, true], [1410, 1190, 620, 3, true], [395, 630, 330, -10, false], [770, 1290, 470, 5, false], [400, 1320, 400, -6, false], [1275, 730, 480, -4, false], [1620, 690, 340, 8, false], [1610, 1420, 350, -7, false], [1180, 1430, 340, 6, false]];
    for (const [cx, cy, en, aci, bos] of yer) await koy(p, S, al(bos), { cx, cy, h: en, enG: en, aci }, 0.9);
    o.push(await jpg(await Z('defter'), p));
  }
  { // 3) masada kesilmis parcalar
    const S = 2000, p: sharp.OverlayOptions[] = [], al = dagit([...g.resimli.slice(7), ...g.resimli.slice(0, 7)], g.bos);
    for (let i = 0; i < 12; i++) await koy(p, S, al([1, 5, 6, 10].includes(i)), { cx: [545, 955, 1345][i % 3], cy: [400, 790, 1180, 1580][Math.floor(i / 3)], h: 360, enG: 360, aci: [-5, 4, 6, 5, -4, -7, -3, 7, -5, 4, -6, 5][i] }, 1);
    o.push(await jpg(await Z('masa'), p));
  }
  { // 4) butun sayfalar: alici ne aldigini gorur
    const S = 3000, ust = 440, sut = n > 32 ? 8 : n > 20 ? 7 : 5, sat = Math.ceil(n / sut), W = Math.floor(Math.min((S - 80) / sut, ((S - ust - 50) / sat) * (EN / BOYU))), H = Math.floor((W * BOYU) / EN), bos = (S - ust - 40 - H * sat) / 2;
    const p: sharp.OverlayOptions[] = [];
    for (let i = 0; i < n; i++) { const r = Math.floor(i / sut), s = Math.min(sut, n - r * sut); p.push({ input: await sharp(await sayfa(g.sayfalar[i], W - 18, H - 18)).jpeg({ quality: 92 }).toBuffer(), left: Math.round((S - s * W) / 2 + (i % sut) * W + 9), top: Math.round(ust + bos + r * H + 9) }); }
    const a = 'ALL ' + n + ' PAGES', b = temizle(k.satir1) + ' KIT';
    p.push({ input: svg(kutu(a, S / 2, 70, sigdir(a, 220, 2200), PEMBE, SIYAH, -1).svg + kutu(b, S / 2, 276, sigdir(b, 125, 2000), YESIL, SIYAH, -1).svg, S), left: 0, top: 0 });
    o.push(await sharp({ create: { width: S, height: S, channels: 3, background: k.zemin[1] } }).composite(p).withMetadata({ density: 300 }).jpeg({ quality: 91 }).toBuffer());
  }
  return o;
}
