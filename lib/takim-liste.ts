// =====================================================================
// TAKIM SETI: ayni aileden, giyinik, ayakta duran karakterler (kagit bebek / junk journal icin).
// Saf dosya: veritabani ya da anahtar kullanmaz, panel de ayni listeyi gosterir.
// Elle arastirma, 27 Aralik 2026 (ayda arama / ilan): paper dolls 165.000 / 620 bin,
//   junk journal 90.500 / 718 bin, fussy cut 590 / 60 bin, junk journal ephemera 390 (girmez).
// Adlar bize ait olmali: baska magazalarin takim adlari ve karakterleri kullanilmaz.
// =====================================================================
export const TAKIM_FIYAT = 4.22;

export interface Takim {
  id: string;
  tr: string;
  satir1: string; // kapak ve takim adi, en cok 18 harf
  kelime: string; // Etsy'de aranan ana kelime
  cogul: string;
  kim: string; // kimler: cins, tur
  dunya: string; // ne yaparlar, ne tasirlar
  palet: string; // kiyafet renkleri, butun sette ayni
  renk: [string, string, string]; // defter gorselindeki iki kagit ve bant
  baslik2?: string; // basligin ikinci bolumu, ayni hayvandan ikinci takim ayni basligi almasin
  etiket?: string; // sete ozel ek etiket
  bayram?: string; // Etsy'deki gun adi
}

export const TAKIMLAR: Takim[] = [
  { id: 'kopek', tr: 'Köpek', satir1: 'OLD TOWN DOGS', kelime: 'dog', cogul: 'dogs', kim: 'dogs of clearly different breeds (dachshund, pug, schnauzer, poodle, greyhound, beagle, corgi, bulldog, terrier, spaniel and more)', dunya: 'townsfolk of a small old town: baker, professor, musician, florist, postman, tailor, tea lady, bookseller, traveller, painter', palet: 'mustard, burgundy, forest green, cream and warm brown', renk: ['#547061', '#803c46', '#dea546'] },
  { id: 'kedi', tr: 'Kedi', satir1: 'TEA ROOM CATS', kelime: 'cat', cogul: 'cats', kim: 'cats with clearly different fur (tabby, black, ginger, tuxedo, calico, siamese, grey longhair, white and more)', dunya: 'guests and staff of an old tea room: waitress, pastry cook, poet, piano player, gossiping lady, gentleman with newspaper, chess player', palet: 'dusty blue, plum, antique gold, cream and charcoal', renk: ['#5f7689', '#6d4059', '#c9a24a'] },
  { id: 'tavsan', tr: 'Tavşan', satir1: 'GARDEN BUNNIES', kelime: 'bunny', cogul: 'bunnies', kim: 'bunnies and rabbits with different fur and ears (lop eared, white, brown, grey, spotted, long haired)', dunya: 'gardeners and their neighbours: carrying watering cans, flower baskets, seed packets without writing, jam jars, straw hats, bird houses', palet: 'sage green, dusty rose, butter yellow, cream and soft brown', renk: ['#8a9b78', '#b9838a', '#e3c878'] },
  { id: 'kurbaga', tr: 'Kurbağa', satir1: 'RAINY DAY FROGS', kelime: 'frog', cogul: 'frogs', kim: 'frogs and toads with different skins (smooth green, spotted, warty brown toad, tiny tree frog, big bullfrog)', dunya: 'village people on a rainy day: raincoats, umbrellas, lanterns, fishing rods, letters, picnic baskets, small instruments', palet: 'rust orange, moss green, navy blue, cream and brass', renk: ['#3f5470', '#a85c38', '#cfa14e'] },
  { id: 'ordek', tr: 'Ördek', satir1: 'MARKET DAY DUCKS', kelime: 'duck', cogul: 'ducks', kim: 'ducks and geese with different feathers (white duck, mallard, yellow duckling, runner duck, crested duck, grey goose)', dunya: 'people of a country market: selling eggs, bread, flowers, cheese, honey, carrying baskets, scarves, bonnets and caps', palet: 'navy blue, brick red, straw yellow, cream and grey', renk: ['#44566f', '#9c4a40', '#dcbb62'] },
  { id: 'tilki', tr: 'Tilki', satir1: 'WINTER LANE FOXES', kelime: 'fox', cogul: 'foxes', kim: 'foxes with different fur (red fox, silver fox, white arctic fox, dark cross fox, tiny fennec)', dunya: 'neighbours on a snowy lane in cosy winter clothes: ice skates, lanterns, firewood, hot cocoa, knitting, sledges, old books; no Christmas items', palet: 'pine green, cranberry red, ochre, cream and chocolate brown', renk: ['#4b6656', '#8e3a41', '#d0a04c'] },
  { id: 'fare', tr: 'Fare', satir1: 'LIBRARY MICE', kelime: 'mouse', cogul: 'mice', kim: 'mice with different fur and huge ears (grey, brown, white, spotted, tiny field mouse)', dunya: 'readers and workers of an old library: stacks of blank books, candles, quills, ladders, spectacles, satchels, keys, globes', palet: 'deep teal, oxblood red, old gold, parchment and walnut brown', renk: ['#3f6a6c', '#7b3336', '#c9a45a'] },
  { id: 'ayi', tr: 'Ayı', satir1: 'CABIN ROAD BEARS', kelime: 'bear', cogul: 'bears', kim: 'bears with different fur (brown, black, honey coloured, polar, grizzly, small cub)', dunya: 'people living near a forest road: fishing, honey pots, axes for firewood, camping kettles, accordions, patchwork blankets, berry pails', palet: 'brick red, denim blue, honey yellow, oatmeal and dark brown', renk: ['#53708a', '#97493c', '#dcae55'] },
  // Junk journal alicilarinin sevdigi temalar (komik nineler, cay, sirk, peri, eski konak, Paskalya), bizim hayvanlarimizla
  { id: 'nine', tr: 'Nine kediler', satir1: 'GRANDMA CATS', kelime: 'cat', cogul: 'cats', kim: 'funny old grandmother cats with clearly different fur (tabby, grey longhair, black, ginger, white, calico, siamese)', dunya: 'cheerful grandmothers, all ladies: knitting, baking pies, curlers in the fur, big handbags, reading glasses, slippers, rolling pins, flower pots, tea cups', palet: 'lavender, raspberry pink, moss green, cream and warm grey', renk: ['#857a9e', '#a8506b', '#9aa66a'], baslik2: 'Funny Watercolor Grandma Cats', etiket: 'grandma cat' },
  { id: 'sirk', tr: 'Sirk', satir1: 'LITTLE BIG TOP', kelime: 'circus', cogul: 'animals', kim: 'different animals (bear, elephant, lion, monkey, seal, rabbit, poodle, mouse, giraffe, goat), each kind clearly recognisable', dunya: 'performers of an old travelling circus: ringmaster, juggler, tightrope walker with parasol, strongman, magician, drummer, ticket seller, acrobat; happy and free, no cages, no whips', palet: 'faded red, dusty teal, old gold, cream and dark brown', renk: ['#4f7a7a', '#a8453f', '#d6aa4e'], baslik2: 'Vintage Watercolor Circus Animals', etiket: 'circus animals' },
  { id: 'peri', tr: 'Peri fareler', satir1: 'MEADOW FAIRIES', kelime: 'fairy', cogul: 'mice', kim: 'tiny mice with different fur (grey, brown, white, spotted, golden) with small transparent insect wings', dunya: 'fairies of a flower meadow: petal skirts, acorn hats, dandelion parasols, lantern flowers, berry baskets, leaf capes, tiny watering cans, mushroom stools under the arm', palet: 'moss green, poppy red, violet blue, cream and honey', renk: ['#7f9463', '#b0503f', '#7d7fae'], baslik2: 'Vintage Watercolor Fairy Mice', etiket: 'fairy mouse' },
  { id: 'konak', tr: 'Konak kedileri', satir1: 'MANOR HOUSE CATS', kelime: 'cat', cogul: 'cats', kim: 'elegant cats with clearly different fur (persian, black, tabby, white, siamese, tuxedo, russian blue)', dunya: 'lords, ladies and servants of a Victorian manor: ruffled collars, brocade gowns, top hats, monocles, fans, candlesticks, silver trays, walking canes, hand mirrors', palet: 'deep emerald, wine red, antique gold, ivory and black', renk: ['#2f5d50', '#6e2c3a', '#c6a052'], baslik2: 'Victorian Watercolor Dressed Cats', etiket: 'victorian cat' },
  { id: 'paskalya', tr: 'Paskalya', satir1: 'EASTER MORNING', kelime: 'easter bunny', cogul: 'bunnies', kim: 'bunnies with different fur and ears (lop eared, white, brown, grey, spotted, long haired)', dunya: 'families on Easter morning in their best spring clothes: baskets of painted eggs, tulips, bonnets, ribbons, paint brushes, a chick in the arm, carrot bunches; no crosses', palet: 'duck egg blue, soft coral, butter yellow, cream and leaf green', renk: ['#8fb0ae', '#d08a78', '#e3c56f'], bayram: 'Easter' },
];
export const takimBul = (id: any): Takim | undefined => TAKIMLAR.find((x) => x.id === id);

const buyuk = (x: string) => x.replace(/(^| )[a-z]/g, (y) => y.toUpperCase());
/** "OLD TOWN DOGS" -> "Old Town Dogs" */
export const takimAd = (t: Takim) => buyuk(t.satir1.toLowerCase());
/** Baslik koddan: en cok aranan "paper dolls" onde, sayi hep dogru. */
export const takimBaslik = (t: Takim, adet: number, png: boolean) =>
  adet + ' ' + buyuk(t.kelime) + ' Paper Dolls Clipart ' + (png ? 'PNG' : 'Printable') + ' | ' + (t.baslik2 || 'Vintage Watercolor Dressed ' + buyuk(t.cogul)) + ' | Junk Journal';
export const takimEtiket = (t: Takim) => ['paper dolls', t.kelime + ' paper doll', ...(t.etiket ? [t.etiket] : []), 'fussy cut'];
export const takimNotu = (t: Takim) =>
  'HOW TO USE THEM AS PAPER DOLLS:\nPrint the characters on paper or cardstock at any size you like, cut around them and glue them into journals, cards, tags or scrapbook pages. All ' + takimAd(t) + ' characters share the same colors, so they look like one family on a page.\n\nThe journal and craft table pictures are digital mockups made to show an idea. No printed or cut item is included.';

const GOVDE = 'Storybook clipart, watercolor with messy scratchy black pen and ink linework, wispy uneven ink fur strokes, ';
/** 27 Aralik 2026'da begenilen ornegin tarifi: govde ve zemin sabit, yalniz karakter degisir. */
export const takimPrompt = (t: Takim, karakter: string) =>
  'Quirky whimsical ' + karakter.trim().replace(/^(an?|the) /i, '').replace(/\.*$/, '') + ', standing upright on two legs like a person, full body from head to feet, huge glossy surprised eyes, funny endearing face. ' +
  GOVDE + 'muted vintage palette of ' + t.palet + ', visible pigment blooms, crisp fine detail. Exactly one character, whole figure fully visible, centered with wide empty margins, isolated on a plain pure white background, no shadow, no ground, no text, no letters, no frame, no watermark.';

export const takimSoru = (t: Takim, adet: number) =>
  'Write ' + adet + ' different characters for one matching clipart set called "' + takimAd(t) + '".\nWho: ' + t.kim + '.\nTheir world: ' + t.dunya + '.\n' +
  'Every character stands alone, upright, full body, dressed in complete charming old-fashioned clothes, and holds or carries ONE simple object. All clothes use only these colors: ' + t.palet + '.\n' +
  'Each one must differ clearly from the others in kind, outfit, hat or headwear, object and mood. Spread the kinds evenly, never the same kind twice in a row. ' + (t.id === 'nine' ? '' : 'About half are ladies, half gentlemen. ') + 'Name the color of each garment.\n' +
  'Each "en" is ONE noun phrase of max 40 words that starts with the animal, for example: "dachshund dog wearing a mustard yellow tweed coat with brown buttons, a burgundy knitted scarf, a forest green flat cap and small brown lace-up boots, holding a paper bag of fresh bread".\n' +
  'No second character, no background, no furniture, nothing written on any object. No weapons, alcohol, tobacco, religious or political items. No trademarks, no known characters, no costumes of known characters.\n' +
  'JSON only: {"karakter":"","sahneler":[{"tr":"short Turkish title","en":"English phrase"}]}';

/** Etsy'deki resim aciklamalari, takimGorsel ile ayni sirada. */
export const takimAlt = (altBase: string) => [altBase + ' paper dolls glued into a junk journal, digital mockup', altBase + ' cut out paper dolls on a craft table, digital mockup', altBase + ' all designs in the set'].map((x) => x.slice(0, 250));
