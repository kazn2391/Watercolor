import sharp from 'sharp';
import { kutu, sigdir, temizle, YESIL } from './kapak';
import { type Gorsel, MUREKKEP, ResimTuval, ZEMIN, resimSvg, satirla, svgCiz, veri, yaziSvg, zeminli } from './paket-tuval';
import { ajandaCiz, AW, AH } from './paket-ajanda';
import { type Malzeme, ayraclar, cikartma, desenler, etiketler, kitSayfalari, kucult, kutula, okumaSayfalari } from './paket-baski';

// Dort urunun kapaklari ve ic gorselleri. Kapakta yalniz pakette gercekten olan sey gosterilir.
export const S = 3000;
export const SIYAH = '#17130f';
export const jpg = (b: string, olcek = 1) =>
  svgCiz('<rect width="' + S + '" height="' + S + '" fill="' + ZEMIN + '"/>' + b, S, S, olcek).flatten({ background: ZEMIN })
    .withMetadata({ density: 300 }).jpeg({ quality: 91 }).toBuffer();

/** Basligi sigacak boyda renkli kutuya yazar. gen 2260: Etsy telefonda kapagi yandan keser, yalniz orta %80 gorunur. */
export function bas(t: string, y: number, enB: number, renk: string, yazi = '#ffffff', aci = -1, cx = S / 2, gen = 2260) {
  const m = temizle(t.toUpperCase());
  const b = sigdir(m, enB, gen);
  const k = kutu(m, cx, y, b, renk, yazi, aci);
  return { svg: k.svg, alt: y + k.kh };
}
// Bulanik filtre 3000 pikselde cok yavas: golge, ic ice saydam kutularla yapilir
const golge = (x: number, y: number, w: number, h: number, r: number, aci: number) =>
  '<g transform="rotate(' + aci + ' ' + (x + w / 2) + ' ' + (y + h / 2) + ')" fill="#000" fill-opacity=".028">' +
  [44, 36, 29, 22, 16, 10, 5, 0].map((d) => '<rect x="' + (x - d) + '" y="' + (y - d + 24) + '" width="' + (w + 2 * d) + '" height="' + (h + 2 * d) + '" rx="' + (r + d) + '"/>').join('') + '</g>';
const kare = (uri: string, x: number, y: number, w: number, h: number, aci = 0, r = 14) => golge(x, y, w, h, r, aci) + resimSvg(uri, x, y, w, h, aci);
/** Tablet cercevesi icinde ajanda sayfasi (4:3). */
export function tablet(uri: string, x: number, y: number, w: number, aci = 0) {
  const k = w * 0.028, ic = w - 2 * k, h = (ic * AH) / AW + 2 * k;
  return golge(x, y, w, h, w * 0.05, aci) + '<g transform="rotate(' + aci + ' ' + (x + w / 2) + ' ' + (y + h / 2) + ')"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + w * 0.05 + '" fill="#1d1b1a"/>' +
    resimSvg(uri, x + k, y + k, ic, h - 2 * k) + '</g>';
}
const tabletH = (w: number) => ((w - w * 0.056) * AH) / AW + w * 0.056;

export async function karakterler(m: Malzeme): Promise<(i: number, x: number, alt: number, w: number, h: number, yan?: 'sol' | 'sag' | 'orta') => string> {
  const u = await Promise.all(m.cizim.map(async (c) => veri((await kucult(c, 900)).png)));
  return (i, x, alt, w, h, yan = 'orta') => {
    const c = m.cizim[i % u.length], b = kutula(c, w, h);
    const X = yan === 'sol' ? x : yan === 'sag' ? x + w - b.w : x + (w - b.w) / 2;
    return resimSvg(u[i % u.length], X, alt - b.h, b.w, b.h);
  };
}

export const yilYazi = (yil: number, yil2: number | null) => yil + (yil2 ? ' + ' + yil2 : '') + ' + Any Year';

/** Istenen ajanda sayfalarini resim olarak cizer. */
export async function ajandaSayfalari(m: Malzeme, yil: number | null, anahtar: string[], olcek: number): Promise<Record<string, Buffer>> {
  const J = await Promise.all(m.cizim.map((g) => zeminli(g)));
  const t = new ResimTuval(AW, AH, J.map((j) => veri(j.jpg, 'jpeg')), J, new Set(anahtar));
  ajandaCiz(t, m.tema, J.length, yil, 0);
  const o: Record<string, Buffer> = {};
  for (const k of anahtar) o[k] = await t.al(k, olcek);
  return o;
}
const U = (b: Buffer) => veri(b);

/** Ic gorsel: ustte baslik, ortada icerik. */
export function pano(m: Malzeme, baslik: string, alt: string, ic: string, renk: string): Promise<Buffer> {
  const h = bas(baslik, 110, 270, renk, '#ffffff', -1, S / 2, 2760); // ic gorsel: kesilmez
  return jpg(h.svg + (alt ? satirla(alt, 'B', 84, 2500).map((s, i) => yaziSvg(s, S / 2, h.alt + 130 + i * 104, 'B', 84, MUREKKEP, 'orta')).join('') : '') + ic, 2 / 3);
}
function listePano(m: Malzeme, baslik: string, maddeler: string[], renk: string, ek = ''): Promise<Buffer> {
  let y = 640, g = '';
  for (const s of maddeler) {
    const l = satirla(s, 'B', 92, 2330);
    g += '<circle cx="330" cy="' + (y - 30) + '" r="26" fill="' + renk + '"/>';
    l.forEach((t, i) => { g += yaziSvg(t, 410, y + i * 112, 'B', 92, MUREKKEP); });
    y += l.length * 112 + 58;
  }
  return pano(m, baslik, '', g + ek, renk);
}

// ---------------------------------------------------------------- 1) ajanda
/** Resimleri sirayla cizer: hepsi birden sunucu bellegini doldurur. */
async function sirala(l: (() => Promise<Buffer>)[]): Promise<Buffer[]> { const o: Buffer[] = []; for (const f of l) o.push(await f()); return o; }

export async function ajandaGorselleri(m: Malzeme, yil: number, sayfaSay: number, yil2: number | null = null): Promise<Buffer[]> {
  const { r, g } = m.tema;
  const d = await ajandaSayfalari(m, yil, ['m0', 'm2', 'd2_16', 'w11', 'h2', 'r0', 'yil', 'kapak'], 1.6);
  const u = await ajandaSayfalari(m, null, ['m0', 'kapak'], 1.6);
  const z = yil2 ? (await ajandaSayfalari(m, yil2, ['kapak'], 1.6)).kapak : null;
  const yillar = yilYazi(yil, yil2);
  const ch = await karakterler(m);
  const cik = await Promise.all(m.cizim.slice(0, 9).map((c) => cikartma(c, 640)));
  const b1 = bas(yillar, 100, 270, g), b2 = bas(m.tema.ad, b1.alt - 6, 330, r), b3 = bas('Digital Planner', b2.alt + 4, 210, YESIL, SIYAH);
  const kapak = () => jpg(b1.svg + b2.svg + b3.svg +
    tablet(U(u.m0), 60, 1180, 1250, -7) + tablet(U(d.d2_16), 1690, 1180, 1250, 7) + tablet(U(d.m0), 660, 1240, 1680) +
    ch(0, -20, 2930, 900, 800, 'sol') + ch(1, 2120, 2930, 900, 800, 'sag') +
    bas(sayfaSay.toLocaleString('en-US') + ' linked pages', 2630, 150, SIYAH, '#fff', -1, 1500, 1160).svg + bas('iPad + Android', 2800, 110, YESIL, SIYAH, -1, 1500, 1100).svg);
  const tek = (b: string, alt: string, p: Buffer, renk: string, i: number) =>
    pano(m, b, alt, tablet(U(p), 230, 780, 2540) + ch(i, 60, 2960, 560, 520, 'sol'), renk);
  return sirala([
    kapak,
    () => tek('Tap any day', 'Every date opens its own page', d.m2, g, 2),
    () => tek('One page per day', 'Schedule, to do, top three, notes', d.d2_16, r, 3),
    () => tek('Weekly pages', 'Sunday start and Monday start both included', d.w11, g, 4),
    () => tek('Track your habits', 'One tracker for every month, plus a reading log', d.h2, r, 5),
    () => z
      ? pano(m, yillar, 'Three planners: two dated, one you can reuse every year', tablet(U(d.kapak), 70, 760, 1420, -4) + tablet(U(z), 1510, 1000, 1420, 4) + tablet(U(u.kapak), 700, 1790, 1420, -2), g)
      : pano(m, yillar, 'Two planners: one dated, one you can reuse every year', tablet(U(d.kapak), 90, 860, 1560, -4) + tablet(U(u.kapak), 1350, 1380, 1560, 4), g),
    () => listePano(m, 'Works with', ['iPad: GoodNotes, Notability, Noteshelf', 'Android tablets: Samsung Notes, Xodo', 'Links not opening? Turn on reading mode: the book icon in Samsung Notes, read-only mode in GoodNotes', 'Not made for Kindle, reMarkable or small phone screens', 'Digital files only, nothing is shipped'], r, ch(6, 1150, 2920, 700, 640)),
    () => pano(m, 'Bonus stickers', cik.length + ' PNG stickers for your pages', cik.map((c, i) => { const b = kutula(c, 780, 640), sr = Math.min(3, cik.length - Math.floor(i / 3) * 3); return resimSvg(U(c.png), 200 + (3 - sr) * 450 + (i % 3) * 900 + (800 - b.w) / 2, 840 + Math.floor(i / 3) * 690 + (640 - b.h) / 2, b.w, b.h, (i % 2 ? 1 : -1) * 4); }).join(''), g),
  ]);
}

// ---------------------------------------------------------------- 2) okuma seti
export async function okumaGorselleri(m: Malzeme): Promise<Buffer[]> {
  const { r, g } = m.tema;
  const [a, s, ch] = [await ayraclar(m, 2.6), await okumaSayfalari(m, 2), await karakterler(m)];
  const J = (b: Buffer) => veri(b, 'jpeg');
  const b1 = bas(m.tema.ad, 100, 260, g), b2 = bas('Reading Set', b1.alt - 6, 400, r), b3 = bas('Print at home', b2.alt + 4, 170, YESIL, SIYAH);
  const kapak = () => jpg(b1.svg + b2.svg + b3.svg +
    [0, 1, 2, 3, 6, 4].map((i, k) => kare(J(a[i]), 95 + k * 475, 1090 + (Math.abs(k - 2.5) - 0.5) * 60, 440, 1320, (k - 2.5) * 3)).join('') +
    ch(1, -10, 2940, 760, 700, 'sol') + ch(0, 2270, 2940, 720, 680, 'sag') +
    bas('10 Bookmarks', 2560, 165, SIYAH, '#fff', -1, 1500, 1400).svg + bas('Book labels + book log', 2745, 112, YESIL, SIYAH, -1, 1500, 1400).svg);
  const sayfa = (b: string, alt: string, p: Buffer, renk: string) => pano(m, b, alt, kare(J(p), 150, 760, 2700, 2086), renk);
  return sirala([
    kapak,
    () => sayfa('10 Bookmarks', 'Two pages, each bookmark is 2 x 6 inches', s[0], r),
    () => sayfa('More to choose', 'Five more designs on the second page', s[1], g),
    () => sayfa('Book labels', 'Four labels for the inside cover', s[2], r),
    () => sayfa('Books I loved', 'A log for title, author, date and rating', s[3], g),
    () => listePano(m, 'What you get', ['1 PDF with 4 pages, US Letter, 300 dpi', '10 bookmarks, 4 book labels, 1 reading log', 'Best on thick card stock', 'Personal use only', 'Digital file, nothing is shipped'], r, ch(2, 1050, 2920, 900, 900)),
  ]);
}

// ---------------------------------------------------------------- 3) susleme kiti
export async function kitGorselleri(m: Malzeme): Promise<Buffer[]> {
  const { r, g } = m.tema;
  const d = await desenler(m);
  const [e, s, ch] = [await etiketler(m, d, 2.4), await kitSayfalari(m, d, 2), await karakterler(m)];
  const J = (b: Buffer) => veri(b, 'jpeg');
  const kag = await Promise.all([1, 2, 3, 0].map(async (i) => J(await sharp(s[i]).extract({ left: 0, top: 0, width: 1260, height: 1600 }).jpeg({ quality: 88 }).toBuffer())));
  const b1 = bas(m.tema.ad, 100, 260, g), b2 = bas('Journal Kit', b1.alt - 6, 400, r), b3 = bas('Papers + tags + cards', b2.alt + 4, 170, YESIL, SIYAH);
  const kapak = () => jpg(b1.svg + b2.svg + b3.svg +
    [[80, 1090, -6], [760, 1040, -1], [1390, 1040, 3], [2030, 1090, 7]].map(([x, y, a], i) => kare(kag[i], x, y, 890, 1130, a, 0)).join('') +
    [0, 1, 2, 3, 4].map((i, k) => resimSvg(U(e[i]), 330 + k * 480, 1620 + (k % 2) * 60, 440, 780, (k - 2) * 5)).join('') +
    ch(2, 0, 2940, 700, 740, 'sol') + ch(1, 2240, 2940, 760, 700, 'sag') +
    bas('Ready to print', 2610, 165, SIYAH, '#fff', -1, 1500, 1400).svg + bas('US Letter PDF', 2800, 105, YESIL, SIYAH, -1, 1500, 1400).svg);
  const iki = s.slice(0, 4).map((p, i) => kare(J(p), 90 + (i % 2) * 1430, 780 + Math.floor(i / 2) * 1100, 1390, 1074)).join('');
  return sirala([
    kapak,
    () => pano(m, '4 pattern papers', 'Full pages, US Letter, 300 dpi', iki, r),
    () => pano(m, '10 tags', 'Cut them out and write on them', kare(J(s[4]), 150, 760, 2700, 2086), g),
    () => pano(m, '9 journal cards', 'Lined cards for notes and memories', kare(J(s[5]), 150, 760, 2700, 2086), r),
    () => listePano(m, 'What you get', ['1 PDF with 6 pages, US Letter, 300 dpi', '4 pattern papers, 10 tags, 9 journal cards', 'For junk journals, scrapbooks and gifts', 'Personal use only', 'Digital file, nothing is shipped'], g, ch(3, 1050, 2920, 900, 900)),
  ]);
}

// ---------------------------------------------------------------- 4) ucu bir arada
export async function paketKapagi(m: Malzeme, yil: number): Promise<Buffer> {
  const { r, g } = m.tema;
  const p = await ajandaSayfalari(m, yil, ['m0'], 1.8);
  const d = await desenler(m);
  const [a, e, ch] = [await ayraclar(m, 1.8), await etiketler(m, d, 2), await karakterler(m)];
  const J = async (b: Buffer) => veri(await sharp(b).resize(1000, 1200, { fit: 'cover' }).jpeg({ quality: 88 }).toBuffer(), 'jpeg');
  const b1 = bas('3 in 1 bundle', 90, 370, r), b2 = bas(m.tema.ad, b1.alt - 6, 250, g);
  return jpg(b1.svg + b2.svg +
    kare(await J(d[1]), 40, 880, 820, 984, -8, 0) + kare(await J(d[2]), 2130, 880, 820, 984, 8, 0) + tablet(U(p.m0), 650, 800, 1700) +
    [0, 1, 2, 3].map((i, k) => kare(veri(a[i], 'jpeg'), 120 + k * 262, 1880 + (k % 2) * 50, 246, 738, (k - 1) * 4, 9)).join('') +
    [0, 1, 2].map((i, k) => resimSvg(U(e[i]), 1880 + k * 345, 1960 + (k % 2) * 50, 325, 576, (k - 1) * 6)).join('') +
    ch(0, 1130, 2660, 760, 720) +
    bas('Planner', 2700, 122, SIYAH, '#fff', 0, 670, 600).svg + bas('Reading set', 2700, 122, r, '#fff', 0, 1420, 840).svg + bas('Journal kit', 2700, 122, g, '#fff', 0, 2250, 760).svg);
}

/** Uc temali buyuk paket: temalarin paket kapaklarindan kurulur. */
export async function buyukKapak(kapaklar: Buffer[], renkler: { r: string; g: string }): Promise<Buffer> {
  const u = await Promise.all(kapaklar.slice(0, 3).map(async (b) => veri(await sharp(b).resize(1500, 1500).jpeg({ quality: 88 }).toBuffer(), 'jpeg')));
  const b1 = bas('Mega bundle', 90, 430, renkler.r), b2 = bas('3 themes in one', b1.alt - 6, 230, renkler.g);
  return jpg(b1.svg + b2.svg + kare(u[0], 40, 950, 1250, 1250, -6) + kare(u[1], 1710, 950, 1250, 1250, 6) + kare(u[2], 800, 1060, 1400, 1400) +
    bas('3 planners', 2620, 135, SIYAH, '#fff', 0, 690, 640).svg + bas('3 reading sets', 2620, 135, renkler.r, '#fff', 0, 1450, 820).svg + bas('3 journal kits', 2620, 135, renkler.g, '#fff', 0, 2260, 740).svg +
    bas('Instant download', 2800, 110, YESIL, SIYAH, -1).svg);
}
export type { Gorsel };
