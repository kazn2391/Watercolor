import { claudeJson } from './claude-json';
import { yasakMi } from './uret';
import { type Model, sayfaSay } from './paket-model';

// Ikinci dukkanin arama yazilari. Baslik, etiket ve giris Claude'dan gelir;
// icerik, uyumluluk ve sartlar koddan yazilir: yanlis sayi ya da olmayan ozellik cikmaz.
export type Urun = 'ajanda' | 'okuma' | 'kit' | 'paket' | 'buyuk';
export interface Yazi { baslik: string; etiketler: string[]; giris: string; alt: string }

const YEDEK: Record<Urun, string[]> = {
  ajanda: ['digital planner', 'goodnotes planner', 'ipad planner', 'undated planner', 'daily planner', 'weekly planner', 'monthly planner', 'hyperlinked planner', 'cute planner', 'cozy planner', 'android planner', 'habit tracker', 'planner stickers'],
  okuma: ['printable bookmarks', 'bookmark set', 'cute bookmarks', 'book lover gift', 'reading log', 'bookplate printable', 'reader gift', 'bookish printable', 'cozy reading', 'book labels', 'reading tracker', 'digital bookmarks', 'librarian gift'],
  kit: ['junk journal kit', 'printable ephemera', 'journal cards', 'printable tags', 'scrapbook paper', 'digital paper', 'journal kit', 'scrapbook kit', 'gift tags printable', 'craft paper', 'journaling cards', 'cottagecore paper', 'ephemera kit'],
  paket: ['planner bundle', 'digital planner', 'goodnotes planner', 'undated planner', 'printable bookmarks', 'junk journal kit', 'planner stickers', 'ipad planner', 'cozy planner', 'journal kit', 'reading log', 'cute planner', 'digital bundle'],
  buyuk: ['planner bundle', 'mega bundle', 'digital planner', 'goodnotes planner', 'undated planner', 'printable bookmarks', 'junk journal kit', 'planner stickers', 'ipad planner', 'cozy planner', 'journal bundle', 'cute planner', 'digital bundle'],
};
const BASLIK: Record<Urun, (t: string, y: string) => string> = {
  ajanda: (t, y) => t + ' Digital Planner ' + y + ' and Undated, Hyperlinked iPad and Android Planner',
  okuma: (t) => t + ' Printable Bookmarks, Book Labels and Reading Log Set',
  kit: (t) => t + ' Junk Journal Kit, Printable Papers, Tags and Journal Cards',
  paket: (t, y) => t + ' Planner Bundle ' + y + ' and Undated, Bookmarks and Journal Kit',
  buyuk: (t, y) => 'Digital Planner Mega Bundle ' + y + ' and Undated, 3 Themes with Bookmarks and Journal Kits',
};
const ABARTI = /\b(best ?sell(er|ing)|hand[- ]?(painted|drawn|made)|#1|guaranteed|free shipping|original painting|limited time)\b/i;

export function etiketTemizle(gelen: any, urun: Urun, yedek: string[] = YEDEK[urun]): string[] {
  const o: string[] = [];
  for (const h of [...(Array.isArray(gelen) ? gelen : []), ...yedek]) {
    const e = String(h || '').toLowerCase().replace(/[^a-z0-9 '-]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!e || e.length > 20 || o.includes(e) || ABARTI.test(e) || yasakMi(e)) continue;
    o.push(e);
    if (o.length === 13) break;
  }
  return o;
}
export function baslikTemizle(gelen: any, urun: Urun, tema: string, yil: string): string {
  // Etsy baslikta %, :, & isaretlerinden en cok birer tane kabul eder; hic kullanmiyoruz
  let b = String(gelen || '').replace(/[&]/g, 'and').replace(/[^\w ,.'()+/|-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (b.length < 25 || b.length > 140 || ABARTI.test(b) || yasakMi(b)) b = BASLIK[urun](tema, yil);
  return b.slice(0, 140).replace(/[\s,|-]+$/, '');
}

export async function yazilariYaz(tema: string, konu: string, yil: number, urunler: Urun[], yil2: number | null = null, alicilar = ''): Promise<Record<string, Yazi>> {
  const ne: Record<Urun, string> = {
    ajanda: 'digital planner PDF for iPad and Android tablets: ' + yil + (yil2 ? ' and ' + yil2 : '') + ' dated and undated (any year) versions, Sunday and Monday start, hyperlinked year, month, week and day pages, habit tracker, reading log, bonus PNG stickers',
    okuma: 'printable PDF: 10 bookmarks, 4 book labels, 1 reading log',
    kit: 'printable PDF junk journal kit: 4 pattern papers, 10 tags, 9 lined journal cards',
    paket: '3 in 1 bundle: the digital planner, the printable reading set and the printable journal kit in one matching theme',
    buyuk: 'mega bundle with three different themes, each with planner, reading set and journal kit',
  };
  const soru =
    'Write Etsy search copy for matching digital products. Artwork theme: ' + tema + '. What the art shows: ' + konu + '.\n' +
    'Products:\n' + urunler.map((u) => '- ' + u + ': ' + ne[u]).join('\n') + '\n' +
    'For each product return:\n' +
    '- baslik: clear natural title, 60 to 125 characters. The first words are exactly what a buyer types, theme included. No repeated words, no ALL CAPS, no symbols except commas.\n' +
    '- etiketler: 13 different multi-word search phrases, each AT MOST 20 characters including spaces. Mix product, theme animal or motif, use, app or craft, buyer and gift phrases. Do not repeat the same phrase across all products; each product needs its own strongest set.\n' +
    '- giris: 2 short warm sentences about how it looks and who will enjoy it. Plain words. Do not list contents, page counts or instructions.\n' +
    '- alt: 6 to 10 words describing the product picture\n' +
    'Rules: only claim what is listed above. Never say handmade, hand-painted, bestseller or guaranteed. No brand or character names except the app names GoodNotes and Notability for planners.' +
    (alicilar ? '\nBuyer notes: ' + alicilar : '') +
    '\nJSON only: {"urunler":{' + urunler.map((u) => '"' + u + '":{"baslik":"","etiketler":[],"giris":"","alt":""}').join(',') + '}}';
  let j: any = {};
  try { j = await claudeJson(soru, { maxTokens: 3500, anahtar: 'urunler', is: 'Ajanda SEO' }); } catch (e: any) {
    if (/kredi/i.test(e.message || '')) throw e; // kredi bittiyse kullanici bilsin
  }
  const o: Record<string, Yazi> = {};
  for (const u of urunler) {
    const x = (j.urunler && j.urunler[u]) || {};
    let g = String(x.giris || '').replace(/\s+/g, ' ').trim().slice(0, 500);
    if (g.length < 20 || ABARTI.test(g) || yasakMi(g)) g = 'A cozy ' + tema + ' set with soft, playful illustrations on every page. Made for anyone who likes a little cuteness with their plans.';
    o[u] = { baslik: baslikTemizle(x.baslik, u, tema, yil2 ? yil + ' ' + yil2 : String(yil)), etiketler: etiketTemizle([...(yil2 && u !== 'okuma' && u !== 'kit' ? [yil + ' ' + yil2 + ' planner'] : []), ...(Array.isArray(x.etiketler) ? x.etiketler : [])], u), giris: g, alt: String(x.alt || tema + ' digital product preview').replace(/["<>]/g, '').slice(0, 120) };
  }
  return o;
}

export interface Bilgi { yil: number; yil2: number | null; tarihli2: number; tarihli: number; tarihsiz: number; cikartma: number; kilavuz: boolean }

const AJ = (b: Bilgi) => [
  '• ' + b.yil + ' planner, ' + b.tarihli + ' linked pages, in Sunday start and Monday start',
  ...(b.yil2 ? ['• ' + b.yil2 + ' planner, ' + b.tarihli2 + ' linked pages, in Sunday start and Monday start'] : []),
  '• Any Year planner (undated), ' + b.tarihsiz + ' linked pages, in Sunday start and Monday start',
  '• ' + b.cikartma + ' PNG stickers with transparent backgrounds',
];
const OK = ['• 1 PDF, 4 pages, US Letter, 300 dpi', '• 10 bookmarks (2 x 6 inches each)', '• 4 book labels', '• 1 reading log'];
const KI = ['• 1 PDF, 6 pages, US Letter, 300 dpi', '• 4 pattern papers', '• 10 tags', '• 9 lined journal cards'];
const ICINDE = ['• Year page, 12 month pages, weekly pages', '• One page for every day: schedule, to do, top three, notes, gratitude', '• Habit tracker for every month', '• Reading log and note pages', '• Tabs on every page, so you can jump to any month'];
const UYUM = ['• iPad: GoodNotes, Notability, Noteshelf', '• Android tablets: Samsung Notes, Xodo', '• Links open in reading mode: tap the book icon in Samsung Notes, or use read-only mode in GoodNotes', '• Not made for Kindle, reMarkable or small phone screens', '• Landscape pages, text in English'];

/** Aciklama iskeleti. kullanim: Kursat'in kendi yazdigi metin; bos ise bolum hic konmaz. */
export function aciklama(urun: Urun, y: Yazi, b: Bilgi, kullanim: string, temalar: string[] = []): string {
  const bol = (t: string, l: string[]) => (l.length ? '\n\n' + t + '\n' + l.join('\n') : '');
  const ajandali = urun === 'ajanda' || urun === 'paket' || urun === 'buyuk';
  let s = y.giris;
  const K = b.kilavuz ? ['• How to use guide (PDF)'] : [];
  if (urun === 'ajanda') s += bol('WHAT YOU GET', [...AJ(b), ...K, ...(b.kilavuz ? ['• Monday start planners and stickers are together in one zip'] : b.yil2 ? ['• Monday start planners are inside Monday-start.zip'] : [])]) + bol('INSIDE EACH PLANNER', ICINDE);
  if (urun === 'okuma') s += bol('WHAT YOU GET', [...OK, ...K]) + bol('GOOD TO KNOW', ['• Looks best on thick card stock', '• Print at 100% size']);
  if (urun === 'kit') s += bol('WHAT YOU GET', [...KI, ...K]) + bol('GOOD FOR', ['• Junk journals, scrapbooks, planners', '• Gift tags and small notes']);
  if (urun === 'paket') s += bol('1. DIGITAL PLANNER', [...AJ(b), ...K, b.kilavuz ? (b.yil2 ? '• ' + b.yil2 + ' and Monday start planners are in one zip, prints and stickers in another' : '• Monday start planners are in one zip, prints and stickers in another') : b.yil2 ? '• Monday start planners and stickers are in one zip, the reading set and journal kit in another' : '• Monday start planners and stickers are inside Extras.zip']) + bol('2. READING SET', OK) + bol('3. JOURNAL KIT', KI) + bol('INSIDE EACH PLANNER', ICINDE);
  if (urun === 'buyuk') s += bol('3 THEMES', temalar.map((t) => '• ' + t)) + bol('EACH THEME HAS A PLANNER', [...AJ(b), ...K]) + bol('A READING SET', OK) + bol('AND A JOURNAL KIT', KI);
  if (ajandali) s += bol('WORKS WITH', UYUM);
  if (kullanim.trim()) s += '\n\nHOW TO USE\n' + kullanim.trim();
  return s + sonBolum(urun === 'buyuk' ? '• You download one PDF with the links to all three themes.' : '• Files are ready to download right after purchase.');
}

const sonBolum = (indirme: string) => {
  let s = '\n\n' + ['PLEASE NOTE',
    '• This is a digital product. Nothing is shipped.',
    indirme,
    '• For personal use. Please do not share or resell the files.',
    '• Colors can look a little different on each screen and printer.',
  ].join('\n');
  s += '\n\nABOUT THE ART\nThe illustrations are made with AI tools from our own ideas, then chosen, edited and arranged by us.';
  s += '\n\nAny question? Send us a message, we are happy to help.';
  return s;
};

/** Model urunleri (butce, okuma gunlugu...) icin arama yazisi. */
export async function modelYazisi(tema: string, konu: string, md: Model): Promise<Yazi> {
  let x: any = {};
  try {
    x = await claudeJson(
      'Write Etsy search copy for one digital product: "' + md.ad + '", an undated hyperlinked PDF for iPad and Android tablets with ' + sayfaSay(md) + ' pages. Sections: ' + md.bolumler.map((b) => b.ad).join(', ') + '. PNG stickers included. Artwork theme: ' + tema + '. What the art shows: ' + konu + '.\n' +
      '- baslik: clear natural title, 60 to 125 characters. First words are exactly what a buyer types for this kind of planner, theme included. No repeated words, no ALL CAPS, no symbols except commas.\n' +
      '- etiketler: 13 different search phrases, each AT MOST 20 characters including spaces. Mix product, theme animal or motif, use, app, buyer and gift.\n' +
      '- giris: 2 short warm sentences about how it looks and who will enjoy it. Do not list contents or instructions. No health or money promises.\n- alt: 6 to 10 words describing the product picture\n' +
      'Only claim what is listed. Never say handmade, bestseller or guaranteed. No brand names except GoodNotes and Notability.\nJSON only: {"baslik":"","etiketler":[],"giris":"","alt":""}',
      { maxTokens: 1200, anahtar: 'baslik', is: 'Ajanda SEO' });
  } catch (e: any) { if (/kredi/i.test(e.message || '')) throw e; }
  let b = String(x.baslik || '').replace(/&/g, 'and').replace(/[^\w ,.'()+/|-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (b.length < 25 || b.length > 140 || ABARTI.test(b) || yasakMi(b)) b = tema + ' ' + md.ad + ', Undated Digital PDF for iPad and Android Tablets';
  let g = String(x.giris || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (g.length < 20 || ABARTI.test(g) || yasakMi(g)) g = 'A cozy ' + md.ad.toLowerCase() + ' with soft, playful illustrations. Made for anyone who likes a little cuteness with their plans.';
  return { baslik: b.slice(0, 140), etiketler: etiketTemizle(x.etiketler, 'ajanda', [...md.etiketler, ...YEDEK.ajanda.filter((e) => !/daily|weekly|monthly|habit/.test(e))]), giris: g, alt: String(x.alt || tema + ' ' + md.ad).replace(/["<>]/g, '').slice(0, 120) };
}
export function modelAciklama(y: Yazi, md: Model, cikartma: number, kilavuz: boolean, kullanim: string): string {
  const bol = (t: string, l: string[]) => '\n\n' + t + '\n' + l.join('\n');
  return y.giris +
    bol('WHAT YOU GET', ['• 1 hyperlinked PDF, ' + sayfaSay(md) + ' pages, landscape', '• Undated, so you can start any time', '• ' + cikartma + ' PNG stickers with transparent backgrounds', ...(kilavuz ? ['• How to use guide (PDF)'] : [])]) +
    bol('INSIDE', md.bolumler.map((b) => '• ' + b.ad + (b.tekrar === 'ay' ? ', one for every month' : b.tekrar > 1 ? ', ' + b.tekrar + ' pages' : ''))) +
    bol('WORKS WITH', UYUM) + (kullanim.trim() ? '\n\nHOW TO USE\n' + kullanim.trim() : '') + sonBolum('• Files are ready to download right after purchase.');
}
