import sharp from 'sharp';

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

/**
 * Arka plani kaldirir, 4032x4032 / 300 DPI seffaf PNG doner.
 */
export async function removeBackground(inputBuffer: Buffer): Promise<Buffer> {
  const t0 = Date.now();

  const apiKey = process.env.FAPIHUB_API_KEY;
  if (!apiKey) throw new Error('FAPIHUB_API_KEY tanimli degil');

  const { buf: upload, note } = await buildUploadBuffer(inputBuffer);

  const form = new FormData();
  form.append('image', new Blob([new Uint8Array(upload)], { type: 'image/jpeg' }), 'input.jpg');
  form.append('model', FAPIHUB_MODEL);

  const res = await fetch(FAPIHUB_API, {
    method: 'POST',
    headers: { ApiKey: apiKey },
    body: form,
  });

  const contentType = res.headers.get('content-type') || '';
  const arrayBuf = await res.arrayBuffer();
  const out = Buffer.from(arrayBuf);

  if (!res.ok) {
    throw new Error(
      'FAPIhub ' + res.status + ' [gonderilen ' + note + ']: ' + out.toString('utf8').slice(0, 250)
    );
  }

  if (contentType.includes('json') || (out.length > 0 && out[0] === 0x7b)) {
    throw new Error('FAPIhub binary yerine JSON dondu: ' + out.toString('utf8').slice(0, 250));
  }

  if (out.length < 8 || !out.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error(
      'FAPIhub gecerli PNG dondurmedi. ct=' + contentType +
      ' boyut=' + out.length +
      ' ilk16=' + out.subarray(0, 16).toString('hex')
    );
  }

  // Tamamen seffaf mi? (model konuyu bulamamis olabilir)
  const stats = await sharp(out).stats();
  const alphaChannel = stats.channels[stats.channels.length - 1];
  if (alphaChannel && alphaChannel.max === 0) {
    throw new Error('FAPIhub tamamen seffaf gorsel dondu (model konuyu bulamadi)');
  }

  // FAPIhub'in gercekte ne dondurdugunu logla - gonderdigimiz boyutla ayni mi?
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
    '[fapihub] model=' + FAPIHUB_MODEL +
    ' gonderim=' + note +
    ' -> FAPIhub dondu=' + gelenBoyut +
    ' -> kaydedilen=' + OUTPUT_SIZE + 'px/' + DPI + 'dpi/' + Math.round(finalPng.length / 1024) + 'KB' +
    ' sure=' + secs + 's'
  );

  return finalPng;
}
