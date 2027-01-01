import sharp from 'sharp';
import { satirla, svgCiz, veri, yaziGen, yaziSvg, type Font } from './paket-tuval';
import { ADET, type PortreKonu } from './portre-konu';

// Ozel portre ilan resimleri (2400 kare). Etsy telefonda kapagin ortadaki %80'ini gosterir:
// yazilar hep 270-2130 arasinda kalir. Yazi yapay zekaya cizdirilmez.
const B = 2400, IC = 1860;
const KREM = '#fbf5ea', MUR = '#33291f', SOL = '#efe3cf';

const sig = (s: string, f: Font, boy: number, gen: number) => Math.min(boy, (boy * gen) / yaziGen(s, f, boy));
const orta = (s: string, y: number, f: Font, boy: number, renk: string, gen = IC, x = B / 2) => yaziSvg(s, x, y, f, sig(s, f, boy, gen), renk, 'orta');
const jpg = (g: string) => svgCiz(g, B, B).flatten({ background: KREM }).withMetadata({ density: 300 }).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer();
const kare = async (b: Buffer, n: number) => veri(await sharp(b).flatten({ background: '#ffffff' }).resize(n, n, { fit: 'contain', background: '#ffffff' }).jpeg({ quality: 93 }).toBuffer(), 'jpeg');

/** Elle boyanmis gibi hafif dalgali serit. */
function serit(x: number, y: number, w: number, h: number, renk: string): string {
  const d = h * 0.05;
  return '<path d="M' + x + ' ' + (y + d) + 'C' + (x + w * 0.3) + ' ' + (y - d) + ' ' + (x + w * 0.7) + ' ' + (y + d * 2) + ' ' + (x + w) + ' ' + y + 'L' + (x + w - d) + ' ' + (y + h) + 'C' + (x + w * 0.66) + ' ' + (y + h - d * 2) + ' ' + (x + w * 0.35) + ' ' + (y + h + d) + ' ' + (x + d) + ' ' + (y + h - d) + 'Z" fill="' + renk + '"/>';
}
/** Mese cerceve: golge, pah, paspartu, cam parlamasi. */
function cerceve(uri: string, x: number, y: number, w: number, no: number, kal = 46, pas = 34): string {
  const i = x + kal, j = y + kal, v = w - 2 * kal;
  return '<g><rect x="' + (x + 18) + '" y="' + (y + 34) + '" width="' + w + '" height="' + w + '" rx="8" fill="#5a452c" opacity=".38" filter="url(#golge)"/>' +
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + w + '" rx="6" fill="url(#mese)"/>' +
    '<path d="M' + x + ' ' + y + 'l' + kal + ' ' + kal + 'M' + (x + w) + ' ' + y + 'l' + -kal + ' ' + kal + 'M' + x + ' ' + (y + w) + 'l' + kal + ' ' + -kal + 'M' + (x + w) + ' ' + (y + w) + 'l' + -kal + ' ' + -kal + '" stroke="#8d6a40" stroke-width="3" opacity=".6"/>' +
    '<rect x="' + (i - 5) + '" y="' + (j - 5) + '" width="' + (v + 10) + '" height="' + (v + 10) + '" fill="#a9834f"/><rect x="' + i + '" y="' + j + '" width="' + v + '" height="' + v + '" fill="#fffdf8"/>' +
    '<image href="' + uri + '" x="' + (i + pas) + '" y="' + (j + pas) + '" width="' + (v - 2 * pas) + '" height="' + (v - 2 * pas) + '"/>' +
    '<clipPath id="c' + no + '"><rect x="' + i + '" y="' + j + '" width="' + v + '" height="' + v + '"/></clipPath><path clip-path="url(#c' + no + ')" d="M' + (i + v * 0.62) + ' ' + j + 'h' + v * 0.2 + 'L' + (i + v * 0.2) + ' ' + (j + v) + 'h' + -v * 0.2 + 'Z" fill="#fff" opacity=".07"/></g>';
}
const TANIM = '<defs><filter id="golge" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26"/></filter>' +
  '<linearGradient id="mese" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9b683"/><stop offset=".5" stop-color="#c49a63"/><stop offset="1" stop-color="#b38650"/></linearGradient>' +
  '<linearGradient id="duvar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#f6ecda"/><stop offset="1" stop-color="#e9dbc3"/></linearGradient>' +
  '<linearGradient id="raf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8b17b"/><stop offset=".16" stop-color="#c79a60"/><stop offset="1" stop-color="#a97c46"/></linearGradient></defs>';
/** Duvar ve pencere isigi. */
const DUVAR = TANIM + '<rect width="2400" height="2400" fill="url(#duvar)"/><g fill="#fff" opacity=".33"><path d="M1480 0h420L820 2400H400Z"/><path d="M2010 0h250L1180 2400H930Z"/></g>';

function rozet(x: number, y: number, r: number, k: PortreKonu): string {
  let d = '';
  for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, q = r * (i % 2 ? 0.955 : 1.03); d += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); }
  return '<path d="' + d + 'Z" fill="' + k.koyu + '"/><circle cx="' + x + '" cy="' + y + '" r="' + r * 0.86 + '" fill="none" stroke="#fff" stroke-width="5" opacity=".75"/>' +
    yaziSvg('READY IN', x, y - r * 0.38, 'B', r * 0.25, '#fff', 'orta') + yaziSvg('24', x, y + r * 0.26, 'T', r * 0.74, '#fff', 'orta') + yaziSvg('HOURS', x, y + r * 0.58, 'B', r * 0.25, '#fff', 'orta');
}
function polaroid(uri: string, x: number, y: number, w: number, aci: number): string {
  return '<g transform="rotate(' + aci + ' ' + (x + w / 2) + ' ' + (y + w / 2) + ')"><rect x="' + (x + 10) + '" y="' + (y + 18) + '" width="' + w + '" height="' + w * 1.16 + '" fill="#4a3823" opacity=".4" filter="url(#golge)"/><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + w * 1.16 + '" rx="6" fill="#fff"/><image href="' + uri + '" x="' + (x + w * 0.06) + '" y="' + (y + w * 0.06) + '" width="' + w * 0.88 + '" height="' + w * 0.88 + '" preserveAspectRatio="xMidYMid slice"/>' + yaziSvg('your photo', x + w / 2, y + w * 1.09, 'H', w * 0.12, MUR, 'orta') + '</g>';
}

/** 1: kapak. Cizim cercevede, ustte konu, 24 saat rozeti. Foto verilirse kosede. */
async function kapak(k: PortreKonu, c: Buffer[], foto?: Buffer): Promise<Buffer> {
  const f = foto ? await kare2(foto, 520) : '', w = 1560, x = (B - w) / 2, y = 478;
  const ust = k.kapak.join(' ');
  return jpg(DUVAR + orta('CUSTOM', 158, 'B', 84, k.koyu) + serit(252, 196, 1896, 208, k.renk) + orta(ust, 352, 'T', 168, '#fff', 1760) +
    '<rect x="0" y="2190" width="2400" height="210" fill="url(#raf)"/><rect x="0" y="2190" width="2400" height="12" fill="#fff" opacity=".35"/>' +
    cerceve(await kare(c[0], 1400), x, y, w, 1) + (f ? polaroid(f, 1600, 1560, 440, 7) : '') + rozet(510, 1940, 232, k) +
    orta(ADET + ' DRAWINGS FROM 1 PHOTO', 2332, 'B', 96, '#fff', 1400));
}
const kare2 = async (b: Buffer, n: number) => veri(await sharp(b).rotate().flatten({ background: '#ffffff' }).resize(n, n, { fit: 'cover', position: 'attention' }).jpeg({ quality: 92 }).toBuffer(), 'jpeg');

const sayfa = (k: PortreKonu, ust: string, alt = '') => TANIM + '<rect width="2400" height="2400" fill="' + KREM + '"/><rect x="42" y="42" width="2316" height="2316" rx="40" fill="none" stroke="' + k.renk + '" stroke-width="22"/>' +
  orta(ust, 330, 'T', 168, k.koyu) + (alt ? orta(alt, 450, 'H', 92, MUR) : '');

/** 2: bir fotodan cikan cizimler. */
async function cizimler(k: PortreKonu, c: Buffer[], foto?: Buffer): Promise<Buffer> {
  const l = await Promise.all(c.slice(0, 4).map((x) => kare(x, 820)));
  let g = sayfa(k, '1 PHOTO, ' + ADET + ' DRAWINGS', 'Print one, or make a whole wall');
  const w = 830;
  const yer: [number, number][] = l.length === 1 ? [[785, 900]] : l.length === 2 ? [[330, 980], [1240, 980]] : l.length === 3 ? [[330, 540], [1240, 540], [785, 1430]] : [[330, 540], [1240, 540], [330, 1440], [1240, 1440]];
  l.forEach((u, i) => { g += cerceve(u, yer[i][0], yer[i][1], w, i + 2, 28, 18); });
  if (foto) g += polaroid(await kare2(foto, 420), 1010, l.length > 2 ? 1180 : 640, 380, -5);
  return jpg(g);
}
/** 3: fotodan portreye. Yalniz foto verildiyse. */
async function once(k: PortreKonu, c: Buffer, foto: Buffer): Promise<Buffer> {
  return jpg(sayfa(k, 'FROM THIS TO THIS', 'Your own photo, drawn just for you') + polaroid(await kare2(foto, 820), 190, 760, 830, -4) + cerceve(await kare(c, 1020), 1090, 980, 1120, 9) +
    '<path d="M900 1900C1000 2080 1180 2110 1330 2130" fill="none" stroke="' + k.renk + '" stroke-width="22" stroke-linecap="round"/><path d="M1270 2070l72 62l-88 44" fill="none" stroke="' + k.renk + '" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>');
}
function adimlar(k: PortreKonu): Promise<Buffer> {
  const l: [string, string][] = [['UPLOAD YOUR PHOTO', 'One clear photo, right here before checkout'], ['TELL ME THE NAME', 'And any funny detail I should know'], ['I DRAW FOR YOU', ADET + ' different drawings within 24 hours'], ['DOWNLOAD AND PRINT', 'Etsy emails you when your files are ready']];
  let g = sayfa(k, 'HOW IT WORKS');
  l.forEach(([a, b], i) => { const y = 480 + i * 440; g += '<rect x="270" y="' + y + '" width="1860" height="376" rx="46" fill="' + (i % 2 ? SOL : '#fff') + '" stroke="' + SOL + '" stroke-width="6"/><circle cx="470" cy="' + (y + 188) + '" r="118" fill="' + k.renk + '"/>' + yaziSvg(String(i + 1), 470, y + 244, 'T', 160, '#fff', 'orta') + yaziSvg(a, 650, y + 172, 'B', sig(a, 'B', 108, 1420), MUR) + yaziSvg(b, 650, y + 282, 'H', sig(b, 'H', 92, 1420), MUR); });
  return jpg(g);
}
async function neler(k: PortreKonu, c: Buffer): Promise<Buffer> {
  const l = [ADET + ' drawings from 1 photo', 'JPG, 4000 x 4000 pixels', '300 DPI, print ready', 'Up to 13 x 13 inches', 'Free redraw if needed'];
  let g = sayfa(k, 'WHAT YOU GET') + cerceve(await kare(c, 900), 210, 640, 980, 20);
  l.forEach((s, i) => { const y = 720 + i * 205; g += '<circle cx="1300" cy="' + (y - 32) + '" r="44" fill="' + k.renk + '"/><path d="M1279 ' + (y - 33) + 'l16 18l30 -36" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>' + yaziSvg(s, 1375, y, 'B', sig(s, 'B', 82, 780), MUR); });
  return jpg(g + serit(270, 1850, 1860, 270, k.koyu) + orta('DIGITAL FILES ONLY', 1968, 'B', 104, '#fff', 1700) + orta('Nothing is shipped. Frame is not included.', 2070, 'H', 84, '#fff', 1700));
}
function soz(k: PortreKonu): Promise<Buffer> {
  const l: [string, string][] = [['YOUR PHOTO STAYS PRIVATE', 'Used only for your portrait. Never posted, never shown. I delete my copies when you are happy.'], ['NOT QUITE RIGHT?', 'Tell me within 7 days what to change and I will redraw it for free.'], ['MADE WITH CARE', 'I create your portrait with AI drawing tools, guide every picture and choose the best ones myself.']];
  let g = sayfa(k, 'MY PROMISE TO YOU');
  l.forEach(([a, b], i) => { const y = 490 + i * 585; g += '<rect x="270" y="' + y + '" width="1860" height="525" rx="46" fill="' + (i % 2 ? SOL : '#fff') + '" stroke="' + SOL + '" stroke-width="6"/>' + orta(a, y + 165, 'B', 108, k.koyu, 1700); satirla(b, 'H', 92, 1660).forEach((s, n) => { g += orta(s, y + 285 + n * 104, 'H', 92, MUR, 1700); }); });
  return jpg(g);
}

export async function ilanResimleri(k: PortreKonu, c: Buffer[], foto?: Buffer): Promise<Buffer[]> {
  if (!c.length) throw new Error('Önce en az bir çizim yükle');
  const o = [await kapak(k, c, foto), await cizimler(k, c, foto)];
  if (foto) o.push(await once(k, c[0], foto));
  o.push(await adimlar(k), await neler(k, c[1] || c[0]), await soz(k));
  return o;
}
