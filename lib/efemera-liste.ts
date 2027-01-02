// =====================================================================
// EFEMERA KITLERI: basilip kesilen, deftere yapistirilan parcalar (junk journal).
// 36 sayfa, her sayfada 9 ayri parca. Musteri yalniz BASMALIK sayfa alir: JPG + tek PDF. PNG YOK,
// bu yuzden hicbir yazida PNG ya da "transparent" gecmez, tersine "PNG yok" diye acikca yazar.
// Saf dosya: veritabani ya da anahtar kullanmaz, panel de ayni listeyi gosterir.
// Elle arastirma, 2 Ocak 2027 (ayda arama): junk journal kit 2.900-5.400 (kasimda 9.900, ortanca fiyat 5$),
//   vintage ephemera ~1.000, ephemera pack ~480, printable ephemera ~390, junk journal ephemera 260-480
// =====================================================================
export const KIT_SAYFA = 36;
export const KIT_PARCA = 9; // sayfa basina
export const KIT_FIYAT = 7.13; // dukkandaki %30 indirimle musteri yaklasik 4,99 gorur
/** US Letter oranina yakin cizilir, 300 DPI sayfaya buyutulur. */
export const KIT_BOY = { width: 1344, height: 1728 };

export interface Kit {
  id: string;
  tr: string;
  satir1: string; // kapak, en cok 18 harf
  ad: string; // baslikta gecen ad
  renk: string; // cizim tarifindeki renkler
  tema: string; // sahneleri yazan modele: neler olsun
  icerik: string; // aciklamada: kitte ne var
  etiket: string[]; // renge ozel 4 etiket, en cok 20 harf
  zemin: [string, string]; // kapak zemini: orta, kenar
  renkler: [string, string]; // Etsy ana ve ikinci renk
}

const ORTAK = 'flowers and small bouquets, leaves and botanical sprigs, butterflies and moths, birds, feathers, tea cups and teapots, old keys, glass bottles, ribbons and bows, lace pieces, cameo brooches, picture frames, candles, books tied with ribbon, envelopes with a wax seal, sewing things, gloves, fans, small boxes, mushrooms, shells, fruit';
export const KITLER: Kit[] = [
  {
    id: 'mavi', tr: 'Mavi', satir1: 'BLUE EPHEMERA', ad: 'Blue Ephemera Kit', renk: 'powder blue, deep navy, cream and antique silver', zemin: ['#eef4fb', '#c9d9ec'], renkler: ['Blue', 'Beige'],
    tema: 'romantic blue and white vintage world: hydrangeas, cornflowers, forget-me-nots, blue roses, blue and white porcelain, swallows and bluebirds, blue butterflies, ink bottles, feather quills, pocket watches, sea shells, navy books. Also ' + ORTAK,
    icerik: 'blue roses, hydrangeas, butterflies, little birds, porcelain, keys, bottles, lace and books', etiket: ['blue ephemera', 'blue junk journal', 'blue collage sheet', 'blue scrapbook kit'],
  },
  {
    id: 'pembe', tr: 'Gül pembesi', satir1: 'PINK EPHEMERA', ad: 'Pink Ephemera Kit', renk: 'dusty rose, blush pink, cream and soft antique gold', zemin: ['#fff4f5', '#f3d3d8'], renkler: ['Pink', 'Beige'],
    tema: 'romantic rose boudoir: peonies, garden roses, cherry blossom, perfume bottles, powder boxes, ballet shoes, silk gloves, pearl necklaces, hand mirrors, macarons and tiny cakes, swans, pink butterflies, hat boxes. Also ' + ORTAK,
    icerik: 'peonies, roses, perfume bottles, ballet shoes, butterflies, frames, ribbons, lace and tea cups', etiket: ['pink ephemera', 'shabby chic ephemera', 'pink junk journal', 'rose collage sheet'],
  },
  {
    id: 'yesil', tr: 'Adaçayı yeşili', satir1: 'SAGE EPHEMERA', ad: 'Sage Green Ephemera Kit', renk: 'sage green, moss green, cream and soft gold', zemin: ['#f4f7ee', '#cfdcc3'], renkler: ['Green', 'Beige'],
    tema: 'cottage botanist table: ferns, eucalyptus, white daisies, herbs tied with string, seed pods, mushrooms, luna moths, beetles, snails, a small frog, garden tools, terracotta pots, glass cloches, pressed leaves, baskets. Also ' + ORTAK,
    icerik: 'ferns, herbs, white flowers, mushrooms, moths, glass bottles, keys, teapots and garden treasures', etiket: ['botanical ephemera', 'green junk journal', 'cottagecore ephemera', 'nature journal kit'],
  },
  {
    id: 'gotik', tr: 'Gotik', satir1: 'GOTHIC EPHEMERA', ad: 'Gothic Ephemera Kit', renk: 'deep wine, black, old cream and antique gold', zemin: ['#f4ebe4', '#cdb3ac'], renkler: ['Black', 'Red'],
    tema: 'dark romantic library: black and wine roses, ravens and crows, candelabras, skeleton keys, potion bottles, old black books, masquerade masks, death head moths, hourglasses, crystal balls, black lace, ornate mirrors, spider webs, bats. Elegant, never bloody or scary. Also ' + ORTAK,
    icerik: 'dark roses, ravens, candles, skeleton keys, potion bottles, moths, old books, black lace and frames', etiket: ['gothic ephemera', 'gothic junk journal', 'dark academia', 'witchy ephemera'],
  },
  {
    id: 'kahve', tr: 'Sepya', satir1: 'VINTAGE EPHEMERA', ad: 'Vintage Sepia Ephemera Kit', renk: 'sepia brown, coffee, old cream and faded gold', zemin: ['#faf3e6', '#dcc7a4'], renkler: ['Brown', 'Beige'],
    tema: 'grandmother\'s attic and old travel trunk: leather suitcases, folding cameras, spectacles, pocket watches, a brass compass, magnifying glass, old boots, dried roses, autumn leaves, acorns, pinecones, sparrows, coffee grinders, lanterns, wooden spools. Also ' + ORTAK,
    icerik: 'dried roses, old suitcases, cameras, pocket watches, sparrows, keys, lanterns, lace and leather books', etiket: ['sepia ephemera', 'brown junk journal', 'antique ephemera', 'vintage collage'],
  },
  {
    id: 'kedi', tr: 'Kedi', satir1: 'CAT EPHEMERA', ad: 'Cat Ephemera Kit', renk: 'warm cream, dusty rose, sage green and old gold', zemin: ['#fbf5ec', '#e6d5c3'], renkler: ['Beige', 'Pink'],
    tema: 'sweet vintage cats, more than half of the objects show one cat or kitten: sleeping on a cushion, in a tea cup, in a basket, in an envelope, in a hat box, with a bow, with a lace collar, reading glasses on the nose, beside a flower pot, under an umbrella; every cat has a different coat. Between them paw print seals, balls of yarn, fish bones, milk bottles, cat bells, cushions. Also ' + ORTAK,
    icerik: 'sleeping cats, kittens in tea cups and baskets, balls of yarn, flowers, ribbons, keys and frames', etiket: ['cat ephemera', 'cat junk journal', 'cat scrapbook kit', 'cat collage sheet'],
  },
];
export const kitBul = (id: any): Kit | undefined => KITLER.find((x) => x.id === id);

const parcalar = (en: string) => en.split(';').map((x) => x.trim().replace(/^\d+[.)]\s*/, '').replace(/[.]+$/, '')).filter(Boolean);
/** Sayfa bos etiket sayfasi mi (en az 5 parcasi "blank" ya da "empty")? */
const bosMu = (p: string[]) => p.filter((x) => /\b(blank|empty)\b/i.test(x)).length >= 5;
export const sayfaDogru = (en: string) => { const n = parcalar(en).length; return n >= KIT_PARCA - 1 && n <= KIT_PARCA + 1; };

/** 2 Ocak 2027'de denenip tutan tarif: parcalar sira sira soylenince 9'u da ayri cikar. */
export const kitPrompt = (k: Kit, sahne: string): string => {
  const p = parcalar(sahne).slice(0, KIT_PARCA), bos = bosMu(p);
  return 'Printable sheet of ' + (p.length === 9 ? 'nine' : 'eight') + ' separate ' + (bos ? 'blank vintage paper labels, tags and tickets' : 'vintage objects') +
    ', laid out flat in a neat grid of three columns and three rows, wide white space around every ' + (bos ? 'piece' : 'object') + '. ' +
    'Top row from left to right: ' + p.slice(0, 3).join(', ') + '. Middle row: ' + p.slice(3, 6).join(', ') + '. Bottom row: ' + p.slice(6).join(', ') + '. ' +
    'Everything in matching ' + k.renk + ' colors. Soft watercolor and fine ink illustration with delicate lace and floral details. ' +
    (bos ? 'Every piece is different, complete, blank inside and not touching another. ' : 'Every object is different, complete and not touching another. ') +
    'Plain pure white background, no shadows on the page, no text, no letters, no numbers, no writing anywhere.';
};

export const kitSoru = (k: Kit, adet: number): string => {
  const bos = Math.max(1, Math.round(adet / 4)), nesne = adet - bos;
  return 'Write ' + adet + ' printable sheets for one matching junk journal ephemera kit that people print, cut out and glue into journals.\n' +
    'Colors of the whole kit: ' + k.renk + '.\nWorld: ' + k.tema + '.\n' +
    'Sheets 1 to ' + nesne + ' are picture sheets: each lists exactly 9 DIFFERENT objects, a good mix on every sheet (never two of the same kind on one sheet).\n' +
    'Sheets ' + (nesne + 1) + ' to ' + adet + ' are paper sheets: each lists exactly 9 different paper pieces to write on, every one starts with "a blank" and names its shape and decoration: oval label with floral border, luggage tag with ribbon, ticket with scalloped ends, round label with lace edge, bookmark with tassel, banner with curled ends, arched label with leaves, torn note with a pressed flower, pocket card, file tab, heart tag with string, stamp shape with perforated edge.\n' +
    'These must all appear somewhere in the kit: ' + k.icerik + '.\n' +
    'Every object is 4 to 9 words, names its color and one small detail, and can stand alone on white paper. A kind may come back on other sheets, at most four times in the kit and always looking clearly different.\n' +
    'Leave out anything that normally carries words: no newspapers, maps, sheet music, banknotes, typewriters, signs, open books with print. Wax seals show a flower or a leaf. No people, no body parts, no religious items, no weapons, nothing like blood, no brands, no known characters.\n' +
    '"en" is the 9 objects of the sheet in one line, separated by semicolons, for example: "a folded sage green lace fan; a porcelain teapot with white daisies; an antique brass key; ..."\n' +
    'JSON only: {"karakter":"","sahneler":[{"tr":"short Turkish title","en":"object; object; object; object; object; object; object; object; object"}]}';
};

// ---------------------------------------------------------------- ilan yazisi (hepsi koddan, yapay zeka yazmaz)
/** Sayilan parcadan yazilacak sayi: hep gercekten az, hic fazla degil. */
export const parcaYazi = (n: number): string => (n >= 300 ? Math.floor(n / 50) * 50 : Math.floor(n / 10) * 10) + '+';

const ORTAK_ETIKET = ['junk journal kit', 'printable ephemera', 'vintage ephemera', 'ephemera pack', 'fussy cut ephemera', 'junk journal pages', 'digital ephemera', 'scrapbook ephemera', 'vintage labels'];
export const kitBaslik = (k: Kit, parca: number) => parcaYazi(parca) + ' ' + k.ad + ' | Printable Junk Journal Fussy Cut Pieces, Vintage Labels';
export const kitEtiket = (k: Kit) => [ORTAK_ETIKET[0], k.etiket[0], ...ORTAK_ETIKET.slice(1, 4), ...k.etiket.slice(1), ...ORTAK_ETIKET.slice(4)].slice(0, 13);

export const kitAciklama = (k: Kit, sayfa: number, parca: number): string => {
  const P = parcaYazi(parca);
  return [
    k.ad.toUpperCase() + ', PRINTABLE JUNK JOURNAL PIECES', '',
    'WHAT YOU GET: ' + sayfa + ' PAGES, ' + P + ' PIECES TO CUT OUT',
    '• ' + sayfa + ' JPG pages, US Letter size (8.5 x 11 inches), 300 DPI',
    '• 1 PDF file with all ' + sayfa + ' pages, ready to print',
    '• Pictures to fussy cut: ' + k.icerik,
    '• Blank labels, tags and tickets, so you can write your own words', '',
    'Please note: these are printable pages with about ' + KIT_PARCA + ' pieces on each white page. Separate PNG files are not included.', '',
    'PLUS A FREE BONUS GIFT 🎁', '• 100+ extra designs, included with every order', '',
    'Instant digital download, no physical item will be shipped. Commercial use included.', '',
    'HOW TO USE THE KIT:',
    '1. Open the PDF you get from Etsy and click the link to your folder.',
    '2. Print the pages you like. Matte photo paper, cardstock or sticker paper all work well. On A4 paper choose "fit to page".',
    '3. Cut around the pieces with small scissors. A thin white edge looks lovely and is much easier to cut.',
    '4. Layer them in your junk journal, tuck the tags into pockets and write on the blank labels.', '',
    'LOVELY FOR: junk journals, scrapbooks, collage art, card making, gift tags, planners, memory books and snail mail.', '',
    'All the pieces share the same colors, so everything matches on the page. Print them as many times as you need.', '',
    'The journal and craft table pictures are digital mockups made to show an idea. No printed or cut item is included.',
  ].join('\n');
};
/** Ilan resimlerinin kisa tanimlari: once 4 tanitim gorseli, sonra sayfalar. */
export const kitAlt = (altBase: string, i: number): string => ([
  altBase + ' what you get, printable pages and number of pieces', altBase + ' pieces glued into a junk journal, digital mockup',
  altBase + ' fussy cut pieces on a craft table, digital mockup', altBase + ' all printable pages in the kit',
][i] || altBase + ' printable page ' + (i - 3) + ' with pieces to cut out').slice(0, 250);
