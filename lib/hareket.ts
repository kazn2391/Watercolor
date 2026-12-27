import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { HIZLI, USTA, claudeJson } from './claude-json';
import { ffmpegYolu } from './video-arac';

// =====================================================================
// HAREKETLI CLIPART: tek resimden saydam zeminli, dongu halinde GIF ve beyaz zeminli MP4.
// Yapay zeka VIDEO yapmaz. Claude yalniz goz, kulak ve kuyrugun yerini soyler; hareketi kod yapar:
// nefes, hafif salinim, goz kirpma, kulak seyirmesi, kuyruk sallama.
// Emin olunamayan yer oynatilmaz: goz sinirina oturmayan nokta atilir, resim yine nefes alir.
// =====================================================================

/** Yerler resmin 0-1 araligindaki oranidir. */
export interface Nokta {
  goz: [number, number, number, number][]; // merkez x, y, yaricap x, y
  kulak: [number, number, number, number][]; // dip x, y, uc x, y
  kuyruk: [number, number, number, number] | null;
  ucan: [number, number, number][]; // merkez x, y, yaricap (yaprak, kalp, damla)
}
export const KARE = 44; // 3 saniyelik dongu
const GECIKME = 7; // GIF kare suresi, saniyenin yuzde biri
export const HIZ = 100 / GECIKME;
export const GIF_BOY = 800;
const BAK = 768; // Claude'un gordugu boy

const yumusak = (x: number) => { const k = x < 0 ? 0 : x > 1 ? 1 : x; return k * k * (3 - 2 * k); };

// ---------------------------------------------------------------- 1) yerleri bul
/** Claude'a gidecek kucuk hal: kare, beyaz zemin. */
export const bakBoyu = (b: Buffer) => sharp(b).resize(BAK, BAK, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer();

const SORU =
  'Each picture is ' + BAK + 'x' + BAK + ' pixels, origin top left. I will add a small looping animation (blink, ear twitch, tail wag) to these illustrations with code, so I need exact pixel positions.\n' +
  'For EVERY picture return one entry:\n' +
  '- "n": picture number\n' +
  '- "ok": true only if there is ONE main living character (animal, person, creature) with a clearly visible face. false for groups, objects, flowers, characters seen from behind.\n' +
  '- "open": true if the eyes are open\n' +
  '- "eyes": tight boxes [x1,y1,x2,y2] around each whole visible eye of the main character, including the white part and the dark outline, not the eyebrow or lashes. Not covered eyes, not eyes behind sunglasses.\n' +
  '- "ears": up to 2 ears that stick out against the empty background, as [base_x,base_y,tip_x,tip_y]. Skip ears under a hat or touching something.\n' +
  '- "tail": [base_x,base_y,tip_x,tip_y] if a tail is clearly visible against the empty background and touches nothing else, otherwise null\n' +
  '- "loose": up to 3 small things floating freely with empty space all around (falling leaf, heart, butterfly, drop), as boxes [x1,y1,x2,y2]\n' +
  'Be precise. If unsure about an ear, tail or loose thing, leave it out. Return ONLY JSON: {"pics":[{"n":1,"ok":true,"open":true,"eyes":[[0,0,0,0]],"ears":[],"tail":null,"loose":[]}]}';

const sayiMi = (l: any, n: number): l is number[] => Array.isArray(l) && l.length === n && l.every((x) => typeof x === 'number' && x >= 0 && x <= BAK);

interface Piksel { d: Buffer; w: number; h: number }

/**
 * Claude birkac piksel sasabilir: elips gercek goz sinirina oturtulur.
 * Sinirin iki yani arasinda belirgin renk farki yoksa orada goz yoktur, null doner.
 */
export function gozOtur(p: Piksel, cx: number, cy: number, rx: number, ry: number): [number, number, number, number] | null {
  if (rx < 4 || ry < 4 || rx > p.w * 0.16 || ry > p.h * 0.16) return null;
  const al = (x: number, y: number, c: number) => {
    const i = Math.max(0, Math.min(p.w - 1, Math.round(x))), j = Math.max(0, Math.min(p.h - 1, Math.round(y)));
    return p.d[(j * p.w + i) * 3 + c];
  };
  const A = Array.from({ length: 32 }, (_, i) => [Math.cos((i * Math.PI) / 16), Math.sin((i * Math.PI) / 16)]);
  const fark = (x: number, y: number, a: number, b: number) => {
    let t = 0;
    for (const [c, s] of A) {
      const ix = x + c * (a - 1.5), iy = y + s * (b - 1.5), ox = x + c * (a + 2.5), oy = y + s * (b + 2.5);
      t += Math.min(150, Math.abs(al(ix, iy, 0) - al(ox, oy, 0)) + Math.abs(al(ix, iy, 1) - al(ox, oy, 1)) + Math.abs(al(ix, iy, 2) - al(ox, oy, 2)));
    }
    return t / A.length;
  };
  const boy = Math.max(rx, ry), gez = Math.max(boy * 0.7, 11), ad = Math.max(1, gez / 7);
  let en = -1, o: [number, number, number, number] = [cx, cy, rx, ry], ham = 0;
  for (let dy = -gez; dy <= gez; dy += ad) for (let dx = -gez; dx <= gez; dx += ad) {
    for (const s of [0.72, 0.82, 0.91, 1, 1.1, 1.22, 1.36]) for (const e of [0.88, 1, 1.13]) {
      const a = rx * s * e, b = (ry * s) / e;
      if (a < 4 || b < 4) continue;
      const f = fark(cx + dx, cy + dy, a, b);
      const q = f - 16 * (Math.hypot(dx, dy) / gez) - 26 * Math.abs(Math.log(s));
      if (q > en) { en = q; ham = f; o = [cx + dx, cy + dy, a, b]; }
    }
  }
  if (ham < 62) return null;
  // Yalniz gozbebegine oturmus olabilir: Claude'un kutusundan kucuk kalmasin
  return [o[0], o[1], Math.max(o[2], rx * 0.95), Math.max(o[3], ry * 0.95)];
}

/** Her resim icin yerler ve puan. Uygun olmayan resim null. */
export async function noktalariBul(resimler: Buffer[], model?: string): Promise<({ nokta: Nokta; puan: number } | null)[]> {
  const o: ({ nokta: Nokta; puan: number } | null)[] = resimler.map(() => null);
  const kucuk = await Promise.all(resimler.map(bakBoyu));
  const G = 5;
  const gruplar: number[][] = [];
  for (let i = 0; i < kucuk.length; i += G) gruplar.push(kucuk.slice(i, i + G).map((_, k) => i + k));
  let hata = '', cevap = 0;
  await Promise.all(gruplar.map(async (g) => {
    let j: any;
    try {
      j = await claudeJson(
        [
          ...g.flatMap((i, k) => [
            { type: 'text', text: 'Picture ' + (k + 1) + ':' },
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: kucuk[i].toString('base64') } },
          ]),
          { type: 'text', text: SORU },
        ],
        { maxTokens: 2500, anahtar: 'pics', is: 'Hareketli: yer bulma', model }
      );
      cevap++;
    } catch (e: any) { hata = String(e.message || e); return; }
    for (const c of Array.isArray(j.pics) ? j.pics : []) {
      const i = g[Number(c?.n) - 1];
      if (i === undefined || c.ok !== true) continue;
      const { data, info } = await sharp(kucuk[i]).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
      const goz = c.open === true && Array.isArray(c.eyes)
        ? c.eyes.filter((e: any) => sayiMi(e, 4)).slice(0, 2).map((e: number[]) => gozOtur({ d: data, w: info.width, h: info.height }, (e[0] + e[2]) / 2, (e[1] + e[3]) / 2, (e[2] - e[0]) / 2, (e[3] - e[1]) / 2))
        : [];
      // Iki gozden biri tutmadiysa hic kirpma: tek goz kirpmasi hata gibi durur
      let gozler: number[][] = goz.length && goz.every(Boolean) ? goz : [];
      if (gozler.length === 2 && (Math.max(gozler[0][2], gozler[1][2]) > 2.2 * Math.min(gozler[0][2], gozler[1][2]) || Math.hypot(gozler[0][0] - gozler[1][0], gozler[0][1] - gozler[1][1]) < 0.9 * Math.min(gozler[0][2], gozler[1][2]) * 2)) gozler = [];
      const or = (l: number[]) => l.map((x) => x / BAK) as any;
      const nokta: Nokta = {
        goz: gozler.map(or),
        kulak: (Array.isArray(c.ears) ? c.ears : []).filter((e: any) => sayiMi(e, 4)).slice(0, 2).map(or),
        kuyruk: sayiMi(c.tail, 4) ? or(c.tail) : null,
        ucan: (Array.isArray(c.loose) ? c.loose : []).filter((e: any) => sayiMi(e, 4)).slice(0, 3).map((e: number[]) => or([(e[0] + e[2]) / 2, (e[1] + e[3]) / 2, Math.hypot(e[2] - e[0], e[3] - e[1]) / 2])),
      };
      const puan = (nokta.goz.length ? 4 : 0) + (nokta.kuyruk ? 2 : 0) + (nokta.kulak.length ? 1 : 0) + (nokta.ucan.length ? 1 : 0);
      if (puan > 0) o[i] = { nokta, puan };
    }
  }));
  if (!cevap && hata) throw new Error(hata);
  return o;
}

// ---------------------------------------------------------------- 2) kareleri kur
export interface Canli { S: number; hal: Buffer[]; ince?: boolean; n: Nokta; ust: number; alt: number }

const INCE = [0.25, 0.5, 0.75, 1]; // yakin cekimde goz kapaginin kademeleri
/** Kapali goz: goz silinir, cevredeki tuy rengi iceri yayilir, altina kapali goz cizgisi. */
function gozKapat(d: Buffer, S: number, goz: number[][], kapali: number): Buffer {
  const yarim = kapali < 1; // 0 acik, 1 tam kapali
  const o = Buffer.from(d);
  const grup = goz;
  {
    const pay = 1.14, dis = 1.9;
    const x0 = Math.max(1, Math.floor(Math.min(...grup.map((g) => g[0] - g[2] * dis)) - 3)), x1 = Math.min(S - 2, Math.ceil(Math.max(...grup.map((g) => g[0] + g[2] * dis)) + 3));
    const y0 = Math.max(1, Math.floor(Math.min(...grup.map((g) => g[1] - g[3] * dis)) - 3)), y1 = Math.min(S - 2, Math.ceil(Math.max(...grup.map((g) => g[1] + g[3] * dis)) + 3));
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const ic = new Float32Array(w * h); // 0 disari, 1 tam goz ici, kenarda yumusak
    const uzak = (g: number[], x: number, y: number) => Math.hypot((x + x0 - g[0]) / g[2], (y + y0 - g[1]) / g[3]);
    const isik = (x: number, y: number) => { const k = ((y + y0) * S + x + x0) * 4; return d[k + 3] < 200 ? -1 : 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]; };
    const tuyler: number[][] = [];
    for (const g of grup) {
      // Goz cevresindeki tuyun orta rengi ve parlakligi
      const l: number[] = [], rk: number[][] = [[], [], []];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = uzak(g, x, y); if (u > 1.4 && u < 1.85 && grup.every((q) => q === g || uzak(q, x, y) > 1.3)) { const p = isik(x, y); if (p >= 0) { l.push(p); const k = ((y + y0) * S + x + x0) * 4; for (let c = 0; c < 3; c++) rk[c].push(d[k + c]); } } }
      l.sort((a, b) => a - b);
      tuyler.push(l.length ? rk.map((q) => q.sort((a, b) => a - b)[q.length >> 1]) : []);
      const orta = l.length ? l[l.length >> 1] : 128;
      const lek = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const u = uzak(g, x, y);
        if (u > (orta > 110 ? 1.38 : 1.2)) continue;
        const a = yumusak((pay - u) * Math.min(g[2], g[3]) / 2.4 + 0.5);
        if (a > ic[y * w + x]) ic[y * w + x] = a;
        // Elipsten tasan goz cizgisi de silinir, yoksa kapali gozde koyu leke kalir
        const p = isik(x, y);
        if (p >= 0 && u > 1 && (p < orta - Math.max(24, orta * 0.36) || (orta < 115 && p > orta + 70))) lek[y * w + x] = 1;
      }
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (lek[i]) for (const k of [i, i - 1, i + 1, i - w, i + w]) ic[k] = Math.max(ic[k], k === i ? 1 : 0.75);
      }
    }
    const v = [0, 1, 2].map(() => new Float32Array(w * h));
    let ort = [0, 0, 0], say = 0;
    for (let i = 0; i < w * h; i++) {
      const k = ((Math.floor(i / w) + y0) * S + (i % w) + x0) * 4;
      if (d[k + 3] < 200) continue;
      for (let c = 0; c < 3; c++) v[c][i] = d[k + c];
      if (ic[i] === 0) { say++; for (let c = 0; c < 3; c++) ort[c] += d[k + c]; }
    }
    ort = ort.map((x) => x / Math.max(1, say));
    // Buyuk gozde (yakin cekim) renk daha uzaga yayilir
    const cap = Math.max(20, Math.max(...grup.map((g) => Math.max(g[2], g[3]))) * 2.6);
    const hizlan = 2 / (1 + Math.sin(Math.PI / cap)), tekrar = Math.max(160, Math.round(cap * 2.5));
    for (let c = 0; c < 3; c++) {
      const a = v[c];
      for (let i = 0; i < w * h; i++) if (ic[i] > 0 || a[i] === 0) a[i] = ort[c];
      for (let t = 0; t < tekrar; t++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (ic[i] > 0) a[i] += hizlan * ((a[i - 1] + a[i + 1] + a[i - w] + a[i + w]) / 4 - a[i]);
      }
    }
    // Goz cukuru koyu cizilmisse kapak da kapkara olmasin: tuyun orta rengine yaklastir
    grup.forEach((g, s) => {
      if (!tuyler[s].length) return;
      const l: number[] = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (uzak(g, x, y) < 1) l.push(y * w + x);
      for (let c = 0; c < 3; c++) {
        const f = 0.65 * (tuyler[s][c] - l.reduce((a, i) => a + v[c][i], 0) / Math.max(1, l.length));
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = uzak(g, x, y); if (u < 1.15) v[c][y * w + x] += f * yumusak((1.15 - u) / 0.35); }
      }
    });
    // Ince doku: duz boya gibi durmasin
    let r = 12345;
    const gur = new Float32Array(w * h).map(() => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff - 0.5; });
    const o1 = tuyler.find((q) => q.length) || ort;
    const parlak = 0.3 * o1[0] + 0.59 * o1[1] + 0.11 * o1[2];
    const cizgi = parlak < 45 ? o1.map((x) => Math.min(255, x + 85)) : [24, 20, 22];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, px = x + x0, py = y + y0;
      let m = ic[i], c_ = 0;
      for (const [cx, cy, rx, ry] of grup) {
        const t = (px - cx) / (rx * 1.08);
        if (Math.abs(t) > 1) continue;
        const kal = Math.max(1.3, rx * (yarim ? 0.07 : 0.1)) * (1 - 0.5 * Math.abs(t));
        // Kapak, gozun ust yayindan asagi iner ve kavisini korur (duz cizgi kizgin gosterir)
        const ustu = cy - ry * 1.02 * Math.sqrt(Math.max(0, 1 - t * t)), alti = cy + ry * 0.12 + (1 - t * t) * ry * 0.42;
        const yy = ustu + (alti - ustu) * kapali;
        c_ = Math.max(c_, Math.min(1, Math.max(0, kal + 0.6 - Math.abs(py - yy))));
        // Yarim kapali: alt yarida goz gorunmeye devam eder
        if (yarim && py > yy && Math.hypot(t, (py - cy) / (ry * 1.1)) <= 1.08) m = 0;
      }
      const k = (py * S + px) * 4;
      if (d[k + 3] < 200 || (m <= 0 && c_ <= 0)) continue;
      const g = (gur[i] + gur[i - 1] + gur[i + 1] + gur[i - w] + gur[i + w]) * 5;
      for (let c = 0; c < 3; c++) {
        const tuy = Math.max(0, Math.min(255, v[c][i] + g));
        const z = d[k + c] * (1 - m) + tuy * m;
        o[k + c] = Math.round(z * (1 - c_) + cizgi[c] * c_);
      }
    }
  }
  return o;
}

/** Saydam zeminli resmi S boyunda sahneye oturtur, noktalari sahneye cevirir. */
export async function canliKur(png: Buffer, n0: Nokta, S: number = GIF_BOY, kaynak: number = 1000, ince: boolean = false): Promise<Canli> {
  const { data: a, info: m } = await sharp(png).ensureAlpha().toColourspace('srgb').resize(kaynak, kaynak, { fit: 'inside', withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
  let x0 = m.width, x1 = -1, y0 = m.height, y1 = -1;
  for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (a[(y * m.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 - x0 < 40 || y1 - y0 < 40) throw new Error('resim bos gorunuyor');
  const w = x1 - x0 + 1, h = y1 - y0 + 1, o = (S * 0.93) / Math.max(w, h), nw = Math.round(w * o), nh = Math.round(h * o);
  const p = await sharp(a, { raw: { width: m.width, height: m.height, channels: 4 } }).extract({ left: x0, top: y0, width: w, height: h }).resize(nw, nh, { fit: 'fill' }).raw().toBuffer();
  const sx = Math.round((S - nw) / 2), sy = S - nh - Math.round(S * 0.03);
  const d = Buffer.alloc(S * S * 4);
  for (let y = 0; y < nh; y++) p.copy(d, ((y + sy) * S + sx) * 4, y * nw * 4, (y + 1) * nw * 4);
  // Noktalar kareye tamamlanmis (contain) resme gore: once asil resme, sonra sahneye
  const uz = Math.max(m.width, m.height), kx = (uz - m.width) / 2, ky = (uz - m.height) / 2;
  const X = (x: number) => (x * uz - kx - x0) * o + sx, Y = (y: number) => (y * uz - ky - y0) * o + sy;
  const alfa = (x: number, y: number) => { const i = Math.round(x), j = Math.round(y); return i < 0 || j < 0 || i >= S || j >= S ? 0 : d[(j * S + i) * 4 + 3]; };
  const cevre = (x: number, y: number, r: number) => { let dolu = 0; for (let i = 0; i < 24; i++) if (alfa(x + r * Math.cos(i * 0.2618), y + r * Math.sin(i * 0.2618)) > 60) dolu++; return dolu / 24; };
  // Ucu bos zemine bakan uzuv oynar; govdenin ustundeki oynatilirsa resim egrilir
  const kolu = (k: [number, number, number, number]) => [X(k[0]), Y(k[1]), X(k[2]), Y(k[3])] as [number, number, number, number];
  const serbest = (k: number[], r: number) => { const L = Math.hypot(k[2] - k[0], k[3] - k[1]); return L > S * 0.03 && L < S * 0.5 && cevre(k[2], k[3], L * r) < 0.7 && alfa(k[0], k[1]) > 60; };
  const kuyruk = n0.kuyruk ? kolu(n0.kuyruk) : null;
  const n: Nokta = {
    goz: n0.goz.map((g) => [X(g[0]), Y(g[1]), g[2] * uz * o, g[3] * uz * o]),
    kulak: n0.kulak.map(kolu).filter((k) => serbest(k, 0.45)),
    kuyruk: kuyruk && serbest(kuyruk, 0.32) ? kuyruk : null,
    ucan: n0.ucan.map((u) => [X(u[0]), Y(u[1]), u[2] * uz * o] as [number, number, number]).filter((u) => u[2] < S * 0.14 && cevre(u[0], u[1], u[2] * 1.15) < 0.12 && cevre(u[0], u[1], u[2] * 1.35) < 0.12),
  };
  const hal: Buffer[] = [d];
  if (n.goz.length) for (const k of ince ? INCE : [0.55, 1]) hal.push(gozKapat(d, S, n.goz, k));
  for (const b of hal) for (let i = 0; i < b.length; i += 4) { const k = b[i + 3]; if (k === 255) continue; b[i] = (b[i] * k) / 255; b[i + 1] = (b[i + 1] * k) / 255; b[i + 2] = (b[i + 2] * k) / 255; }
  return { S, hal, n, ince, ust: Math.max(0, sy - 14), alt: Math.min(S, sy + nh + 10) };
}

/** i. kare (kesirli olabilir), on carpilmis RGBA. pen: yalniz bu pencere cizilir (yakin cekim). */
export function canliKare(H: Canli, i: number, pen?: { x: number; y: number; w: number; h: number }): Buffer {
  const { S, n } = H, P = pen || { x: 0, y: 0, w: S, h: S }, t = i / KARE, k2 = 2 * Math.PI, olc = S / 800;
  const mx = new Float32Array(P.w * P.h), my = new Float32Array(P.w * P.h);
  const zem = S * 0.93, nefes = (0.5 - 0.5 * Math.cos(k2 * t)) * 7 * olc, sal = 3.6 * olc * Math.sin(k2 * t);
  for (let j = 0; j < P.h; j++) {
    const y = j + P.y, u = Math.max(0, Math.min(1, (zem - y) / (S * 0.9))), a = sal * Math.pow(u, 1.4), b = y + nefes * u;
    for (let x = 0, q = j * P.w; x < P.w; x++, q++) { mx[q] = x + P.x - a; my[q] = b; }
  }
  const kutu = (x: number, y: number, r: number, f: (q: number) => void) => {
    const xa = Math.max(0, Math.floor(x - r) - P.x), xb = Math.min(P.w - 1, Math.ceil(x + r) - P.x), ya = Math.max(0, Math.floor(y - r) - P.y), yb = Math.min(P.h - 1, Math.ceil(y + r) - P.y);
    for (let j = ya; j <= yb; j++) for (let q = j * P.w + xa; q <= j * P.w + xb; q++) f(q);
  };
  const don = ([bx, by, ux, uy]: number[], r: number, aci: number) => {
    if (Math.abs(aci) < 0.02) return;
    const L = Math.hypot(ux - bx, uy - by), vx = (ux - bx) / L, vy = (uy - by) / L, th = (-aci * Math.PI) / 180;
    kutu(bx, by, L * 2 + r, (q) => {
      const dx = mx[q] - bx, dy = my[q] - by, boy = (dx * vx + dy * vy) / L, yan = Math.abs(-dx * vy + dy * vx);
      if (boy < -0.05 || boy > 1.75 || yan > r * 1.5) return;
      const w = yumusak((boy + 0.05) / 0.75) * yumusak((r * 1.5 - yan) / (r * 0.6)) * yumusak((1.75 - boy) / 0.35);
      if (w <= 0) return;
      const c = Math.cos(th * w), s = Math.sin(th * w);
      mx[q] = bx + c * dx - s * dy; my[q] = by + s * dx + c * dy;
    });
  };
  if (n.kuyruk) don(n.kuyruk, Math.hypot(n.kuyruk[2] - n.kuyruk[0], n.kuyruk[3] - n.kuyruk[1]) * 0.29, 9 * Math.sin(k2 * t * 2));
  n.kulak.forEach((k, j) => {
    let f = 0;
    for (const b of j === 0 ? [0.3, 0.36] : [0.7, 0.76]) { const z = (t - b) / 0.055; if (z >= 0 && z <= 1) f = Math.max(f, Math.sin(Math.PI * z)); }
    don(k, Math.hypot(k[2] - k[0], k[3] - k[1]) * 0.62, 9 * f);
  });
  n.ucan.forEach(([cx, cy, r], j) => {
    const f = Math.sin(k2 * t + j * 1.7);
    kutu(cx, cy, r * 1.35 + 9 * olc, (q) => {
      const dx = mx[q] - cx, dy = my[q] - cy, w = yumusak((r * 1.35 - Math.hypot(dx, dy)) / (r * 0.3));
      if (w <= 0) return;
      const a = 0.12 * f * w, c = Math.cos(a), s = Math.sin(a);
      mx[q] = cx + c * dx - s * dy; my[q] = cy + s * dx + c * dy + w * 7 * olc * f;
    });
  });
  // Goz kirpma: dongude iki kez
  let g = 0;
  if (H.hal.length > 1 && H.ince) {
    // Yakin cekim: kapak kademeli iner, bir an kapali durur, kademeli acilir
    for (const b of [9, 31]) {
      const z = (i - b) / 5.6;
      if (z <= 0 || z >= 1) continue;
      const k = z < 0.28 ? z / 0.28 : z > 0.66 ? (1 - z) / 0.34 : 1;
      g = k < 0.12 ? 0 : 1 + INCE.reduce((en, x, q) => (Math.abs(x - k) < Math.abs(INCE[en] - k) ? q : en), 0);
    }
  } else if (H.hal.length > 1) for (const b of [9, 31]) { const z = Math.floor(i) - b; if (z === 0 || z === 4) g = 1; else if (z > 0 && z < 4) g = 2; }
  const d = H.hal[g], o = Buffer.alloc(P.w * P.h * 4);
  for (let q = Math.max(0, H.ust - P.y) * P.w; q < Math.min(P.h, H.alt - P.y) * P.w; q++) {
    const x = mx[q], y = my[q];
    if (!(x >= 0 && y >= 0 && x < S - 1 && y < S - 1)) continue;
    const xi = x | 0, yi = y | 0, k = (yi * S + xi) * 4, l = k + S * 4;
    if (!d[k + 3] && !d[k + 7] && !d[l + 3] && !d[l + 7]) continue;
    const fx = x - xi, fy = y - yi, a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, e = fx * fy, z = q * 4;
    o[z] = d[k] * a + d[k + 4] * b + d[l] * c + d[l + 4] * e + 0.5;
    o[z + 1] = d[k + 1] * a + d[k + 5] * b + d[l + 1] * c + d[l + 5] * e + 0.5;
    o[z + 2] = d[k + 2] * a + d[k + 6] * b + d[l + 2] * c + d[l + 6] * e + 0.5;
    o[z + 3] = d[k + 3] * a + d[k + 7] * b + d[l + 3] * c + d[l + 7] * e + 0.5;
  }
  return o;
}

/** Yuzun yakin cekimi icin: sahne boyu ve gosterilecek pencere (kenar uzunlugu 'en' piksel). */
export async function yakinKur(png: Buffer, n: Nokta, en: number): Promise<{ H: Canli; pen: { x: number; y: number; w: number; h: number } }> {
  // Once kucuk kurulur: yuzun sahnedeki yeri ve buyuklugu oradan okunur
  const k = await canliKur(png, n, 400);
  const g = k.n.goz;
  let cx = 200, cy = k.ust + (k.alt - k.ust) * 0.32, pay = 210;
  if (g.length) {
    cx = g.reduce((a, q) => a + q[0], 0) / g.length;
    cy = g.reduce((a, q) => a + q[1], 0) / g.length;
    const ara = g.length > 1 ? Math.hypot(g[0][0] - g[1][0], g[0][1] - g[1][1]) : g[0][2] * 3.2;
    pay = Math.max(ara * 4.6, Math.max(...g.map((q) => q[2])) * 9);
  }
  pay = Math.max(110, Math.min(300, pay));
  const S = Math.round((400 * en) / pay), o = S / 400;
  const H = await canliKur(png, n, S, 2000, true);
  const sinir = (v: number) => Math.round(Math.max(0, Math.min(S - en, v)));
  return { H, pen: { x: sinir(cx * o - en / 2), y: sinir(cy * o - en * 0.5), w: en, h: en } };
}

/** Beyaz zemine oturtur. GIF'te yarim saydamlik yok: esigin altindaki piksel tam saydam olur. */
function beyazda(p: Buffer): Buffer {
  for (let i = 0; i < p.length; i += 4) {
    const a = p[i + 3];
    if (a === 255) continue;
    const b = 255 - a;
    p[i] = Math.min(255, p[i] + b); p[i + 1] = Math.min(255, p[i + 1] + b); p[i + 2] = Math.min(255, p[i + 2] + b);
    p[i + 3] = a > 114 ? 255 : 0;
  }
  return p;
}

// ---------------------------------------------------------------- 3) dosyalar
/** GIF (saydam, 800 px) + MP4 (beyaz zemin, 1080 px, uc dongu) + kontrol icin acik/kapali goz resmi. */
export async function hareketYap(png: Buffer, nokta: Nokta): Promise<{ gif: Buffer; mp4: Buffer; bak: Buffer }> {
  const H = await canliKur(png, nokta);
  const kok = path.join(os.tmpdir(), 'hrk-' + Date.now() + '-' + Math.random().toString(36).slice(2));
  const g = kok + '.gif', m1 = kok + '-1.mp4', m = kok + '.mp4', S = String(H.S);
  const arac = await ffmpegYolu();
  const ff = spawn(arac, [
    '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', S + 'x' + S, '-r', '100/' + GECIKME, '-i', '-',
    '-filter_complex',
    '[0:v]split=3[a][b][c];[a]palettegen=max_colors=200:reserve_transparent=1:stats_mode=full[p];' +
    '[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle[g];' +
    '[c]format=rgb24,scale=1080:1080:flags=bilinear,format=yuv420p[m]',
    '-map', '[g]', '-loop', '0', g,
    '-map', '[m]', '-c:v', 'libx264', '-crf', '21', '-preset', 'veryfast', '-bf', '0', m1,
  ]);
  let hata = '';
  ff.stderr.on('data', (d) => { hata += String(d).slice(0, 300); });
  const bitti = new Promise<number>((ok, ret) => { ff.on('close', (k) => ok(k ?? 1)); ff.on('error', ret); });
  ff.stdin.on('error', () => {});
  try {
    const goster: Buffer[] = [];
    for (let i = 0; i < KARE; i++) {
      const k = beyazda(canliKare(H, i));
      if (i === 0 || i === 11) goster.push(await sharp(k, { raw: { width: H.S, height: H.S, channels: 4 } }).flatten({ background: '#ffffff' }).resize(300, 300).png().toBuffer());
      if (!ff.stdin.write(k)) await Promise.race([new Promise((o) => ff.stdin.once('drain', o)), bitti]);
    }
    ff.stdin.end();
    if ((await bitti) !== 0) throw new Error('Hareketli dosya yapilamadi: ' + hata.slice(0, 200));
    // MP4: tek dongu bir kez kodlanir, uc kez arka arkaya kopyalanir (islemci harcamaz)
    await new Promise<void>((ok, ret) => {
      const k = spawn(arac, ['-y', '-loglevel', 'error', '-stream_loop', '2', '-i', m1, '-c', 'copy', '-movflags', '+faststart', m]);
      k.on('error', ret);
      k.on('close', (c) => (c === 0 ? ok() : ret(new Error('MP4 birlestirilemedi'))));
    });
    const bak = await sharp({ create: { width: 600, height: 300, channels: 3, background: '#ffffff' } }).composite([{ input: goster[0], left: 0, top: 0 }, { input: goster[1], left: 300, top: 0 }]).jpeg({ quality: 80 }).toBuffer();
    return { gif: await fs.readFile(g), mp4: await fs.readFile(m), bak };
  } finally {
    fs.unlink(g).catch(() => {});
    fs.unlink(m1).catch(() => {});
    fs.unlink(m).catch(() => {});
  }
}

// ---------------------------------------------------------------- 4) secim ve son kontrol
/** En iyi 'kac' resmi secer. Once ucuz model bakar; yeterli goz tutmazsa yalniz gozu bulunamayanlar usta modele sorulur. */
export async function hareketSec(resimler: Buffer[], kac: number): Promise<{ i: number; nokta: Nokta }[]> {
  const sirala = (l: ({ nokta: Nokta; puan: number } | null)[]) => l.map((x, i) => ({ i, nokta: x?.nokta as Nokta, puan: x?.puan || 0 })).filter((x) => x.puan > 0).sort((a, b) => b.puan - a.puan || a.i - b.i);
  const gozlu = (l: { nokta: Nokta }[]) => l.filter((x) => x.nokta.goz.length).length;
  const ilk = await noktalariBul(resimler, HIZLI).catch((e) => { console.error('[hareket] ucuz model', e); return resimler.map(() => null) as Awaited<ReturnType<typeof noktalariBul>>; });
  let en = sirala(ilk);
  const hedef = Math.min(kac, Math.ceil(resimler.length * 0.6));
  if (gozlu(en) < hedef) {
    const eksik = ilk.map((_, i) => i).filter((i) => !ilk[i]?.nokta.goz.length);
    const usta = await noktalariBul(eksik.map((i) => resimler[i]), USTA);
    eksik.forEach((i, k) => { if (usta[k]?.nokta.goz.length || !ilk[i]) ilk[i] = usta[k]; });
    en = sirala(ilk);
  }
  return en.slice(0, kac).map(({ i, nokta }) => ({ i, nokta }));
}

/** Acik/kapali goz ciftlerine Claude bakar, bozuk duran sira numaralarini soyler. */
export async function hareketKontrol(baklar: Buffer[]): Promise<number[]> {
  const W = 2, H = Math.ceil(baklar.length / W);
  const parca: sharp.OverlayOptions[] = [];
  for (let i = 0; i < baklar.length; i++) {
    const x = (i % W) * 620 + 10, y = Math.floor(i / W) * 334 + 32;
    parca.push({ input: baklar[i], left: x, top: y });
    parca.push({ input: Buffer.from('<svg width="60" height="30"><text x="4" y="24" font-size="26" font-weight="700" font-family="sans-serif">' + (i + 1) + '</text></svg>'), left: x, top: y - 31 });
  }
  const sayfa = await sharp({ create: { width: W * 620, height: H * 334 + 4, channels: 3, background: '#ffffff' } }).composite(parca).jpeg({ quality: 88 }).toBuffer();
  const j = await claudeJson(
    [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: sayfa.toString('base64') } },
      { type: 'text', text: 'Contact sheet of ' + baklar.length + ' numbered pairs (numbers run left to right, top to bottom: ' + W + ' pairs per row). In each pair the left picture is the original character, the right one is the middle of a blink, so its eyes should be closed. List the numbers of pairs where the right picture looks WRONG to a customer: closed eye drawn in the wrong place, a smudge or a leftover of the open eye, only one eye closed, nose or mouth damaged, body or ear torn. A pair where both pictures look the same is fine. Return ONLY JSON: {"bad":[numbers]}' },
    ],
    { maxTokens: 300, anahtar: 'bad', is: 'Hareketli: son kontrol' }
  );
  return (Array.isArray(j.bad) ? j.bad : []).map(Number).filter((n: number) => Number.isInteger(n) && n >= 1 && n <= baklar.length).map((n: number) => n - 1);
}

// ---------------------------------------------------------------- 5) ilan yazisi
export const HAREKET_TAG = 'animated clipart';

/**
 * Baslik, etiket ve aciklamaya hareketliyi SONDAN ekler: PNG ve JPG kelimeleri yerinde kalir.
 * kisalt: yeni ilanda yer yoksa son bolumden kelime dusurulur; eski ilanin basligina yalniz sigarsa eklenir.
 */
export function hareketYazi<T extends { title: string; tags: string[]; description: string }>(s: T, adet: number, kisalt: boolean): T {
  const o = { ...s, tags: [...s.tags] };
  if (!/animated/i.test(o.title)) {
    const ek = / \| /.test(o.title) ? ' | Animated GIF' : ', Animated GIF';
    const say = (x: string) => x.split(/\s+/).filter((k) => k && k !== '|').length;
    let b = o.title.trim();
    if (kisalt) {
      // En cok 14 kelime, 135 harf. Yalniz SON bolum kisalir, ilk iki bolume dokunulmaz.
      while ((say(b + ek) > 14 || (b + ek).length > 135) && b.split(' | ').length > 2) {
        const p = b.split(' | '), son = p[p.length - 1].split(' ');
        if (son.length > 1) p[p.length - 1] = son.slice(0, -1).join(' '); else p.pop();
        b = p.join(' | ');
      }
    }
    if ((b + ek).length <= 140) o.title = b + ek;
  }
  if (!o.tags.some((t) => /animated/i.test(t))) {
    if (o.tags.length >= 13) {
      // En zayif etiket cikar: format, clipart, dijital ve sulu boya etiketlerine dokunulmaz
      const korunan = /png|jpg|clip\s?art|digital|download|printable|sublimation|watercolor|line art|ink |junk/i;
      let i = o.tags.length - 1;
      while (i >= 3 && korunan.test(o.tags[i])) i--;
      o.tags.splice(i >= 3 ? i : o.tags.length - 1, 1);
    }
    o.tags.push(HAREKET_TAG);
  }
  if (!/animated GIF/i.test(o.description)) {
    // Musteri fazladan ne aldigini tek bakista gorsun
    const not = [
      'PLUS ' + adet + ' ANIMATED DESIGNS:',
      '• ' + adet + ' animated GIF files (transparent background, ' + GIF_BOY + ' x ' + GIF_BOY + ' px)',
      '• ' + adet + ' MP4 video files (white background, 1080 x 1080 px)',
      adet + ' designs from this set gently move and blink. You will find them in the "Animated" folder of your download. Made for screens: digital cards, social posts, slides and Canva. For printing, please use the still image files.',
    ].join('\n');
    const i = o.description.search(/^\s*[─━]{5,}/m);
    o.description = i > 0 ? o.description.slice(0, i).trimEnd() + '\n\n' + not + '\n\n' + o.description.slice(i).replace(/^\s+/, '') : o.description.trimEnd() + '\n\n' + not;
  }
  return o;
}
