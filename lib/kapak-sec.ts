import sharp from 'sharp';
import { claudeJson } from './claude-json';

export interface KapakSecim {
  sira: number[]; // resim indeksleri, sonuncusu dev surat
  satir1: string;
  satir2: string;
  kusurlu: number[]; // bozuk gorunen resimlerin indeksleri
  uyari?: string; // yapay zeka bakamadiysa nedeni
}

const HUCRE = 320;
const SUTUN = 6;

/** Butun resimleri numarali tek sayfada Claude'a gosterir, kapaga girecekleri sectirir. */
export async function kapakIcinSec(resimler: Buffer[], konu: string = '', ek: string = ''): Promise<KapakSecim> {
  const n = resimler.length;
  const yedek: KapakSecim = {
    sira: resimler.map((_, i) => i).slice(0, 5),
    satir1: '',
    satir2: '',
    kusurlu: [],
  };
  if (n === 0) return yedek;

  try {
    const satirSay = Math.ceil(n / SUTUN);
    const kareler = await Promise.all(
      resimler.map(async (b, i) => ({
        input: await sharp(b)
          .flatten({ background: '#ffffff' })
          .resize(HUCRE - 8, HUCRE - 8, { fit: 'contain', background: '#ffffff' })
          .jpeg({ quality: 80 })
          .toBuffer(),
        left: (i % SUTUN) * HUCRE + 4,
        top: Math.floor(i / SUTUN) * HUCRE + 4,
      }))
    );
    const sayfa = await sharp({
      create: { width: SUTUN * HUCRE, height: satirSay * HUCRE, channels: 3, background: '#333333' },
    })
      .composite(kareler)
      .jpeg({ quality: 82 })
      .toBuffer();

    const soru =
      'This contact sheet shows ' + n + ' clipart images of one Etsy set' + (konu ? ' about: ' + konu : '') + '. ' +
      'They are numbered 1 to ' + n + ', left to right, top to bottom, ' + SUTUN + ' per row.\n' +
      'Pick up to 5 DIFFERENT images for a scroll-stopping shop cover: clean, cute, no drawing errors, strong eye contact or a funny expression. ' +
      'The LAST one becomes a giant close-up, so it must have the most striking big face near the top of the picture.\n' +
      (ek ? ek + '\n' : '') +
      'Also write the cover title as two short lines of plain English (line1: 1-2 words, max 13 letters, the subject; line2: 1-2 words, max 13 letters). No brand names, no trademarks, no numbers.\n' +
      'Also list images with clear defects: extra or missing limbs, broken faces, unreadable fake text, objects floating without sense, jam or paint that looks like blood.\n' +
      'Answer with JSON only: {"pick":[n,n,n,n,n],"line1":"","line2":"","defects":[n]}';

    const j = await claudeJson(
      [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: sayfa.toString('base64') } },
        { type: 'text', text: soru },
      ],
      { maxTokens: 500, anahtar: 'pick', is: 'Resim kontrolü ve kapak' }
    );
    const gecerli = (a: any): number[] =>
      Array.from(
        new Set((Array.isArray(a) ? a : []).map((x: any) => Number(x) - 1).filter((x: number) => Number.isInteger(x) && x >= 0 && x < n))
      ) as number[];
    const kusurlu = gecerli(j.defects);
    const sira = gecerli(j.pick).slice(0, 5);
    return {
      sira: sira.length > 0 ? sira : yedek.sira,
      satir1: String(j.line1 || '').slice(0, 18),
      satir2: String(j.line2 || '').slice(0, 18),
      kusurlu,
      ...(ek && sira.length === 0 ? { uyari: 'Kapaga uygun resim bulunamadi' } : {}),
    };
  } catch (e: any) {
    // Secim olmazsa kapak yine de yapilsin: ilk 5 resim, ama nedeni gorunsun
    return { ...yedek, uyari: String(e.message || e).slice(0, 200) };
  }
}
