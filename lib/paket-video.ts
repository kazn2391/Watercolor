import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { kutu, sigdir, temizle, YESIL } from './kapak';
import { ZEMIN, resimSvg, svgCiz, veri, yaziGen, yaziSvg } from './paket-tuval';
import { AW, AH } from './paket-ajanda';
import { type Malzeme, kucult, kutula, zar } from './paket-baski';
import { ajandaSayfalari, yilYazi } from './paket-kapak';

// 14,4 saniyelik sessiz tanitim videosu (Etsy: 3-15 sn). Sahneler bir kez cizilir,
// kareler ham piksel kopyalayarak kurulur: 432 kare birkac saniye surer.
const B = 1080;
const FPS = 30;
const SURE = 14.4;
const X0 = 70, Y0 = 230, SG = 940, SY = 705; // ekran alani
const K = SG / AW;

type Ham = Buffer; // B*B*3
interface Parca { d: Buffer; w: number; h: number } // RGBA

const ham = (s: sharp.Sharp) => s.flatten({ background: ZEMIN }).removeAlpha().toColourspace('srgb').raw().toBuffer();
async function parca(s: sharp.Sharp): Promise<Parca> {
  const { data, info } = await s.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
}
const kis = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const yum = (x: number) => 1 - Math.pow(1 - kis(x), 3);

function koy(h: Ham, p: Parca, x: number, y: number, op = 1) {
  x = Math.round(x); y = Math.round(y);
  for (let j = Math.max(0, -y); j < p.h && y + j < B; j++) {
    for (let i = Math.max(0, -x); i < p.w && x + i < B; i++) {
      const s = (j * p.w + i) * 4, a = (p.d[s + 3] / 255) * op;
      if (a <= 0) continue;
      const t = ((y + j) * B + x + i) * 3;
      for (let c = 0; c < 3; c++) h[t + c] = h[t + c] * (1 - a) + p.d[s + c] * a;
    }
  }
}
function karistir(a: Ham, b: Ham, k: number): Ham {
  const o = Buffer.allocUnsafe(a.length), q = Math.round(k * 256);
  for (let i = 0; i < a.length; i++) o[i] = (a[i] * (256 - q) + b[i] * q) >> 8;
  return o;
}
const yaziKutu = (t: string, y: number, boy: number, renk: string, yz = '#ffffff', gen = 1000) => { const m = temizle(t.toUpperCase()); return kutu(m, B / 2, y, sigdir(m, boy, gen), renk, yz, -1).svg; };
const tab = (uri: string, x: number, y: number, w: number, aci = 0) => {
  const k = w * 0.028, ic = w - 2 * k, h = (ic * AH) / AW + 2 * k;
  return '<g transform="rotate(' + aci + ' ' + (x + w / 2) + ' ' + (y + h / 2) + ')"><rect x="' + (x + 4) + '" y="' + (y + 12) + '" width="' + w + '" height="' + h + '" rx="' + w * 0.05 + '" fill="#000" opacity=".12"/><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + w * 0.05 + '" fill="#1d1b1a"/>' + resimSvg(uri, x + k, y + k, ic, h - 2 * k) + '</g>';
};

export async function videoYap(m: Malzeme, yil: number, sayfaSay: number, yil2: number | null = null): Promise<Buffer> {
  const { r, g } = m.tema;
  const p = await ajandaSayfalari(m, yil, ['kapak', 'yil', 'm2', 'd2_16', 'h2'], K);
  const u = await ajandaSayfalari(m, null, ['kapak'], K);
  const z = yil2 ? (await ajandaSayfalari(m, yil2, ['kapak'], K)).kapak : null;
  const kar = await Promise.all([0, 1, 2, 3].map(async (i) => m.cizim[i % m.cizim.length]));
  const spr = async (i: number, w: number, h: number) => { const b = kutula(kar[i], w, h); return parca(sharp((await kucult(kar[i], 900)).png).resize(Math.round(b.w), Math.round(b.h), { fit: 'fill' })); };
  const [k0, k1, k2, k3] = await Promise.all([spr(0, 420, 370), spr(1, 340, 330), spr(2, 215, 205), spr(3, 330, 360)]);
  const zem = '<rect width="1080" height="1080" fill="' + ZEMIN + '"/>';

  const giris = await ham(svgCiz(zem + yaziKutu(yilYazi(yil, yil2), 48, 92, g) + yaziKutu(m.tema.ad + ' Planner', 134, 118, r) + (z ? tab(veri(p.kapak), 20, 285, 520, -5) + tab(veri(z), 540, 300, 520, 5) + tab(veri(u.kapak), 280, 560, 520, -1) : tab(veri(p.kapak), 30, 360, 590, -6) + tab(veri(u.kapak), 470, 420, 590, 5)), B, B));
  const son = await ham(svgCiz(zem + yaziKutu(sayfaSay.toLocaleString('en-US') + ' linked pages', 52, 96, r) + yaziKutu('iPad + Android tablets', 152, 66, YESIL, '#17130f') + tab(veri(p.m2), 150, 300, 780), B, B));

  // Sahne: cerceve + baslik; ekran ici ayri tutulur
  const cer = (t: string, renk: string) => ham(svgCiz(zem + yaziKutu(t, 52, 92, renk) + '<rect x="54" y="222" width="980" height="745" rx="40" fill="#000" opacity=".12"/><rect x="50" y="210" width="980" height="745" rx="40" fill="#1d1b1a"/>', B, B));
  const ekr = (b: Buffer) => sharp(b).resize(SG, SY, { fit: 'fill' }).flatten().removeAlpha().raw().toBuffer();
  const MAVI = '#23408e';
  const yz: [number, number, string, number, number][] = [[432, 189, 'water the plants', 6.0, 0.7], [432, 222, 'call mom', 6.8, 0.4], [432, 255, 'finish chapter 3', 7.3, 0.6], [116, 334, 'coffee with Lisa', 8.0, 0.6], [748, 197, 'be kind to me', 8.65, 0.5]];
  const yazilar = await Promise.all(yz.map(async ([x, y, t]) => ({ x: X0 + x * K, y: Y0 + (y - 28) * K, p: await parca(svgCiz(yaziSvg(t, 0, 28, 'H', 31, MAVI), Math.ceil(yaziGen(t, 'H', 31)) + 6, 40, K)) })));
  const isaret = await parca(svgCiz('<path d="M3 14l8 9L27 2" fill="none" stroke="' + r + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', 32, 28, K));
  const zr = zar(5);
  const ali: { t: number; p: Parca; x: number; y: number }[] = [];
  const nk = await Promise.all([r, g].map((c) => parca(svgCiz('<circle cx="8" cy="8" r="7.4" fill="' + c + '"/>', 16, 16, K))));
  const ad = await Promise.all(['read', 'walk', 'water', 'sleep by 11'].map(async (t) => parca(svgCiz(yaziSvg(t, 0, 28, 'H', 31, MAVI), Math.ceil(yaziGen(t, 'H', 31)) + 6, 40, K))));
  for (let q = 0; q < 9; q++) for (let s = 0; s < 4; s++) if (zr() > 0.16) ali.push({ t: 9.95 + (q * 4 + s) * 0.026, p: nk[s % 2], x: X0 + (224 + q * 24.6) * K, y: Y0 + (AH - 640 + s * 38 - 8) * K });
  const dok = await parca(svgCiz('<circle cx="40" cy="40" r="34" fill="' + r + '" fill-opacity=".33" stroke="' + r + '" stroke-width="5"/>', 80, 80));

  const sah = [
    { t: 2.3, e: await ekr(p.yil), c: await cer('Tap a month', g), dx: 44 + 2 * 238 + 38, dy: AH - 658, d: 3.75 },
    { t: 4.0, e: await ekr(p.m2), c: await cer('Tap a date', r), dx: 316, dy: 0, d: 5.35 },
    { t: 5.6, e: await ekr(p.d2_16), c: await cer('Write your day', g), dx: 828, dy: 33, d: 9.35 },
    { t: 9.6, e: await ekr(p.h2), c: await cer('Track your habits', r), dx: 0, dy: 0, d: 99 },
  ];
  // 16 Mart'in kutusu: yila gore yeri degisir
  const kay = new Date(Date.UTC(yil, 2, 1)).getUTCDay();
  const sat = Math.ceil((kay + 31) / 7), RH = (AH - 180) / sat;
  sah[1].dx = 74 + ((kay + 15) % 7) * 97 + 48;
  sah[1].dy = 140 + (Math.floor((kay + 15) / 7) + 0.6) * RH;

  function ekranli(t: number): Ham {
    let i = 0;
    sah.forEach((s, k) => { if (t >= s.t) i = k; });
    const s = sah[i], on = sah[Math.max(0, i - 1)];
    const h = Buffer.from(s.c);
    const q = i ? yum((t - s.t) / 0.32) : 1;
    const kes = Math.round((1 - q) * SG), es = Math.round(q * 0.3 * SG);
    for (let y = 0; y < SY; y++) {
      const hed = ((Y0 + y) * B + X0) * 3, k = y * SG * 3;
      if (kes > 0) on.e.copy(h, hed, k + es * 3, k + Math.min(SG, es + kes) * 3);
      if (kes < SG) s.e.copy(h, hed + kes * 3, k, k + (SG - kes) * 3);
    }
    if (i === 2) {
      yazilar.forEach((z, k) => {
        const o = kis((t - yz[k][3]) / yz[k][4]);
        if (o <= 0) return;
        const w = Math.max(1, Math.round(z.p.w * o));
        for (let j = 0; j < z.p.h; j++) for (let x = 0; x < w; x++) {
          const a = z.p.d[(j * z.p.w + x) * 4 + 3] / 255;
          if (!a) continue;
          const T = ((Math.round(z.y) + j) * B + Math.round(z.x) + x) * 3;
          for (let c = 0; c < 3; c++) h[T + c] = h[T + c] * (1 - a) + z.p.d[(j * z.p.w + x) * 4 + c] * a;
        }
      });
      if (t > 7.95) koy(h, isaret, X0 + 402 * K, Y0 + 170 * K);
    }
    if (i === 3 && q > 0.98) {
      ad.forEach((z, k) => koy(h, z, X0 + 64 * K, Y0 + (AH - 640 + k * 38 - 22) * K, kis((t - 9.95) / 0.2)));
      for (const a of ali) if (t > a.t) koy(h, a.p, a.x, a.y, kis((t - a.t) / 0.12));
    }
    const d = t - s.d;
    if (d > -0.75 && d < 0.22) koy(h, dok, X0 + s.dx * K - 40, Y0 + s.dy * K - 40, kis((d + 0.75) / 0.25) * (1 - kis((d - 0.08) / 0.14)));
    koy(h, k2, 16, 1068 - k2.h + Math.sin(t * 3) * 3);
    return h;
  }
  function girisli(t: number): Ham { const h = Buffer.from(giris); koy(h, k1, 540 - k1.w / 2, 1070 - k1.h + (1 - yum((t - 0.2) / 0.6)) * 260 + Math.sin(t * 3) * 3); return h; }
  function sonlu(t: number): Ham {
    const h = Buffer.from(son);
    koy(h, k0, 8, 1070 - k0.h + (1 - yum((t - 11.35) / 0.6)) * 200);
    koy(h, k3, 1072 - k3.w, 1070 - k3.h + (1 - yum((t - 11.5) / 0.6)) * 200 + Math.sin(t * 3) * 3);
    return h;
  }
  const kareCiz = (t: number): Ham =>
    t < 2.1 ? girisli(t) : t < 2.3 ? karistir(girisli(t), ekranli(2.3), (t - 2.1) / 0.2) : t < 11.3 ? ekranli(t) : t < 11.55 ? karistir(ekranli(t), sonlu(t), (t - 11.3) / 0.25) : sonlu(t);

  const cik = path.join(os.tmpdir(), 'paket-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.mp4');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  let arac: string = require('@ffmpeg-installer/ffmpeg').path;
  try { await fs.access(arac, 1); } catch (e) {
    // Bazi sunucularda calistirma izni kaybolur: gecici klasore kopyala
    const kop = path.join(os.tmpdir(), 'ffmpeg-paket');
    await fs.copyFile(arac, kop);
    await fs.chmod(kop, 0o755);
    arac = kop;
  }
  const ff = spawn(arac, ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', B + 'x' + B, '-r', String(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', cik]);
  let hata = '';
  ff.stderr.on('data', (d) => { hata += String(d).slice(0, 300); });
  const bitti = new Promise<number>((ok, ret) => { ff.on('close', (k) => ok(k ?? 1)); ff.on('error', ret); });
  ff.stdin.on('error', () => {});
  try {
    for (let i = 0; i < Math.round(SURE * FPS); i++) {
      if (!ff.stdin.write(kareCiz(i / FPS))) await Promise.race([new Promise((o) => ff.stdin.once('drain', o)), bitti]);
    }
    ff.stdin.end();
    const kod = await bitti;
    if (kod !== 0) throw new Error('Video yapilamadi: ' + hata.slice(0, 200));
    return await fs.readFile(cik);
  } finally {
    fs.unlink(cik).catch(() => {});
  }
}
