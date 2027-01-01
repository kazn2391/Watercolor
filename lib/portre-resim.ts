import sharp from 'sharp';
import { genislik, kutu, PEMBE, sigdir, SIYAH, YESIL } from './kapak';
import { satirla, svgCiz, veri, yaziGen, yaziSvg, type Font } from './paket-tuval';
import { ADET, type PortreKonu } from './portre-konu';

// Ozel portre ilan resimleri (2400 kare), SuzyFlowArt dili: beyaz zemin, neon kutular, yipranmis kalin yazi,
// kenardan tasan cizimler. Etsy telefonda kapagin ortadaki %80'ini gosterir: yazilar 270-2130 arasinda kalir.
// Yazi yapay zekaya cizdirilmez, yanlis harf cikmaz.
const B = 2400, M = B / 2, IC = 1860;
const MAVI = '#5fe6ea', MOR = '#cda2ff', MUR = '#16110d';

const sig = (s: string, f: Font, boy: number, gen: number) => Math.min(boy, (boy * gen) / yaziGen(s, f, boy));
const jpg = (g: string) => svgCiz(g, B, B).flatten({ background: '#ffffff' }).withMetadata({ density: 300 }).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer();
/** Kareye sigdirir. Tam kare degilse bosluk beyaz kalmaz, cizimin kendi kenar rengiyle dolar. */
export const kareCizim = async (b: Buffer, n: number): Promise<Buffer> => {
  const duz = await sharp(b).flatten({ background: '#ffffff' }).removeAlpha().toColourspace('srgb').png({ compressionLevel: 1 }).toBuffer(), { width: w = 1, height: h = 1 } = await sharp(duz).metadata();
  const sol = w < h, d = Math.max(2, Math.round(Math.min(w, h) * 0.01)), st = await sharp(await sharp(duz).extract(sol ? { left: 0, top: 0, width: d, height: h } : { left: 0, top: 0, width: w, height: d }).png().toBuffer()).stats();
  const [r, g, a] = st.channels.map((x) => Math.round(x.mean));
  return sharp(duz).resize(n, n, { fit: 'contain', background: { r, g, b: a } }).jpeg({ quality: 93 }).toBuffer();
};
const cizim = async (b: Buffer, n: number) => veri(await kareCizim(b, n), 'jpeg');
export const kareFoto = (b: Buffer, n: number): Promise<Buffer> => sharp(b).rotate().flatten({ background: '#ffffff' }).resize(n, n, { fit: 'cover', position: 'attention' }).jpeg({ quality: 92 }).toBuffer();
const fotoK = async (b: Buffer, n: number) => veri(await kareFoto(b, n), 'jpeg');

const TANIM = '<defs><filter id="golge" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="24"/></filter>' +
  '<linearGradient id="mese" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9b683"/><stop offset=".5" stop-color="#c49a63"/><stop offset="1" stop-color="#b38650"/></linearGradient></defs>';
const ZEMIN = TANIM + '<rect width="2400" height="2400" fill="#fff"/>';

/** Neon kutu: genislige sigar. */
function neon(t: string, cx: number, ust: number, boy: number, zemin: string, renk = SIYAH, aci = -1.5, gen = IC) { return kutu(t, cx, ust, sigdir(t, boy, gen), zemin, renk, aci); }
/** Cizim karti: ince siyah kenar, golge, hafif egik. */
function kart(uri: string, x: number, y: number, w: number, aci = 0): string {
  return '<g transform="rotate(' + aci + ' ' + (x + w / 2) + ' ' + (y + w / 2) + ')"><rect x="' + (x + 12) + '" y="' + (y + 24) + '" width="' + w + '" height="' + w + '" fill="#000" opacity=".3" filter="url(#golge)"/>' +
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + w + '" fill="#fff" stroke="' + SIYAH + '" stroke-width="14"/><image href="' + uri + '" x="' + (x + 7) + '" y="' + (y + 7) + '" width="' + (w - 14) + '" height="' + (w - 14) + '"/></g>';
}
function polaroid(uri: string, x: number, y: number, w: number, aci: number): string {
  return '<g transform="rotate(' + aci + ' ' + (x + w / 2) + ' ' + (y + w / 2) + ')"><rect x="' + (x + 10) + '" y="' + (y + 20) + '" width="' + w + '" height="' + w * 1.14 + '" fill="#000" opacity=".42" filter="url(#golge)"/><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + w * 1.14 + '" fill="#fff" stroke="' + SIYAH + '" stroke-width="8"/><image href="' + uri + '" x="' + (x + w * 0.05) + '" y="' + (y + w * 0.05) + '" width="' + w * 0.9 + '" height="' + w * 0.9 + '"/>' +
    kutu('YOUR PHOTO', x + w / 2, y + w * 0.93, w * 0.125, YESIL, SIYAH, 0).svg + '</g>';
}
/** Elle cizilmis kalin ok. */
const ok = (x1: number, y1: number, kx: number, ky: number, x2: number, y2: number) => {
  const a = Math.atan2(y2 - ky, x2 - kx), u = 92, p = (d: number) => (x2 - Math.cos(a + d) * u).toFixed(0) + ' ' + (y2 - Math.sin(a + d) * u).toFixed(0);
  return '<path d="M' + x1 + ' ' + y1 + 'Q' + kx + ' ' + ky + ' ' + x2 + ' ' + y2 + 'M' + p(0.6) + 'L' + x2 + ' ' + y2 + 'L' + p(-0.6) + '" fill="none" stroke="' + SIYAH + '" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>';
};
/** Yanda iki parca yazan kutular: ortali dizilir. */
function yanYana(l: [string, string, string][], y: number, boy: number, gen = IC, aci = -1.5): string {
  const top = l.reduce((a, [t]) => a + genislik(t) + 0.22, 0), b = Math.min(boy, (gen - 30 * (l.length - 1)) / top);
  let x = M - (top * b + 30 * (l.length - 1)) / 2, o = '';
  for (const [t, z, r] of l) { const g = (genislik(t) + 0.22) * b; o += kutu(t, x + g / 2, y, b, z, r, aci).svg; x += g + 30; }
  return o;
}

/** 1: kapak. Buyuk cizim ortada, digerleri arkadan iki yana tasar. */
async function kapak(k: PortreKonu, c: Buffer[], foto?: Buffer): Promise<Buffer> {
  const w = 1330, y = 620;
  let g = ZEMIN;
  const yan = [c[1] || c[0], c[2] || c[1] || c[0]], [a, b] = await Promise.all(yan.map((x) => cizim(x, 1000)));
  g += kart(a, -190, 740, 1010, -8) + kart(b, 1580, 740, 1010, 8);
  g += kart(await cizim(c[0], 1380), M - w / 2, y, w, 0);
  const k1 = neon(k.kapak[0], M, 138, 310, PEMBE);
  const k2 = neon(k.kapak[1], M, 138 + k1.kh - 6, 236, PEMBE, '#ffffff');
  g += k1.svg + k2.svg + neon('CUSTOM', M, 24, 128, YESIL, SIYAH, -1.5).svg;
  if (foto) g += polaroid(await fotoK(foto, 460), 1690, 1370, 450, 7);
  g += neon('READY IN 24 HOURS', M, 1950, 236, YESIL).svg + neon(ADET + ' DRAWINGS FROM 1 PHOTO', M, 2192, 138, SIYAH, '#ffffff', -1.5, 1700).svg;
  return jpg(g);
}

/** 2: bir fotodan cikan cizimler, ortada neon serit. */
async function cizimler(c: Buffer[], foto?: Buffer): Promise<Buffer> {
  const l = await Promise.all(c.slice(0, 4).map((x) => cizim(x, 1060)));
  const yer: [number, number, number, number][] = l.length === 1 ? [[560, 40, 1060, -2]] : l.length === 2 ? [[60, 90, 1060, -3], [1280, 1250, 1060, 3]] : [[40, 30, 1090, -2], [1270, 30, 1090, 2], [40, 1280, 1090, 2], [1270, 1280, 1090, -2]];
  let g = ZEMIN + l.map((u, i) => kart(u, ...yer[i])).join('');
  if (foto) g += polaroid(await fotoK(foto, 560), l.length === 3 ? 1540 : 1000, l.length === 3 ? 1480 : l.length === 4 ? 1420 : 1500, l.length === 3 ? 560 : 400, l.length === 3 ? 5 : -5);
  return jpg(g + yanYana([['1 PHOTO', YESIL, SIYAH], [ADET + ' DRAWINGS', PEMBE, SIYAH]], 1050, 270, 2160));
}

/** 3: fotodan portreye. Yalniz foto verildiyse. */
async function once(c: Buffer, foto: Buffer): Promise<Buffer> {
  return jpg(ZEMIN + kart(await cizim(c, 1380), 960, 900, 1370, 3) + polaroid(await fotoK(foto, 900), 70, 520, 900, -5) + ok(430, 1660, 480, 2010, 860, 1960) +
    neon('FROM THIS', 760, 70, 290, YESIL, SIYAH, -2, 1300).svg + neon('TO THIS', 1680, 400, 340, PEMBE, SIYAH, -2, 1200).svg);
}

/** Cerceveli hali: duvarda nasil durur. */
async function duvar(c: Buffer): Promise<Buffer> {
  const w = 1480, x = (B - w) / 2, y = 640, kal = 54, pas = 40, i = x + kal, j = y + kal, v = w - 2 * kal;
  return jpg(TANIM + '<rect width="2400" height="2400" fill="' + MOR + '"/><rect x="' + (x + 22) + '" y="' + (y + 40) + '" width="' + w + '" height="' + w + '" fill="#2b0f4d" opacity=".5" filter="url(#golge)"/><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + w + '" fill="url(#mese)"/>' +
    '<path d="M' + x + ' ' + y + 'l54 54M' + (x + w) + ' ' + y + 'l-54 54M' + x + ' ' + (y + w) + 'l54 -54M' + (x + w) + ' ' + (y + w) + 'l-54 -54" stroke="#8d6a40" stroke-width="4"/><rect x="' + i + '" y="' + j + '" width="' + v + '" height="' + v + '" fill="#fffdf8" stroke="#9a7341" stroke-width="6"/>' +
    '<image href="' + (await cizim(c, 1300)) + '" x="' + (i + pas) + '" y="' + (j + pas) + '" width="' + (v - 2 * pas) + '" height="' + (v - 2 * pas) + '"/>' +
    neon('PRINT IT', M, 60, 300, PEMBE).svg + neon('FRAME IT & GIFT IT', M, 334, 220, YESIL).svg + neon('FRAME NOT INCLUDED', M, 2210, 110, SIYAH, '#ffffff', 0).svg);
}

/** Ustte neon baslik, altinda satirlar. */
function adimlar(): Promise<Buffer> {
  const l: [string, string, string][] = [['UPLOAD YOUR PHOTO', 'One clear photo, right here before checkout', YESIL], ['TELL ME THE NAME', 'And any funny detail I should know', MAVI], ['I DRAW FOR YOU', ADET + ' different drawings within 24 hours', PEMBE], ['DOWNLOAD AND PRINT', 'Etsy emails you when your files are ready', MOR]];
  let g = ZEMIN + neon('HOW IT WORKS', M, 80, 320, PEMBE).svg;
  l.forEach(([a, b, r], i) => {
    const y = 520 + i * 455, s = sigdir(a, 170, 1560);
    g += '<g transform="rotate(' + (i % 2 ? 3 : -3) + ' 370 ' + (y + 190) + ')"><rect x="210" y="' + y + '" width="320" height="350" fill="' + r + '"/></g>' + kutu(String(i + 1), 370, y + 22, 330, 'none', SIYAH, i % 2 ? 3 : -3).svg +
      kutu(a, 610 + ((genislik(a) + 0.22) * s) / 2, y + 30, s, r, SIYAH, 0).svg + yaziSvg(b, 620, y + 300, 'B', sig(b, 'B', 92, 1560), MUR);
  });
  return jpg(g);
}
async function neler(c: Buffer): Promise<Buffer> {
  const l: [string, string][] = [[ADET + ' DRAWINGS', 'from your 1 photo'], ['4000 X 4000', 'pixels, 300 DPI, JPG'], ['13 X 13 INCH', 'print size, or smaller'], ['FREE REDRAW', 'if you want a change']];
  let g = ZEMIN + kart(await cizim(c, 1180), -60, 640, 1180, -3) + neon('WHAT YOU GET', M, 80, 320, YESIL).svg;
  l.forEach(([a, b], i) => { const y = 560 + i * 335, s = sigdir(a, 190, 1080), r = [PEMBE, MAVI, YESIL, MOR][i]; g += kutu(a, 1200 + ((genislik(a) + 0.22) * s) / 2, y, s, r, SIYAH, -1).svg + yaziSvg(b, 1215, y + 262, 'B', sig(b, 'B', 88, 1060), MUR); });
  return jpg(g + neon('DIGITAL FILES ONLY', M, 1960, 220, SIYAH, '#ffffff', -1).svg + yaziSvg('Nothing is shipped. Frame is not included.', M, 2290, 'B', 82, MUR, 'orta'));
}
function soz(): Promise<Buffer> {
  const l: [string, string, string][] = [['YOUR PHOTO IS PRIVATE', 'Used only for your portrait, never posted or shown. I delete my copies when you are happy.', YESIL], ['FREE REDRAW', 'Not quite right? Tell me what to change within 7 days and I will draw it again, free of course.', MAVI], ['HOW I MAKE IT', 'I use AI drawing tools, guide every single picture and choose the best ones for you by hand.', MOR]];
  let g = ZEMIN + neon('MY PROMISE', M, 80, 320, PEMBE).svg;
  l.forEach(([a, b, r], i) => { const y = 520 + i * 625, q = neon(a, M, y, 200, r, SIYAH, i % 2 ? 1 : -1); g += q.svg; satirla(b, 'B', 88, 1500).forEach((s, n) => { g += yaziSvg(s, M, y + q.kh + 128 + n * 110, 'B', 88, MUR, 'orta'); }); });
  return jpg(g);
}

export async function ilanResimleri(k: PortreKonu, c: Buffer[], foto?: Buffer): Promise<Buffer[]> {
  if (!c.length) throw new Error('Önce en az bir çizim yükle');
  const o = [await kapak(k, c, foto), await cizimler(c, foto)];
  if (foto) o.push(await once(c[0], foto));
  o.push(await adimlar(), await neler(c[1] || c[0]), await duvar(c[2] || c[0]), await soz());
  return o;
}
