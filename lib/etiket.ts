// =====================================================================
// ETIKETLER (sulu boya clipart): 13 etiketin iskeletini KOD kurar, yapay zeka yalniz sete ozel ifadeleri yazar.
// Elle arastirma, 26 Aralik 2026 (ayda arama / o kelimeyi kullanan ilan):
//   quirky clipart 70 / 36 bin, clipart bundle 320 / 622 bin, whimsical clipart 590 / 102 bin,
//   watercolor clipart 1.000 / 584 bin, sublimation png 140 / 2,5 milyon, sublimation design 6.600 / 2 milyon,
//   digital download 9.900 / 11 milyon                                  -> yer kaplar, etiket olmaz
//   funny clipart 8.100 / 217 bin, cute clipart 12.100 / 416 bin, transparent png 33.100 / 232 bin,
//   paper dolls 165.000 / 620 bin, fussy cut 590 / 60 bin (takim setleri, 27 Aralik),
//   dog png 27.100 / 176 bin, junk journal 90.500 / 718 bin             -> kalir
// Etsy arama kutusu "dog clipart" yazinca: dog clipart bundle, png, watercolor, vintage.
// Etsy'nin kendi kurali: 13 etiketin hepsi, cok kelimeli, birbirinden farkli.
// =====================================================================
export interface EtiketGirdi {
  ai: string[]; // sete ozel ifadeler
  konu: string; // ana kelime: dog
  cins?: string; // dar kelime: dachshund
  ruh?: string; // funny, cute...
  bayram?: string; // easter, christmas...
  png: boolean;
  once?: string[]; // takim ve ozel setlerde sabit etiketler: paper dolls, praying clipart...
  sade?: boolean; // zarif set: 'cute animals' dolgu olarak girmez
}

const EN_UZUN = 20;
const ZAYIF = /^(quirky|whimsical|watercolor|digital|png) clipart$|^clipart( png| bundle| pack)?$|^clip art$|^sublimation( design| png)?$|^(digital|instant) download$|^printable art$|^(watercolor|sublimation|png) (png|bundle|design)$|^craft supply$/;
const YASAK = /\bjpe?g\b|hand[\s-]?(painted|made|crafted|drawn)|\bfree\b/;
export const RUHLAR = ['funny', 'cute', 'vintage', 'cottagecore', 'boho', 'fantasy', 'gothic', 'retro', 'spooky', 'folk art', 'kawaii', 'magical', 'dreamy', 'wildflower', 'fashion'];

const temiz = (x: any) => String(x ?? '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Ayni kelimeler farkli sirada ya da cogul yazilmissa ayni etiket sayilir. */
const iz = (x: string) => x.split(' ').map((k) => k.replace(/ies$/, 'y').replace(/s$/, '')).sort().join(' ');

const BAYRAM: Record<string, string> = {
  christmas: 'christmas', easter: 'easter', halloween: 'halloween', thanksgiving: 'thanksgiving', 'valentines day': 'valentine', 'mothers day': 'mothers day',
  'fathers day': 'fathers day', 'new years': 'new year', 'st patricks day': 'st patricks day',
  birthday: 'birthday', 'baby shower': 'baby shower', wedding: 'wedding', graduation: 'graduation',
};
export const bayramKelime = (holiday: any, occasion: any): string => BAYRAM[temiz(holiday).replace(/'/g, '')] || BAYRAM[temiz(occasion)] || '';

/** "30 Dachshund Dog Clipart PNG | ..." -> "dachshund dog" (yapay zeka konuyu yazmadiysa yedek) */
export const basliktanKonu = (baslik: string) => temiz((baslik.split('|')[0].match(/^\s*\d*\s*(.*?)\s*clip\s?art/i) || [])[1]);

export function etiketKur(g: EtiketGirdi): string[] {
  const s = temiz(g.konu).slice(0, 40), c = /mixed|various|different|breed|assorted/.test(temiz(g.cins)) ? '' : temiz(g.cins), b = temiz(g.bayram);
  // Bilinmeyen ruh gelirse 'cute': ciddi bir cicek setine 'funny' yazilmasin
  const r = temiz(g.ruh), ruh = RUHLAR.includes(r) ? r : /quirky|whimsical|silly|humou?r|comic/.test(r) ? 'funny' : 'cute';
  const o: string[] = [];
  const var_ = (x: string) => o.some((y) => iz(y) === iz(x));
  /** Siradakilerden 20 harfe sigan ve listede olmayan ilki girer. */
  const ekle = (...secenek: string[]) => {
    const x = secenek.map(temiz).find((y) => y && y.length <= EN_UZUN && y.includes(' ') && !var_(y));
    if (x && o.length < 13) o.push(x);
  };

  if (s) {
    ekle(s + ' clipart');
    if (g.png) ekle(s + ' png'); else ekle(s + ' printable', 'printable ' + s);
    for (const x of g.once || []) ekle(x);
    if (b && !s.includes(b)) ekle(b + ' ' + s);
    if (b) ekle(b + ' clipart', b + ' png');
    ekle('watercolor ' + s);
    ekle(ruh + ' ' + s);
    ekle(s + ' clipart bundle', s + ' bundle');
    ekle(s + ' clip art');
  }
  if (c && c !== s) {
    ekle(c + ' clipart', c + ' png', c);
    ekle(c + ' png', ruh + ' ' + c, c + ' art');
  }
  // Son uc etiket hep yer bulur; aradaki bosluklari sete ozel ifadeler doldurur
  const son = [ruh + ' clipart', g.png ? 'transparent png' : 'commercial clipart', 'junk journal'].filter((x) => !var_(x));
  for (const x of g.ai || []) {
    if (o.length >= 13 - son.length) break;
    const y = temiz(x);
    if (!ZAYIF.test(y) && !YASAK.test(y) && !son.some((z) => iz(z) === iz(y))) ekle(y);
  }
  son.forEach((x) => ekle(x));
  for (const x of ['scrapbook clipart', 'card making', g.png ? 'commercial use png' : 'printable clipart', 'sticker clipart', g.sade ? 'greeting card art' : 'cute animals', 'party clipart', 'mug design', 'planner stickers']) ekle(x);
  return o;
}
