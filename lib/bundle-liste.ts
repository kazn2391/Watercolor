// =====================================================================
// BUNDLE LISTESI: hangi pakete hangi setler girer, alt klasorleri ve Etsy yazilari.
// Setler klasor ADINA bakilarak ayrilir: yapay zeka cagrisi yok, para harcamaz.
// Yeni paket eklemek icin BUNDLELAR'a bir satir eklemek yeterli.
// vaat: baslikta soz verilen sayi. Drive'daki gercek sayi bunun altindaysa taslak acilmaz.
// =====================================================================

export interface Kaynak { id: string; ad: string; adet: number; kat: string; pngId?: string }
export interface Bundle {
  id: string;
  ad: string;            // Drive klasoru
  tr: string;            // panelde gorunen ad
  vaat: number;
  konu: RegExp;
  haric?: RegExp;
  yalnizPng?: boolean;   // kisayollar setin Png klasorune gider
  gruplar: [string, RegExp][];
  digeri: string;        // hicbir gruba girmeyenler
  baslik: string;        // en cok 140 harf
  tanitim: string;
  etiket: string[];      // 13 tane, en cok 20 harf
  fiyat: number;
}

/** Marka ve unlu adi gecen setler hicbir pakete girmez. */
export const MARKA = /peppa|elvis|ghibli|gr[ie]n?c+h?mas|\bgrinch|lal?ubu|labubu|v[ao]l[kc]s?wagen|\btrump\b|banksy|blythe|disney|barbie|pokemon|hello kitty|snoopy|mickey|bluey|\bvw\b/i;

/** Set olmayan ara klasorler. */
const ARA = /^(png|jpe?gs?|pngs|jpg\.|svg|video|low quality|animated|raw|all raw|pages|transparent|high.*|untitled.*|png trans.*|jpg (high|with).*|with background|(colorful|white) background|add2?|ephemera|emphemeras|ephemera pages|art|woman|nature|clipart|nursery|halloween|christmas|religious|peeking|animal art|suzycard|sublimation|weeding|meslek|junk kournal|bday|set 2 gifts|whimsical quirky|pixel sets|card designs|1- ?new designs|1 - new designs|\d bundle)$/i;
export const araMi = (ad: string) => ARA.test(ad.trim());

/** Klasor adindaki cizim sayisi: "#1046 - 16 Whimsical Cat..." -> 16. Yazmiyorsa 0. */
export function adetBul(ad: string): number {
  let s = ad.replace(/[\u200b\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^#?\d{3,4}\s*-/.test(s)) s = s.replace(/^#?\d{3,4}\s*-\s*(?=\D*\d)/, '').replace(/^-+\s*/, '');
  s = s.replace(/^#\d+\s*-?\s*/, '');
  let m = s.match(/^(\d{1,3})\+?(?!\d)/);
  if (m && Number(m[1]) >= 3 && Number(m[1]) <= 600) return Number(m[1]);
  m = s.match(/(?:^|\D)(\d{1,3})\+?\s*(?:png|jpg|set|abstract|colorful|watercolor|$)/i);
  if (m && Number(m[1]) >= 5 && Number(m[1]) <= 600 && !/70s/.test(s)) return Number(m[1]);
  return 0;
}

/** Musterinin gorecegi kisayol adi: bastaki ic numara atilir. */
export function kisayolAdi(ad: string): string {
  const s = ad.replace(/[\u200b\u00a0]/g, ' ').replace(/^\s*#?\d{3,4}\s*-+\s*(?=\S)/, '').replace(/^\s*#\d+\s*-?\s*/, '').replace(/\s*\(?\s*digital download\s*\)?\s*/gi, ' ').replace(/[\s,|:)]+$/, '').replace(/\s+/g, ' ').trim();
  return (s || ad).slice(0, 120);
}

/** Konu aramasinda kullanilan yazi: SEO kuyrugu ("... for Junk Journals") atilir, ana klasor eklenir. */
export function aramaYazisi(k: Kaynak): string {
  return k.ad
    .replace(/(\|\s*)?(for\s+)?(cards?\s*&\s*)?(digital |printable )?(scrapbook(ing)?\s+)?junk journal(s|ing)?(\s*&\s*[\w ]+)?(\s+(crafts?|stickers?|planner stickers?|pages|cards?))?\s*$/i, '')
    .replace(/\|\s*(scrapbook crafts?|scrapbook journal)\s*$/i, '') + ' #' + k.kat.toLowerCase();
}

const KEDI = /\bcats?\b|kitt(en|y)|kittens|tabby|catstanbul|feline/i;
const KUS = /\bbirds?\b|birda|\bowls?\b|hum+ingbirds?|himmingbirs|robin|cardinal|parrot|macaw|sparrow|songbird|bluebird|peacock|flamingo|toucan|canary|\bswan\b/i;
const CIFTLIK = /\bcows?\b|highland|\bbulls?\b|\byak\b|calf|\bsheeps?\b|\blambs?\b|\bram\b|\bfarm\b|chick(en|s)?\b|rooster|roaster|\bhens?\b|goose|duck|\bpigs?\b|goats?\b|donkey|horses?\b|alpaca|llama/i;
const ORMAN = /\bfox(es)?\b|\bbears?\b|raccoon|hedgehog|\bdeer\b|squirrel|squriel|woodland|forest animal|otters?\b|\bmice\b|mouse|ferret|mink|\bwolf\b|capybara|panda|bunn(y|ies)|rabbits?|rabit|frogs?\b|toad/i;
const KOPEK = /\bdogs?\b|pupp(y|ies)|\bpup\b|chihuahua|\bpugs?\b|terrier|dachshund|griffon|doberman|bulldog/i;
const VAHSI = /safari|lion|elephant|monkey|jungle|kangaroo|chameleon|gecko|lizard|hippo|penguin|ostrich|turtle|animals?\b|fish|whale|octopus|axolotl|snail|ladybug|\bbees?\b|dragon|snake|\bbugs?\b|sea creature|hamster/i;
const CICEK = /flower|floral|botanical|daisy|cherry blossom|chery blossom|sakura|bouquet|bouqet|wildflower|lavender|poppy|lotus|orchid|lilac|hydrangea/i;
const KADIN = /\bwom[ae]n\b|\blad(y|ies)\b|\bfashion\b|goddess|ballerina|\bfemale\b|feminine|\bqueen\b/i;
const birles = (...r: RegExp[]) => new RegExp(r.map((x) => x.source).join('|'), 'i');

const NOEL = /christmas|chrisymas|santa|snowm[ae]n|gingerbread|reindeer|poinsettia|pointcelia/i;
const CADI = /hal+owe+n|witch|ghost|pumpkin|spooky|haunted|skeleton/i;
const DOGUM = /birth ?day|\bbday\b|cake/i;
const ASK = /valentine|\blove\b|heart|romantic|couple/i;
const BAHAR = /easter|eastern|spring|bunn(y|ies)|patrick|clover|lucky|shamrock|irish|baby chick/i;

export const BUNDLELAR: Bundle[] = [
  {
    id: 'cats', ad: '8000+ Cats', tr: 'Kediler', vaat: 8000, fiyat: 14.9, konu: KEDI, digeri: '12 - Abstract & Watercolor Cats',
    gruplar: [
      ['05 - Halloween & Christmas Cats', birles(NOEL, CADI, /winter|holiday|monster/i)],
      ['09 - Party & Love Cats', birles(DOGUM, ASK, /bride|wedding|party/i)],
      ['10 - Spring & Easter Cats', BAHAR],
      ['06 - Ink & Line Art Cats', /line ?art|\bink\b|sketch|one line|tattoo|minimal|scribble/i],
      ['02 - Books & Coffee Cats', /\bbook|reading|library|coffee|tea ?cup|typewriter|cozy|yarn|stationery|envelope|letter/i],
      ['11 - Girls & Cats', /\bgirls?\b|\bwom[ae]n\b|\blady\b|friend/i],
      ['08 - Travel & Beach Cats', /paris|new york|london|istanbul|city|beach|surf|snorkel|scuba|hero|nurse|chef|jobs|\bcar\b|truck|summer|sunglasses|glasses/i],
      ['04 - Moon & Fantasy Cats', /galaxy|cosmic|celestial|moon|fantasy|magical|mystic|space|psychedelic|psy\b|butterfly|rainbow|fractal/i],
      ['03 - Vintage & Gold Cats', /vintage|victorian|royal|gentleman|wine|portrait|retro|scandi|drinking|luxury|jewel|gold|islamic|art nouveau/i],
      ['01 - Peeking & Funny Cats', /peek|funny|quirky|grumpy|scruffy|silly|bored|chubby|punk|cool|cartoon|kawaii|pixel|cute|eyes?\b/i],
      ['07 - Floral & Folk Art Cats', /floral|flower|folk|botanical|daisy|patchwork|boho|garden|vase/i],
    ],
    baslik: '8000+ Cat Clipart Mega Bundle | Growing Collection Lifetime Access | Quirky Watercolor Cats | JPG PNG Commercial Use',
    tanitim: 'Every cat we have ever designed, in one place: peeking cats, grumpy cats, book lover cats, floral folk art cats, Halloween and Christmas cats, fine line ink cats and many more.',
    etiket: ['cat clipart bundle', 'cat mega bundle', 'watercolor cat', 'quirky cat clipart', 'funny cat png', 'black cat clipart', 'cat lover gift', 'junk journal cat', 'cat sublimation', 'cat line art', 'peeking cat', 'commercial use', 'christmas cat'],
  },
  {
    id: 'png', ad: '8000+ PNG Only', tr: 'Yalnız şeffaf PNG', vaat: 8000, fiyat: 14.9, konu: /./, yalnizPng: true, digeri: '10 - More Designs',
    gruplar: [
      ['01 - Cats', KEDI], ['02 - Dogs', KOPEK], ['06 - Christmas & Halloween', birles(NOEL, CADI)], ['07 - Birthday & Love', birles(DOGUM, ASK, /wedding|bride/i)],
      ['03 - Farm Animals', CIFTLIK], ['04 - Birds & Woodland', birles(KUS, ORMAN, VAHSI)], ['08 - Women & Girls', birles(KADIN, /\bgirls?\b/i)],
      ['05 - Flowers', CICEK], ['09 - Words & Sayings', /typography|word|sublimation|teacher|nurse|doctor|mama|blessed|boss/i],
    ],
    baslik: '8000+ PNG Clipart Mega Bundle | Transparent Background | Growing Lifetime Access | Sublimation Sticker Shirt Designs',
    tanitim: 'Only transparent PNG files, no white boxes to remove. Made for people who print: shirts, mugs, tumblers, stickers and planner pages.',
    etiket: ['png bundle', 'png clipart bundle', 'sublimation bundle', 'transparent png', 'sublimation png', 'sticker png bundle', 'shirt designs png', 'mega png bundle', 'tumbler png', 'commercial use png', 'watercolor png', 'mug designs png', 'print on demand'],
  },
  {
    id: 'women', ad: '5000+ Women', tr: 'Kadınlar', vaat: 5000, fiyat: 12.9, konu: KADIN, digeri: '08 - More Women',
    gruplar: [
      ['06 - Praying & Celestial', /pray|celestial|goddess|moon|angel|spiritual|yoga|medita/i], ['05 - Birthday & Party', birles(DOGUM, /party|champagne|wine|celebrat/i)], ['07 - Women & Animals', birles(KEDI, KOPEK, KUS)],
      ['03 - Fashion & Glam', /fashion|glam|elegant|couture|dress|ballerina|paris|retro/i], ['02 - Butterfly Women', /butterfl/i], ['04 - Line Art Women', /line ?art|lineart|\bink\b|sketch|scribble/i], ['01 - Floral Women', CICEK],
    ],
    baslik: '5000+ Woman Clipart Mega Bundle | Growing Lifetime Access | Floral Boho Fashion Watercolor Women | JPG PNG Commercial Use',
    tanitim: 'Floral faces, butterfly women, fashion sketches, praying women, boho goddesses and elegant birthday ladies in one growing folder.',
    etiket: ['woman clipart', 'floral woman clipart', 'fashion clipart', 'boho woman png', 'watercolor woman', 'woman face art', 'afro woman clipart', 'butterfly woman', 'feminine clipart', 'clipart bundle', 'line art woman', 'commercial use', 'birthday woman'],
  },
  {
    id: 'valentine', ad: '1500+ Valentine & Love', tr: 'Sevgililer ve aşk', vaat: 1500, fiyat: 9.9, konu: ASK, haric: NOEL, digeri: '05 - More Love Designs',
    gruplar: [['01 - Cats in Love', KEDI], ['02 - Animals in Love', birles(KOPEK, KUS, CIFTLIK, ORMAN, VAHSI)], ['03 - Couples & People', /couple|girl|wom[ae]n|kids|fairy|partner/i], ['04 - Hearts & Flowers', birles(CICEK, /heart|jar/i)]],
    baslik: '1500+ Valentine Clipart Mega Bundle | Growing Lifetime Access | Love Animals Hearts Couples | JPG PNG Commercial Use',
    tanitim: 'Cats in love, dogs with hearts, love birds, flower jars and sweet couples, ready for Valentine cards, gift tags and stickers.',
    etiket: ['valentine clipart', 'valentine bundle', 'love clipart', 'heart clipart', 'valentine cat', 'valentine png', 'love animals', 'valentines day card', 'valentine sticker', 'watercolor heart', 'clipart bundle', 'commercial use', 'love birds clipart'],
  },
  {
    id: 'easter', ad: '2500+ Easter & Spring', tr: 'Paskalya ve bahar', vaat: 2500, fiyat: 10.9, konu: BAHAR, digeri: '06 - More Spring',
    gruplar: [['05 - St Patricks Day', /patrick|clover|lucky|shamrock|irish|leprechaun/i], ['01 - Easter Bunnies', /bunn(y|ies)|rabbit/i], ['02 - Easter Eggs & Chicks', /egg|chick|basket/i], ['03 - Spring Animals', birles(KEDI, KUS, CIFTLIK, ORMAN, VAHSI)], ['04 - Spring Girls & Flowers', birles(KADIN, CICEK, /girl|kids|child|fairy/i)]],
    baslik: '2500+ Easter Spring Clipart Mega Bundle | Growing Lifetime Access | Bunny Chick Eggs Flowers | JPG PNG Commercial Use',
    tanitim: 'Easter bunnies, chicks, decorated eggs, spring kittens, floral girls and lucky clover designs for the whole season.',
    etiket: ['easter clipart', 'easter bundle', 'easter bunny clipart', 'spring clipart', 'bunny clipart', 'easter egg clipart', 'easter png', 'spring flowers', 'easter chick', 'st patricks clipart', 'watercolor easter', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'farm', ad: '2500+ Farm Animals', tr: 'Çiftlik hayvanları', vaat: 2500, fiyat: 10.9, konu: CIFTLIK, digeri: '06 - More Farm Friends',
    gruplar: [['01 - Highland Cows & Cows', /\bcows?\b|highland|\bbulls?\b|\byak\b|calf/i], ['02 - Sheep & Lambs', /sheep|lamb|\bram\b/i], ['03 - Chickens & Roosters', /chick|rooster|roaster|\bhens?\b/i], ['04 - Geese & Ducks', /goose|duck/i], ['05 - Horses & Donkeys', /horse|donkey/i]],
    baslik: '2500+ Farm Animal Clipart Mega Bundle | Highland Cow Sheep Chicken Goose | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Highland cows, sheep, chickens, geese, horses and donkeys: quirky, peeking, floral and holiday versions.',
    etiket: ['farm animal clipart', 'highland cow clipart', 'sheep clipart', 'chicken clipart', 'cow clipart bundle', 'goose clipart', 'farm bundle', 'highland cow png', 'watercolor cow', 'farmhouse clipart', 'peeking cow', 'funny farm animals', 'commercial use'],
  },
  {
    id: 'ink', ad: '2500+ Ink & Line Art', tr: 'Çizgi ve mürekkep', vaat: 2500, fiyat: 10.9, konu: /line ?art|lineart|\bink\b|sketch|one line|tattoo|scribble|charcoal|single line|#line art/i, digeri: '05 - More Ink Designs',
    gruplar: [['01 - Ink Cats', KEDI], ['02 - Ink Animals & Birds', birles(KOPEK, KUS, CIFTLIK, ORMAN, VAHSI)], ['03 - Line Art Women', birles(KADIN, /girl|face|eye|hand|couple/i)], ['04 - Ink Botanicals', birles(CICEK, /moon|tree/i)]],
    baslik: '2500+ Line Art Clipart Mega Bundle | Ink Sketch Fine Line Tattoo Style | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Fine line cats, inky animals, sketchy birds, one line faces and botanical drawings for journals, stickers and minimalist prints.',
    etiket: ['line art clipart', 'ink sketch clipart', 'fine line tattoo', 'line art bundle', 'tattoo flash', 'minimalist clipart', 'black white clipart', 'one line art', 'ink illustration', 'sketch clipart', 'planner stickers', 'junk journal art', 'commercial use'],
  },
  {
    id: 'fantasy', ad: '2500+ Fairy & Fantasy', tr: 'Peri, ejderha, mantar', vaat: 2500, fiyat: 10.9, konu: /fairy|fairies|dragon|unicorn|magical|fantasy|mythic|princess|mermaid|gnome|mushroom|enchanted/i, haric: KEDI, digeri: '05 - More Fantasy',
    gruplar: [['01 - Fairies & Princesses', /fairy|fairies|princess/i], ['02 - Dragons & Unicorns', /dragon|unicorn/i], ['03 - Gnomes & Mushrooms', /gnome|mushroom/i], ['04 - Fantasy Animals & Forests', birles(KUS, CIFTLIK, ORMAN, VAHSI, /forest|tree/i)]],
    baslik: '2500+ Fairy Fantasy Clipart Mega Bundle | Dragon Unicorn Gnome Mushroom | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Fairies, baby dragons, unicorns, gnomes, mushroom houses and magical forests.',
    etiket: ['fairy clipart', 'fantasy clipart', 'dragon clipart', 'unicorn clipart', 'gnome clipart', 'mushroom clipart', 'fairy bundle', 'princess clipart', 'magical clipart', 'whimsical clipart', 'fairytale clipart', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'flowers', ad: '2000+ Flowers', tr: 'Çiçekler', vaat: 2000, fiyat: 10.9, konu: CICEK, haric: birles(KEDI, KADIN, KOPEK, CIFTLIK, ORMAN, /girl|fairy|angel|afro|penguin|elephant|lion/i), digeri: '05 - More Florals',
    gruplar: [['04 - Birthday & Love Flowers', birles(DOGUM, ASK)], ['02 - Vases, Jars & Trucks', /vase|jar|truck|pot\b|planter|envelope|door|cottage/i], ['03 - Birds & Butterflies', birles(KUS, /butterfl/i)], ['01 - Bouquets & Wildflowers', /bouquet|wildflower|daisy|poppy|blossom|spring|garden|lavender|lilac|lotus|flower/i]],
    baslik: '2000+ Flower Clipart Mega Bundle | Watercolor Wildflower Bouquets | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Wildflower bouquets, vases, flower trucks, daisies, cherry blossoms and floral wreaths for cards, invitations and journals.',
    etiket: ['flower clipart', 'floral bundle', 'watercolor flowers', 'wildflower clipart', 'bouquet clipart', 'botanical clipart', 'daisy clipart', 'floral png', 'wedding florals', 'flower bundle', 'spring flowers', 'junk journal floral', 'commercial use'],
  },
  {
    id: 'birthday', ad: '2000+ Birthday', tr: 'Doğum günü', vaat: 2000, fiyat: 10.9, konu: DOGUM, digeri: '05 - More Birthday',
    gruplar: [['01 - Birthday Animals', birles(KEDI, KOPEK, KUS, CIFTLIK, ORMAN, VAHSI)], ['04 - Birthday Cards & Flowers', birles(CICEK, /card|word/i)], ['02 - Birthday Women', KADIN], ['03 - Birthday Girls & Kids', /girl|kids?|boy|child|fairy|angel|princess/i]],
    baslik: '2000+ Birthday Clipart Mega Bundle | Funny Animals Cake Girls Cards | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Funny birthday cats and cows, elegant cake ladies, party girls and floral birthday cards: a card for everyone you know.',
    etiket: ['birthday clipart', 'birthday bundle', 'happy birthday png', 'birthday card making', 'birthday cat', 'birthday cake png', 'birthday girl png', 'funny birthday', 'party clipart', 'birthday woman', 'birthday animals', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'birds', ad: '1500+ Birds', tr: 'Kuşlar', vaat: 1500, fiyat: 9.9, konu: KUS, haric: /crow autmn/i, digeri: '05 - More Birds',
    gruplar: [['01 - Owls', /\bowls?\b/i], ['02 - Hummingbirds', /hum+ingbird|himmingbirs/i], ['04 - Christmas & Winter Birds', birles(NOEL, /robin|cardinal|winter/i)], ['03 - Birds & Flowers', CICEK]],
    baslik: '1500+ Bird Clipart Mega Bundle | Owl Hummingbird Robin Cardinal | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Grumpy owls, hummingbirds, robins, cardinals, parrots and quirky little songbirds in watercolor and ink.',
    etiket: ['bird clipart', 'bird clipart bundle', 'owl clipart', 'hummingbird clipart', 'watercolor bird', 'robin clipart', 'cardinal clipart', 'quirky bird', 'bird png', 'junk journal birds', 'songbird clipart', 'parrot clipart', 'commercial use'],
  },
  {
    id: 'peeking', ad: '1500+ Peeking Animals', tr: 'Peeking', vaat: 1500, fiyat: 9.9, konu: /peek|#peeking arts/i, digeri: '05 - More Peeking',
    gruplar: [['01 - Peeking Cats', KEDI], ['02 - Peeking Farm Animals', CIFTLIK], ['03 - Peeking Wild & Woodland', birles(KOPEK, KUS, ORMAN, VAHSI)], ['04 - Peeking Kids & Santas', /girl|child|kid|santa|gnome|snowman/i]],
    baslik: '1500+ Peeking Animal Clipart Mega Bundle | Peekaboo Cat Cow Sheep | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Our signature style: curious cats, cows, sheep and friends peeking over the edge. Perfect for pockets, cards and borders.',
    etiket: ['peeking animals', 'peekaboo clipart', 'peeking cat', 'peeking cow', 'peeking clipart', 'funny animal clipart', 'highland cow peeking', 'animal bundle', 'junk journal pocket', 'peeking sheep', 'quirky animals', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'halloween', ad: '1500+ Halloween', tr: 'Halloween', vaat: 1500, fiyat: 9.9, konu: birles(CADI, /tric or threat|\bboo\b/i), digeri: '05 - More Halloween',
    gruplar: [['01 - Halloween Cats', KEDI], ['02 - Halloween Animals', birles(KOPEK, KUS, CIFTLIK, ORMAN, VAHSI)], ['03 - Witches & Girls', birles(KADIN, /witch|girl|afro/i)], ['04 - Pumpkins & Haunted Houses', /pumpkin|house|ghost|shop/i]],
    baslik: '1500+ Halloween Clipart Mega Bundle | Witch Cat Pumpkin Ghost | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Witchy cats, cute ghosts, pumpkins, haunted houses and spooky girls for the whole season.',
    etiket: ['halloween clipart', 'halloween bundle', 'witch clipart', 'halloween cat', 'pumpkin clipart', 'spooky clipart', 'halloween png', 'cute halloween', 'ghost clipart', 'witchy clipart', 'halloween stickers', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'animals', ad: '9000+ Animals', tr: 'Bütün hayvanlar (kedisiz)', vaat: 9000, fiyat: 14.9, konu: birles(KOPEK, KUS, CIFTLIK, ORMAN, VAHSI), haric: KEDI, digeri: '08 - More Animals',
    gruplar: [['07 - Christmas & Holiday Animals', birles(NOEL, CADI)], ['01 - Farm Animals', CIFTLIK], ['02 - Dogs', KOPEK], ['03 - Birds', KUS], ['05 - Bunnies', /bunn(y|ies)|rabbit|rabit/i], ['04 - Woodland Animals', ORMAN], ['06 - Safari & Ocean', VAHSI]],
    baslik: '9000+ Animal Clipart Mega Bundle | Dog Cow Bird Bunny Fox Owl | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Dogs, highland cows, sheep, birds, bunnies, foxes, bears, frogs and ocean friends. Every animal except our cats, which have their own bundle.',
    etiket: ['animal clipart', 'animal mega bundle', 'watercolor animals', 'quirky animals', 'woodland clipart', 'farm animal clipart', 'dog clipart', 'bird clipart', 'bunny clipart', 'cute animal png', 'funny animals', 'nursery animals', 'commercial use'],
  },
  {
    id: 'holidays', ad: '10000+ Holidays All Year', tr: 'Bütün özel günler', vaat: 10000, fiyat: 14.9, digeri: '08 - More Holidays',
    konu: birles(ASK, BAHAR, CADI, NOEL, DOGUM, /4th|\bjuly\b|mother'?s?\b|\bmom\b|mama|father|\bdad\b|new year|wedding|weeding|bride|autumn|winter/i),
    gruplar: [['01 - Christmas & Winter', birles(NOEL, /winter|new year/i)], ['02 - Halloween & Autumn', birles(CADI, /autumn/i)], ['03 - Valentine & Love', ASK], ['04 - Easter & Spring', BAHAR], ['05 - Birthday', DOGUM], ['06 - Mothers & Fathers Day', /mother|\bmom\b|mama|father|\bdad\b/i], ['07 - Wedding & Celebrations', /wedding|weeding|bride|4th|july/i]],
    baslik: '10000+ Holiday Clipart Mega Bundle | Christmas Halloween Easter Valentine Birthday | Growing Lifetime Access | JPG PNG',
    tanitim: 'One purchase for the whole year: Christmas, Halloween, Valentine, Easter, birthdays, Mothers Day and weddings, each in its own folder.',
    etiket: ['holiday clipart', 'holiday bundle', 'christmas clipart', 'halloween clipart', 'easter clipart', 'valentine clipart', 'birthday clipart', 'seasonal clipart', 'card making bundle', 'mothers day clipart', 'watercolor holiday', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'cards', ad: '5000+ Card Making', tr: 'Kart yapanlar', vaat: 5000, fiyat: 12.9, digeri: '07 - More Card Art',
    konu: birles(DOGUM, ASK, /mother|\bmom\b|mama|wedding|weeding|bride|thank|bouquet|envelope|cards? (clipart|\(|designs?|set)|birthday card|wreath|vase/i),
    gruplar: [['01 - Birthday Cards', DOGUM], ['02 - Love & Valentine', ASK], ['03 - Mothers Day', /mother|\bmom\b|mama/i], ['04 - Wedding', /wedding|weeding|bride/i], ['05 - Envelopes & Letters', /envelope|letter/i], ['06 - Bouquets & Wreaths', CICEK]],
    baslik: '5000+ Card Making Clipart Mega Bundle | Birthday Love Wedding Thank You | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Made for card makers: birthday animals, hearts, bouquets, envelopes, brides and Mothers Day designs sorted by occasion.',
    etiket: ['card making clipart', 'card making bundle', 'birthday card art', 'greeting card png', 'love clipart', 'wedding clipart', 'mothers day clipart', 'floral clipart', 'printable cards', 'envelope clipart', 'cardmaker gift', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'junk', ad: '5000+ Junk Journal', tr: 'Junk journal', vaat: 5000, fiyat: 12.9, digeri: '07 - More Journal Art',
    konu: /ephemera|emphemera|#junk journaling|envelope|stationery|\btags?\b|vintage|botanical|\bbooks?\b|bookish|letters?\b|typewriter|sewing|apothecary|aporachy|papers?\b|steampunk|victorian|cottagecore|cottage|patchwork|quilt/i,
    gruplar: [['01 - Ephemera & Papers', /ephemera|emphemera|paper|stationery|\btags?\b|pages?\b|kit\b|#junk journaling/i], ['02 - Envelopes & Letters', /envelope|letter|typewriter/i], ['03 - Books & Reading', /\bbook|bookish|reading|library/i], ['04 - Vintage & Victorian', /vintage|victorian|steampunk|retro|aporachy|apothecary|sewing/i], ['05 - Botanical & Cottagecore', birles(CICEK, /cottage/i)], ['06 - Patchwork & Quilt', /patchwork|quilt/i]],
    baslik: '5000+ Junk Journal Mega Bundle | Ephemera Vintage Botanical Cottagecore | Growing Lifetime Access | Printable JPG PNG',
    tanitim: 'Ephemera, vintage papers, envelopes, tags, book lovers, botanicals and cottagecore characters for a lifetime of pages.',
    etiket: ['junk journal bundle', 'junk journal kit', 'ephemera printable', 'vintage ephemera', 'junk journal pages', 'scrapbook bundle', 'cottagecore clipart', 'botanical ephemera', 'envelope clipart', 'digital ephemera', 'book lover clipart', 'printable journal', 'commercial use'],
  },
  {
    id: 'girls', ad: '5000+ Whimsical Girls & Kids', tr: 'Tuhaf kızlar ve çocuklar', vaat: 5000, fiyat: 12.9, konu: /\bgirls?\b|\bkids?\b|\bchild(ren)?\b|\bboys?\b|fairy|angel/i, digeri: '07 - More Whimsical Kids',
    gruplar: [['06 - Holiday Girls', birles(NOEL, CADI, /easter|patrick/i)], ['05 - Birthday Girls', DOGUM], ['01 - Girls & Their Pets', birles(KEDI, KOPEK, KUS)], ['02 - Fairies & Angels', /fairy|angel/i], ['03 - Coffee, Books & Hobbies', /\bbook|coffee|reading|music|guitar|artist|school|student|yoga|travel|pastry/i], ['04 - Flower Girls', CICEK]],
    baslik: '5000+ Whimsical Girl Clipart Mega Bundle | Quirky Kids Fairy Angel | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Big eyes, messy buns and flowers everywhere: whimsical girls with cats, fairies, little angels and cozy coffee girls.',
    etiket: ['whimsical girl', 'girl clipart', 'quirky girl clipart', 'fairy clipart', 'angel clipart', 'girl and cat', 'kids clipart', 'nursery clipart', 'flower girl clipart', 'storybook clipart', 'cute girl png', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'nursery', ad: '4000+ Nursery & Baby', tr: 'Bebek odası', vaat: 4000, fiyat: 12.9, konu: /nursery|baby|babies|\bcute\b|safari|unicorn|baby dragon|bunn(y|ies)|panda|penguin|kawaii|princess|teddy|\blamb|sleeping|kindergarten|#nursery/i, haric: birles(CADI, /wine|cocktail/i), digeri: '06 - More Nursery',
    gruplar: [['01 - Bunnies', /bunn(y|ies)|rabbit/i], ['03 - Princess, Unicorn & Dragon', /unicorn|dragon|princess|fairy/i], ['04 - Kittens & Puppies', birles(KEDI, KOPEK)], ['02 - Baby Animals', birles(CIFTLIK, ORMAN, KUS, VAHSI, /teddy/i)], ['05 - Kawaii', /kawaii|\bcute\b/i]],
    baslik: '4000+ Nursery Clipart Mega Bundle | Baby Animals Bunny Teddy Unicorn | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Soft and sweet: baby animals, bunnies, teddy bears, unicorns and little dragons for nursery prints, baby showers and kids rooms.',
    etiket: ['nursery clipart', 'baby animal clipart', 'baby shower clipart', 'nursery bundle', 'bunny clipart', 'teddy bear clipart', 'unicorn clipart', 'safari animals', 'cute animals png', 'kids room decor', 'nursery wall art', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'cottage', ad: '3000+ Cottagecore', tr: 'Cottagecore', vaat: 3000, fiyat: 10.9, konu: /cottage|mushroom|gnome|frogs?\b|toad|hedgehog|snail|bunn(y|ies)|fairy|wildflower|tea ?cup|garden|patchwork|quilt|daisy|forest|woodland/i, digeri: '06 - More Cottagecore',
    gruplar: [['01 - Mushrooms & Gnomes', /mushroom|gnome|snail/i], ['02 - Frogs & Hedgehogs', /frog|toad|hedgehog/i], ['03 - Bunnies & Woodland', birles(ORMAN, /forest/i)], ['05 - Fairies & Tea Time', /fairy|tea ?cup/i], ['04 - Wildflowers & Gardens', birles(CICEK, /garden|cottage/i)]],
    baslik: '3000+ Cottagecore Clipart Mega Bundle | Mushroom Frog Gnome Bunny | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Mushroom houses, frogs in boots, gnomes, hedgehogs, bunnies, wildflowers and tea cups from a slower, softer world.',
    etiket: ['cottagecore clipart', 'mushroom clipart', 'frog clipart', 'gnome clipart', 'woodland clipart', 'cottagecore bundle', 'wildflower clipart', 'hedgehog clipart', 'fairy clipart', 'bunny clipart', 'junk journal kit', 'watercolor clipart', 'commercial use'],
  },
  {
    id: 'boho', ad: '2500+ Boho & Mystical', tr: 'Boho ve mistik', vaat: 2500, fiyat: 10.9, konu: /celestial|mystic|\bmoon|goddess|galaxy|cosmic|zodiac|yoga|meditat|mandala|witch|boho|bohemian|crystal|\bhands?\b|lotus|dreamcatcher|spiritual|hamsa|oracle|#celestial|#spiritual/i, haric: /jesus|christian|cross\b|virgin/i, digeri: '05 - More Boho',
    gruplar: [['01 - Moon & Celestial', /celestial|\bmoon|galaxy|cosmic|star/i], ['02 - Goddess & Boho Women', birles(KADIN, /pray|girl/i)], ['03 - Witchy', /witch|crystal|oracle|mystic/i], ['04 - Yoga, Lotus & Mandala', /yoga|lotus|mandala|medita|hands?\b/i]],
    baslik: '2500+ Boho Mystical Clipart Mega Bundle | Celestial Moon Goddess Witchy | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Moon goddesses, celestial cats, witchy girls, yoga poses, lotus and mandala designs for dreamy, spiritual projects.',
    etiket: ['celestial clipart', 'boho clipart', 'mystical clipart', 'moon clipart', 'witchy clipart', 'goddess clipart', 'yoga clipart', 'boho bundle', 'spiritual clipart', 'mandala clipart', 'galaxy clipart', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'cozy', ad: '2500+ Books, Coffee & Cozy', tr: 'Kitap ve kahve', vaat: 2500, fiyat: 10.9, konu: /\bbook|bookish|reading|library|coffee|tea ?cup|\btea\b|mug|cozy|bakery|baker|pastry|kitchen|cake|sweater|scarf/i, digeri: '05 - More Cozy',
    gruplar: [['01 - Book Lovers', /\bbook|bookish|reading|library/i], ['02 - Coffee & Tea', /coffee|\btea|mug/i], ['04 - Baking & Kitchen', /bak(er|ing)|pastry|kitchen|cake/i], ['03 - Cozy Animals', birles(KEDI, KOPEK, KUS, CIFTLIK, ORMAN, VAHSI)]],
    baslik: '2500+ Book Coffee Cozy Clipart Mega Bundle | Reading Cat Bookish Animals | Growing Lifetime Access | JPG PNG Commercial',
    tanitim: 'For readers and coffee people: library cats, bookish animals, cozy sweaters, tea cups and sweet baking scenes.',
    etiket: ['book clipart', 'bookish clipart', 'coffee clipart', 'reading cat', 'book lover png', 'cozy clipart', 'library clipart', 'coffee cat', 'reading girl', 'bookmark designs', 'bookish bundle', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'winter', ad: '4500+ Autumn & Winter', tr: 'Sonbahar ve kış', vaat: 4500, fiyat: 10.9, konu: birles(NOEL, CADI, /autumn|\bfall\b|winter|snow|gnome|scarf|sweater|holiday|penguin/i), digeri: '05 - More Seasonal',
    gruplar: [['01 - Christmas Animals', new RegExp('(?=.*(' + NOEL.source + '))(?=.*(' + birles(KEDI, KOPEK, KUS, CIFTLIK, ORMAN, VAHSI).source + '))', 'i')], ['02 - Santa, Snowman & Gnomes', birles(NOEL, /gnome/i)], ['03 - Halloween', CADI], ['04 - Autumn & Winter Animals', birles(KEDI, KOPEK, KUS, CIFTLIK, ORMAN, VAHSI)]],
    baslik: '4500+ Autumn Winter Clipart Mega Bundle | Christmas Halloween Santa Gnome | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'From the first pumpkin to the last snowflake: Halloween, cozy autumn animals, gnomes, Santas and Christmas cats.',
    etiket: ['christmas clipart', 'winter clipart', 'autumn clipart', 'halloween clipart', 'gnome clipart', 'santa clipart', 'christmas bundle', 'fall clipart', 'christmas animals', 'snowman clipart', 'holiday clipart', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'woodland', ad: '2000+ Woodland Animals', tr: 'Orman hayvanları', vaat: 2000, fiyat: 10.9, konu: ORMAN, digeri: '06 - More Woodland',
    gruplar: [['01 - Bunnies', /bunn(y|ies)|rabbit|rabit/i], ['02 - Foxes & Raccoons', /fox|raccoon/i], ['03 - Bears & Pandas', /bear|panda/i], ['04 - Deer & Hedgehogs', /deer|hedgehog|squirrel|otter/i], ['05 - Frogs', /frog|toad/i]],
    baslik: '2000+ Woodland Animal Clipart Mega Bundle | Fox Bear Bunny Deer Frog | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Foxes, bears, bunnies, deer, hedgehogs, raccoons and frogs in watercolor, ink and quirky storybook styles.',
    etiket: ['woodland clipart', 'woodland animals', 'fox clipart', 'bear clipart', 'bunny clipart', 'deer clipart', 'hedgehog clipart', 'frog clipart', 'forest animals', 'woodland nursery', 'watercolor animals', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'folk', ad: '2000+ Folk Art & Abstract', tr: 'Halk sanatı ve soyut', vaat: 2000, fiyat: 10.9, konu: /folk|patchwork|mosaic|quilt|embroider|mandala|abstract|klimt|mediteranian/i, digeri: '05 - More Folk & Abstract',
    gruplar: [['01 - Folk Art Cats', KEDI], ['02 - Folk Art Animals', birles(KOPEK, KUS, CIFTLIK, ORMAN, VAHSI)], ['03 - Abstract Women & Eyes', birles(KADIN, /girl|face|eye/i)], ['04 - Folk Florals & Quilts', birles(CICEK, /quilt|heart|butterfl/i)]],
    baslik: '2000+ Folk Art Clipart Mega Bundle | Patchwork Abstract Cats Animals | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Colorful folk art cats, patchwork animals, abstract faces, embroidered florals and quilt hearts.',
    etiket: ['folk art clipart', 'folk art cat', 'patchwork clipart', 'abstract clipart', 'folk art animals', 'embroidery style', 'scandinavian folk', 'colorful clipart', 'boho folk art', 'folk art bundle', 'abstract cat', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'travel', ad: '2000+ Beach, Summer & Travel', tr: 'Yaz, deniz, seyahat', vaat: 2000, fiyat: 10.9, konu: /beach|summer|ocean|\bsea|turtle|surf|nautical|whale|fish\b|\bkoi\b|lemon|shell|amalfi|paris|new york|los angeles|london|istanbul|tokyo|travel|city|greece|egypt|berlin|\brome\b|italy|amsterdam|algeria|marrakech|türkiye|miami/i, digeri: '05 - More Summer',
    gruplar: [['01 - Beach Animals', new RegExp('(?=.*(beach|summer|surf|snorkel|scuba|sunglass|lemonade))(?=.*(' + birles(KEDI, KOPEK, KUS, CIFTLIK, ORMAN, VAHSI).source + '))', 'i')], ['02 - Paris & Cities', /paris|new york|los angeles|london|istanbul|tokyo|city|berlin|\brome\b|amsterdam|miami/i], ['03 - Travel & Countries', /travel|greece|egypt|italy|algeria|marrakech|türkiye|amalfi/i], ['04 - Ocean & Nautical', /ocean|\bsea|turtle|nautical|whale|fish|koi|shell/i]],
    baslik: '2000+ Summer Beach Travel Clipart Mega Bundle | Paris Ocean Surf Animals | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Surfing cats, beach animals, sea turtles, Paris cafes, city skylines and vintage travel ephemera.',
    etiket: ['beach clipart', 'summer clipart', 'travel clipart', 'paris clipart', 'ocean clipart', 'sea turtle clipart', 'city clipart', 'summer sublimation', 'beach animals', 'coastal clipart', 'summer bundle', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'faith', ad: '1000+ Faith & Angels', tr: 'Dua ve melekler', vaat: 1000, fiyat: 9.9, konu: /pray|angel|jesus|\bcross\b|christian|faith|blessed|virgin|heaven|\bdove/i, haric: /los angeles/i, digeri: '05 - More Faith',
    gruplar: [['01 - Praying Women', birles(KADIN, /afro/i)], ['02 - Angels', /angel/i], ['03 - Crosses & Jesus', /cross|jesus|virgin|mary|christian/i], ['04 - Letters to Heaven', /heaven|dove|memorial/i]],
    baslik: '1000+ Faith Clipart Mega Bundle | Praying Woman Angel Cross | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Praying women, gentle angels, floral crosses and memorial designs for church groups, prayer journals and heartfelt cards.',
    etiket: ['christian clipart', 'praying woman', 'angel clipart', 'faith clipart', 'cross clipart', 'afro praying woman', 'religious clipart', 'prayer journal', 'floral cross png', 'memorial clipart', 'faith bundle', 'clipart bundle', 'commercial use'],
  },
  {
    id: 'fashion', ad: '1500+ Fashion & Glam', tr: 'Moda ve şıklık', vaat: 1500, fiyat: 9.9, konu: /fashion|\bglam|champagne|couture|elegant (woman|women|girl|dress|bday|black|party|stylish)|ballerina|ballet|bride|\bwine\b|perfume|cocktail|parisian|jewel|luxury/i, digeri: '06 - More Glam',
    gruplar: [['05 - Fashion Cats', KEDI], ['01 - Birthday & Champagne', birles(DOGUM, /champagne|wine|cocktail|party/i)], ['02 - Ballerinas & Brides', /ballerina|ballet|bride|wedding/i], ['03 - Paris & Retro', /paris|retro/i], ['04 - Fashion Sketches', /fashion|dress|couture|glam/i]],
    baslik: '1500+ Fashion Clipart Mega Bundle | Glam Birthday Woman Ballerina Bride | Growing Lifetime Access | JPG PNG Commercial Use',
    tanitim: 'Champagne ladies, Paris chic, ballerinas, brides and couture sketches for invitations, planners and boutique branding.',
    etiket: ['fashion clipart', 'glam clipart', 'fashion girl clipart', 'birthday woman', 'ballerina clipart', 'champagne clipart', 'fashion sketch', 'paris fashion', 'bride clipart', 'boutique clipart', 'elegant woman', 'clipart bundle', 'commercial use'],
  },
];

export const bundleBul = (id: string): Bundle => {
  const b = BUNDLELAR.find((x) => x.id === id);
  if (!b) throw new Error('Böyle bir paket yok');
  return b;
};

export interface Plan { gruplar: { ad: string; setler: Kaynak[] }[]; set: number; cizim: number; png: number }

/** Paketin setleri, alt klasorlere ayrilmis. Her set paketin icinde yalniz bir kez gecer. */
export function planla(b: Bundle, hepsi: Kaynak[]): Plan {
  const g = new Map<string, Kaynak[]>();
  [...b.gruplar.map((x) => x[0]), b.digeri].sort().forEach((x) => g.set(x, []));
  let set = 0, cizim = 0, png = 0;
  for (const k of hepsi) {
    const y = aramaYazisi(k);
    if (MARKA.test(k.ad) || !b.konu.test(y) || (b.haric && b.haric.test(y)) || (b.yalnizPng && !k.pngId)) continue;
    const ad = (b.gruplar.find((x) => x[1].test(y)) || [b.digeri])[0];
    g.get(ad)!.push(k);
    set++;
    // Sayisi yazmayan klasor en az sayilir: vaat edilen sayi hep altta kalsin
    cizim += k.adet || 5;
    if (k.pngId) png += k.adet || 5;
  }
  return { gruplar: [...g].filter((x) => x[1].length).map(([ad, setler]) => ({ ad, setler })), set, cizim, png };
}

const asagi = (n: number) => (n >= 1000 ? Math.floor(n / 500) * 500 : Math.floor(n / 100) * 100);

/** Etsy aciklamasi: gercek sayilardan kurulur. */
export function bundleAciklama(b: Bundle, p: Plan, aiNotu: string): string {
  const png = asagi(p.png);
  return [
    b.baslik.split('|').slice(0, 1).join('').trim().toUpperCase() + ', GROWING COLLECTION', '',
    'WHAT YOU GET: ' + b.vaat + '+ DESIGNS',
    ...(b.yalnizPng ? ['• ' + b.vaat + '+ PNG files (transparent background)']
      : ['• High resolution JPG files', ...(png >= 100 ? ['• ' + png + '+ of the designs also come as transparent PNG files'] : []), '• Please note: not every set includes PNG files']),
    '• ' + p.gruplar.length + ' neatly sorted folders, so you find what you need in seconds', '',
    'BUY ONCE, KEEP IT FOR LIFE',
    '• This is a growing collection: new matching sets are added to the same folder', '• Your link stays the same, there is nothing to buy again', '',
    b.tanitim, '',
    "WHAT'S INSIDE", ...p.gruplar.map((g) => '• ' + g.ad.replace(/^\d+ - /, '')), '',
    'HOW IT WORKS', '1. Download the PDF from Etsy right after your purchase', '2. Click the button in the PDF, your Google Drive folder opens', '3. Open a folder, then open any set', '4. Press "Download all" inside the set, or pick single designs', '',
    'Please download set by set: Google Drive cannot zip the whole collection at once.', 'You do not need a Google account to open the folder. We recommend downloading the sets you love to your own computer.', '',
    'COMMERCIAL USE INCLUDED', 'Use the designs in the products you make and sell: cards, journals, stickers, prints, shirts, mugs and more. Please do not resell or share the files or the folder link as they are.', '',
    'Instant digital download, no physical item will be shipped.',
  ].join('\n') + '\n' + aiNotu;
}
