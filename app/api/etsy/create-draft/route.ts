import { TAKIM_FIYAT } from '@/lib/takim-liste';
import { KIT_FIYAT } from '@/lib/efemera-liste';
import { setVideoHazirla, setVideoIste } from '@/lib/set-video';
import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { supabaseAdmin } from '@/lib/supabase';
import { readDriveFolder, downloadDriveFile, extractFolderId } from '@/lib/drive-reader';
import {
  renameDriveFolder,
  getDriveFolderName,
  serviceCreateOrGetSubfolder,
  serviceMoveFile,
} from '@/lib/drive-writer';
import {
  oauthCreateOrGetSubfolder,
  oauthUploadFileToDrive,
} from '@/lib/drive-oauth-writer';
import { generateEtsySeo } from '@/lib/ai-seo';
import { claudeMetin } from '@/lib/claude-json';
import { removeBackground } from '@/lib/photoroom';
import { upscaleToJpeg, buildBaseNameFromTitle } from '@/lib/image-upscaler';
import { rewritePdfDownloadLink } from '@/lib/pdf-rewrite';
import { kapakYap } from '@/lib/kapak';
import { kapakIcinSec } from '@/lib/kapak-sec';
import { ayarOku, taslakKilitle, taslakSonuc, setHazirla, setDosyalari } from '@/lib/uret';
import { hareketYazi } from '@/lib/hareket';
import { BONUS_IMAGE_URL, buildAltText } from '@/lib/taslak-tamamla';
import { siraBaslat } from '@/lib/uret-sira';
import { waitUntil } from '@vercel/functions';
import {
  createDraftListing,
  uploadListingImage,
  uploadListingFile,
  uploadListingVideo,
  findTaxonomyIdForMode,
  kategoriBul,
  updateListingProperty,
} from '@/lib/etsy-listing';
import { taslakBolumu } from '@/lib/bolum';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;


const PROP_CRAFT = 47626759760;
const PROP_OCCASION = 46803063641;
const PROP_HOLIDAY = 46803063659;
const PROP_SUBJECT = 400394338806;

const CRAFT_VALUES = [538, 541, 562, 584];
const CRAFT_NAMES = ['Card making & stationery', 'Collage', "Kids' crafts", 'Scrapbooking'];

// Es zamanlilik ayarlari
// PNG agirlikli olarak AG BEKLEME (FAPIhub), upscale ise CPU + BELLEK isi.
// Ikisi artik paralel kostugu icin upscale'i biraz kistik.
const CONC_DOWNLOAD = 8;
const CONC_PNG = 6;
const CONC_UPSCALE = 4;

const SUBJECT_MAP: Record<string, number> = {
  'abstract and geometric': 2817, animal: 2558, 'anime and cartoon': 2559,
  'architecture and cityscape': 3641, 'beach and tropical': 406, 'comics and manga': 2562,
  'fantasy and sci fi': 421, fashion: 3691, flowers: 2952, 'food and drink': 425,
  'geography and locale': 2957, 'horror and gothic': 2953, 'humorous saying': 2954,
  'inspirational saying': 2955, 'landscape and scenery': 3644, 'love and friendship': 439,
  military: 2549, music: 442, nautical: 443, 'patriotic and flags': 447,
  'people and portrait': 3694, 'pet portrait': 2340, 'phrase and saying': 2962,
  'plants and trees': 2530, religious: 456, 'science and tech': 458,
  'sports and fitness': 461, 'stars and celestial': 2532, steampunk: 2533,
  'travel and transportation': 470, 'western and cowboy': 474, zodiac: 2534,
};

const OCCASION_MAP: Record<string, number> = {
  birthday: 19, anniversary: 12, 'baby shower': 13, wedding: 32,
  graduation: 24, engagement: 22, 'bridal shower': 20,
};

const HOLIDAY_MAP: Record<string, number> = {
  christmas: 35, easter: 37, halloween: 39, thanksgiving: 46,
  'valentines day': 48, 'mothers day': 43, 'fathers day': 38,
  'new years': 44, 'st patricks day': 45,
};

const ADMIN_PASSWORD = 'Kuzey2391';

async function processBatch<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<{ results: (R | null)[]; errors: number }> {
  const results: (R | null)[] = new Array(items.length).fill(null);
  let errors = 0;
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const myIndex = nextIndex++;
      if (myIndex >= items.length) break;
      try {
        results[myIndex] = await fn(items[myIndex], myIndex);
      } catch (e) {
        errors++;
        results[myIndex] = null;
      }
    }
  }

  const workers: Promise<void>[] = [];
  for (let i = 0; i < Math.min(concurrency, items.length); i++) {
    workers.push(worker());
  }
  await Promise.all(workers);

  return { results, errors };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchBufferFromUrl(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('URL fetch failed: ' + res.status + ' ' + url.slice(0, 80));
  }
  const arrayBuf = await res.arrayBuffer();
  return Buffer.from(arrayBuf);
}

async function describeImageBuffer(buf: Buffer): Promise<string> {
  const small = await sharp(buf)
    .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();
  const b64 = small.toString('base64');

  const t = await claudeMetin({
    icerik: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
      { type: 'text', text: 'Describe this clipart design in one short phrase. Name the exact subject, the art style, and main colors. Max 15 words. Be specific about the subject.' },
    ],
    maxTokens: 200, efor: 'low', is: 'Resme bakma',
  });
  return t.trim().slice(0, 150);
}

async function uploadListingImageWithRetry(
  listingId: number | string,
  buf: Buffer,
  rank: number,
  alt: string,
  shopKey: string,
  maxAttempts: number = 3
): Promise<{ success: boolean; error: string }> {
  let lastError = '';
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await uploadListingImage(listingId as number, buf, rank, alt, shopKey);
      return { success: true, error: '' };
    } catch (e: any) {
      lastError = (e.message || 'bilinmeyen').slice(0, 150);
      if (attempt < maxAttempts) {
        await sleep(1000 * Math.pow(2, attempt - 1));
      }
    }
  }
  return { success: false, error: lastError };
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const adminKey = url.searchParams.get('key');
  const isOldKey = process.env.CRON_SECRET && adminKey === process.env.CRON_SECRET;
  const isNewPassword =
    adminKey === ADMIN_PASSWORD || (!!process.env.ADMIN_PASSWORD && adminKey === process.env.ADMIN_PASSWORD);
  if (!isOldKey && !isNewPassword) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let driveUrl = '';
  let generatePng = false;
  let upscaleImages = false;
  let shopKey: string = 'shop1';
  let productType: 'auto' | 'line_art' = 'auto';
  let categoryMode: 'clipart' | 'digital_prints' = 'clipart';
  let jobId = '';
  let neonKapak = false;
  let kapakSatir1 = '';
  let kapakSatir2 = '';
  let kapakFileId = '';
  let uretSetId = '';
  try {
    const bodyJson = await req.json();
    driveUrl = bodyJson.driveUrl || '';
    generatePng = bodyJson.generatePng === true;
    upscaleImages = bodyJson.upscaleImages === true;
    shopKey = bodyJson.shopKey === 'shop2' ? 'shop2' : 'shop1';
    productType = bodyJson.productType === 'line_art' ? 'line_art' : 'auto';
    categoryMode = bodyJson.categoryMode === 'digital_prints' ? 'digital_prints' : 'clipart';
    jobId = typeof bodyJson.jobId === 'string' ? bodyJson.jobId.slice(0, 60) : '';
    neonKapak = bodyJson.neonKapak === true;
    kapakSatir1 = String(bodyJson.kapakSatir1 || '').slice(0, 18);
    kapakSatir2 = String(bodyJson.kapakSatir2 || '').slice(0, 18);
    kapakFileId = /^[a-zA-Z0-9_-]+$/.test(String(bodyJson.kapakFileId || '')) ? String(bodyJson.kapakFileId) : '';
    uretSetId = /^uret_set_\d+$/.test(String(bodyJson.uretSetId || '')) ? String(bodyJson.uretSetId) : '';
  } catch (e) {
    return NextResponse.json({ error: 'driveUrl gerekli' }, { status: 400 });
  }
  if (!driveUrl) {
    return NextResponse.json({ error: 'driveUrl bos' }, { status: 400 });
  }

  // Otomatik setlerde ayni set icin iki taslak acilmasin
  if (uretSetId && !(await taslakKilitle(uretSetId))) {
    return NextResponse.json({ error: 'Bu set icin taslak zaten aciliyor ya da set hazir degil' }, { status: 409 });
  }

  const db = supabaseAdmin();
  const steps: string[] = [];
  const t0 = Date.now();
  const elapsed = () => Math.round((Date.now() - t0) / 1000) + 's';

  let lastFlush = 0;
  let flushEnabled = true;
  async function writeJob(patch: Record<string, any>) {
    if (!jobId) return;
    try {
      await db.from('etsy_jobs').upsert({
        id: jobId,
        steps: steps,
        updated_at: new Date().toISOString(),
        ...patch,
      });
    } catch (e) {}
  }
  function log(msg: string) {
    steps.push(msg);
    if (!flushEnabled) return;
    const now = Date.now();
    if (jobId && now - lastFlush > 1500) {
      lastFlush = now;
      void writeJob({ status: 'running' });
    }
  }

  await writeJob({ status: 'running', result: null, error: null });

  const heartbeat = setInterval(() => {
    if (flushEnabled) void writeJob({ status: 'running' });
  }, 20000);

  // Erken paralel isler
  const bonusPromise = fetchBufferFromUrl(BONUS_IMAGE_URL)
    .then((buf) => ({ ok: true as const, buf }))
    .catch((e: any) => ({ ok: false as const, err: (e.message || '').slice(0, 150) }));

  const taxonomyPromise = findTaxonomyIdForMode(categoryMode).catch(() => null);

  const pdfTemplatePromise = (async () => {
    try {
      const r = await db.from('etsy_settings').select('pdf_template_b64').eq('id', 1).single();
      return r.data;
    } catch (e) {
      return null;
    }
  })();

  try {
    const shopLabel = shopKey === 'shop2' ? 'SuzyCardPrints' : 'SuzyFlowArt';
    const productLabel = productType === 'line_art' ? 'Line Art' : 'Auto';
    const catLabel = categoryMode === 'digital_prints' ? 'Digital Prints' : 'Clip Art';
    log('[' + elapsed() + '] Shop: ' + shopLabel + ' | Tip: ' + productLabel + ' | Kategori: ' + catLabel);

    // Otomatik set: once numarali klasor, buyutme ve PNG (her resim ayri cagrida)
    let uretSet: Awaited<ReturnType<typeof setDosyalari>> | null = null;
    if (uretSetId) {
      const h = await setHazirla(uretSetId, 150000);
      if (h.kalan > 0) {
        if (h.hareket) throw new Error((h.hata || 'Hareketliler hazırlanıyor') + '. Biraz sonra tekrar bas, kaldigi yerden surer.');
        throw new Error(
          'Resimlerin ' + (h.toplam - h.kalan) + '/' + h.toplam + ' tanesi buyutuldu. Kalanlar icin tekrar bas, biten yeniden yapilmaz.' +
          (h.hata ? ' (' + h.hata + ')' : '')
        );
      }
      uretSet = await setDosyalari(uretSetId);
      driveUrl = 'https://drive.google.com/drive/folders/' + uretSet.klasorId;
      generatePng = false;
      upscaleImages = false;
      log('[' + elapsed() + '] Set hazir, klasor ' + uretSet.numara);
    }

    log('[' + elapsed() + '] Drive klasoru okunuyor');
    const folder = uretSet
      ? {
          folderId: uretSet.klasorId, files: uretSet.resimler, images: uretSet.resimler, hasPdf: false,
          hasPng: false, hasJpg: true, hasPngSubfolder: uretSet.png, imageCount: uretSet.resimler.length,
        }
      : await readDriveFolder(driveUrl);
    const dosyaIndir = (id: string) => downloadDriveFile(id, !!uretSet);
    if (folder.imageCount === 0) {
      clearInterval(heartbeat);
      flushEnabled = false;
      await writeJob({ status: 'error', error: 'Klasorde resim bulunamadi. Herkese acik mi?' });
      if (uretSetId) await taslakSonuc(uretSetId, null, '', 'Klasorde resim bulunamadi');
      return NextResponse.json(
        { error: 'Klasorde resim bulunamadi. Herkese acik mi?', steps },
        { status: 400 }
      );
    }
    log('[' + elapsed() + '] ' + folder.imageCount + ' resim, PNG: ' + folder.hasPng + ', JPG: ' + folder.hasJpg + ', PDF: ' + folder.hasPdf + ', PNG subfolder: ' + folder.hasPngSubfolder);

    // Sure tahmini uyarisi - limite yaklasiyorsa kullanici bilsin
    if ((generatePng || upscaleImages) && folder.imageCount > 34) {
      log('UYARI: ' + folder.imageCount + ' resim cok fazla. 34 ustu sure limitini asabilir, klasoru bolmeyi dusun.');
    }

    const top10 = folder.images.slice(0, 10);

    // Kitin ilan yazisi koddan gelir, resme bakmaya para harcanmaz
    const analyzeBatch = await processBatch(
      uretSet?.efemera ? [] : top10.slice(0, 2),
      2,
      async (img) => dosyaIndir(img.id)
    );
    const analyzeBuffers: Buffer[] = analyzeBatch.results.filter((b): b is Buffer => b !== null);
    log('[' + elapsed() + '] Analiz icin ' + analyzeBuffers.length + ' resim indirildi');

    let analizHatasi = analyzeBuffers.length === 0 ? 'resimler Drive\'dan indirilemedi' : '';
    const descBatch = await processBatch(
      analyzeBuffers,
      2,
      async (buf) => {
        try {
          return await describeImageBuffer(buf);
        } catch (e: any) {
          analizHatasi = String(e.message || e).slice(0, 220);
          throw e;
        }
      }
    );
    const descs: string[] = descBatch.results.filter((d): d is string => d !== null && d.length > 3);

    // Otomatik sette konu zaten belli: gorsel analiz takilirsa konu tarifiyle devam
    if (descs.length === 0 && uretSet) {
      log('Gorsel analiz olmadi (' + analizHatasi + '), konu tarifi kullaniliyor');
      descs.push(uretSet.tarif);
    }

    if (descs.length === 0) {
      clearInterval(heartbeat);
      flushEnabled = false;
      await writeJob({ status: 'error', error: 'Resimler analiz edilemedi: ' + analizHatasi });
      if (uretSetId) await taslakSonuc(uretSetId, null, '', 'Resimler analiz edilemedi: ' + analizHatasi);
      return NextResponse.json(
        { error: 'Resimler analiz edilemedi: ' + analizHatasi, steps },
        { status: 400 }
      );
    }
    log('[' + elapsed() + '] Gorseller analiz edildi: ' + descs[0].slice(0, 60));

    let folderNumber = '';
    let currentFolderName = '';
    try {
      const folderIdForName = folder.folderId;
      if (uretSet) {
        folderNumber = uretSet.numara;
        log('[' + elapsed() + '] Klasor numarasi: ' + folderNumber);
      } else if (folderIdForName) {
        currentFolderName = await getDriveFolderName(folderIdForName);
        const numMatch = currentFolderName.match(/^(\d+)/);
        if (numMatch) {
          folderNumber = numMatch[1];
          log('[' + elapsed() + '] Klasor numarasi: ' + folderNumber);
        }
      }
    } catch (e: any) {
      log('Klasor adi okunamadi: ' + (e.message || 'bilinmeyen'));
    }

    const needsAllImages = generatePng || upscaleImages;
    // Otomatik sette resimler sonraki adimda yuklenir, burada yalniz bakilan ikisi yeter
    const imagesToDownload = needsAllImages ? folder.images : uretSet ? (uretSet.efemera ? [] : top10.slice(0, 2)) : top10;

    const allImageBuffers: Buffer[] = new Array(imagesToDownload.length).fill(null);

    for (let i = 0; i < analyzeBuffers.length && i < allImageBuffers.length; i++) {
      allImageBuffers[i] = analyzeBuffers[i];
    }

    const remainingIndices: number[] = [];
    for (let i = analyzeBuffers.length; i < imagesToDownload.length; i++) {
      remainingIndices.push(i);
    }

    if (remainingIndices.length > 0) {
      log('[' + elapsed() + '] ' + remainingIndices.length + ' resim paralel indiriliyor');
      const downloadBatch = await processBatch(
        remainingIndices,
        CONC_DOWNLOAD,
        async (idx) => {
          const buf = await dosyaIndir(imagesToDownload[idx].id);
          allImageBuffers[idx] = buf;
          return true;
        }
      );
      const dlCount = downloadBatch.results.filter((r) => r === true).length;
      log('[' + elapsed() + '] ' + dlCount + ' resim indirildi, ' + downloadBatch.errors + ' hata');
    }

    const downloadedCount = allImageBuffers.filter((b) => b !== null).length;
    log('[' + elapsed() + '] Toplam ' + downloadedCount + ' resim hazir');

    const validBuffers: { buf: Buffer; idx: number }[] = [];
    for (let i = 0; i < allImageBuffers.length; i++) {
      if (allImageBuffers[i]) validBuffers.push({ buf: allImageBuffers[i], idx: i });
    }

    // ===== PNG: hemen basla, SEO ve upscale ile paralel kosacak =====
    const optimisticPngSubfolder = folder.hasPngSubfolder || generatePng;

    const pngPromise = (async (): Promise<boolean> => {
      if (!generatePng) return false;
      log('[' + elapsed() + '] PNG uretimi baslatildi');
      try {
        const parentFolderId = folder.folderId;
        if (!parentFolderId) throw new Error('Folder ID yok');

        const pngFolderId = await oauthCreateOrGetSubfolder(parentFolderId, 'Png');

        const pngBatch = await processBatch(
          validBuffers,
          CONC_PNG,
          async (item) => {
            const pngBuf = await removeBackground(item.buf);
            const pngBaseName = buildBaseNameFromTitle('placeholder');
            const pngName = pngBaseName + (item.idx + 1) + '.png';
            await oauthUploadFileToDrive(pngFolderId, pngName, pngBuf, 'image/png');
            return true;
          }
        );
        const pngOk = pngBatch.results.filter((r) => r === true).length;
        log('[' + elapsed() + '] PNG sonuc: ' + pngOk + ' basarili, ' + pngBatch.errors + ' hatali');
        return pngOk > 0;
      } catch (pngErr: any) {
        log('PNG uretim HATASI: ' + (pngErr.message || 'bilinmeyen'));
        return false;
      }
    })();

    // ===== SEO: PNG ile paralel. Upscale dosya adi icin bunu bekliyor. =====
    const seo = await generateEtsySeo({
      imageDescriptions: descs,
      fileCount: folder.imageCount,
      hasPdf: folder.hasPdf,
      hasPng: folder.hasPng,
      hasJpg: folder.hasJpg,
      hasPngSubfolder: optimisticPngSubfolder,
      folderNumber,
      productType,
      hareketAdet: uretSet?.hareketAdet || 0,
      kelime: uretSet?.kelime || '',
      cins: uretSet?.cins || '',
      takim: uretSet?.takim || '',
      ozel: uretSet?.ozel || '',
      efemera: uretSet?.efemera || '',
      parca: uretSet?.parca || 0,
      usta: uretSet ? (await ayarOku()).usta : false,
    });
    if (uretSet && uretSet.hareketAdet > 0) {
      // PNG ve JPG onde kalir: hareketli baslikta sonda, etiketlerde bir tane (aciklama basi ai-seo'da yazilir)
      Object.assign(seo, hareketYazi(seo, uretSet.hareketAdet, true));
      log('Hareketli: ' + uretSet.hareketAdet + ' adet, yaziya eklendi');
    }
    log('[' + elapsed() + '] SEO uretildi: ' + seo.title.slice(0, 55));

    // ===== UPSCALE: SEO gelir gelmez basla, PNG hala arka planda kosuyor =====
    const baseName = buildBaseNameFromTitle(seo.title);
    const upscaledBuffers: Buffer[] = new Array(allImageBuffers.length).fill(null);

    const upscalePromise = (async (): Promise<boolean> => {
      if (!upscaleImages) return false;
      log('[' + elapsed() + '] Upscale baslatildi (PNG ile PARALEL, 4032x4032, base: ' + baseName + ')');
      try {
        const parentFolderId = folder.folderId;
        if (!parentFolderId) throw new Error('Folder ID yok');

        const upscaleErrors: string[] = [];
        const upscaleBatch = await processBatch(
          validBuffers,
          CONC_UPSCALE,
          async (item) => {
            try {
              const bigBuf = await upscaleToJpeg(item.buf);
              upscaledBuffers[item.idx] = bigBuf;
              const newName = baseName + (item.idx + 1) + '.jpg';
              await oauthUploadFileToDrive(parentFolderId, newName, bigBuf, 'image/jpeg');
              return true;
            } catch (itemErr: any) {
              const msg = (itemErr.message || 'bilinmeyen').slice(0, 200);
              upscaleErrors.push('idx=' + item.idx + ' ' + msg);
              throw itemErr;
            }
          }
        );
        const upOk = upscaleBatch.results.filter((r) => r === true).length;
        log('[' + elapsed() + '] Upscale sonuc: ' + upOk + ' basarili, ' + upscaleBatch.errors + ' hatali');
        for (let ei = 0; ei < Math.min(3, upscaleErrors.length); ei++) {
          log('  - ' + upscaleErrors[ei]);
        }
        if (upscaleErrors.length > 3) {
          log('  - ... ve ' + (upscaleErrors.length - 3) + ' hata daha');
        }

        if (upOk !== validBuffers.length) {
          log('UYARI: Upscale tam basarili degil, eski dosyalar tasinmayacak');
          return false;
        }
        return true;
      } catch (upErr: any) {
        log('Upscale HATASI: ' + (upErr.message || 'bilinmeyen'));
        return false;
      }
    })();

    // Ikisini birlikte bekle - burasi asil hiz kazanci
    const [pngGenerated, upscaleOk] = await Promise.all([pngPromise, upscalePromise]);

    const finalHasPngSubfolder = folder.hasPngSubfolder || pngGenerated;

    if (generatePng && !pngGenerated) {
      log('UYARI: PNG uretilemedi ama SEO PNG icerebilir - listing metnini kontrol et');
    }

    // Eski dosyalari tasima: upscale tam basariliysa
    let upscaleApplied = false;
    if (upscaleImages && upscaleOk) {
      upscaleApplied = true;
      try {
        const parentFolderId = folder.folderId;
        if (parentFolderId) {
          const lowQualityFolderId = await serviceCreateOrGetSubfolder(parentFolderId, 'Low Quality');
          const moveBatch = await processBatch(
            folder.images,
            CONC_DOWNLOAD,
            async (img) => {
              await serviceMoveFile(img.id, parentFolderId, lowQualityFolderId);
              return true;
            }
          );
          const mvOk = moveBatch.results.filter((r) => r === true).length;
          log('[' + elapsed() + '] Eski dosyalar tasindi: ' + mvOk + ' basarili, ' + moveBatch.errors + ' hatali');
        }
      } catch (lqErr: any) {
        log('Low Quality klasor HATASI: ' + (lqErr.message || 'bilinmeyen'));
      }
    }

    // ===== NEON KAPAK (mockup) - hata olursa taslak yine de acilir =====
    let kapakBuf: Buffer | null = null;
    let videoSatir: string[] = [];
    if (kapakFileId && !uretSet) {
      try {
        kapakBuf = await dosyaIndir(kapakFileId);
        await sharp(kapakBuf).metadata();
        log('[' + elapsed() + '] Hazir kapak indirildi');
      } catch (e: any) {
        kapakBuf = null;
        log('Kapak indirme HATASI: ' + (e.message || 'bilinmeyen').slice(0, 150));
      }
    } else if (neonKapak) {
      try {
        const adaylar = validBuffers.slice(0, 36).map((v) => v.buf);
        const secim = await kapakIcinSec(adaylar, descs[0]);
        videoSatir = [secim.satir1, secim.satir2];
        kapakBuf = await kapakYap({
          resimler: secim.sira.map((i) => adaylar[i]),
          satir1: kapakSatir1 || secim.satir1,
          satir2: kapakSatir1 ? kapakSatir2 : secim.satir2,
          adet: folder.imageCount,
          format: finalHasPngSubfolder ? 'PNG' : 'JPG',
          marka: shopLabel,
        });
        log('[' + elapsed() + '] Neon kapak yapildi: ' + (kapakSatir1 || secim.satir1));
        try {
          const kk = await oauthCreateOrGetSubfolder(folder.folderId, 'Mockup');
          await oauthUploadFileToDrive(kk, 'cover.jpg', kapakBuf, 'image/jpeg');
          log('[' + elapsed() + '] Kapak Drive Mockup klasorune kondu');
        } catch (e: any) {
          log('Kapak Drive HATASI: ' + (e.message || 'bilinmeyen').slice(0, 150));
        }
      } catch (e: any) {
        kapakBuf = null;
        log('Neon kapak HATASI: ' + (e.message || 'bilinmeyen').slice(0, 150));
      }
    }

    // ===== VIDEO: bu ilanin kendi resimlerinden, ayri sunucu cagrisinda. Resimler Etsy'ye yuklenirken yapilir =====
    const kelime = String(seo.altBase || '').replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter((k) => k && !/^(watercolor|clipart|png|jpg|set|design|designs|digital)$/i.test(k));
    const vSatir1 = kapakSatir1 || (uretSet && uretSet.satir1) || videoSatir[0] || kelime[0] || 'CLIPART';
    const vSatir2 = kapakSatir1 ? kapakSatir2 : uretSet && uretSet.satir1 ? uretSet.satir2 : videoSatir[0] ? videoSatir[1] : kelime[1] || (kelime[0] ? '' : 'SET');
    // Fonksiyon siniri 300 sn: videoya kalan sureden pay ayrilir
    const videoSuresi = () => Math.min(120000, 285000 - (Date.now() - t0));
    const videoPromise: Promise<{ ok: boolean; buf?: Buffer; err?: string }> = (async () => {
      if (uretSet) throw new Error('sonraki adimda');
      if (videoSuresi() < 45000) throw new Error('sure kalmadi');
      const girdi = await setVideoHazirla(
        folder.images.length,
        async (i) => (upscaleApplied && upscaledBuffers[i]) || allImageBuffers[i] || (await dosyaIndir(folder.images[i].id)),
        {
          satir1: vSatir1, satir2: vSatir2, adet: folder.imageCount, png: finalHasPngSubfolder,
        }
      );
      return { ok: true, buf: await setVideoIste(girdi, videoSuresi()) };
    })().catch((e: any) => ({ ok: false, err: String(e.message || e).slice(0, 200) }));

    const kitMi = !!uretSet?.efemera;
    const taxonomyId = (kitMi && (await kategoriBul([['Scrapbooking Ephemera'], ['Ephemera']]).catch(() => null))?.id) || (await taxonomyPromise);
    if (!taxonomyId) {
      throw new Error('Taxonomy alinamadi (' + catLabel + ')');
    }
    log('[' + elapsed() + '] Kategori: ' + catLabel + ' (taxonomy ' + taxonomyId + ')');

    const isLineArt = productType === 'line_art';
    const listingId = await createDraftListing({
      title: seo.title,
      description: seo.description,
      tags: seo.tags,
      taxonomyId,
      ...(uretSet?.takim ? { price: TAKIM_FIYAT } : kitMi ? { price: KIT_FIYAT } : {}),
      ...(shopKey === 'shop1' ? { shopSectionId: await taslakBolumu(seo.title, seo.tags) } : {}),
      materials: isLineArt
        ? ['digital file', 'ink', 'line art']
        : kitMi ? ['digital file', 'pdf', 'jpg', 'printable paper'] : ['digital file', finalHasPngSubfolder ? 'png' : 'jpg', 'watercolor'],
      styles: isLineArt
        ? ['Minimalist', 'Whimsical']
        : kitMi ? ['Victorian', 'Cottagecore'] : ['Whimsical', 'Cottagecore'],
    }, shopKey);
    log('[' + elapsed() + '] Draft olusturuldu: ' + listingId);

    const propertyUpdates: Promise<void>[] = [];

    // Craft type sadece Clip Art kategorisinde gecerli
    if (categoryMode !== 'digital_prints') {
      propertyUpdates.push(
        updateListingProperty(listingId, PROP_CRAFT, CRAFT_VALUES, CRAFT_NAMES, shopKey)
          .then((ok) => { log('Craft type: ' + (ok ? 'OK' : 'atlandi')); })
          .catch(() => { log('Craft type: hata'); })
      );
    }

    const subj = SUBJECT_MAP[(seo.artSubject || '').toLowerCase().trim()];
    if (subj) {
      propertyUpdates.push(
        updateListingProperty(listingId, PROP_SUBJECT, [subj], [seo.artSubject], shopKey)
          .then((ok) => { log('Art subject (' + seo.artSubject + '): ' + (ok ? 'OK' : 'atlandi')); })
          .catch(() => { log('Art subject: hata'); })
      );
    }

    const occ = OCCASION_MAP[(seo.occasion || '').toLowerCase().trim()];
    if (occ) {
      propertyUpdates.push(
        updateListingProperty(listingId, PROP_OCCASION, [occ], [seo.occasion], shopKey)
          .then((ok) => { log('Occasion (' + seo.occasion + '): ' + (ok ? 'OK' : 'atlandi')); })
          .catch(() => { log('Occasion: hata'); })
      );
    }

    const hol = HOLIDAY_MAP[(seo.holiday || '').toLowerCase().trim()];
    if (hol) {
      propertyUpdates.push(
        updateListingProperty(listingId, PROP_HOLIDAY, [hol], [seo.holiday], shopKey)
          .then((ok) => { log('Holiday (' + seo.holiday + '): ' + (ok ? 'OK' : 'atlandi')); })
          .catch(() => { log('Holiday: hata'); })
      );
    }

    await Promise.all(propertyUpdates);
    log('[' + elapsed() + '] Tum property update tamamlandi');

    // ===== OTOMATIK SET: resimler, video ve indirme dosyasi AYRI adimlarda yuklenir =====
    // Hepsi bu cagriya sigmiyordu, sure bitince taslak yarim kaliyordu (lib/taslak-tamamla.ts)
    if (uretSet) {
      const adres = 'https://www.etsy.com/your/shops/me/listing-editor/edit/' + listingId;
      await taslakSonuc(uretSetId, listingId, adres, null, seo.altBase);
      clearInterval(heartbeat);
      flushEnabled = false;
      const sonuc = { success: true, listingId, shop: shopLabel, category: catLabel, etsyEditUrl: adres, seo, steps };
      await writeJob({ status: 'done', result: sonuc });
      // Elle acildiysa zincir buradan baslar; sirayla acildiysa zincir zaten calisiyor
      if (url.hostname !== 'ic.cagri' && process.env.CRON_SECRET) waitUntil(siraBaslat(process.env.CRON_SECRET, 2));
      return NextResponse.json(sonuc);
    }

    // ===== ETSY RESIM UPLOAD - SIRALI (Etsy listing'i kilitler) =====
    log('[' + elapsed() + '] Etsy resim upload basliyor sirali (' + top10.length + ' resim)');

    // Kapak varsa 1. sirada, diger resimler bir kayar
    let kayma = 0;
    if (kapakBuf) {
      const kr = await uploadListingImageWithRetry(
        listingId, kapakBuf, 1, (seo.altBase + ' clipart set cover preview').slice(0, 250), shopKey, 3
      );
      if (kr.success) {
        kayma = 1;
        log('[' + elapsed() + '] Kapak 1. resim olarak yuklendi');
      } else {
        log('Kapak yukleme HATASI: ' + kr.error);
      }
    }

    let etsyImgSuccess = 0;
    let etsyImgFail = 0;
    const etsyErrors: string[] = [];

    for (let i = 0; i < top10.length; i++) {
      let buf: Buffer | null = null;

      if (upscaleApplied && upscaledBuffers[i]) {
        buf = upscaledBuffers[i];
      } else if (allImageBuffers[i]) {
        buf = allImageBuffers[i];
      } else {
        try {
          buf = await dosyaIndir(top10[i].id);
        } catch (e: any) {
          etsyImgFail++;
          etsyErrors.push('Resim ' + (i + 1) + ' indirilemedi: ' + (e.message || '').slice(0, 80));
          continue;
        }
      }

      if (!buf) {
        etsyImgFail++;
        etsyErrors.push('Resim ' + (i + 1) + ' buffer yok');
        continue;
      }

      const alt = buildAltText(seo.altBase, i + 1, top10.length);
      const result = await uploadListingImageWithRetry(listingId, buf, i + 1 + kayma, alt, shopKey, 3);

      if (result.success) {
        etsyImgSuccess++;
      } else {
        etsyImgFail++;
        etsyErrors.push('Resim ' + (i + 1) + ': ' + result.error.slice(0, 80));
      }
    }

    log('[' + elapsed() + '] Etsy upload sonuc: ' + etsyImgSuccess + '/' + top10.length + ' basarili' + (upscaleApplied ? ' (4032x4032)' : ''));
    if (etsyImgFail > 0) {
      for (let i = 0; i < Math.min(3, etsyErrors.length); i++) {
        log('  - ' + etsyErrors[i]);
      }
      if (etsyErrors.length > 3) {
        log('  - ... ve ' + (etsyErrors.length - 3) + ' hata daha');
      }
    }

    // ===== 11. RESIM: BONUS PACK =====
    const bonusRes = await bonusPromise;
    if (bonusRes.ok) {
      const bonusAlt = '100 plus bonus pack included free gift watercolor clipart designs';
      const bonusResult = await uploadListingImageWithRetry(listingId, bonusRes.buf, 11 + kayma, bonusAlt, shopKey, 3);
      if (bonusResult.success) {
        log('[' + elapsed() + '] 11. resim (Bonus Pack) yuklendi');
      } else {
        log('11. resim HATASI: ' + bonusResult.error);
      }
    } else {
      log('11. resim fetch HATASI: ' + bonusRes.err);
    }

    // ===== VIDEO =====
    const videoRes = await videoPromise;
    if (videoRes.ok && videoRes.buf) {
      try {
        log('[' + elapsed() + '] Video hazir: ' + Math.round(videoRes.buf.length / 1024) + ' KB');
        await uploadListingVideo(listingId, videoRes.buf, 'listing-video.mp4', shopKey);
        log('[' + elapsed() + '] Video Etsy\'ye yuklendi');
      } catch (videoErr: any) {
        log('Video HATASI: ' + (videoErr.message || 'bilinmeyen').slice(0, 200));
      }
    } else {
      log('UYARI: Video yapilamadi (' + videoRes.err + '). Taslak videosuz acildi, eski video konmadi.');
    }

    // ===== PDF =====
    const tplRow = await pdfTemplatePromise;
    if (tplRow && tplRow.pdf_template_b64) {
      try {
        const tplBuf = Buffer.from(tplRow.pdf_template_b64, 'base64');
        const newPdf = await rewritePdfDownloadLink(tplBuf, driveUrl);
        await uploadListingFile(listingId, newPdf, 'download.pdf', shopKey);
        log('[' + elapsed() + '] PDF link degistirildi ve yuklendi');
      } catch (pdfErr: any) {
        log('PDF HATASI: ' + pdfErr.message);
      }
    } else {
      log('UYARI: PDF sablonu yok');
    }

    try {
      const folderId = extractFolderId(driveUrl);
      if (folderId) {
        const newFolderName = folderNumber
          ? folderNumber + ' - ' + seo.title
          : seo.title;
        await renameDriveFolder(folderId, newFolderName);
        log('[' + elapsed() + '] Drive klasor adi guncellendi');
      }
    } catch (renameErr: any) {
      log('Drive rename HATASI: ' + renameErr.message);
    }

    clearInterval(heartbeat);
    flushEnabled = false;
    steps.push('[' + elapsed() + '] TAMAMLANDI');
    await new Promise((r) => setTimeout(r, 400));

    const shopUrlSlug = shopKey === 'shop2' ? 'SuzyCardPrints' : 'me';
    const payload = {
      success: true,
      listingId,
      shop: shopKey === 'shop2' ? 'SuzyCardPrints' : 'SuzyFlowArt',
      category: catLabel,
      etsyEditUrl: 'https://www.etsy.com/your/shops/' + shopUrlSlug + '/listing-editor/edit/' + listingId,
      seo,
      steps,
    };

    await writeJob({ status: 'done', result: payload });
    return NextResponse.json(payload);
  } catch (err: any) {
    clearInterval(heartbeat);
    flushEnabled = false;
    await writeJob({ status: 'error', error: err.message });
    if (uretSetId) await taslakSonuc(uretSetId, null, '', err.message).catch(() => {});
    return NextResponse.json({ error: err.message, steps }, { status: 500 });
  }
}
