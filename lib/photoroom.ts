import sharp from 'sharp';
import { harcamaYaz, PNG_SANIYE } from './harcama';

const FAPIHUB_API = 'https://fapihub.com/v2/rembg/';
const FAPIHUB_MODEL = process.env.FAPIHUB_MODEL || 'falcon';

// FAPIhub girdi limiti 10 MB - guvenlik payi birakiyoruz
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

// Cikti boyutu: JPG'lerle tutarli olsun diye 4032
const OUTPUT_SIZE = 4032;

// JPG'lerle ayni DPI etiketi
const DPI = 300;

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * FAPIhub'a gonderilecek gorseli hazirlar.
 * ONEMLI: FAPIhub ne boyut alirsa o boyutta PNG dondurur.
 * Bu yuzden mumkun oldugunca BUYUK gonderiyoruz - 10 MB limitine kadar.
 * Girdide seffaflik yok (beyaz zemin), o yuzden JPEG kullaniyoruz.
 */
async function buildUploadBuffer(input: Buffer): Promise<{ buf: Buffer; note: string }> {
  // Buyukten kucuge dene, ilk sigani kullan
  const attempts = [
    { size: 3600, quality: 88 },
    { size: 3200, quality: 86 },
    { size: 2800, quality: 85 },
    { size: 2400, quality: 85 },
    { size: 2048, quality: 82 },
  ];

  for (const a of attempts) {
    const buf = await sharp(input)
      .resize(a.size, a.size, {
        fit: 'inside',
        withoutEnlargement: true,
        kernel: sharp.kernel.lanczos3,
      })
      .flatten({ background: { r: 255, g: 255, b: 255 } })
      .jpeg({ quality: a.quality, mozjpeg: true })
      .toBuffer();

    if (buf.length <= MAX_UPLOAD_BYTES) {
      return { buf, note: a.size + 'px/q' + a.quality + '/' + Math.round(buf.length / 1024) + 'KB' };
    }
  }

  // Son care
  const buf = await sharp(input)
    .resize(1600, 1600, { fit: 'inside' })
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();
  return { buf, note: '1600px/q78/fallback' };
}

async function fapihubIle(upload: Buffer, note: string): Promise<Buffer> {
  const apiKey = process.env.FAPIHUB_API_KEY;
  if (!apiKey) throw new Error('FAPIhub anahtari yok');

  const form = new FormData();
  form.append('image', new Blob([new Uint8Array(upload)], { type: 'image/jpeg' }), 'input.jpg');
  form.append('model', FAPIHUB_MODEL);

  const res = await fetch(FAPIHUB_API, { method: 'POST', headers: { ApiKey: apiKey }, body: form });
  const out = Buffer.from(await res.arrayBuffer());
  if (!res.ok) {
    const metin = out.toString('utf8');
    // Abonelik/yetki sorunu her resimde ayni: 10 dakika hic sorma, dogrudan yedege gec
    if ([401, 402, 403].includes(res.status)) fapihubKapali = Date.now() + 10 * 60000;
    if (metin.includes('no_subscription')) throw new Error('FAPIhub aboneligi bitmis');
    throw new Error('FAPIhub ' + res.status + ' [' + note + ']: ' + metin.slice(0, 150));
  }
  return out;
}
let fapihubKapali = 0;

/** Yedek yol: fal.ai BiRefNet. Kullandigin kadar odenir, abonelik istemez. */
async function falIle(upload: Buffer): Promise<Buffer> {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error('FAL_KEY yok');
  const t = Date.now();
  const res = await fetch('https://fal.run/fal-ai/birefnet/v2', {
    method: 'POST',
    headers: { Authorization: 'Key ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image_url: 'data:image/jpeg;base64,' + upload.toString('base64'),
      model: 'General Use (Heavy)',
      operating_resolution: '1024x1024',
      refine_foreground: true,
      output_format: 'png',
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(70000),
  });
  const metin = await res.text();
  if (!res.ok) {
    if (/balance|locked/i.test(metin)) throw new Error('fal.ai bakiyen bitmis, yukleme yap');
    throw new Error('fal.ai PNG ' + res.status + ': ' + metin.slice(0, 150));
  }
  await harcamaYaz('fal', 'PNG yapma', ((Date.now() - t) / 1000) * PNG_SANIYE);
  let url = '';
  try { url = JSON.parse(metin).image.url; } catch (e) {}
  const h = url ? new URL(url) : null;
  if (!h || h.protocol !== 'https:' || !/(^|\.)fal\.(media|ai|run)$/.test(h.hostname)) throw new Error('fal.ai PNG adresi gelmedi');
  const png = await fetch(url, { cache: 'no-store' });
  if (!png.ok) throw new Error('fal.ai PNG indirilemedi: ' + png.status);
  return Buffer.from(await png.arrayBuffer());
}

function pngMi(b: Buffer): Buffer {
  if (b.length < 8 || !b.subarray(0, 8).equals(PNG_MAGIC)) throw new Error('gecerli PNG gelmedi: ' + b.toString('utf8', 0, 80));
  return b;
}

/**
 * Arka plani kaldirir, 4032x4032 / 300 DPI seffaf PNG doner.
 * Once FAPIhub, o calismazsa fal.ai.
 */
export async function removeBackground(inputBuffer: Buffer): Promise<Buffer> {
  const t0 = Date.now();
  const { buf: upload, note } = await buildUploadBuffer(inputBuffer);

  let out: Buffer | null = null;
  let ilkHata = 'FAPIhub kapali';
  if (Date.now() > fapihubKapali) {
    try {
      out = pngMi(await fapihubIle(upload, note));
    } catch (e: any) {
      ilkHata = String(e.message || e);
    }
  }
  if (!out) {
    try {
      out = pngMi(await falIle(upload));
    } catch (e: any) {
      throw new Error('PNG yapilamadi: ' + String(e.message || e) + ' (' + ilkHata + ')');
    }
  }

  // Tamamen seffaf mi? (model konuyu bulamamis olabilir)
  const stats = await sharp(out).stats();
  const alphaChannel = stats.channels[stats.channels.length - 1];
  if (alphaChannel && alphaChannel.max === 0) {
    throw new Error('PNG tamamen seffaf cikti (model konuyu bulamadi)');
  }

  // Servisin gercekte ne dondurdugunu logla - gonderdigimiz boyutla ayni mi?
  const meta = await sharp(out).metadata();
  const gelenBoyut = (meta.width || 0) + 'x' + (meta.height || 0);

  // Cikti: 4032'ye tamamla + 300 DPI etiketi
  const finalPng = await sharp(out)
    .resize(OUTPUT_SIZE, OUTPUT_SIZE, {
      fit: 'inside',
      withoutEnlargement: false,
      kernel: sharp.kernel.lanczos3,
    })
    .withMetadata({ density: DPI })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const secs = Math.round((Date.now() - t0) / 100) / 10;
  console.log(
    '[png]' +
    ' gonderim=' + note +
    ' -> donen=' + gelenBoyut +
    ' -> kaydedilen=' + OUTPUT_SIZE + 'px/' + DPI + 'dpi/' + Math.round(finalPng.length / 1024) + 'KB' +
    ' sure=' + secs + 's'
  );

  return finalPng;
}
