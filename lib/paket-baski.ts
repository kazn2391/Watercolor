import sharp from 'sharp';
import { type Gorsel, type Tema, ZEMIN, MUREKKEP, resimSvg, satirla, svgCiz, veri, yaziSvg, baskiPdf } from './paket-tuval';

// Okuma seti, susleme kiti ve cikartmalar. Butun sayfalar US Letter yatay, 300 dpi.
const SW = 1056;
const SH = 816;
const OLCEK = 3.125; // 3300 x 2550

export interface Malzeme { tema: Tema; cizim: Gorsel[]; motif: Gorsel[]; sozler: string[] }

/** Tekrarlanabilir rastgele sayi: ayni paket her uretimde ayni cikar. */
export function zar(tohum: number) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ayir = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const birles = (r: number[]) => '#' + r.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
/** Rengi beyaza dogru acar. */
export const ac = (h: string, k: number) => birles(ayir(h).map((v) => v + (255 - v) * k));

export const kutula = (g: Gorsel, w: number, h: number) => { const k = Math.min(w / g.w, h / g.h); return { w: g.w * k, h: g.h * k }; };
export async function kucult(g: Gorsel, boy: number): Promise<Gorsel> {
  const k = Math.min(1, boy / Math.max(g.w, g.h));
  const w = Math.max(1, Math.round(g.w * k)), h = Math.max(1, Math.round(g.h * k));
  return { png: await sharp(g.png).resize(w, h, { fit: 'fill' }).png({ compressionLevel: 6 }).toBuffer(), w, h };
}

/** Suluboya yikama dokusu. */
async function yikama(renk: string, tohum: number): Promise<Buffer> {
  const W = 600, H = 1800, r = zar(tohum);
  const top = new Float32Array(W * H);
  for (const [s, g] of [[3, 1], [7, 0.6], [18, 0.35], [60, 0.18], [300, 0.1]]) {
    const w = s + 1, h = Math.round((s * H) / W) + 1;
    const b = Buffer.alloc(w * h);
    for (let i = 0; i < b.length; i++) b[i] = Math.floor(r() * 256);
    const d = await sharp(b, { raw: { width: w, height: h, channels: 1 } }).resize(W, H, { kernel: 'cubic', fit: 'fill' }).toColourspace('b-w').raw().toBuffer();
    for (let i = 0; i < top.length; i++) top[i] += ((d[i] - 128) / 74) * g;
  }
  const c = ayir(renk);
  const o = Buffer.alloc(W * H * 3);
  for (let i = 0; i < top.length; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = Math.max(0, Math.min(255, c[k] + (255 - c[k]) * top[i] * 0.13));
  return sharp(o, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 88 }).toBuffer();
}

/** Alti tatli zemin: ikisi temanin renginden, gerisi her temaya uyan tonlar. */
export const zeminler = (t: Tema) => [ac(t.g, 0.6), ac(t.r, 0.66), '#BCD6DD', '#F7E0A3', '#E9B596', '#FBF1DD'];

/** Kenarlari birbirini tamamlayan desen karesi (1200 px). */
async function desenKare(zemin: string, buyuk: Gorsel[], kucuk: Gorsel[], bBoy: number, kBoy: number, adet: number, tohum: number): Promise<Buffer> {
  const S = 1200, r = zar(tohum), st = S / adet;
  const uri = new Map<Gorsel, string>();
  for (const g of [...buyuk, ...kucuk]) if (!uri.has(g)) uri.set(g, veri((await kucult(g, 420)).png));
  let h = '';
  for (let a = 0; a < adet; a++) for (let b = 0; b < adet; b++) {
    const dev = b % 2 === 0;
    const l = dev ? buyuk : kucuk;
    const g = l[(a + (b >> 1) * (l.length > 2 ? 2 : 1) + (a >> 1)) % l.length];
    const kucukMu = kucuk.includes(g) && !(dev && !kucuk.includes(g));
    const o = kutula(g, dev ? bBoy : kBoy, dev ? bBoy : kBoy);
    const x = (b + 0.5 + (a % 2 ? 0.5 : 0)) * st + (r() - 0.5) * 26;
    const y = (a + 0.5) * st + (r() - 0.5) * 26;
    const aci = (r() - 0.5) * (kucukMu ? 56 : 12);
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      const X = x + dx, Y = y + dy;
      if (X > -o.w && X < S + o.w && Y > -o.h && Y < S + o.h) h += resimSvg(uri.get(g)!, X - o.w / 2, Y - o.h / 2, o.w, o.h, Math.round(aci));
    }
  }
  return svgCiz('<rect width="1200" height="1200" fill="' + zemin + '"/>' + h, S, S).flatten().jpeg({ quality: 92 }).toBuffer();
}

export async function desenler(m: Malzeme): Promise<Buffer[]> {
  const c = m.cizim, n = c.length;
  const mo = m.motif.length ? m.motif : [c[1 % n], c[2 % n]];
  const [m0, m1] = [mo[0], mo[1 % mo.length]];
  return Promise.all([
    desenKare('#FBF1DD', [m0, m1], [m1, m0], 128, 108, 6, 4),
    desenKare(ac(m.tema.g, 0.6), [c[1 % n], c[2 % n], c[3 % n], c[0]], [m0, m1], 250, 118, 4, 2),
    desenKare(ac(m.tema.r, 0.72), [mo[mo.length - 1]], [mo[mo.length - 1]], 156, 98, 6, 7),
    desenKare('#E9D9BC', [c[4 % n], c[5 % n], c[6 % n], c[1 % n]], [m1, m0], 250, 118, 4, 5),
  ]);
}

const sayfaCiz = (govde: string, zemin = '#FFFFFF', olcek = OLCEK) =>
  svgCiz('<rect width="' + SW + '" height="' + SH + '" fill="' + zemin + '"/>' + govde, SW, SH, olcek).flatten({ background: zemin }).jpeg({ quality: 88 }).toBuffer();

// ---------------------------------------------------------------- okuma seti
export const AYRAC_W = 192;
export const AYRAC_H = 576;

/** On ayirac; kapakta da kullanilir. */
export async function ayraclar(m: Malzeme, olcek: number): Promise<Buffer[]> {
  const z = zeminler(m.tema);
  const yik = await Promise.all(z.map((r, i) => yikama(r, 11 + i)));
  const uri = await Promise.all(m.cizim.map(async (c) => veri((await kucult(c, 700)).png)));
  const mo = m.motif.length ? m.motif : [];
  const muri = await Promise.all(mo.map(async (c) => veri((await kucult(c, 160)).png)));
  const o: Promise<Buffer>[] = [];
  for (let k = 0; k < 10; k++) {
    const soz = k % 2 === 0 ? m.sozler[k / 2] || '' : '';
    const i = k % m.cizim.length;
    const r = zar(90 + k);
    let g = resimSvg(veri(yik[(k + (k > 5 ? 1 : 0)) % z.length], 'jpeg'), -5, 0, 202, 606);
    g += '<circle cx="96" cy="30" r="12" fill="#fff" stroke="#8a7a66" stroke-dasharray="3 3"/>';
    const ad = soz ? 5 : 8, son = soz ? 200 : 330;
    if (muri.length) for (let q = 0; q < ad; q++) {
      const s = 22 + r() * 14, x = q % 2 ? 104 + r() * 50 : 12 + r() * 50, y = 52 + ((son - 60) * q) / ad;
      const j = q % muri.length, b = kutula(mo[j], s, s);
      g += resimSvg(muri[j], x, y, b.w, b.h, Math.round((r() - 0.5) * 90));
    }
    if (soz) {
      let boy = 27;
      let sat = satirla(soz, 'T', boy, 156);
      if (sat.length > 3) { boy = 22; sat = satirla(soz, 'T', boy, 156); }
      sat.forEach((s, q) => { g += yaziSvg(s, 96, 244 + q * boy * 1.1, 'T', boy, MUREKKEP, 'orta'); });
    }
    const b = kutula(m.cizim[i], 180, soz ? 238 : 224);
    g += resimSvg(uri[i], 96 - b.w / 2, AYRAC_H - 20 - b.h, b.w, b.h);
    o.push(svgCiz(g, AYRAC_W, AYRAC_H, olcek).flatten().jpeg({ quality: 93 }).toBuffer());
  }
  return Promise.all(o);
}

export async function okumaSayfalari(m: Malzeme, olcek = OLCEK): Promise<Buffer[]> {
  const a = await ayraclar(m, olcek);
  const uri = await Promise.all(m.cizim.map(async (c) => veri((await kucult(c, 800)).png)));
  const ayracli = (l: Buffer[]) => sayfaCiz(
    l.map((b, i) => resimSvg(veri(b, 'jpeg'), 30 + i * 201, 120, AYRAC_W, AYRAC_H)).join('') +
    yaziSvg('Print on card stock at 100% size. Each bookmark is 2 x 6 inches.', SW / 2, 762, 'K', 14, '#8a7a66', 'orta'), '#FFFFFF', olcek);
  const etiket = (x: number, y: number, i: number, r: string, s: string[]) => {
    const b = kutula(m.cizim[i % uri.length], 232, 236);
    return '<rect x="' + x + '" y="' + y + '" width="480" height="360" rx="18" fill="' + ZEMIN + '" stroke="' + r + '" stroke-width="4"/>' +
      s.map((t, q) => yaziSvg(t, x + 28, y + 56 + q * 33, 'T', 31, r)).join('') +
      [150, 200].map((d) => '<path d="M' + (x + 28) + ' ' + (y + d) + 'h200" stroke="#cdbb9f" stroke-width="2"/>').join('') +
      resimSvg(uri[i % uri.length], x + 466 - b.w, y + 346 - b.h, b.w, b.h);
  };
  const { r, g } = m.tema;
  const A = ['This book', 'belongs to'], B = ['From the', 'library of'];
  let liste = yaziSvg('Books I loved', 46, 108, 'T', 50, r);
  for (const [t, x] of [['Title', 48], ['Author', 350], ['Finished', 530], ['Rating', 632]] as [string, number][]) liste += yaziSvg(t, x, 174, 'T', 19, r);
  for (let q = 0; q < 13; q++) {
    const y = 230 + q * 43;
    liste += '<path d="M48 ' + y + 'H748" stroke="#dccbb0" stroke-width="1.5"/>';
    for (let z = 0; z < 5; z++) liste += '<circle cx="' + (641 + z * 22) + '" cy="' + (y - 17) + '" r="7.5" fill="none" stroke="' + r + '" stroke-width="1.5"/>';
  }
  const h = kutula(m.cizim[1 % uri.length], 262, 320);
  liste += resimSvg(uri[1 % uri.length], 1034 - h.w, 776 - h.h, h.w, h.h);
  if (m.motif.length) {
    const mu = await Promise.all(m.motif.slice(0, 2).map(async (c) => veri((await kucult(c, 240)).png)));
    mu.forEach((u, i) => { const b = kutula(m.motif[i], 74, 74); liste += resimSvg(u, 840 + i * 82, 104 + i * 88, b.w, b.h, i ? -18 : 14); });
  }
  return Promise.all([
    ayracli(a.slice(0, 5)), ayracli(a.slice(5)),
    sayfaCiz(etiket(38, 38, 1, r, A) + etiket(538, 38, 2, g, B) + etiket(38, 418, 3, g, A) + etiket(538, 418, 4, r, B), '#FFFFFF', olcek),
    sayfaCiz(liste, ZEMIN, olcek),
  ]);
}

// ---------------------------------------------------------------- susleme kiti
/** Etiket (kapakta da kullanilir), saydam PNG. */
export async function etiketler(m: Malzeme, des: Buffer[], olcek: number): Promise<Buffer[]> {
  const d = await Promise.all(des.map(async (b) => veri(await sharp(b).resize(900, 900).jpeg({ quality: 88 }).toBuffer(), 'jpeg')));
  const uri = await Promise.all(m.cizim.map(async (c) => veri((await kucult(c, 560)).png)));
  return Promise.all(Array.from({ length: 10 }, (_, k) => {
    const i = (k + 1) % uri.length, b = kutula(m.cizim[i], 138, 200);
    const g = '<defs><clipPath id="e"><path d="M41 0H145L186 43V330H0V43Z"/></clipPath></defs><g clip-path="url(#e)">' +
      resimSvg(d[(k + (k > 4 ? 2 : 0)) % d.length], -57, 0, 330, 330) +
      '<rect x="14" y="62" width="158" height="254" rx="12" fill="' + ZEMIN + '"/></g><circle cx="93" cy="31" r="10.5" fill="#fff" stroke="#B98D5B" stroke-width="5"/>' +
      resimSvg(uri[i], 93 - b.w / 2, 189 - b.h / 2, b.w, b.h);
    return svgCiz(g, 186, 330, olcek).png({ compressionLevel: 4 }).toBuffer();
  }));
}

export async function kitSayfalari(m: Malzeme, des: Buffer[], olcek = OLCEK): Promise<Buffer[]> {
  const W = Math.round(SW * olcek), H = Math.round(SH * olcek);
  const kagit = await Promise.all(des.map(async (d) => {
    const k = await sharp(d).resize(Math.round(W / 2), Math.round(W / 2)).toBuffer();
    return sharp({ create: { width: W, height: H, channels: 3, background: '#fff' } }).composite([{ input: k, tile: true, gravity: 'northwest' }]).jpeg({ quality: 88 }).toBuffer();
  }));
  const et = await etiketler(m, des, olcek);
  const yik = await Promise.all([...zeminler(m.tema).slice(0, 5), m.tema.g, m.tema.r, '#F7E0A3', ac(m.tema.g, 0.6)].map((r, i) => yikama(r, 40 + i)));
  const uri = await Promise.all(m.cizim.map(async (c) => veri((await kucult(c, 560)).png)));
  let kartlar = '<defs>' + yik.map((_, i) => '<clipPath id="c' + i + '"><rect x="' + (46 + (i % 3) * 325) + '" y="' + (42 + Math.floor(i / 3) * 250) + '" width="300" height="220" rx="14"/></clipPath>').join('') + '</defs>';
  for (let i = 0; i < 9; i++) {
    const x = 46 + (i % 3) * 325, y = 42 + Math.floor(i / 3) * 250, j = i % uri.length, b = kutula(m.cizim[j], 142, 146);
    kartlar += '<g clip-path="url(#c' + i + ')">' + resimSvg(veri(yik[i], 'jpeg'), x - 5, y - 200, 310, 930) + '</g>' +
      '<rect x="' + (x + 14) + '" y="' + (y + 14) + '" width="272" height="192" rx="8" fill="' + ZEMIN + '" fill-opacity=".95"/>';
    for (let q = 1; q < 7; q++) kartlar += '<path d="M' + (x + 22) + ' ' + (y + 18 + q * 26) + 'h256" stroke="#dccbb0" stroke-width="1.4"/>';
    kartlar += resimSvg(uri[j], x + 284 - b.w, y + 204 - b.h, b.w, b.h);
  }
  return [
    ...kagit,
    await sayfaCiz(et.map((e, k) => resimSvg(veri(e), 40 + (k % 5) * 198, k < 5 ? 48 : 430, 186, 330)).join(''), '#FFFFFF', olcek),
    await sayfaCiz(kartlar, '#FFFFFF', olcek),
  ];
}

export const letterPdf = (s: Buffer[], baslik: string) => baskiPdf(s, 792, 612, baslik);

// ---------------------------------------------------------------- cikartma
/** Cizimin cevresine beyaz cikartma kenari ekler. */
export async function cikartma(g: Gorsel, boy = 900): Promise<Gorsel> {
  const k = await kucult(g, boy - 80);
  const W = k.w + 80, H = k.h + 80;
  const { data } = await sharp(k.png).extend({ top: 40, bottom: 40, left: 40, right: 40, background: { r: 0, g: 0, b: 0, alpha: 0 } }).extractChannel('alpha').blur(9).raw().toBuffer({ resolveWithObject: true });
  const b = Buffer.alloc(W * H * 4, 255);
  for (let i = 0; i < W * H; i++) b[i * 4 + 3] = Math.max(0, Math.min(255, (data[i] - 14) * 9));
  const png = await sharp(b, { raw: { width: W, height: H, channels: 4 } }).composite([{ input: k.png, left: 40, top: 40 }]).png({ compressionLevel: 8 }).toBuffer();
  return { png, w: W, h: H };
}
