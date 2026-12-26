import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import type sharp from 'sharp';

// Videolarin ortak araclari: ham piksel kareleri kurar, mp4 yapar.
export const B = 1080;
export const FPS = 30;
export type Ham = Buffer; // B*B*3
export interface Parca { d: Buffer; w: number; h: number } // RGBA

export async function parca(s: sharp.Sharp): Promise<Parca> {
  const { data, info } = await s.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
}
export const kis = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const yum = (x: number) => 1 - Math.pow(1 - kis(x), 3);

export function koy(h: Ham, p: Parca, x: number, y: number, op = 1) {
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
export function karistir(a: Ham, b: Ham, k: number): Ham {
  const o = Buffer.allocUnsafe(a.length), q = Math.round(k * 256);
  for (let i = 0; i < a.length; i++) o[i] = (a[i] * (256 - q) + b[i] * q) >> 8;
  return o;
}

/** Pakette gelen ffmpeg'in yolu. */
export async function ffmpegYolu(): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const arac: string = require('@ffmpeg-installer/ffmpeg').path;
  try { await fs.access(arac, 1); return arac; } catch (e) {
    // Bazi sunucularda calistirma izni kaybolur: gecici klasore kopyala
    const kop = path.join(os.tmpdir(), 'ffmpeg-paket');
    await fs.copyFile(arac, kop);
    await fs.chmod(kop, 0o755);
    return kop;
  }
}

/** Kareleri sirayla cizip mp4 yapar. Hiz sinirli: 15 saniye 4 MB'yi gecmez. */
export async function kodla(kareCiz: (t: number) => Ham | Promise<Ham>, sure: number): Promise<Buffer> {
  const cik = path.join(os.tmpdir(), 'video-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.mp4');
  const arac = await ffmpegYolu();
  const ff = spawn(arac, ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', B + 'x' + B, '-r', String(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-crf', '19', '-maxrate', '2100k', '-bufsize', '3500k', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', cik]);
  let hata = '';
  ff.stderr.on('data', (d) => { hata += String(d).slice(0, 300); });
  const bitti = new Promise<number>((ok, ret) => { ff.on('close', (k) => ok(k ?? 1)); ff.on('error', ret); });
  ff.stdin.on('error', () => {});
  try {
    for (let i = 0; i < Math.round(sure * FPS); i++) {
      if (!ff.stdin.write(await kareCiz(i / FPS))) await Promise.race([new Promise((o) => ff.stdin.once('drain', o)), bitti]);
    }
    ff.stdin.end();
    const kod = await bitti;
    if (kod !== 0) throw new Error('Video yapilamadi: ' + hata.slice(0, 200));
    return await fs.readFile(cik);
  } finally {
    fs.unlink(cik).catch(() => {});
  }
}
