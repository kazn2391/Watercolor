import sharp from 'sharp';
import { baskiPdf, MUREKKEP, ZEMIN, CIZGI, resimSvg, satirla, svgCiz, veri, yaziSvg } from './paket-tuval';
import { type Malzeme, ayraclar, cikartma, desenler, etiketler, kutula } from './paket-baski';
import { ajandaSayfalari, karakterler, pano, tablet } from './paket-kapak';

// =====================================================================
// NASIL KULLANILIR: musteriye PDF + ilana resim.
// Adimlar YALNIZ Kursat'in panelde yazdigi metinden gelir, her satir bir adim olur.
// Etsy yonergelerin yapay zekaya yazdirilmasini istemiyor: buraya hazir adim EKLENMEZ.
// Kodun yazdigi tek yazi dosya listesi ve basliklardir (urunun kendi bilgisi).
// =====================================================================

export interface KilavuzGirdi { m: Malzeme; yil: number; yil2: number | null; ajanda: string[]; baski: string[]; kit: string[] }
const W = 1056, H = 816; // yatay Letter: tablette de rahat okunur

/** Kucuk tablet: kapaktaki golge bu boyda kaba durur. */
export const minik = (u: string, x: number, y: number, w: number) => { const k = w * 0.03, ic = w - 2 * k, h = ic * 0.75 + 2 * k; return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + w * 0.05 + '" fill="#1d1b1a"/>' + resimSvg(u, x + k, y + k, ic, h - 2 * k); };
export const adimlar = (metin: string) => String(metin || '').split(/\n+/).map((x) => x.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim()).filter(Boolean).slice(0, 18);

const sayfa = (ic: string) => svgCiz('<rect width="' + W + '" height="' + H + '" fill="' + ZEMIN + '"/>' + ic, W, H, 2.1).flatten({ background: ZEMIN }).jpeg({ quality: 90 }).toBuffer();
const baslikli = (t: string, alt: string, r: string) => yaziSvg(t, 48, 92, 'T', 46, r) + (alt ? yaziSvg(alt, 50, 122, 'K', 17, MUREKKEP) : '');

/** Numarali adim kartlari; sigmayan adimlar sonraki sayfaya kalir. */
function kartlar(l: string[], ilkNo: number, renk: string, gen = 520): { svg: string; adet: number } {
  let y = 148, svg = '', adet = 0;
  for (const s of l) {
    const st = satirla(s, 'B', 19, gen - 104), h = Math.max(72, st.length * 27 + 36);
    if (y + h > 772) break;
    svg += '<rect x="48" y="' + y + '" width="' + gen + '" height="' + h + '" rx="16" fill="#fff" stroke="' + CIZGI + '" stroke-width="1.5"/>' +
      '<circle cx="88" cy="' + (y + h / 2) + '" r="22" fill="' + renk + '"/>' + yaziSvg(String(ilkNo + adet), 88, y + h / 2 + 8, 'B', 23, '#ffffff', 'orta') +
      st.map((t, i) => yaziSvg(t, 128, y + h / 2 + 7 + (i - (st.length - 1) / 2) * 27, 'B', 19, MUREKKEP)).join('');
    y += h + 13;
    adet++;
  }
  return { svg, adet };
}
export async function adimSayfalari(t: string, alt: string, l: string[], renk: string, yan: string[]): Promise<Buffer[]> {
  const o: Buffer[] = [];
  for (let i = 0; i < l.length;) {
    const k = kartlar(l.slice(i), i + 1, renk);
    if (!k.adet) { i++; continue; } // tek basina sayfaya sigmayan satir
    o.push(await sayfa(baslikli(t, alt, renk) + k.svg + yan[Math.min(o.length, yan.length - 1)]));
    i += k.adet;
  }
  return o;
}

export async function kilavuzYap(g: KilavuzGirdi): Promise<{ tam: Buffer; ajanda: Buffer | null; baski: Buffer | null; kit: Buffer | null; resimler: { tur: 'ajanda' | 'baski' | 'kit'; jpg: Buffer }[] }> {
  const { m } = g, { r, g: ye, ad } = m.tema;
  const ch = await karakterler(m);
  const aj: Buffer[] = [], ba: Buffer[] = [], ki: Buffer[] = [], resimler: { tur: 'ajanda' | 'baski' | 'kit'; jpg: Buffer }[] = [];
  const dosyaSayfa = (baslik: string, l: [string, string][], alt: [string, string[]]) => {
    let y = 160, s = baslikli(baslik, '', r);
    for (const [a, b] of l) { s += '<circle cx="62" cy="' + (y - 7) + '" r="6" fill="' + ye + '"/>' + yaziSvg(a, 84, y, 'B', 20, MUREKKEP) + yaziSvg(b, 84, y + 25, 'K', 17, MUREKKEP); y += 66; }
    s += yaziSvg(alt[0], 48, y + 22, 'T', 28, ye);
    alt[1].forEach((t, i) => { s += yaziSvg(t, 50, y + 56 + i * 28, 'K', 18, MUREKKEP); });
    return sayfa(s + ch(0, 700, 780, 320, 380));
  };
  const uri: Record<string, string> = {};

  const F_AJ: [string, string][] = [
    [g.yil + (g.yil2 ? ' and ' + g.yil2 : '') + ' planners', 'All the dates are already in place'],
    ['Any Year planner', 'No dates, so it fits every year'],
    ['Sunday-start and Monday-start', 'The first day of the week in that file'],
    ['Stickers', 'PNG pictures with clear backgrounds'],
  ];
  const F_BA: [string, string][] = [
    ['Reading Set', '10 bookmarks, 4 book labels and 1 reading log'],
    ['Journal Kit', '4 pattern papers, 10 tags and 9 lined cards'],
  ];
  const UYG: [string, string[]] = ['Works with', ['iPad: GoodNotes, Notability, Noteshelf', 'Android tablets: Samsung Notes, Xodo']];

  if (g.ajanda.length) {
    const p = await ajandaSayfalari(m, g.yil, ['yil', 'm2', 'd2_16', 'h2'], 1.4);
    for (const k of Object.keys(p)) uri[k] = veri(p[k]);
    const kucuk = (k: string, y: number, ad_: string) => minik(uri[k], 640, y, 262) + yaziSvg(ad_, 926, y + 108, 'T', 25, ye);
    const ok = (y: number) => '<path d="M771 ' + y + 'v18m-9-9l9 10 9-10" fill="none" stroke="' + r + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
    const cik = await Promise.all(m.cizim.slice(0, 3).map(async (c) => cikartma(c, 420)));
    const yan2 = minik(uri['h2'], 610, 150, 400) + cik.map((c, i) => { const b = kutula(c, 190, 220); return resimSvg(veri(c.png), 600 + i * 145, 520 + (i % 2) * 40, b.w, b.h, (i - 1) * 6); }).join('');
    aj.push(...(await adimSayfalari('How to use your planner', ad + ' Planner', g.ajanda, r, [
      kucuk('yil', 128, 'Year') + ok(340) + kucuk('m2', 366, 'Month') + ok(578) + kucuk('d2_16', 604, 'Day'), yan2,
    ])));
    // Ilan resmi: ayni adimlar, buyuk yazi
    resimler.push({ tur: 'ajanda', jpg: await ilanResmi(m, 'How to use', g.ajanda, r, tablet(uri['m2'], 700, 2120, 1000) + ch(1, 1840, 2950, 760, 700)) });
  }
  if (g.baski.length) {
    const ay = (await ayraclar(m, 1.6)).slice(0, 4).map((b) => veri(b, 'jpeg'));
    const yan = ay.map((u, i) => resimSvg(u, 612 + i * 102, 150 + Math.abs(i - 1.5) * 14, 96, 288, (i - 1.5) * 5)).join('') + ch(3, 640, 780, 360, 280);
    ba.push(...(await adimSayfalari('How to print your reading set', ad, g.baski, ye, [yan])));
    resimler.push({ tur: 'baski', jpg: await ilanResmi(m, 'How to print', g.baski, ye, ay.map((u, i) => resimSvg(u, 640 + i * 300, 1990 + Math.abs(i - 1.5) * 40, 280, 840, (i - 1.5) * 5)).join('') + ch(2, 2050, 2950, 760, 760)) });
  }
  if (g.kit.length) {
    const des = await desenler(m);
    const et = await Promise.all((await etiketler(m, des, 1.6)).slice(0, 4).map(async (b) => { const q = await sharp(b).metadata(); return { u: veri(b, q.format === 'jpeg' ? 'jpeg' : 'png'), w: q.width || 1, h: q.height || 1 }; }));
    const dizi = (x: number, y: number, ara: number, w: number, h: number) => et.map((e, i) => { const k = Math.min(w / e.w, h / e.h); return resimSvg(e.u, x + i * ara, y + (i % 2) * h * 0.08, e.w * k, e.h * k, (i - 1.5) * 4); }).join('');
    ki.push(...(await adimSayfalari('How to use your journal kit', ad, g.kit, r, [dizi(604, 160, 106, 100, 260) + ch(4, 640, 780, 360, 300)])));
    resimler.push({ tur: 'kit', jpg: await ilanResmi(m, 'How to use', g.kit, r, dizi(420, 2060, 400, 370, 760) + ch(2, 2130, 2950, 700, 700)) });
  }
  const pdf = (l: Buffer[], t: string) => baskiPdf(l, 792, 612, t);
  const sonAj = await dosyaSayfa('What is in your download', F_AJ, UYG), sonTam = await dosyaSayfa('What is in your download', [...F_AJ, ...F_BA], UYG);
  return {
    tam: await pdf([...aj, ...ba, ...ki, sonTam], 'How to use'),
    ajanda: aj.length ? await pdf([...aj, sonAj], 'How to use your planner') : null,
    baski: ba.length ? await pdf(ba, 'How to print') : null,
    kit: ki.length ? await pdf(ki, 'How to use your journal kit') : null,
    resimler,
  };
}

export function ilanResmi(m: Malzeme, baslik: string, l: string[], renk: string, ek: string): Promise<Buffer> {
  // Yer: 520-1960 arasi. Yazi boyu adim sayisina gore kuculur, okunmayacak kadar kucukse son adimlar PDF'te kalir
  let boy = 92, svg = '';
  for (; boy >= 62; boy -= 5) {
    let y = 560;
    svg = '';
    l.forEach((s, i) => {
      const st = satirla(s, 'B', boy, 2330);
      svg += '<circle cx="290" cy="' + (y - boy * 0.33) + '" r="' + boy * 0.62 + '" fill="' + renk + '"/>' + yaziSvg(String(i + 1), 290, y + boy * 0.02, 'B', boy * 0.8, '#ffffff', 'orta') +
        st.map((t, q) => yaziSvg(t, 400, y + q * boy * 1.2, 'B', boy, MUREKKEP)).join('');
      y += st.length * boy * 1.2 + boy * 0.62;
    });
    if (y < 2060) return pano(m, baslik, '', svg + ek, renk);
  }
  return l.length > 1 ? ilanResmi(m, baslik, l.slice(0, -1), renk, ek) : pano(m, baslik, '', svg + ek, renk);
}
