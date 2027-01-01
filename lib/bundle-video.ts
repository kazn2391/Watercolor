import sharp from 'sharp';
import { kenarda } from './bundle-ana';
import { type Bundle } from './bundle-liste';
import { grupAdi, gruplar, kutucuk, sec } from './bundle-resim';
import { serviceKisayollar } from './drive-writer';
import { kutu, PEMBE, SIYAH, sigdir, temizle, YESIL, zeminTemiz, zeminiKes } from './kapak';
import { B, type Ham, type Parca, kis, kodla, koy, parca } from './video-arac';

// =====================================================================
// BUNDLE VIDEOSU: 15 saniyeyi gecmeyen sessiz Etsy videosu, paketin kendi cizimlerinden.
// Yazilar one cikar, toplam 10 cizim kullanilir:
// 1) kapak  2) sayac  3) GROWING COLLECTION  4) LIFETIME ACCESS  5) alt klasor adlari  6) COMMERCIAL USE
// Yapay zeka cagrisi yok, para harcamaz.
// =====================================================================

export interface BundleVideoGirdi { kapak: Buffer; konu: string; vaat: number; yalnizPng?: boolean; gruplar: string[]; cizim: Buffer[]; grupBaslik?: string; altYazi?: string }
const KAC = 10; // yazilar one ciksin diye az cizim yeter

const svg = (ic: string, w = B, h = B) => sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + ic + '</svg>'));
const ham = (s: sharp.Sharp) => s.flatten({ background: '#ffffff' }).removeAlpha().toColourspace('srgb').raw().toBuffer();
/** Hafif asip yerine oturan gelis. */
const zip = (x: number) => { const k = kis(x); return 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); };

async function yazi(t: string, boy: number, zemin: string, renk = SIYAH, aci = -1.5, gen = 850): Promise<Parca> {
  const m = temizle(t.toUpperCase()), b = sigdir(m, boy, gen), H = Math.ceil(b * 1.25 + 40);
  return parca(svg(kutu(m, B / 2, 20 + b * 0.12, b, zemin, renk, aci).svg, B, H));
}

export interface Sahne { sure: number; ciz: (t: number) => Promise<Ham> | Ham }
/** Sahneleri sirayla oynatir, aralarindan pembe-yesil bant gecer. En cok 14,9 saniye. */
export function oynat(sahneler: Sahne[]): Promise<Buffer> {
  const bas: number[] = [];
  let top = 0;
  for (const s of sahneler) { bas.push(top); top += s.sure; }
  const renk = (r: string) => [1, 3, 5].map((i) => parseInt(r.slice(i, i + 2), 16));
  const P = renk(PEMBE), Y = renk(YESIL), GEC = 0.34;
  return kodla(async (t) => {
    let i = 0;
    bas.forEach((b, k) => { if (t >= b) i = k; });
    const ic = t - bas[i], h = await sahneler[i].ciz(ic);
    if (!i || ic >= GEC) return h;
    const o = await sahneler[i - 1].ciz(sahneler[i - 1].sure + ic), x0 = (ic / GEC) * (B + 420) - 120;
    for (let r = 0; r < B; r++) {
      const kes = Math.round(x0 - r * 0.12), sat = r * B * 3, e = kis(kes, 0, B);
      if (e < B) o.copy(h, sat + e * 3, sat + e * 3, sat + B * 3);
      for (let x = Math.max(0, kes - 110); x < Math.min(B, kes); x++) { const c = x > kes - 55 ? P : Y, k = sat + x * 3; h[k] = c[0]; h[k + 1] = c[1]; h[k + 2] = c[2]; }
    }
    return h;
  }, Math.min(14.9, top));
}

export async function bundleVideoYap(g: BundleVideoGirdi): Promise<Buffer> {
  const sahneler: Sahne[] = [];
  const LILA = '#f3ecff';
  const zemin = (renk: string) => ham(svg('<rect width="1080" height="1080" fill="' + renk + '"/>'));
  const lila = await zemin(LILA), beyaz = await zemin('#ffffff');
  /** Yazi yandan zipliyarak gelir, sonra yerinde durur: okunacak zaman kalir. */
  const gel = (h: Ham, p: Parca, y: number, t: number, bas: number, yon: number) => koy(h, p, (1 - zip((t - bas) / 0.4)) * 1100 * yon, y);

  // Karakterler: beyaz zeminli cizimler kesilir, dolu zeminli olanlar yuvarlak koseli kart olur
  const karakter = async (x: Buffer, w: number, y: number): Promise<Parca> => {
    // Kenarda yarim kalan cizim kesilmez, kart olur: duz kesik kenari havada durmaz
    if ((await zeminTemiz(x)) && !(await kenarda(x)).yan) try {
      const k = await zeminiKes(x, 700), o = Math.min(w / k.w, y / k.h);
      if (k.w * k.h > 40000) return await parca(sharp(k.data).resize(Math.round(k.w * o), Math.round(k.h * o), { fit: 'fill' }));
    } catch (e) { /* kart olarak konur */ }
    const c = Math.min(w, y);
    return parca(sharp(await kutucuk(x, c, c)).ensureAlpha().composite([{ input: Buffer.from('<svg width="' + c + '" height="' + c + '"><rect width="' + c + '" height="' + c + '" rx="26" fill="#fff"/></svg>'), blend: 'dest-in' }]));
  };
  const c = g.cizim, al = (i: number) => c[i % c.length];

  // --- 1) kapak: ilk kare tam kapaktir (Etsy onu kucuk resim yapabilir), sonra yavasca yaklasir
  {
    const S = 1260, k = await sharp(g.kapak).flatten({ background: '#ffffff' }).resize(S, S, { fit: 'cover' }).removeAlpha().toColourspace('srgb').raw().toBuffer();
    sahneler.push({
      sure: 2.3, ciz: (t) => {
        const w = Math.round(S - 40 * kis(t / 2.3)), u = Math.round((S - w) / 2);
        return sharp(k, { raw: { width: S, height: S, channels: 3 } }).extract({ left: u, top: u, width: w, height: w }).resize(B, B, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer();
      },
    });
  }

  // --- 2) sayac soz verilen sayiya cikar, arkada cizimler akar
  {
    const K = 262, A = 10, adim = K + A, kare = await Promise.all(c.map((x) => kutucuk(x, K, K)));
    const serit: { d: Buffer; w: number }[] = [];
    for (let s = 0; s < 4; s++) {
      // Her serit ayni cizimleri baska yerden baslatir: ayni cizim ust uste gelmez
      const l = kare.map((_, i) => kare[(i + s * 3) % kare.length]);
      while (l.length < 6) l.push(...kare);
      const w = l.length * adim;
      serit.push({ w, d: await sharp({ create: { width: w, height: K, channels: 3, background: LILA } }).composite(l.map((input, i) => ({ input, left: i * adim + A / 2, top: 0 }))).removeAlpha().raw().toBuffer() });
    }
    const alt = await yazi(g.konu, 165, YESIL, SIYAH, -1.5), kuc = await yazi(g.altYazi || 'IN ONE MEGA BUNDLE', 100, SIYAH, '#ffffff', 1);
    const sayac = new Map<number, Parca>();
    sahneler.push({
      sure: 2.7, ciz: async (t) => {
        const h = Buffer.from(lila);
        serit.forEach((q, s) => {
          const kay = Math.floor((s % 2 ? 1 : -1) * (t * 200 + 90) + 60 * q.w) % q.w, ust = A / 2 - 2 + s * (K + A);
          for (let r = 0; r < K && ust + r < B; r++) {
            const hed = (ust + r) * B * 3;
            for (let x = 0; x < B;) { const k = (kay + x) % q.w, u = Math.min(B - x, q.w - k); q.d.copy(h, hed + x * 3, (r * q.w + k) * 3, (r * q.w + k + u) * 3); x += u; }
          }
        });
        const e = 1 - Math.pow(1 - kis((t - 0.1) / 1.3), 3), n = e >= 1 ? g.vaat : Math.floor((g.vaat * e) / 50) * 50;
        if (!sayac.has(n)) sayac.set(n, await yazi(n + '+', 330, PEMBE, SIYAH, -1.5, 850));
        koy(h, sayac.get(n)!, 0, 240);
        gel(h, alt, 240 + 330, t, 0.05, -1); gel(h, kuc, 240 + 505, t, 0.2, 1);
        return h;
      },
    });
  }

  // --- 3) GROWING COLLECTION: cizimler tek tek eklenir, siralar buyur
  {
    const y = await Promise.all([yazi('GROWING', 270, PEMBE, SIYAH, -1.5), yazi('COLLECTION', 215, PEMBE, '#ffffff', -1.5), yazi('NEW SETS ADDED FOR FREE', 100, YESIL, SIYAH, 0.8)]);
    const k = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => karakter(al(i), 316, 205)));
    sahneler.push({
      sure: 2.8, ciz: (t) => {
        const h = Buffer.from(beyaz);
        k.forEach((p, i) => { const q = zip((t - 0.45 - i * 0.2) / 0.35); if (t > 0.45 + i * 0.2) koy(h, p, 188 + (i % 3) * 352 - p.w / 2, 838 + Math.floor(i / 3) * 218 - p.h + (1 - q) * 90, kis((t - 0.45 - i * 0.2) / 0.15)); });
        gel(h, y[0], 6, t, 0, -1); gel(h, y[1], 262, t, 0.12, 1); gel(h, y[2], 474, t, 0.3, -1);
        return h;
      },
    });
  }

  // --- 4) LIFETIME ACCESS
  {
    const y = await Promise.all([yazi('LIFETIME', 270, YESIL, SIYAH, -1.5), yazi('ACCESS', 270, YESIL, SIYAH, -1.5), yazi('BUY ONCE', 170, PEMBE, SIYAH, 1), yazi('KEEP IT FOREVER', 118, PEMBE, '#ffffff', 1)]);
    const k = await Promise.all([karakter(al(6), 330, 270), karakter(al(7), 330, 270), karakter(al(8), 330, 270)]);
    sahneler.push({
      sure: 2.6, ciz: (t) => {
        const h = Buffer.from(lila);
        k.forEach((p, i) => { const b = 0.4 + i * 0.12; koy(h, p, [185, 895, 540][i] - p.w / 2, B - 12 - p.h + (1 - zip((t - b) / 0.45)) * (p.h + 40) + (t > b + 0.45 ? Math.sin((t - b) * 4) * 4 : 0)); });
        gel(h, y[0], 4, t, 0, 1); gel(h, y[1], 256, t, 0.1, -1); gel(h, y[2], 512, t, 0.28, 1); gel(h, y[3], 670, t, 0.4, -1);
        return h;
      },
    });
  }

  // --- 5) alt klasorlerin adlari: sirayla dolar
  {
    const l = g.gruplar.slice(0, 14).map((x) => grupAdi(x)), adim = Math.min(118, 846 / l.length);
    const bas = await yazi(g.grupBaslik || l.length + ' SORTED FOLDERS', 160, PEMBE, SIYAH, -1);
    // Butun adlar alt alta ve ayni boyda: telefonda okunacak kadar buyuk
    const boy = Math.min(94, adim * 0.86, ...l.map((x) => sigdir(x, 100, 850)));
    const ad = await Promise.all(l.map(async (x, i) => ({ p: await parca(svg(kutu(x, B / 2, 20, boy, i % 2 ? '#ffffff' : YESIL, SIYAH, 0).svg, B, Math.ceil(boy * 1.3 + 40))), x: 0, y: 188 + i * adim })));
    const her = Math.min(0.13, 1.2 / l.length);
    sahneler.push({
      sure: 2.5, ciz: (t) => {
        const h = Buffer.from(lila);
        gel(h, bas, 14, t, 0, -1);
        ad.forEach((q, i) => { const b = 0.2 + i * her; if (t > b) koy(h, q.p, q.x, q.y + (1 - zip((t - b) / 0.25)) * 50, kis((t - b) / 0.12)); });
        return h;
      },
    });
  }

  // --- 6) kapanis
  {
    const y = await Promise.all([yazi('COMMERCIAL USE', 170, YESIL, SIYAH, -1), yazi(g.yalnizPng ? 'TRANSPARENT PNG' : 'HIGH RESOLUTION', 170, PEMBE, SIYAH, 1), yazi('INSTANT DOWNLOAD', 170, SIYAH, '#ffffff', -1)]);
    const k = await Promise.all([karakter(al(9), 440, 420), karakter(al(1), 440, 420)]);
    sahneler.push({
      sure: 1.9, ciz: (t) => {
        const h = Buffer.from(beyaz);
        k.forEach((p, i) => koy(h, p, [285, 795][i] - p.w / 2, B - 14 - p.h + (1 - zip((t - 0.3 - i * 0.12) / 0.45)) * (p.h + 40)));
        y.forEach((p, i) => gel(h, p, 40 + i * 185, t, i * 0.13, i % 2 ? 1 : -1));
        return h;
      },
    });
  }

  return oynat(sahneler);
}

/** Paketin klasorunden cizimleri secer (her alt klasorden bir tane) ve videoyu yapar. tohum degisirse cizimler degisir. */
export async function bundleVideoHazirla(b: Bundle, klasorId: string, kapak: Buffer, tohum: number): Promise<Buffer> {
  const g = await gruplar(klasorId), n = Math.ceil(KAC / Math.max(1, g.length)), o: Buffer[][] = g.map(() => []);
  let sira = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (sira < g.length) { const i = sira++; o[i] = (await sec(await serviceKisayollar(g[i].id), n, 'video' + g[i].id + tohum)).map((x) => x.k); }
  }));
  const cizim: Buffer[] = [];
  for (let i = 0; i < n; i++) for (const x of o) if (x[i] && cizim.length < KAC) cizim.push(x[i]);
  if (cizim.length < 4) throw new Error('Video için yeterli çizim bulunamadı');
  return bundleVideoYap({ kapak, konu: b.ad.replace(/^\d+\+\s*/, ''), vaat: b.vaat, yalnizPng: b.yalnizPng, gruplar: g.map((x) => x.ad), cizim });
}
