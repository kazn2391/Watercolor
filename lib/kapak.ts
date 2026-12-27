import sharp from 'sharp';
import font from './kapak-font.json';

// =====================================================================
// NEON KAPAK (mockup) - SuzyFlowArt tarzi
// Beyaz zemin, pembe/yesil kutular, yipranmis kalin yazi, kenardan tasan
// karakterler. Yazi yapay zekaya cizdirilmez: harfler hazir cizim yolu,
// bu yuzden marka adi hicbir zaman yanlis cikmaz.
// Harfler: Rubik Dirt (SIL Open Font License 1.1)
// =====================================================================

const BOY = 3000;
// Etsy telefonda aramada kapagi 4:5 gosterir: karenin sagindan ve solundan 300'er nokta kesilir.
// Yazilar hep icerde kalir (YAZI_G), karakterler en cok TAS kadar tasar. Kare halinde de dolu durur.
const KESIK = 300;
const YAZI_G = BOY - 2 * KESIK - 140;
const TAS = 90;
export const PEMBE = '#ff5fc4';
export const YESIL = '#c3ff4d';
export const SIYAH = '#0b0b0b';
const F = font as unknown as Record<string, [number, string]>;

export interface KapakGirdi {
  resimler: Buffer[]; // en fazla 5 tane; SONUNCUSU dev karakter olur
  satir1: string;
  satir2: string;
  adet: number | string; // bos: sayi yazilmaz
  format: 'PNG' | 'JPG';
  marka?: string;
}

export interface Kesik {
  data: Buffer;
  w: number;
  h: number;
}

/** Zemini beyaz ya da saydam mi: dolu zeminli cizim ajandada kare gibi durur. */
export async function zeminTemiz(b: Buffer): Promise<boolean> {
  const { data, info } = await sharp(b).resize(200, 200, { fit: 'fill' }).flatten({ background: '#ffffff' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  let iyi = 0, top = 0;
  for (let i = 0; i < 200; i++) for (const [x, y] of [[i, 2], [i, 197], [2, i], [197, i]]) {
    const k = (y * info.width + x) * 3;
    top++;
    if (Math.min(data[k], data[k + 1], data[k + 2]) > 232) iyi++;
  }
  return iyi / top > 0.82;
}

/** Beyaz zemini kenardan iceri dogru siler, kucuk lekeleri atar, kirpar. */
export async function zeminiKes(girdi: Buffer, boy: number = 1500, oldugu: boolean = false): Promise<Kesik> {
  const kucuk = sharp(girdi).flatten({ background: '#ffffff' }).resize(boy, boy, { fit: 'inside' });
  // oldugu: renk ve cerceve degismez (hareketli icin: noktalar kaymasin)
  const { data, info } = await (oldugu ? kucuk : kucuk.modulate({ saturation: 1.2 }).sharpen({ sigma: 1.2 }))
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const n = w * h;
  const enAz = new Uint8Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 3) {
    enAz[i] = Math.min(data[p], data[p + 1], data[p + 2]);
  }

  // 1) Kenarlardan baslayip bagli beyaz alani isaretle
  const dis = new Uint8Array(n);
  const yigin = new Int32Array(n);
  let us = 0;
  const ekle = (i: number) => {
    if (!dis[i] && enAz[i] > 236) {
      dis[i] = 1;
      yigin[us++] = i;
    }
  };
  for (let x = 0; x < w; x++) {
    ekle(x);
    ekle((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    ekle(y * w);
    ekle(y * w + w - 1);
  }
  let disSayi = 0;
  while (us > 0) {
    const i = yigin[--us];
    disSayi++;
    const x = i % w;
    if (x > 0) ekle(i - 1);
    if (x < w - 1) ekle(i + 1);
    if (i >= w) ekle(i - w);
    if (i < n - w) ekle(i + w);
  }

  const alfa = new Uint8Array(n);
  if (disSayi < n * 0.08) {
    // Zemini beyaz degil (tam sayfa resim): kesme, oldugu gibi kullan
    alfa.fill(255);
  } else {
    // 2) Disa yakin aciklikta yumusak kenar, icerisi tam dolu
    const R = 4;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (dis[i]) continue;
        let yakin = false;
        for (let k = 1; k <= R && !yakin; k++) {
          yakin =
            (x >= k && dis[i - k] === 1) ||
            (x + k < w && dis[i + k] === 1) ||
            (y >= k && dis[i - k * w] === 1) ||
            (y + k < h && dis[i + k * w] === 1);
        }
        alfa[i] = yakin ? Math.max(0, Math.min(255, Math.round(((250 - enAz[i]) / 26) * 255))) : 255;
      }
    }
    // 3) Kucuk bagimsiz lekeleri sil
    const gorulen = new Uint8Array(n);
    const parca = new Int32Array(n);
    for (let s = 0; s < n; s++) {
      if (gorulen[s] || alfa[s] < 60) continue;
      let bas = 0;
      let son = 0;
      parca[son++] = s;
      gorulen[s] = 1;
      while (bas < son) {
        const i = parca[bas++];
        const x = i % w;
        const kom = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
        for (const k of kom) {
          if (k >= 0 && k < n && !gorulen[k] && alfa[k] >= 60) {
            gorulen[k] = 1;
            parca[son++] = k;
          }
        }
      }
      if (son < n * 0.0012) for (let k = 0; k < son; k++) alfa[parca[k]] = 0;
    }
  }

  let x0 = w;
  let x1 = -1;
  let y0 = h;
  let y1 = -1;
  const rgba = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    rgba[i * 4] = data[i * 3];
    rgba[i * 4 + 1] = data[i * 3 + 1];
    rgba[i * 4 + 2] = data[i * 3 + 2];
    rgba[i * 4 + 3] = alfa[i];
    if (alfa[i] > 60) {
      const x = i % w;
      const y = (i / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < x0) throw new Error('Kapak: resim bos gorunuyor');
  if (oldugu) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
  const kw = x1 - x0 + 1;
  const kh = y1 - y0 + 1;
  const png = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: x0, top: y0, width: kw, height: kh })
    .png({ compressionLevel: 1 })
    .toBuffer();
  return { data: png, w: kw, h: kh };
}

export function temizle(t: string): string {
  return (t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split('')
    .filter((c) => F[c])
    .join('')
    .trim();
}

export function genislik(t: string): number {
  let g = 0;
  for (const c of t) g += F[c] ? F[c][0] : 0;
  return g / 1000;
}

/** Yazi + arkasindaki renkli kutu. cx: orta nokta, ust: kutunun ust kenari. */
export function kutu(t: string, cx: number, ust: number, boy: number, zemin: string, renk: string, aci: number) {
  const yaziG = genislik(t) * boy;
  const kg = yaziG + boy * 0.22;
  const kh = boy * 0.94;
  const taban = ust + boy * 0.82;
  let x = cx - yaziG / 2;
  let harf = '';
  for (const c of t) {
    if (!F[c]) continue;
    harf += '<path transform="translate(' + x.toFixed(1) + ' ' + taban.toFixed(1) + ') scale(' + (boy / 1000).toFixed(4) + ')" d="' + F[c][1] + '"/>';
    x += (F[c][0] / 1000) * boy;
  }
  const svg =
    '<g transform="rotate(' + aci + ' ' + cx + ' ' + (ust + kh / 2) + ')">' +
    '<rect x="' + (cx - kg / 2) + '" y="' + ust + '" width="' + kg + '" height="' + kh + '" fill="' + zemin + '"/>' +
    '<g fill="' + renk + '" stroke="' + renk + '" stroke-width="9" fill-rule="nonzero">' + harf + '</g></g>';
  return { svg, kg, kh };
}

export function sigdir(t: string, enBuyuk: number, enGenis: number): number {
  const g = genislik(t) || 1;
  return Math.min(enBuyuk, enGenis / (g + 0.22));
}

/** Yazi boylari: iki satir ve alttaki yesil satir hep YAZI_G'ye sigar. */
function yaziBoy(s1: string, s2: string, g: KapakGirdi) {
  const b1 = sigdir(s1, 370, YAZI_G);
  const b2 = s2 ? sigdir(s2, Math.min(275, b1 * 0.85), YAZI_G * 0.92) : 0;
  const alt = genislik((g.adet ? g.adet + ' ' : '') + g.format) + 0.22 + (genislik('COMMERCIAL USE') + 0.22) * 0.68;
  return { b1, b2, b3: Math.min(185, (YAZI_G - 34) / alt) };
}

/** Neon yazi kutulari: iki kapak duzeni de aynisini kullanir. */
function yaziSvg(g: KapakGirdi, s1: string, s2: string, b1: number, b2: number, b3: number, yaziUst: number): Buffer {
  let y = yaziUst;
  const k1 = kutu(s1, 1500, y, b1, PEMBE, SIYAH, -1);
  y += k1.kh - 4;
  let yazilar = k1.svg;
  if (s2) {
    const k2 = kutu(s2, 1500, y, b2, PEMBE, '#ffffff', -1);
    yazilar += k2.svg;
    y += k2.kh + 14;
  }
  const t3 = (g.adet ? g.adet + ' ' : '') + g.format;
  const t4 = 'COMMERCIAL USE';
  const b4 = b3 * 0.68;
  const g3 = genislik(t3) * b3 + b3 * 0.22;
  const g4 = genislik(t4) * b4 + b4 * 0.22;
  const bas = 1500 - (g3 + g4 + 34) / 2;
  yazilar += kutu(t3, bas + g3 / 2, y, b3, YESIL, SIYAH, -1).svg;
  yazilar += kutu(t4, bas + g3 + 34 + g4 / 2, y + b3 * 0.1, b4, YESIL, SIYAH, -1).svg;
  const marka = temizle(g.marka || 'SuzyFlowArt');
  yazilar += kutu(marka, 1500, 2872, 104, SIYAH, '#ffffff', 0).svg;

  return Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + BOY + '" height="' + BOY + '">' + yazilar + '</svg>'
  );
}

export async function kapakYap(g: KapakGirdi): Promise<Buffer> {
  const kesikler: Kesik[] = [];
  for (const b of g.resimler.slice(0, 5)) {
    try {
      kesikler.push(await zeminiKes(b));
    } catch (e) {}
  }
  if (kesikler.length === 0) throw new Error('Kapak icin kullanilabilir resim yok');

  const dev = kesikler[kesikler.length - 1];
  const digerleri = kesikler.slice(0, -1);
  const altSol = digerleri.length >= 2 ? digerleri[digerleri.length - 1] : null;
  const ust = altSol ? digerleri.slice(0, -1) : digerleri;

  // --- yazi olculeri ---
  const s1 = temizle(g.satir1.toUpperCase()) || 'CLIPART';
  const s2 = temizle(g.satir2.toUpperCase());
  const { b1, b2, b3 } = yaziBoy(s1, s2, g);
  const yaziYuk = b1 * 0.94 + (s2 ? b2 * 0.9 : 0) + b3 * 0.94;
  const yaziUst = 1450 - yaziYuk / 2;
  const yaziAlt = yaziUst + yaziYuk;

  const parcalar: sharp.OverlayOptions[] = [];
  async function koy(k: Kesik, x: number, y: number, w: number) {
    const olcek = w / k.w;
    const hh = Math.round(k.h * olcek);
    const ww = Math.round(w);
    // Tuvalden tasan kismi kirp (sharp tasmaya izin vermiyor)
    const sol = Math.max(0, Math.round(-x));
    const tepe = Math.max(0, Math.round(-y));
    const gorG = Math.min(ww - sol, BOY - Math.max(0, Math.round(x)));
    const gorY = Math.min(hh - tepe, BOY - Math.max(0, Math.round(y)));
    if (gorG < 2 || gorY < 2) return;
    const buf = await sharp(k.data)
      .resize(ww, hh, { fit: 'fill' })
      .extract({ left: sol, top: tepe, width: gorG, height: gorY })
      .png({ compressionLevel: 1 })
      .toBuffer();
    parcalar.push({ input: buf, left: Math.max(0, Math.round(x)), top: Math.max(0, Math.round(y)) });
  }

  // --- ust sira: ayni boyda, tabanlari yazinin hemen ustunde ---
  if (ust.length > 0) {
    const alan = BOY - 2 * (KESIK - TAS);
    const enlerToplami = ust.reduce((t, k) => t + k.w / k.h, 0);
    const ustYuk = Math.min(yaziUst + 30, alan / enlerToplami);
    const toplam = enlerToplami * ustYuk;
    // Dar karakterler uclara yapismasin: arada en cok 220 bosluk
    const bosluk = ust.length > 1 ? Math.min(220, (alan - toplam) / (ust.length - 1)) : 0;
    let x = (BOY - toplam - bosluk * (ust.length - 1)) / 2;
    for (const k of ust) {
      const w = (k.w / k.h) * ustYuk;
      await koy(k, x, yaziUst + 40 - ustYuk, w);
      x += w + bosluk;
    }
  }

  // --- alt sira: solda bir karakter, sagda dev surat (alttan tasar) ---
  const altYuk = BOY - yaziAlt;
  const sol = KESIK - TAS;
  const sag = BOY - sol;
  const devG = altSol ? 1500 : 2100;
  const devX = altSol ? sag - devG : (BOY - devG) / 2;
  if (altSol) {
    const w = Math.min(1120, ((altYuk + 10) * altSol.w) / altSol.h);
    const hh = (altSol.h * w) / altSol.w;
    await koy(altSol, sol + Math.max(0, (devX - sol - w) / 2), BOY - hh - 10, w);
  }
  await koy(dev, devX, yaziAlt + 40, devG);

  parcalar.push({ input: yaziSvg(g, s1, s2, b1, b2, b3, yaziUst), left: 0, top: 0 });

  return sharp({ create: { width: BOY, height: BOY, channels: 3, background: '#ffffff' } })
    .composite(parcalar)
    .withMetadata({ density: 300 })
    .jpeg({ quality: 93, chromaSubsampling: '4:4:4' })
    .toBuffer();
}

/**
 * Zemini dolu (tam sayfa) resimler icin kapak: karakterler kesilemez, bu yuzden
 * bes resim bitisik kareler halinde durur, neon yazi ortadan gecer.
 */
export async function kapakDolu(g: KapakGirdi): Promise<Buffer> {
  const r = g.resimler.slice(0, 5);
  if (r.length < 3) throw new Error('Kapak icin en az 3 resim gerekli');
  const s1 = temizle(g.satir1.toUpperCase()) || 'CLIPART';
  const s2 = temizle(g.satir2.toUpperCase());
  const { b1, b2, b3 } = yaziBoy(s1, s2, g);
  const yuk = b1 * 0.94 + (s2 ? b2 * 0.9 : 0) + b3 * 0.94;
  const A = 26;
  const orta = 1330;
  // Son resim en buyuk karede durur
  const buyuk = r[r.length - 1];
  const oteki = r.slice(0, -1);
  const alt = oteki.length >= 3 ? oteki.pop()! : null;
  // Distaki kareler telefonda kesilecek pay kadar genis: kesilince hepsi ayni gorunur
  const uw = Math.floor((BOY - 2 * KESIK - A * (oteki.length - 1)) / oteki.length);
  const kare: [Buffer, number, number, number, number][] = oteki.map((b, i) => {
    const x = i === 0 ? 0 : KESIK + i * (uw + A), son = i === oteki.length - 1 ? BOY : KESIK + i * (uw + A) + uw;
    return [b, x, 0, son - x, orta];
  });
  const y2 = orta + A;
  if (alt) kare.push([alt, 0, y2, 1260, BOY - y2], [buyuk, 1260 + A, y2, BOY - 1260 - A, BOY - y2]);
  else kare.push([buyuk, 0, y2, BOY, BOY - y2]);
  const parcalar: sharp.OverlayOptions[] = [];
  for (const [b, x, y, w, h] of kare) {
    const m = await sharp(b).metadata();
    const oran = (m.width || 1) / (m.height || 1);
    // Yuzler genelde ustte: dikine kirpilacaksa ustten yakin tut
    const rw = oran > w / h ? Math.ceil(h * oran) : w;
    const rh = oran > w / h ? h : Math.ceil(w / oran);
    parcalar.push({
      input: await sharp(b)
        .flatten({ background: '#ffffff' })
        .resize(rw, rh, { fit: 'fill' })
        .extract({ left: Math.floor((rw - w) / 2), top: Math.floor((rh - h) * 0.22), width: w, height: h })
        .png({ compressionLevel: 1 })
        .toBuffer(),
      left: x,
      top: y,
    });
  }
  parcalar.push({ input: yaziSvg(g, s1, s2, b1, b2, b3, orta + A / 2 - yuk / 2), left: 0, top: 0 });
  return sharp({ create: { width: BOY, height: BOY, channels: 3, background: '#ffffff' } })
    .composite(parcalar)
    .withMetadata({ density: 300 })
    .jpeg({ quality: 93, chromaSubsampling: '4:4:4' })
    .toBuffer();
}
