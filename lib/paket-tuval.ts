import sharp from 'sharp';
import { PDFDocument, PDFName, type PDFFont, type PDFRef } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import yollar from './paket-yol.json';
import ttfler from './paket-ttf.json';

// =====================================================================
// CIZIM YUZEYI
// Ajanda sayfalari bir kez yazilir; ayni kod hem baglantili PDF'e hem de
// kapak/video resmine cizer. Olcu birimi: nokta, (0,0) SOL ALT.
// Yazi tipleri: Yeseva One, Karla, Patrick Hand (SIL Open Font License)
// =====================================================================

export type Font = 'T' | 'K' | 'B' | 'H';
const Y = yollar as unknown as Record<Font, Record<string, [number, string]>>;

export interface Gorsel { png: Buffer; w: number; h: number }
export interface Tema {
  ad: string; // 'Mushroom Kittens'
  r: string; // ana renk
  g: string; // ikinci renk
}
export const ZEMIN = '#FFF9EE';
export const MUREKKEP = '#3A2E27';
export const CIZGI = '#E2D3BD';
export const SOLUK = '#F6EBD8';

export interface Tuval {
  sayfa(anahtar: string): void;
  kutu(x: number, y: number, w: number, h: number, dolgu: string | null, cizgi: string | null, r?: number, kal?: number): void;
  daire(x: number, y: number, r: number, dolgu: string | null, cizgi: string | null, kal?: number): void;
  hat(x1: number, y: number, x2: number): void;
  yazi(s: string, x: number, y: number, f: Font, boy: number, renk?: string, hiza?: 'sol' | 'orta' | 'sag', dik?: number): void;
  resim(no: number, x: number, y: number, w: number, h: number): void;
  baglanti(hedef: string, x: number, y: number, w: number, h: number): void;
}

export function yaziGen(s: string, f: Font, boy: number): number {
  let g = 0;
  for (const c of s) g += (Y[f][c] || Y[f]['-'] || [0])[0];
  return (g * boy) / 1000;
}

/** Harfleri cizim yolu olarak SVG'ye yazar: sunucuda yazi tipi aranmaz. y: taban cizgisi, yukaridan. */
export function yaziSvg(s: string, x: number, y: number, f: Font, boy: number, renk: string, hiza: 'sol' | 'orta' | 'sag' = 'sol', dik = 0): string {
  const g = yaziGen(s, f, boy);
  let i = hiza === 'sol' ? 0 : hiza === 'orta' ? -g / 2 : -g;
  let p = '';
  for (const c of s) {
    const k = Y[f][c];
    if (!k) continue;
    if (k[1]) p += '<path transform="translate(' + ((i * 1000) / boy).toFixed(1) + ' 0)" d="' + k[1] + '"/>';
    i += (k[0] * boy) / 1000;
  }
  return '<g fill="' + renk + '" transform="translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')' + (dik ? ' rotate(' + -dik + ')' : '') + ' scale(' + (boy / 1000).toFixed(5) + ')">' + p + '</g>';
}

/** Yaziyi verilen genislige gore satirlara boler. */
export function satirla(s: string, f: Font, boy: number, gen: number): string[] {
  const o: string[] = [];
  let b = '';
  for (const k of s.split(/\s+/)) {
    const d = b ? b + ' ' + k : k;
    if (b && yaziGen(d, f, boy) > gen) { o.push(b); b = k; } else b = d;
  }
  if (b) o.push(b);
  return o;
}

export const veri = (b: Buffer, tur = 'png') => 'data:image/' + tur + ';base64,' + b.toString('base64');

export function resimSvg(uri: string, x: number, y: number, w: number, h: number, aci = 0, ek = ''): string {
  return '<image href="' + uri + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" preserveAspectRatio="xMidYMid meet"' +
    (aci ? ' transform="rotate(' + aci + ' ' + (x + w / 2).toFixed(1) + ' ' + (y + h / 2).toFixed(1) + ')"' : '') + ' ' + ek + '/>';
}

/** SVG'yi resme cevirir. */
export function svgCiz(govde: string, w: number, h: number, olcek = 1): sharp.Sharp {
  const s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.round(w * olcek) + '" height="' + Math.round(h * olcek) + '" viewBox="0 0 ' + w + ' ' + h + '">' + govde + '</svg>';
  return sharp(Buffer.from(s), { unlimited: true });
}

// ---------------------------------------------------------------- resim yuzeyi
/** Tek sayfayi resme cizer (kapak, onizleme, video icin). */
export class ResimTuval implements Tuval {
  private p: Record<string, string> = {};
  private a = '';
  constructor(private W: number, private H: number, private uri: string[], private olcu: { w: number; h: number }[], private istenen: Set<string>) {}
  private ekle(s: string) { if (this.istenen.has(this.a)) this.p[this.a] += s; }
  sayfa(k: string) { this.a = k; if (this.istenen.has(k)) this.p[k] = '<rect width="' + this.W + '" height="' + this.H + '" fill="' + ZEMIN + '"/>'; }
  kutu(x: number, y: number, w: number, h: number, d: string | null, c: string | null, r = 0, kal = 1.2) {
    this.ekle('<rect x="' + x + '" y="' + (this.H - y - h) + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + (d || 'none') + '"' + (c ? ' stroke="' + c + '" stroke-width="' + kal + '"' : '') + '/>');
  }
  daire(x: number, y: number, r: number, d: string | null, c: string | null, kal = 1.1) {
    this.ekle('<circle cx="' + x + '" cy="' + (this.H - y) + '" r="' + r + '" fill="' + (d || 'none') + '"' + (c ? ' stroke="' + c + '" stroke-width="' + kal + '"' : '') + '/>');
  }
  hat(x1: number, y: number, x2: number) { this.ekle('<path d="M' + x1 + ' ' + (this.H - y) + 'H' + x2 + '" stroke="' + CIZGI + '" stroke-width=".9"/>'); }
  yazi(s: string, x: number, y: number, f: Font, boy: number, renk = MUREKKEP, hiza: 'sol' | 'orta' | 'sag' = 'sol', dik = 0) {
    if (this.istenen.has(this.a)) this.ekle(yaziSvg(s, x, this.H - y, f, boy, renk, hiza, dik));
  }
  resim(no: number, x: number, y: number, w: number, h: number) {
    if (!this.istenen.has(this.a)) return;
    const o = this.olcu[no];
    const k = Math.min(w / o.w, h / o.h);
    this.ekle(resimSvg(this.uri[no], x + (w - o.w * k) / 2, this.H - y - o.h * k, o.w * k, o.h * k));
  }
  baglanti() {}
  async al(k: string, olcek: number): Promise<Buffer> {
    if (!this.p[k]) throw new Error('Sayfa yok: ' + k);
    return svgCiz(this.p[k], this.W, this.H, olcek).flatten({ background: ZEMIN }).png({ compressionLevel: 3 }).toBuffer();
  }
}

// ---------------------------------------------------------------- PDF yuzeyi
const n = (x: number) => (Math.round(x * 100) / 100).toString();
const rgb = (h: string) => [1, 3, 5].map((i) => n(parseInt(h.slice(i, i + 2), 16) / 255)).join(' ');

/** Baglantili PDF. Icerik akisi elle yazilir: 450+ sayfa birkac saniyede, 3 MB altinda. */
export class PdfTuval implements Tuval {
  private op: string[] = [];
  private lar: { ref: PDFRef; sayfa: any; bag: [string, number, number, number, number][] }[] = [];
  private yer = new Map<string, PDFRef>();
  private kod = new Map<string, string>();
  private constructor(
    private doc: PDFDocument, private W: number, private H: number, private font: Record<string, PDFFont>,
    private kaynak: PDFRef, private olcu: { w: number; h: number }[]
  ) {}

  static async ac(W: number, H: number, gorseller: { jpg: Buffer; w: number; h: number }[], baslik: string): Promise<PdfTuval> {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit as any);
    doc.setTitle(baslik);
    const font: Record<string, PDFFont> = {};
    for (const k of ['T', 'K', 'B']) font[k] = await doc.embedFont(Buffer.from((ttfler as any)[k], 'base64'), { subset: false });
    const X: Record<string, PDFRef> = {};
    for (let i = 0; i < gorseller.length; i++) X['J' + i] = (await doc.embedJpg(gorseller[i].jpg)).ref;
    const kaynak = doc.context.register(doc.context.obj({ Font: { T: font.T.ref, K: font.K.ref, B: font.B.ref }, XObject: X } as any));
    return new PdfTuval(doc, W, H, font, kaynak, gorseller);
  }
  private kapat() {
    if (this.lar.length === 0) return;
    const s = this.lar[this.lar.length - 1];
    const akis = this.doc.context.register(this.doc.context.flateStream(this.op.join('\n')));
    s.sayfa.node.set(PDFName.of('Contents'), akis);
    s.sayfa.node.set(PDFName.of('Resources'), this.kaynak);
    this.op = [];
  }
  sayfa(k: string) {
    this.kapat();
    const p = this.doc.addPage([this.W, this.H]);
    if (this.yer.has(k)) throw new Error('Ayni sayfa iki kez: ' + k);
    this.yer.set(k, p.ref);
    this.lar.push({ ref: p.ref, sayfa: p, bag: [] });
    this.op.push(rgb(ZEMIN) + ' rg 0 0 ' + this.W + ' ' + this.H + ' re f');
  }
  private boya(yol: string, d: string | null, c: string | null, kal: number) {
    this.op.push((d ? rgb(d) + ' rg ' : '') + (c ? rgb(c) + ' RG ' + n(kal) + ' w ' : '') + yol + ' ' + (d && c ? 'B' : d ? 'f' : 'S'));
  }
  kutu(x: number, y: number, w: number, h: number, d: string | null, c: string | null, r = 0, kal = 1.2) {
    r = Math.min(r, w / 2, h / 2);
    const q = r * 0.4477;
    const X = x + w, Z = y + h;
    this.boya(
      r === 0 ? [x, y, w, h].map(n).join(' ') + ' re' :
        n(x + r) + ' ' + n(y) + ' m ' + n(X - r) + ' ' + n(y) + ' l ' + [X - q, y, X, y + q, X, y + r].map(n).join(' ') + ' c ' +
        n(X) + ' ' + n(Z - r) + ' l ' + [X, Z - q, X - q, Z, X - r, Z].map(n).join(' ') + ' c ' +
        n(x + r) + ' ' + n(Z) + ' l ' + [x + q, Z, x, Z - q, x, Z - r].map(n).join(' ') + ' c ' +
        n(x) + ' ' + n(y + r) + ' l ' + [x, y + q, x + q, y, x + r, y].map(n).join(' ') + ' c h', d, c, kal);
  }
  daire(x: number, y: number, r: number, d: string | null, c: string | null, kal = 1.1) { this.kutu(x - r, y - r, 2 * r, 2 * r, d, c, r, kal); }
  hat(x1: number, y: number, x2: number) { this.op.push(rgb(CIZGI) + ' RG .9 w ' + n(x1) + ' ' + n(y) + ' m ' + n(x2) + ' ' + n(y) + ' l S'); }
  yazi(s: string, x: number, y: number, f: Font, boy: number, renk = MUREKKEP, hiza: 'sol' | 'orta' | 'sag' = 'sol', dik = 0) {
    if (!s) return;
    const g = hiza === 'sol' ? 0 : yaziGen(s, f, boy) * (hiza === 'orta' ? 0.5 : 1);
    const a = f + s;
    let k = this.kod.get(a);
    if (!k) { k = this.font[f].encodeText(s).toString(); this.kod.set(a, k); }
    const t = (dik * Math.PI) / 180, c = Math.cos(t), z = Math.sin(t);
    this.op.push('BT /' + f + ' ' + n(boy) + ' Tf ' + rgb(renk) + ' rg ' + [c, z, -z, c, x - g * c, y - g * z].map((v) => (Math.round(v * 1000) / 1000).toString()).join(' ') + ' Tm ' + k + ' Tj ET');
  }
  resim(no: number, x: number, y: number, w: number, h: number) {
    const o = this.olcu[no];
    const k = Math.min(w / o.w, h / o.h);
    this.op.push('q ' + n(o.w * k) + ' 0 0 ' + n(o.h * k) + ' ' + n(x + (w - o.w * k) / 2) + ' ' + n(y) + ' cm /J' + no + ' Do Q');
  }
  baglanti(hedef: string, x: number, y: number, w: number, h: number) { this.lar[this.lar.length - 1].bag.push([hedef, x, y, x + w, y + h]); }
  async bitir(): Promise<{ pdf: Buffer; sayfa: number; bag: number }> {
    this.kapat();
    let bag = 0;
    for (const s of this.lar) {
      const l = s.bag.map(([k, ...r]) => {
        const ref = this.yer.get(k);
        if (!ref) throw new Error('Bozuk baglanti: ' + k);
        bag++;
        return { Type: 'Annot', Subtype: 'Link', Rect: r.map((v) => Math.round(v * 10) / 10), Border: [0, 0, 0], Dest: [ref, 'Fit'] };
      });
      if (l.length) s.sayfa.node.set(PDFName.of('Annots'), this.doc.context.obj(l as any));
    }
    return { pdf: Buffer.from(await this.doc.save({ useObjectStreams: true, objectsPerTick: 2000 })), sayfa: this.lar.length, bag };
  }
}

/** Saydam resmi ajanda zeminine yapistirip kucultur. */
export async function zeminli(g: Gorsel, boy = 820): Promise<{ jpg: Buffer; w: number; h: number }> {
  const k = Math.min(1, boy / Math.max(g.w, g.h));
  const w = Math.round(g.w * k), h = Math.round(g.h * k);
  return { jpg: await sharp(g.png).resize(w, h, { fit: 'fill' }).flatten({ background: ZEMIN }).jpeg({ quality: 86 }).toBuffer(), w, h };
}

/** Bir ya da birkac sayfadan olusan baski dosyasi (sayfalar 300 dpi JPEG). */
export async function baskiPdf(sayfalar: Buffer[], wNokta: number, hNokta: number, baslik: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.setTitle(baslik);
  for (const s of sayfalar) {
    const im = await doc.embedJpg(s);
    doc.addPage([wNokta, hNokta]).drawImage(im, { x: 0, y: 0, width: wNokta, height: hNokta });
  }
  return Buffer.from(await doc.save());
}
