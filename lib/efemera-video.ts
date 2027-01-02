import sharp from 'sharp';
import zemin from './takim-zemin.json';
import { PEMBE, SIYAH, YESIL } from './kapak';
import { oynat, type Sahne } from './bundle-video';
import { don, gel, ic, pat, yazi, zip } from './portre-video';
import { B, type Ham, kis, koy, type Parca, parca } from './video-arac';
import { kitBul, parcaYazi } from './efemera-liste';
import type { Parca as Kesik } from './efemera';

// =====================================================================
// EFEMERA KITI VIDEOSU: kitin kendi parcalarindan 14 saniyelik sessiz video.
// 1) baslik ve parcalar  2) sayfalar akar  3) parcalar deftere tek tek yapisir  4) hediye
// Yapay zeka cagrisi yok. Soylenen sayilar gercek sayidir.
// =====================================================================
export interface KitVideoGirdi { kit: string; satir1: string; satir2: string; parca: number; sayfa: number; resimli: string[]; bos: string[]; sayfalar: string[] }

/** Istek govdesi kucuk kalsin diye parcalar 420, sayfalar 640 piksele iner. */
export async function kitVideoHazirla(g: { kit: string; satir1: string; satir2: string; parca: number; sayfa: number; resimli: Kesik[]; bos: Kesik[]; sayfalar: Buffer[] }): Promise<KitVideoGirdi> {
  const kes = (l: Kesik[], n: number) => Promise.all(l.slice(0, n).map(async (x) => (await sharp(x.data).resize(420, 420, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 86 }).toBuffer()).toString('base64')));
  return {
    kit: g.kit, satir1: g.satir1, satir2: g.satir2, parca: g.parca, sayfa: g.sayfa, resimli: await kes(g.resimli, 18), bos: await kes(g.bos, 6),
    sayfalar: await Promise.all(g.sayfalar.slice(0, 9).map(async (x) => (await sharp(x).flatten({ background: '#ffffff' }).resize(500, 643, { fit: 'contain', background: '#ffffff' }).webp({ quality: 84 }).toBuffer()).toString('base64'))),
  };
}

/** Parcayi verilen kutuya sigdirir, altina yumusak golge koyar. */
async function golgeli(b64: string, boy: number): Promise<Parca> {
  const P = 26, d = await sharp(Buffer.from(b64, 'base64')).resize(boy, boy, { fit: 'inside' }).ensureAlpha().png().toBuffer(), m = await sharp(d).metadata(), w = m.width! + 2 * P, h = m.height! + 2 * P;
  const bos = { create: { width: w, height: h, channels: 4 as const, background: { r: 0, g: 0, b: 0, alpha: 0 } } };
  const g = await sharp(await sharp(bos).composite([{ input: await sharp(d).linear([0, 0, 0, 0.45], [30, 20, 14, 0]).png().toBuffer(), left: P + 4, top: P + 8 }]).png().toBuffer()).blur(8).png().toBuffer();
  return parca(sharp(bos).composite([{ input: g }, { input: d, left: P, top: P }]));
}

export async function kitVideo(g: KitVideoGirdi): Promise<Buffer> {
  const k = kitBul(g.kit);
  if (!k) throw new Error('Kit bulunamadı');
  if (g.resimli.length < 6 || g.sayfalar.length < 3) throw new Error('video icin yeterli parca yok');
  const R = (i: number) => g.resimli[i % g.resimli.length], E = (i: number) => (g.bos.length ? g.bos[i % g.bos.length] : R(i + 9));
  const fon: Ham = await ic('<defs><radialGradient id="a"><stop offset="0" stop-color="' + k.zemin[0] + '"/><stop offset="1" stop-color="' + k.zemin[1] + '"/></radialGradient></defs><rect width="1080" height="1080" fill="url(#a)"/>').removeAlpha().toColourspace('srgb').raw().toBuffer();
  const sahneler: Sahne[] = [];

  { // 1) baslik: ilk kare dolu, Etsy onu kucuk resim yapabilir
    const yer: [number, number, number, boolean][] = [[140, 165, 285, false], [405, 150, 275, false], [680, 155, 275, false], [945, 165, 285, true], [150, 905, 290, true], [415, 930, 285, false], [680, 925, 285, false], [940, 905, 285, false], [90, 680, 200, false], [990, 680, 200, false], [90, 400, 200, false], [990, 410, 200, false]];
    let a = 0, b = 0;
    const p = await Promise.all(yer.map(([, , s, e]) => golgeli(e ? E(b++) : R(a++), s)));
    const y = [await yazi(g.satir1, 175, PEMBE, SIYAH, -1.5, 850), await yazi(g.satir2, 150, PEMBE, '#ffffff', -1.5, 850), await yazi(parcaYazi(g.parca) + ' PIECES', 150, YESIL, SIYAH, -1.5, 700)];
    const kh = y.map((x) => x.h - 60), top = kh[0] + kh[1] + kh[2], u = 535 - top / 2;
    sahneler.push({ sure: 3.3, ciz: (t) => {
      const h = Buffer.from(fon);
      yer.forEach(([x, yy], i) => { const d = (t - 0.35 - (x / 1080) * 0.9) % 1.5, z = d > 0 && d < 0.5 ? Math.sin((d / 0.5) * Math.PI) : 0; don(h, p[i], x, yy - z * 34, [-7, 5, -5, 6, 5, -6, 6, -5, 8, -8, -6, 7][i] + Math.sin(t * 3 + i * 1.7) * 2.5, 1 + z * 0.1); });
      [u, u + kh[0] - 2, u + kh[0] + kh[1] - 2].forEach((yy, i) => { const d = t - 0.15 - i * 0.14, s = d > 0 && d < 0.35 ? 1 + 0.07 * Math.sin((d / 0.35) * Math.PI) : 1; don(h, y[i], B / 2, yy + kh[i] / 2, 0, s); });
      return h;
    } });
  }
  { // 2) sayfalar uc sutunda akar
    const W = 342, H = 440;
    const s = await Promise.all(g.sayfalar.map(async (x) => parca(sharp({ create: { width: W + 10, height: H + 10, channels: 4, background: { r: 60, g: 50, b: 40, alpha: 0.22 } } }).composite([{ input: await sharp(Buffer.from(x, 'base64')).resize(W, H, { fit: 'fill' }).toBuffer(), left: 0, top: 0 }]))));
    const y = [await yazi(g.sayfa + ' PAGES', 250, PEMBE, SIYAH, -1.5, 850), await yazi('PRINT AT HOME', 130, YESIL, SIYAH, -1.5, 760)];
    sahneler.push({ sure: 2.9, ciz: (t) => {
      const h = Buffer.from(fon);
      for (let c = 0; c < 3; c++) {
        const l = s.filter((_, i) => i % 3 === c), T = Math.max(3, l.length) * 458, kay = (t * 300 + c * 170) * (c === 1 ? -1 : 1);
        for (let i = 0; i < Math.max(3, l.length); i++) { const yy = ((((i * 458 - kay) % T) + T) % T) - 458; for (const q of [yy, yy + T]) if (q > -450 && q < B) koy(h, l[i % l.length], 12 + c * 358, q); }
      }
      pat(h, y[0], 490, t, 0.15); pat(h, y[1], 640, t, 0.4);
      return h;
    } });
  }
  { // 3) parcalar deftere yapisir
    const def: Ham = await sharp(Buffer.from((zemin as any).defter, 'base64')).resize(B, B, { kernel: 'cubic' }).removeAlpha().toColourspace('srgb').raw().toBuffer();
    const yer: [number, number, number, number, boolean][] = [[310, 470, 330, -4, true], [765, 650, 330, 3, true], [220, 345, 190, -10, false], [690, 400, 260, -4, false], [420, 700, 260, 5, false], [875, 375, 185, 8, false], [215, 715, 220, -6, false], [870, 775, 195, -7, false], [640, 775, 190, 6, false]];
    let a = 3, b = 0;
    const p = await Promise.all(yer.map(([, , s, , e]) => golgeli(e ? E(b++) : R(a++), s)));
    const y = [await yazi('PRINT', 170, YESIL, SIYAH, -1.5), await yazi('CUT', 170, PEMBE, SIYAH, -1.5), await yazi('GLUE', 170, YESIL, SIYAH, -1.5), await yazi('ALL COLORS MATCH', 130, PEMBE, SIYAH, -1.5, 850)];
    const bas = (i: number) => 0.2 + i * 0.3, son = bas(yer.length);
    sahneler.push({ sure: 4.5, ciz: (t) => {
      const h = Buffer.from(def);
      yer.forEach(([x, yy, , aci], i) => { const q = (t - bas(i)) / 0.26; if (q <= 0) return; const e = Math.pow(1 - kis(q), 2), d = t - bas(i) - 0.26, s = d > 0 && d < 0.18 ? 1 - 0.05 * Math.sin((d / 0.18) * Math.PI) : 1; don(h, p[i], x + e * (i % 2 ? 260 : -260), yy - e * 420, aci + e * (i % 2 ? 40 : -40), (1 + 0.5 * e) * s, p[i].w / 2, p[i].h / 2, kis(q * 4)); });
      const i = t < 1.15 ? 0 : t < 2.05 ? 1 : t < son + 0.1 ? 2 : 3;
      pat(h, y[i], 120, t, [0, 1.15, 2.05, son + 0.1][i]);
      return h;
    } });
  }
  { // 4) hediye
    const p = await Promise.all(Array.from({ length: 8 }, (_, i) => golgeli(R(i * 2 + 1), 230)));
    const y = [await yazi('100+ BONUS', 200, YESIL, SIYAH, -2, 850), await yazi('DESIGNS FREE', 180, PEMBE, SIYAH, 1, 850), await yazi('INSTANT DOWNLOAD', 110, SIYAH, '#ffffff', -1, 800)];
    sahneler.push({ sure: 2.7, ciz: (t) => {
      const h = Buffer.from(fon);
      p.forEach((x, i) => { const sol = i % 2, yy = ((i * 173 + t * (210 + (i % 3) * 45)) % 1340) - 130; don(h, x, (sol ? 930 : 150) + Math.sin(t * 2 + i) * 22, yy, Math.sin(t * 2.2 + i * 1.3) * 14, 0.95); });
      gel(h, y[0], 355, t, 0.05, -1); gel(h, y[1], 355 + y[0].h - 62, t, 0.2, 1); gel(h, y[2], 355 + y[0].h + y[1].h - 112, t, 0.35, -1);
      const d = t - 1.3; if (d > 0 && d < 0.3) { const z = zip(d / 0.3); don(h, y[0], B / 2, 355 - 30 + y[0].h / 2, 0, 1 + 0.06 * (1 - z)); }
      return h;
    } });
  }
  return oynat(sahneler);
}
