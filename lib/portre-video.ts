import sharp from 'sharp';
import { oynat, type Sahne } from './bundle-video';
import { kutu, PEMBE, sigdir, SIYAH, temizle, YESIL } from './kapak';
import { ADET, type PortreKonu } from './portre-konu';
import { kareCizim, kareFoto } from './portre-resim';
import { B, type Ham, kis, koy, type Parca, parca, yum } from './video-arac';

// =====================================================================
// OZEL PORTRE VIDEOSU: 15 saniyeyi gecmeyen sessiz, eglenceli Etsy videosu.
// 1) foto, boya rulosu ustunden gecer, portre olur, TA-DA  2) cizimler masaya duser  3) calar saat 24 saati doner
// 4) yazicidan cikar, cerceveye girer, hediye olur  5) ucretsiz yeniden cizim + foto yukle dugmesi
// Yapay zeka cagrisi yok, para harcamaz. Foto verilmezse yerine fotograf makinesi cizilir.
// =====================================================================

const MAVI = '#5fe6ea', MOR = '#cda2ff', KREM = '#fff6d6', R = Math.PI / 180;
export const ic = (g: string, w = B, h = B) => sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + g + '</svg>'));
const zemin = (renk: string): Promise<Ham> => ic('<rect width="1080" height="1080" fill="' + renk + '"/>').removeAlpha().toColourspace('srgb').raw().toBuffer();
const uri = (b: Buffer) => 'data:image/jpeg;base64,' + b.toString('base64');
const rgb = (r: string) => [1, 3, 5].map((i) => parseInt(r.slice(i, i + 2), 16));
/** Hafif asip yerine oturan gelis. */
export const zip = (x: number) => { const k = kis(x); return 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); };

/** Parcayi dondurup olcekleyerek koyar: parcanin (px,py) noktasi ekranda (cx,cy)'ye gelir. ox: yatay olcek carpani. */
export function don(h: Ham, p: Parca, cx: number, cy: number, aci: number, olc = 1, px = p.w / 2, py = p.h / 2, op = 1, ox = 1) {
  const sx = olc * ox;
  if (Math.abs(sx) < 0.02 || olc < 0.02 || op <= 0) return;
  const c = Math.cos(aci * R), s = Math.sin(aci * R), kx: number[] = [], ky: number[] = [];
  for (const [u, v] of [[0, 0], [p.w, 0], [0, p.h], [p.w, p.h]]) { const a = (u - px) * sx, b = (v - py) * olc; kx.push(cx + a * c - b * s); ky.push(cy + a * s + b * c); }
  const x0 = Math.max(0, Math.floor(Math.min(...kx))), x1 = Math.min(B - 1, Math.ceil(Math.max(...kx))), y0 = Math.max(0, Math.floor(Math.min(...ky))), y1 = Math.min(B - 1, Math.ceil(Math.max(...ky)));
  const ux = c / sx, uy = s / sx, vx = -s / olc, vy = c / olc, d = p.d, W = p.w, H = p.h;
  for (let y = y0; y <= y1; y++) {
    let u = (x0 - cx) * ux + (y - cy) * uy + px, v = (x0 - cx) * vx + (y - cy) * vy + py;
    for (let x = x0; x <= x1; x++, u += ux, v += vx) {
      if (u < 0 || v < 0 || u >= W - 1 || v >= H - 1) continue;
      const i = u | 0, j = v | 0, fu = u - i, fv = v - j, a = (j * W + i) * 4, b = a + W * 4;
      const w0 = (1 - fu) * (1 - fv) * d[a + 3], w1 = fu * (1 - fv) * d[a + 7], w2 = (1 - fu) * fv * d[b + 3], w3 = fu * fv * d[b + 7], al = w0 + w1 + w2 + w3;
      if (al < 1) continue;
      const k = (al / 255) * op, q = k / al, t = (y * B + x) * 3, g = 1 - k;
      h[t] = h[t] * g + (d[a] * w0 + d[a + 4] * w1 + d[b] * w2 + d[b + 4] * w3) * q;
      h[t + 1] = h[t + 1] * g + (d[a + 1] * w0 + d[a + 5] * w1 + d[b + 1] * w2 + d[b + 5] * w3) * q;
      h[t + 2] = h[t + 2] * g + (d[a + 2] * w0 + d[a + 6] * w1 + d[b + 2] * w2 + d[b + 6] * w3) * q;
    }
  }
}

/** Neon yazi: kendi boyunda parca. */
export async function yazi(t: string, boy: number, zem: string, renk = SIYAH, aci = -1.5, gen = 850): Promise<Parca> {
  const m = temizle(t.toUpperCase()), b = sigdir(m, boy, gen);
  return parca(ic(kutu(m, B / 2, 30, b, zem, renk, aci).svg, B, Math.ceil(b * 0.94 + 60)));
}
/** Yazi yandan ziplayarak gelir; y kutunun ust kenari. */
export const gel = (h: Ham, p: Parca, y: number, t: number, bas: number, yon: number) => { if (t >= bas) koy(h, p, (1 - zip((t - bas) / 0.38)) * 1100 * yon, y - 30); };
/** Yazi oldugu yerde patlayarak gelir; cy kutunun ortasi. */
export const pat = (h: Ham, p: Parca, cy: number, t: number, bas: number, aci = 0) => { if (t >= bas) { const k = zip((t - bas) / 0.3); don(h, p, B / 2, cy, aci, 0.4 + 0.6 * k, p.w / 2, p.h / 2, kis((t - bas) / 0.08)); } };

// --- konfeti: iki kosten firlar, doner, duser
const KRENK = [PEMBE, YESIL, MAVI, MOR, '#ffd84d', SIYAH];
let pullar: Parca[] | null = null;
const pulYap = async () => (pullar ||= await Promise.all(KRENK.map((r, i) => parca(ic(i % 3 === 2 ? '<circle cx="17" cy="17" r="14" fill="' + r + '"/>' : '<rect x="3" y="' + (i % 2 ? 9 : 5) + '" width="28" height="' + (i % 2 ? 16 : 24) + '" fill="' + r + '"/>', 34, 34)))));
function konfeti(h: Ham, pul: Parca[], t: number, adet: number, y0: number, bas = 0) {
  if (t < 0) return;
  for (let i = bas; i < bas + adet; i++) {
    const r = (k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    const sol = i % 2 ? 1 : -1, x = (sol > 0 ? 40 : 1040) + sol * (40 + r(1) * 900) * (1 - Math.exp(-2.6 * t)) * 1.1, y = y0 - (1150 + r(2) * 950) * t + (1020 + r(7) * 260) * t * t;
    if (y < 1120) don(h, pul[i % pul.length], x, y, r(3) * 360 + t * (200 + r(4) * 500) * sol, 0.8 + r(5) * 0.7, 17, 17, 1, Math.cos(t * (5 + r(6) * 8) + i) || 0.1);
  }
}

const KAMERA = '<rect width="640" height="640" fill="' + MOR + '"/><rect x="120" y="210" width="400" height="270" rx="36" fill="#fff" stroke="' + SIYAH + '" stroke-width="18"/><path d="M230 210l30 -54h120l30 54" fill="#fff" stroke="' + SIYAH + '" stroke-width="18" stroke-linejoin="round"/><circle cx="320" cy="345" r="88" fill="' + YESIL + '" stroke="' + SIYAH + '" stroke-width="18"/><circle cx="320" cy="345" r="38" fill="' + SIYAH + '"/><circle cx="468" cy="262" r="16" fill="' + PEMBE + '"/>';
const GOLGE = '<defs><filter id="g" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="11"/></filter><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfbd8c"/><stop offset=".5" stop-color="#c69c66"/><stop offset="1" stop-color="#b38650"/></linearGradient></defs>';

/** 1) Foto portreye donusur. */
async function donusum(k: PortreKonu, c: Buffer, foto: Buffer | undefined, pul: Parca[]): Promise<Sahne> {
  const N = 640, K = 26, PW = N + 2 * K, PH = N + K + 98, G = 30; // kart ve golge payi
  const bos = await parca(ic(GOLGE + '<rect x="' + (G + 6) + '" y="' + (G + 12) + '" width="' + PW + '" height="' + PH + '" fill="#000" opacity=".4" filter="url(#g)"/><rect x="' + G + '" y="' + G + '" width="' + PW + '" height="' + PH + '" fill="#fff" stroke="' + SIYAH + '" stroke-width="7"/>', PW + 2 * G, PH + 2 * G));
  const kare = (b: Buffer) => sharp(b).resize(N, N).removeAlpha().toColourspace('srgb').raw().toBuffer();
  const once = foto ? await kare(await kareFoto(foto, N)) : await ic(KAMERA, N, N).removeAlpha().toColourspace('srgb').raw().toBuffer(), sonra = await kare(await kareCizim(c, N));
  const et = async (t: string, z: string) => { const b = sigdir(t, 92, 600); return parca(ic(kutu(t, 330, 8, b, z, SIYAH, 0).svg, 660, 100)); };
  const e1 = await et('YOUR PHOTO', YESIL), e2 = await et('YOUR PORTRAIT', PEMBE);
  const y = await Promise.all([yazi(k.espri[0], 142, PEMBE), yazi(k.espri[1], 142, PEMBE, '#ffffff'), yazi('WATCH THIS', 210, YESIL), yazi('TA-DA!', 290, PEMBE)]);
  const rulo = await Promise.all([PEMBE, YESIL].map((r) => parca(ic('<path d="M67 214v34h110v60" fill="none" stroke="' + SIYAH + '" stroke-width="30" stroke-linejoin="round"/><path d="M67 214v34h110v60" fill="none" stroke="#c9ced6" stroke-width="16" stroke-linejoin="round"/><rect x="150" y="296" width="54" height="128" rx="24" fill="' + SIYAH + '"/><rect x="164" y="318" width="26" height="60" rx="13" fill="' + MAVI + '"/><rect x="30" y="22" width="74" height="196" rx="18" fill="' + r + '" stroke="' + SIYAH + '" stroke-width="9"/><rect x="48" y="40" width="12" height="150" rx="6" fill="#fff" opacity=".65"/>', 230, 440))));
  const P = [rgb(PEMBE), rgb(YESIL)], S = N / 4, BAS = 1.75, HER = 0.37, SON = BAS + 4 * HER, arka = await zemin('#ffffff');
  const nok = await parca(ic(Array.from({ length: 169 }, (_, i) => '<circle cx="' + ((i % 13) * 90) + '" cy="' + (Math.floor(i / 13) * 90) + '" r="9" fill="#ffd3f0"/>').join('')));
  koy(arka, nok, 0, 0);
  const pur = Array.from({ length: N }, (_, j) => (Math.sin(j * 0.71) + Math.sin(j * 1.93 + 1) + Math.sin(j * 0.23 + 2)) * 11);
  const on = (s: number, t: number) => kis((t - BAS - s * HER) / HER) * (N + 170) - 20; // ruloyla gelen on kenar
  return {
    sure: 5.2, ciz: (t) => {
      const h = Buffer.from(arka), kart: Parca = { d: Buffer.from(bos.d), w: bos.w, h: bos.h };
      const o = [0, 1, 2, 3].map((s) => on(s, t));
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const s = kis(Math.floor((j + 7 * Math.sin(i / 37)) / S), 0, 3), x = s % 2 ? N - 1 - i : i, f = o[s], a = (j * N + i) * 3, q = ((j + G + K) * bos.w + i + G + K) * 4;
        const b = x > f + pur[j] * 0.4 ? once : x > f - 95 + pur[j] * 1.6 ? null : sonra;
        if (b) { kart.d[q] = b[a]; kart.d[q + 1] = b[a + 1]; kart.d[q + 2] = b[a + 2]; } else { const r = P[s % 2]; kart.d[q] = r[0]; kart.d[q + 1] = r[1]; kart.d[q + 2] = r[2]; }
      }
      const biten = t - SON, aci = biten > 0 ? -2 + Math.sin(biten * 13) * 5 * Math.exp(-2.6 * biten) : -2 + (t < BAS - 0.3 ? Math.sin(t * 5) * 1.6 * kis((BAS - 0.3 - t) / 0.4) : 0);
      const olc = biten > 0 ? 1 + 0.09 * Math.sin(kis(biten / 0.35) * Math.PI) : 1, cx = B / 2, cy = 292 + PH / 2;
      if (biten > 0) konfeti(h, pul, biten, 60, 900);
      don(h, kart, cx, cy, aci, olc);
      const et_ = biten > 0 ? e2 : e1, al = (N + K + 98) / 2 - 54;
      don(h, et_, cx - Math.sin(aci * R) * al * olc, cy + Math.cos(aci * R) * al * olc, aci, olc * (biten > 0 ? zip(biten / 0.3) : 1));
      // rulo: on kenarda durur, serit bitince asagi kayar
      const tr = t - BAS;
      if (tr > -0.3 && biten < 0.35) {
        const s = kis(Math.floor(tr / HER), 0, 3), f = on(s, t), lx = (s % 2 ? N - f : f) - N / 2, ly = (s + 0.5 - (s ? 1 - kis((tr - s * HER) / 0.09) : 0)) * S - N / 2 - 36;
        const g = tr < 0 ? kis(-tr / 0.3) : biten > 0 ? kis(biten / 0.35) : 0, a = aci * R;
        don(h, rulo[s % 2], cx + lx * Math.cos(a) - ly * Math.sin(a) - g * (tr < 0 ? 500 : 620), cy + lx * Math.sin(a) + ly * Math.cos(a) + g * 420, -3 + Math.sin(tr * 20) * 2, 0.95, 67, 120);
      }
      if (t < BAS - 0.38) { const k0 = 1 + 0.05 * Math.exp(-5 * t) * Math.cos(14 * t); don(h, y[0], B / 2, 88, 0, k0); don(h, y[1], B / 2, 212, 0, k0); }
      else if (biten < 0) pat(h, y[2], 148, t, BAS - 0.38);
      else { konfeti(h, pul, biten, 44, 940, 60); pat(h, y[3], 150, t, SON + 0.02, Math.sin(biten * 9) * 4 * Math.exp(-1.4 * biten)); }
      return h;
    },
  };
}

/** 2) Cizimler masaya tek tek duser. Ornek azsa bos yere renkli YOURS NEXT karti konur. */
async function masa(c: Buffer[]): Promise<Sahne> {
  const N = 486, kart = await Promise.all([0, 1, 2, 3].map(async (i) => {
    const r = [PEMBE, YESIL, '#ffd84d', MOR][i], icr = c[i] ? '<image href="' + uri(await kareCizim(c[i], N)) + '" x="42" y="42" width="' + N + '" height="' + N + '"/>' : '<rect x="42" y="42" width="' + N + '" height="' + N + '" fill="' + r + '"/>' + kutu('YOURS', 42 + N / 2, 165, sigdir('YOURS', 150, 420), 'none', SIYAH, -3).svg + kutu('NEXT', 42 + N / 2, 285, sigdir('NEXT', 150, 420), 'none', SIYAH, -3).svg;
    return parca(ic(GOLGE + '<rect x="36" y="44" width="' + (N + 24) + '" height="' + (N + 24) + '" fill="#000" opacity=".42" filter="url(#g)"/><rect x="30" y="30" width="' + (N + 24) + '" height="' + (N + 24) + '" fill="#fff" stroke="' + SIYAH + '" stroke-width="8"/>' + icr, N + 84, N + 84));
  }));
  const arka = await zemin(MAVI), say = await Promise.all([1, 2, 3, 4].map((n) => parca(ic('<circle cx="130" cy="130" r="116" fill="' + YESIL + '" stroke="' + SIYAH + '" stroke-width="12"/>' + kutu(String(n), 130, 44, 180, 'none', SIYAH, 0).svg, 260, 260))));
  const y = [await yazi(ADET + ' DRAWINGS', 250, PEMBE), await yazi('FROM 1 PHOTO', 170, YESIL)];
  const yer = [[277, 277, -4, -700, -300], [803, 277, 3, 700, -400], [277, 803, 3, -700, 500], [803, 803, -4, 700, 400]];
  return {
    sure: 2.7, ciz: (t) => {
      const h = Buffer.from(arka), bas = (i: number) => 0.08 + i * 0.27;
      let sar = 0;
      yer.forEach((_, i) => { const d = t - bas(i) - 0.24; if (d > 0 && d < 0.16) sar = Math.sin(d * 120) * 7 * (1 - d / 0.16); });
      yer.forEach(([x, yy, a, dx, dy], i) => { const q = (t - bas(i)) / 0.24; if (q > 0) { const e = 1 - yum(q), g = Math.pow(1 - kis(q), 2); don(h, kart[i], x + dx * g, yy + dy * g + sar, a + 75 * e * (i % 2 ? 1 : -1), 1 + 0.55 * e); } });
      const n = yer.reduce((s, _, i) => (t > bas(i) + 0.22 ? i + 1 : s), 0), b2 = 1.32;
      if (n && t < b2) { const d = t - bas(n - 1) - 0.22; don(h, say[n - 1], B / 2, B / 2, Math.sin(d * 20) * 6, 1.25 - 0.25 * kis(d / 0.12)); }
      pat(h, y[0], 474, t, b2); pat(h, y[1], 592, t, b2 + 0.2);
      return h;
    },
  };
}

/** 3) Calar saat 24 saati hizla doner, calar. */
async function saat(): Promise<Sahne> {
  const g = (mutlu: boolean) => parca(ic('<path d="M170 560l-46 64M430 560l46 64" stroke="' + SIYAH + '" stroke-width="34" stroke-linecap="round"/><g fill="' + PEMBE + '" stroke="' + SIYAH + '" stroke-width="16"><path d="M88 176a92 92 0 0 1 146 -98z"/><path d="M512 176a92 92 0 0 0 -146 -98z"/></g><path d="M300 74v-34" stroke="' + SIYAH + '" stroke-width="20"/><circle cx="300" cy="34" r="20" fill="' + SIYAH + '"/><circle cx="300" cy="350" r="252" fill="' + PEMBE + '" stroke="' + SIYAH + '" stroke-width="18"/><circle cx="300" cy="350" r="204" fill="#fff" stroke="' + SIYAH + '" stroke-width="14"/>' +
    Array.from({ length: 12 }, (_, i) => '<rect x="294" y="164" width="12" height="' + (i % 3 ? 18 : 32) + '" rx="5" fill="' + SIYAH + '" transform="rotate(' + i * 30 + ' 300 350)"/>').join('') +
    (mutlu ? '<path d="M206 322q28 -42 56 0M338 322q28 -42 56 0" fill="none" stroke="' + SIYAH + '" stroke-width="15" stroke-linecap="round"/><path d="M226 404q74 104 148 0z" fill="' + PEMBE + '" stroke="' + SIYAH + '" stroke-width="13" stroke-linejoin="round"/>' : '<circle cx="234" cy="306" r="19" fill="' + SIYAH + '"/><circle cx="366" cy="306" r="19" fill="' + SIYAH + '"/><path d="M254 430q46 30 92 0" fill="none" stroke="' + SIYAH + '" stroke-width="13" stroke-linecap="round"/>'), 600, 650));
  const s1 = await g(false), s2 = await g(true);
  const kol = (w: number, l: number, r: string) => parca(ic('<rect x="' + (20 - w / 2) + '" y="10" width="' + w + '" height="' + (l + 20) + '" rx="' + w / 2 + '" fill="' + r + '"/>', 40, l + 40));
  const kisa = await kol(24, 96, SIYAH), uzun = await kol(15, 148, SIYAH), gob = await parca(ic('<circle cx="26" cy="26" r="21" fill="' + YESIL + '" stroke="' + SIYAH + '" stroke-width="8"/>', 52, 52));
  const zil = await parca(ic('<g stroke="' + SIYAH + '" stroke-width="20" stroke-linecap="round"><path d="M70 30l34 46M30 90l56 24M22 168h58"/></g>', 130, 200)), zil2 = await parca(ic('<g stroke="' + SIYAH + '" stroke-width="20" stroke-linecap="round"><path d="M60 30l-34 46M100 90l-56 24M108 168h-58"/></g>', 130, 200));
  const arka = await zemin(YESIL), ust = await yazi('READY IN', 190, SIYAH, '#ffffff');
  const alt: Parca[] = []; for (let n = 0; n <= 24; n += 3) alt.push(await yazi(n + ' HOURS', 232, PEMBE, SIYAH, -1.5));
  return {
    sure: 2.3, ciz: (t) => {
      const h = Buffer.from(arka), D = 1.15, p = kis((t - 0.12) / D), e = p * p * (3 - 2 * p), ca = t - D - 0.14, cal = ca > 0;
      const a = cal ? Math.sin(ca * 62) * 8 * Math.exp(-1.1 * ca) : Math.sin(t * 30) * 1.2, cx = B / 2, cy = 536 + (cal ? -Math.abs(Math.sin(ca * 15)) * 26 * Math.exp(-2 * ca) : 0);
      don(h, cal ? s2 : s1, cx, cy, a, 0.94, 300, 350);
      don(h, kisa, cx, cy, e * 720 + a, 0.94, 20, 106); don(h, uzun, cx, cy, e * 360 * 24 + a, 0.94, 20, 158); don(h, gob, cx, cy, 0, 0.94);
      if (cal && Math.sin(ca * 24) > -0.2) { don(h, zil, 196, 330, 0); don(h, zil2, 884, 330, 0); }
      gel(h, ust, 26, t, 0, -1);
      const i = Math.min(8, Math.floor(e * 8 + 1e-6));
      don(h, alt[i], B / 2, 938, 0, cal ? 1 + 0.12 * Math.exp(-6 * ca) * Math.cos(20 * ca) : zip((t + 0.1) / 0.3));
      return h;
    },
  };
}

/** 4) Yazicidan cikar, cerceveye girer, kurdele takilir. */
async function duvar(c: Buffer): Promise<Sahne> {
  const N = 560, r = uri(await kareCizim(c, N)), arka = await zemin(MOR);
  const kagit = await parca(ic(GOLGE + '<rect x="26" y="30" width="620" height="620" fill="#000" opacity=".35" filter="url(#g)"/><rect x="20" y="20" width="620" height="620" fill="#fff" stroke="#b9a5d6" stroke-width="3"/><image href="' + r + '" x="50" y="50" width="' + N + '" height="' + N + '"/>', 680, 680));
  const cer = await parca(ic(GOLGE + '<path d="M130 150L370 30L610 150" fill="none" stroke="' + SIYAH + '" stroke-width="9"/><rect x="34" y="160" width="690" height="690" fill="#2b0f4d" opacity=".5" filter="url(#g)"/><rect x="25" y="140" width="690" height="690" fill="url(#m)" stroke="' + SIYAH + '" stroke-width="7"/><path d="M28 143l46 46M712 143l-46 46M28 827l46 -46M712 827l-46 -46" stroke="#8d6a40" stroke-width="4"/><rect x="72" y="187" width="596" height="596" fill="#fffdf8" stroke="#9a7341" stroke-width="5"/><image href="' + r + '" x="90" y="205" width="' + N + '" height="' + N + '"/>', 740, 870));
  const civi = await parca(ic('<circle cx="20" cy="20" r="15" fill="#e9edf2" stroke="' + SIYAH + '" stroke-width="7"/>', 40, 40));
  const yuva = await parca(ic('<rect x="6" y="6" width="748" height="46" rx="23" fill="' + SIYAH + '"/><circle cx="716" cy="29" r="9" fill="' + YESIL + '"/>', 760, 58));
  const fiy = await parca(ic('<g fill="' + PEMBE + '" stroke="' + SIYAH + '" stroke-width="12" stroke-linejoin="round"><path d="M170 150L92 300l62 -18l32 52l44 -170zM190 150l78 150l-62 -18l-32 52"/><path d="M180 140C120 30 20 30 24 120c4 86 96 72 156 20z"/><path d="M180 140C240 30 340 30 336 120c-4 86 -96 72 -156 20z"/><rect x="146" y="102" width="68" height="76" rx="22"/></g><path d="M62 96q30 -26 62 4M298 96q-30 -26 -62 4" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/>', 360, 350));
  const y = await Promise.all([yazi('PRINT IT', 250, YESIL), yazi('FRAME IT', 250, PEMBE), yazi('GIFT IT', 250, YESIL)]), not = await yazi('FRAME NOT INCLUDED', 52, SIYAH, '#ffffff', 0);
  const T1 = 0.95, T2 = 1.85, NY = 292;
  return {
    sure: 2.7, ciz: (t) => {
      const h = Buffer.from(arka);
      if (t < T1) {
        // kagit yuvadan kesik kesik cikar
        const p = kis((t - 0.1) / 0.62), q = (Math.floor(p * 6) + yum((p * 6) % 1)) / 6;
        koy(h, kagit, 200, 322 - 20 - 640 * (1 - Math.min(1, q)));
        arka.copy(h, 0, 0, 322 * B * 3);
        koy(h, yuva, 160, 292);
      } else {
        const d = t - T1, a = 13 * Math.exp(-2 * d) * Math.cos(8.5 * d), g = Math.pow(1 - kis(d / 0.16), 2);
        don(h, cer, B / 2, NY - g * 500, a, 0.86, 370, 30);
        don(h, civi, B / 2, NY, 0);
        if (t > T2) { const k = zip((t - T2) / 0.32), lx = 300 * 0.86, ly = 150 * 0.86; don(h, fiy, B / 2 + lx * Math.cos(a * R) - ly * Math.sin(a * R), NY + lx * Math.sin(a * R) + ly * Math.cos(a * R), a + 14 + (1 - k) * 50, 0.2 + 0.58 * k, 180, 150); }
        if (d > 0.2) koy(h, not, 0, 1018 - 30);
      }
      const i = t < T1 ? 0 : t < T2 ? 1 : 2, b = [0, T1, T2][i];
      if (i) pat(h, y[i], 138, t, b); else gel(h, y[0], 20, t, 0, -1);
      return h;
    },
  };
}

/** 5) Ucretsiz yeniden cizim ve foto yukle dugmesi. */
async function son(c: Buffer[], pul: Parca[]): Promise<Sahne> {
  const N = 400, kart = await Promise.all([1, 0].map(async (i) => parca(ic(GOLGE + '<rect x="34" y="42" width="424" height="424" fill="#000" opacity=".4" filter="url(#g)"/><rect x="30" y="30" width="424" height="424" fill="#fff" stroke="' + SIYAH + '" stroke-width="8"/><image href="' + uri(await kareCizim(c[i] || c[0], N)) + '" x="42" y="42" width="' + N + '" height="' + N + '"/>', 490, 490))));
  const arka = await zemin(KREM), y = [await yazi('FREE REDRAW', 230, PEMBE), await yazi('IF YOU WANT A CHANGE', 110, SIYAH, '#ffffff')];
  const b = sigdir('UPLOAD YOUR PHOTO', 150, 760), dug = (r: string, d: number) => parca(ic('<rect x="115" y="26" width="850" height="176" rx="88" fill="' + SIYAH + '"/><rect x="115" y="' + (10 + d) + '" width="850" height="170" rx="85" fill="' + r + '" stroke="' + SIYAH + '" stroke-width="10"/>' + kutu('UPLOAD YOUR PHOTO', B / 2, 10 + d + 85 - b * 0.47, b, 'none', SIYAH, 0).svg, B, 210));
  const d1 = await dug(YESIL, 0), d2 = await dug(MAVI, 14);
  const el = await parca(ic('<path d="M70 20c-16 0 -26 12 -26 28v118l-18 -20c-14 -14 -34 -10 -40 4l60 96c14 24 34 36 64 36h40c44 0 66 -30 66 -74v-60c0 -28 -36 -30 -40 -8c0 -28 -38 -32 -42 -6c-2 -26 -38 -28 -40 -4V48c0 -16 -10 -28 -24 -28z" transform="translate(30 6)" fill="#fff" stroke="' + SIYAH + '" stroke-width="13" stroke-linejoin="round"/>', 270, 310));
  return {
    sure: 2.0, ciz: (t) => {
      const h = Buffer.from(arka), BS = 1.12, bas = t > BS && t < BS + 0.16;
      if (t > BS) konfeti(h, pul, t - BS, 70, 900);
      [[330, -7, 0.3], [750, 6, 0.4]].forEach(([x, a, g], i) => { const q = zip((t - g) / 0.4); if (t > g) don(h, kart[i], x, 556 + (1 - q) * 700, a + Math.sin(t * 6 + i) * 1.5, 0.98); });
      gel(h, y[0], 34, t, 0, -1); gel(h, y[1], 176, t, 0.12, 1);
      const k = zip((t - 0.45) / 0.35);
      if (t > 0.45) don(h, bas ? d2 : d1, B / 2, 905 + (1 - k) * 300, 0, 1 + (t > BS + 0.16 ? 0.02 * Math.sin((t - BS) * 12) : 0));
      if (t > 0.75) { const e = yum((t - 0.75) / 0.34); don(h, el, 850 + (1 - e) * 320, 918 + (1 - e) * 260 + (bas ? 10 : 0), -14, bas ? 0.55 : 0.62, 98, 30); }
      return h;
    },
  };
}

/** Videoyu yapar: mp4, 1080 kare, en cok 14,9 saniye, sessiz. */
export async function portreVideo(k: PortreKonu, c: Buffer[], foto?: Buffer): Promise<Buffer> {
  if (!c.length) throw new Error('Önce en az bir çizim yükle');
  const pul = await pulYap();
  return oynat([await donusum(k, c[0], foto, pul), await masa(c), await saat(), await duvar(c[2] || c[0]), await son(c, pul)]);
}
