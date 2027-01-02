import crypto from 'crypto';
import sharp from 'sharp';
import { type Kesik, PEMBE, SIYAH, YESIL, kutu, sigdir, temizle, zeminTemiz, zeminiKes } from './kapak';
import { webhookImza } from './uret-yetki';
import { type Canli, type Nokta, HIZ, KARE, canliKare, canliKur, yakinKur } from './hareket';
import { type KitVideoGirdi, kitVideo } from './efemera-video';
import { B, FPS, type Ham, type Parca, kis, kodla, koy, parca, yum } from './video-arac';

// =====================================================================
// SET VIDEOSU: her clipart ilanina kendi resimlerinden 14 saniyelik sessiz video.
// Hareketli sette ILK UC sahne hareketlidir: dort karakter, yuz yakin cekimi, renkli zeminde bir karakter
// 1) baslik ve karakterler  2) butun resimler akar  3) saydam zemin
// 4) baski kalitesi: gercek resme yakinlasma  5) 100+ bonus hediye
// Soylenen her sey dogru olmali: PNG yoksa 3. sahne, resim kucukse 4. sahne cikmaz.
// =====================================================================

const SITE = process.env.URET_SITE_URL || 'https://www.watercolorclipart.org';
const EN_COK = 24;
const BUYUK = 4; // ilk 4 resim buyuk gonderilir

export interface SetVideoGirdi {
  resimler: string[]; // base64 webp
  detay: string; // ilk resmin buyuk hali, yoksa ''
  px: number; // satilan dosyanin gercek boyu
  satir1: string;
  satir2: string;
  adet: number;
  png: boolean;
  hareket?: { r: string; n: Nokta }[]; // saydam kucuk resim + yerler (en cok 4)
  yakin?: { r: string; n: Nokta }; // yakin cekim icin buyuk hal
  hareketAdet?: number;
  hediye?: boolean; // false: bonus hediye sahnesi cikmaz
}

/** Resimleri kucultup istek govdesini hazirlar (sunucu siniri 4,5 MB). al(i) resmi verir. */
export async function setVideoHazirla(
  say: number, al: (i: number) => Promise<Buffer | null>, bilgi: Omit<SetVideoGirdi, 'resimler' | 'detay' | 'px'>
): Promise<SetVideoGirdi> {
  const o: string[] = [];
  let detay = '', px = 0;
  const n = Math.min(EN_COK, say);
  const cikti: (string | null)[] = new Array(n).fill(null);
  let sira = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (sira < n) {
      const i = sira++;
      try {
        const b = await al(i);
        if (!b) continue;
        const boy = i < BUYUK ? 900 : 460;
        cikti[i] = (await sharp(b).resize(boy, boy, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).webp({ quality: 86 }).toBuffer()).toString('base64');
        if (i === 0) {
          const m = await sharp(b).metadata();
          px = Math.min(m.width || 0, m.height || 0);
          if (px >= 2400) detay = (await sharp(b).resize(2600, 2600, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).webp({ quality: 82 }).toBuffer()).toString('base64');
        }
      } catch (e) { console.error('[set-video] resim', i, e); }
    }
  }));
  for (const x of cikti) if (x) o.push(x);
  if (o.length < 3) throw new Error('video icin yeterli resim yok');
  if (!cikti[0]) { detay = ''; px = 0; }
  return { ...bilgi, resimler: o, detay, px };
}

const imza = (govde: string) => webhookImza('setvideo|' + crypto.createHash('sha256').update(govde).digest('hex'), 1);
export const setVideoImzaDogru = (govde: string, t: string) => {
  const d = imza(govde);
  return t.length === d.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(d));
};

/** Videoyu ayri bir sunucu cagrisinda yaptirir: taslagi yavaslatmaz, bellegini doldurmaz. */
export async function setVideoIste(g: SetVideoGirdi | { kit: KitVideoGirdi }, sureMs: number): Promise<Buffer> {
  const govde = JSON.stringify(g);
  const r = await fetch(SITE + '/api/etsy/video', {
    method: 'POST', cache: 'no-store', body: govde, signal: AbortSignal.timeout(sureMs),
    headers: { 'Content-Type': 'application/json', 'x-imza': imza(govde) },
  });
  if (!r.ok) throw new Error(String((await r.json().catch(() => ({}))).error || 'sunucu ' + r.status));
  return Buffer.from(await r.arrayBuffer());
}

/** Imzali istekten gelen govde: efemera kiti ya da normal set. */
export const videoYap = (g: any): Promise<Buffer> => (g.kit ? kitVideo(g.kit) : setVideoYap(g));

// ---------------------------------------------------------------- cizim
const svg = (ic: string, w = B, h = B) => sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + ic + '</svg>'));
const ham = (s: sharp.Sharp) => s.flatten({ background: '#ffffff' }).removeAlpha().toColourspace('srgb').raw().toBuffer();

/** Renkli kutulu yazi, saydam parca olarak (kendi basina hareket eder). gen 850: telefonda yalniz orta %80 gorunur. */
async function yazi(t: string, boy: number, zemin: string, renk = SIYAH, aci = -1.5, gen = 850): Promise<Parca> {
  const m = temizle(t.toUpperCase());
  const b = sigdir(m, boy, gen), H = Math.ceil(b * 1.25 + 40);
  return parca(svg(kutu(m, B / 2, 20 + b * 0.12, b, zemin, renk, aci).svg, B, H));
}
/** Oranini koruyarak kutuya sigdirir. */
async function boyla(k: Kesik, w: number, h: number): Promise<Parca> {
  const o = Math.min(w / k.w, h / k.h);
  return parca(sharp(k.data).resize(Math.max(1, Math.round(k.w * o)), Math.max(1, Math.round(k.h * o)), { fit: 'fill' }));
}
/** On carpilmis RGBA kareyi (S x S) ham kareye koyar. */
function canliKoy(h: Ham, d: Buffer, S: number, x0: number, y0: number, W: number = B) {
  for (let y = Math.max(0, -y0); y < S && y + y0 < W; y++) for (let x = Math.max(0, -x0); x < S && x + x0 < W; x++) {
    const k = (y * S + x) * 4, a = 255 - d[k + 3];
    if (a === 255) continue;
    const o = ((y + y0) * W + x + x0) * 3;
    for (let q = 0; q < 3; q++) h[o + q] = Math.min(255, d[k + q] + ((h[o + q] * a) / 255 + 0.5));
  }
}
/** Zipli gelis: hafif asip yerine oturur. */
const zip = (x: number) => { const k = kis(x); return 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); };

export async function setVideoYap(g: SetVideoGirdi): Promise<Buffer> {
  // --- resimler: beyaz zeminli olan kesilir, dolu zeminli olan yuvarlak koseli kart olur
  const asil = g.resimler.slice(0, EN_COK).map((x) => Buffer.from(x, 'base64'));
  const temiz: boolean[] = [];
  const kes: Kesik[] = [];
  for (let i = 0; i < asil.length; i++) {
    temiz[i] = await zeminTemiz(asil[i]);
    if (temiz[i]) kes[i] = await zeminiKes(asil[i], i < BUYUK ? 900 : 460);
    else {
      const m = await sharp(asil[i]).metadata(), w = m.width!, h = m.height!;
      const data = await sharp(asil[i]).ensureAlpha().composite([{ input: Buffer.from('<svg width="' + w + '" height="' + h + '"><rect width="' + w + '" height="' + h + '" rx="' + w * 0.07 + '" fill="#fff"/></svg>'), blend: 'dest-in' }]).png({ compressionLevel: 1 }).toBuffer();
      kes[i] = { data, w, h };
    }
  }
  const N = kes.length;
  const tur = g.png ? 'PNG' : 'JPG';
  const kahraman = Math.max(0, temiz.slice(0, BUYUK).indexOf(true));

  type Sahne = { ad?: string; sure: number; ciz: (t: number, h: Ham) => void | Promise<void>; zemin: Ham };
  const sahneler: Sahne[] = [];
  const beyaz = Buffer.alloc(B * B * 3, 255);

  // --- 0) hareketliler: ilk karede hem set adi hem karakterler gorunur (Etsy onu kucuk resim yapabilir)
  const canlilar: Canli[] = [];
  const duzen = (n: number): [number, number, number][] => (n === 1 ? [[540, 565, 860]] : n === 2 ? [[290, 570, 560], [790, 570, 560]] : n === 3 ? [[285, 365, 440], [795, 365, 440], [540, 780, 440]] : [[280, 362, 440], [800, 362, 440], [280, 772, 440], [800, 772, 440]]);
  if (g.hareket?.length && g.hareketAdet) {
    const yer = duzen(Math.min(4, g.hareket.length));
    for (let i = 0; i < yer.length; i++) try { canlilar.push(await canliKur(Buffer.from(g.hareket[i].r, 'base64'), g.hareket[i].n, yer[i][2])); } catch (e) { console.error('[set-video] hareketli', i, e); }
  }
  const hareketli = canlilar.length > 0;
  if (hareketli) {
    const yer = duzen(canlilar.length);
    const ad = [g.satir1, g.satir2].filter(Boolean).join(' ');
    const [ust, alt] = await Promise.all([yazi(ad, 150, PEMBE, SIYAH, -1), yazi(g.hareketAdet + ' OF THEM MOVE', 104, YESIL, SIYAH, 1)]);
    sahneler.push({
      sure: 2.9, zemin: beyaz, ciz: (t, h) => {
        canlilar.forEach((c, i) => {
          canliKoy(h, canliKare(c, (t * HIZ + i * 7 + 2) % KARE), c.S, Math.round(yer[i][0] - c.S / 2), Math.round(yer[i][1] - c.S / 2));
        });
        koy(h, ust, 0, -12);
        koy(h, alt, 0, B - alt.h + 14);
      },
    });
  }

  // --- 1) baslik
  if (!hareketli) {
    const [y1, y2, y3] = await Promise.all([yazi(g.satir1, 205, PEMBE), g.satir2 ? yazi(g.satir2, 205, YESIL, SIYAH, 1.2) : null, yazi(g.adet + ' ' + tur + ' DESIGNS', 92, SIYAH, '#ffffff', -1)]);
    const k = [await boyla(kes[0], 560, 600), await boyla(kes[1 % N], 420, 440), await boyla(kes[2 % N], 420, 440)];
    const u2 = 30 + y1.h - 34, u3 = u2 + (y2 ? y2.h - 34 : 0);
    sahneler.push({
      sure: 2.7, zemin: beyaz, ciz: (t, h) => {
        const cik = (p: Parca, x: number, b: number) => koy(h, p, x - p.w / 2, B - 8 - p.h + (1 - zip((t - b) / 0.55)) * (p.h + 40) + (t > b + 0.55 ? Math.sin((t - b) * 4) * 5 : 0));
        cik(k[1], 200, 0.35); cik(k[2], 880, 0.5); cik(k[0], 540, 0.12);
        const in_ = (p: Parca, y: number, b: number, yon: number) => koy(h, p, (1 - zip((t - b) / 0.45)) * 1100 * yon, y);
        in_(y1, 30, -1, -1); // ilk kare bos olmasin: Etsy onu kucuk resim yapabilir
        if (y2) in_(y2, u2, -1, 1);
        in_(y3, u3, 0.3, -1);
      },
    });
  }

  // --- yakin cekim: yuz ekrani doldurur, kamera yavasca yaklasir, iki kez goz kirpar
  if (hareketli && g.yakin) try {
    const EN = 1150, { H, pen } = await yakinKur(Buffer.from(g.yakin.r, 'base64'), g.yakin.n, EN);
    const y = await yazi('THEY REALLY MOVE', 118, PEMBE, SIYAH, -1);
    sahneler.push({
      sure: 2.35, zemin: beyaz, ciz: async (t, h) => {
        const tam = Buffer.alloc(EN * EN * 3, 255);
        canliKoy(tam, canliKare(H, (t * HIZ + 1) % KARE, pen), EN, 0, 0, EN);
        const k = kis(t / 2.35), c = Math.round(EN - (EN - 960) * k * k * (3 - 2 * k)), u = Math.round((EN - c) / 2);
        (await sharp(tam, { raw: { width: EN, height: EN, channels: 3 } }).extract({ left: u, top: u, width: c, height: c }).resize(B, B, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer()).copy(h);
        koy(h, y, 0, B - y.h + 12);
      },
    });
  } catch (e) { console.error('[set-video] yakin cekim', e); }

  // --- 2) butun resimler uc serit halinde akar
  {
    const HH = 282, G = 290, bas = 212;
    const renk = ['#ffe3f5', '#f1ffd2', '#e6f3ff'];
    const serit: { d: Buffer; w: number }[] = [];
    for (let s = 0; s < 3; s++) {
      let l = kes.map((_, i) => i).filter((i) => i % 3 === s);
      while (l.length < 5) l = [...l, ...kes.map((_, i) => i).filter((i) => !l.includes(i) || N < 5)].slice(0, Math.max(5, l.length + 1));
      const w = l.length * G;
      const parcalar = await Promise.all(l.map(async (i, q) => { const o = Math.min(262 / kes[i].w, 258 / kes[i].h), pw = Math.round(kes[i].w * o), ph = Math.round(kes[i].h * o); return { input: await sharp(kes[i].data).resize(pw, ph, { fit: 'fill' }).png({ compressionLevel: 1 }).toBuffer(), left: q * G + Math.round((G - pw) / 2), top: Math.round((HH - ph) / 2) }; }));
      serit.push({ w, d: await sharp({ create: { width: w, height: HH, channels: 3, background: renk[s] } }).composite(parcalar).removeAlpha().raw().toBuffer() });
    }
    const y = await yazi(g.adet + ' DESIGNS', 150, PEMBE), z = await yazi('IN ONE SET', 74, YESIL, SIYAH, 1);
    sahneler.push({
      ad: 'akis', sure: hareketli ? 2.5 : 3.5, zemin: beyaz, ciz: (t, h) => {
        serit.forEach((q, s) => {
          const kay = Math.floor((s % 2 ? 1 : -1) * (t * 230 + 60) + 40 * q.w) % q.w;
          for (let r = 0; r < HH; r++) {
            const hed = ((bas + s * (HH + 7) + r) * B) * 3;
            for (let x = 0; x < B;) { const k = (kay + x) % q.w, u = Math.min(B - x, q.w - k); q.d.copy(h, hed + x * 3, (r * q.w + k) * 3, (r * q.w + k + u) * 3); x += u; }
          }
        });
        koy(h, y, 0, -14); koy(h, z, 0, 122);
      },
    });
  }

  // --- 3) saydam zemin (yalniz gercekten PNG varsa)
  if ((g.png && temiz[kahraman]) || hareketli) {
    const k = await boyla(kes[kahraman], 760, 700);
    // Hareketli sette bu sahnedeki karakter de oynar; yakin cekimdekinden baska biri secilir
    const ornek = (g.hareket || []).filter((x) => JSON.stringify(x.n) !== JSON.stringify(g.yakin?.n));
    const s3 = hareketli ? ornek.find((x) => x.n.kuyruk) || ornek[0] || g.hareket![0] : null;
    const oynar = s3 ? await canliKur(Buffer.from(s3.r, 'base64'), s3.n, 780) : null;
    let dama = '';
    for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) if ((i + j) % 2) dama += '<rect x="' + i * 45 + '" y="' + j * 45 + '" width="45" height="45" fill="#dcdcdc"/>';
    let cicek = '<rect width="1080" height="1080" fill="#ffd34d"/>';
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) cicek += '<circle cx="' + (i * 180 + (j % 2) * 90) + '" cy="' + j * 180 + '" r="34" fill="#fff"/>';
    const z = [beyaz, await ham(svg(dama)), await ham(svg('<rect width="1080" height="1080" fill="#8fd3ff"/>')), await ham(svg('<rect width="1080" height="1080" fill="#ff8fd0"/>')), await ham(svg(cicek))];
    const y = await yazi('TRANSPARENT', 175, PEMBE), y2 = await yazi(!oynar ? 'PNG FOR ANY COLOR' : g.png ? 'PNG + ANIMATED GIF' : 'ANIMATED GIF', 92, YESIL, SIYAH, 1);
    const an = [0, 0.4, 1.15, 1.65, 2.15];
    sahneler.push({
      ad: 'saydam', sure: hareketli ? 2.6 : 2.75, zemin: beyaz, ciz: (t, h) => {
        // Yeni zemin soldan saga acilir
        let i = 0;
        an.forEach((a, q) => { if (t >= a) i = q; });
        const s = i ? Math.round(yum((t - an[i]) / 0.3) * B) : B;
        for (let r = 0; r < B; r++) {
          const o = r * B * 3;
          z[i].copy(h, o, o, o + s * 3);
          if (s < B) z[i - 1].copy(h, o + s * 3, o + s * 3, o + B * 3);
        }
        if (oynar) canliKoy(h, canliKare(oynar, (t * HIZ + 4) % KARE), oynar.S, 540 - oynar.S / 2, 1078 - oynar.S);
        else koy(h, k, 540 - k.w / 2, 1052 - k.h + Math.sin(t * 4) * 6);
        koy(h, y, 0, 6); koy(h, y2, 0, 196);
      },
    });
  }

  // --- 4) baski kalitesi: asil dosyaya yakinlasma
  if (g.detay && g.px >= 2400) {
    const { data, info } = await sharp(Buffer.from(g.detay, 'base64')).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
    const W = info.width, H = info.height, PW = 940, PH = 770;
    // En ayrintili bolge: kucuk halde kenar gucu, ortaya ve yukariya agirlik (yuz genelde orada)
    const q = 40, kck = await sharp(data, { raw: { width: W, height: H, channels: 3 } }).resize(q * 4, q * 4, { fit: 'fill' }).greyscale().raw().toBuffer();
    let en = -1, ox = 0.5, oy = 0.4;
    for (let a = 8; a <= q - 8; a += 2) for (let b = 7; b <= q - 12; b += 2) {
      let e = 0;
      for (let i = -20; i < 20; i += 2) for (let j = -20; j < 20; j += 2) { const p = (b * 4 + j) * q * 4 + a * 4 + i; e += Math.abs(kck[p] - kck[p + 2]) + Math.abs(kck[p] - kck[p + q * 8]); }
      e *= 1 - 0.7 * Math.abs(a / q - 0.5) - 0.8 * Math.abs(b / q - 0.38);
      if (e > en) { en = e; ox = a / q; oy = b / q; }
    }
    const inc = Math.floor(g.px / 300);
    const y = await yazi('HIGH PRINT QUALITY', 150, YESIL), y2 = await yazi(g.px + ' PIXELS', 84, SIYAH, '#ffffff', 1, 340), y3 = await yazi('PRINTS UP TO ' + inc + ' INCHES', 78, PEMBE, SIYAH, -1, 490);
    const zemin = await ham(svg('<rect width="1080" height="1080" fill="#fff"/><rect x="62" y="200" width="956" height="786" rx="26" fill="' + SIYAH + '"/>'));
    sahneler.push({
      sure: hareketli ? 2.3 : 2.8, zemin, ciz: async (t, h) => {
        const k = kis((t - 0.45) / 1.5), e = k * k * (3 - 2 * k);
        const tam = Math.min(W, (H * PW) / PH), son = Math.min(tam, 900);
        const cw = Math.round(tam * Math.pow(son / tam, e)), ch = Math.round((cw * PH) / PW);
        const x = Math.round(kis((W - cw) / 2 * (1 - e) + (ox * W - cw / 2) * e, 0, W - cw)), yy = Math.round(kis((H - ch) / 2 * (1 - e) + (oy * H - ch / 2) * e, 0, H - ch));
        const p = await sharp(data, { raw: { width: W, height: H, channels: 3 } }).extract({ left: x, top: yy, width: cw, height: ch }).resize(PW, PH, { fit: 'fill' }).raw().toBuffer();
        for (let r = 0; r < PH; r++) p.copy(h, ((208 + r) * B + 70) * 3, r * PW * 3, (r + 1) * PW * 3);
        koy(h, y, 0, 8);
        koy(h, y2, -252, 930 + (1 - zip((t - 0.9) / 0.4)) * 260); koy(h, y3, 185, 930 + (1 - zip((t - 1.05) / 0.4)) * 260);
      },
    });
  }

  // --- 5) 100+ bonus hediye
  if (g.hediye !== false) {
    const kutuG = await parca(svg('<rect x="20" y="60" width="380" height="270" rx="14" fill="' + PEMBE + '" stroke="' + SIYAH + '" stroke-width="9"/><rect x="178" y="60" width="64" height="270" fill="' + YESIL + '" stroke="' + SIYAH + '" stroke-width="7"/><rect x="24" y="64" width="372" height="26" fill="#000" opacity=".12"/>', 420, 340));
    const kapakG = (a: number) => parca(svg('<g transform="rotate(' + a + ' 240 190)"><path d="M240 100C190 10 90 20 110 80c10 30 80 34 130 24M240 100c50-90 150-80 130-20-10 30-80 34-130 24" fill="' + YESIL + '" stroke="' + SIYAH + '" stroke-width="9" stroke-linejoin="round"/><circle cx="240" cy="98" r="22" fill="' + YESIL + '" stroke="' + SIYAH + '" stroke-width="9"/><rect x="28" y="112" width="424" height="78" rx="12" fill="' + PEMBE + '" stroke="' + SIYAH + '" stroke-width="9"/><rect x="206" y="112" width="68" height="78" fill="' + YESIL + '" stroke="' + SIYAH + '" stroke-width="7"/></g>', 480, 300));
    const [k0, k1] = [await kapakG(0), await kapakG(-16)];
    const sek = [
      '<path d="M40 70C8 44 6 14 26 10c8-1 12 6 14 11 2-5 6-12 14-11 20 4 18 34-14 60z" fill="#ff4d6d"/>',
      '<path d="M40 6l9 22 24 2-18 16 6 24-21-13-21 13 6-24L7 30l24-2z" fill="#ffc933"/>',
      '<g fill="#8fd3ff"><circle cx="40" cy="18" r="13"/><circle cx="60" cy="33" r="13"/><circle cx="52" cy="56" r="13"/><circle cx="28" cy="56" r="13"/><circle cx="20" cy="33" r="13"/></g><circle cx="40" cy="40" r="10" fill="#ffd34d"/>',
      '<circle cx="40" cy="40" r="17" fill="' + YESIL + '"/>', '<circle cx="40" cy="40" r="14" fill="' + PEMBE + '"/>',
    ];
    const kon = await Promise.all(Array.from({ length: 34 }, async (_, i) => ({ p: await parca(svg('<g transform="rotate(' + (i * 47) % 60 + ' 40 40)">' + sek[i % 5] + '</g>', 80, 80)), a: -Math.PI / 2 + (((i * 0.618) % 1) - 0.5) * 2.5, v: 720 + ((i * 0.377) % 1) * 560, b: 0.5 + ((i * 0.271) % 1) * 0.35 })));
    const y0 = await yazi('100+', 235, YESIL, SIYAH, -4), y1 = await yazi('BONUS DESIGNS', 158, PEMBE, SIYAH, 1), y2 = await yazi('FREE GIFT WITH EVERY SET', 80, SIYAH, '#ffffff', -1), y3 = await yazi('INSTANT DOWNLOAD', 84, YESIL, SIYAH, -1);
    const sol = await boyla(kes[3 % N], 330, 420), sag = await boyla(kes[(N > 4 ? 4 : 1) % N], 330, 420);
    sahneler.push({
      sure: hareketli ? 2.25 : 3.2, zemin: beyaz, ciz: (t, h) => {
        const tit = t < 0.5 ? Math.sin(t * 60) * 7 * kis(t / 0.3) : 0;
        koy(h, sol, 8 - (1 - zip((t - 0.7) / 0.5)) * 400, 985 - sol.h); koy(h, sag, 1072 - sag.w + (1 - zip((t - 0.8) / 0.5)) * 400, 985 - sag.h);
        for (const c of kon) {
          const s = t - c.b;
          if (s <= 0) continue;
          const y = 690 + Math.sin(c.a) * c.v * s + 620 * s * s;
          if (y < B) koy(h, c.p, 500 + Math.cos(c.a) * c.v * s * 0.8, y, kis((2.1 - s) / 0.5));
        }
        const ac = zip((t - 0.5) / 0.4);
        koy(h, kutuG, 330 + tit, 640);
        if (t < 0.5) koy(h, k0, 300 + tit, 520); else koy(h, k1, 300 - 40 * ac, 520 - 65 * ac);
        koy(h, y0, 0, 2 - (1 - zip((t - 0.55) / 0.4)) * 330); koy(h, y1, 0, 232 - (1 - zip((t - 0.65) / 0.4)) * 560); koy(h, y2, 0, 392 - (1 - zip((t - 0.75) / 0.4)) * 700);
        koy(h, y3, 0, 962 + (1 - zip((t - 1.1) / 0.4)) * 240);
      },
    });
  }

  // Hareketli sette renkli zemin sahnesi (oynayan karakter) ucuncu siraya, akan resimlerden once
  if (hareketli) { const a = sahneler.findIndex((s) => s.ad === 'akis'), z = sahneler.findIndex((s) => s.ad === 'saydam'); if (a >= 0 && z > a) sahneler.splice(a, 0, ...sahneler.splice(z, 1)); }

  // --- gecis: pembe-yesil bant ekrani siler
  const baslar: number[] = [];
  let top = 0;
  for (const s of sahneler) { baslar.push(top); top += s.sure; }
  const kare = async (i: number, t: number) => { const h = Buffer.from(sahneler[i].zemin); await sahneler[i].ciz(t, h); return h; };
  const P = [parseInt(PEMBE.slice(1, 3), 16), parseInt(PEMBE.slice(3, 5), 16), parseInt(PEMBE.slice(5), 16)], Y = [parseInt(YESIL.slice(1, 3), 16), parseInt(YESIL.slice(3, 5), 16), parseInt(YESIL.slice(5), 16)];
  const GEC = 0.36;
  const kareCiz = async (t: number): Promise<Ham> => {
    let i = 0;
    baslar.forEach((b, k) => { if (t >= b) i = k; });
    const ic = t - baslar[i];
    const h = await kare(i, ic);
    if (!i || ic >= GEC) return h;
    const o = await kare(i - 1, sahneler[i - 1].sure + ic);
    const x0 = (ic / GEC) * (B + 420) - 120;
    for (let r = 0; r < B; r++) {
      const kes_ = Math.round(x0 - r * 0.12), sat = r * B * 3;
      const e = kis(kes_, 0, B);
      if (e < B) o.copy(h, sat + e * 3, sat + e * 3, sat + B * 3);
      for (let x = Math.max(0, kes_ - 110); x < Math.min(B, kes_); x++) { const c = x > kes_ - 55 ? P : Y, k = sat + x * 3; h[k] = c[0]; h[k + 1] = c[1]; h[k + 2] = c[2]; }
    }
    return h;
  };
  return kodla(kareCiz, Math.min(14.9, Math.floor(top * FPS) / FPS));
}
