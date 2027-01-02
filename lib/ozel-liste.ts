// =====================================================================
// OZEL SETLER: kadin setleri ve soyut (abstract) sulu boya hayvanlar, ikisinin de 8 resimlik denemesi.
// Cizim tarifinin govdesi sabit, yalniz kim oldugu degisir. Kadin tarzi 1 Ocak 2027'de begenildi.
// Saf dosya: veritabani ya da anahtar kullanmaz, panel de ayni listeyi gosterir.
// Elle arastirma, 1 Ocak 2027 (ayda arama / ilan): praying clipart 8.100 / 5.464 (ocakta 12.100),
//   woman clipart 8.100 / 80.649 (martta 12.100), faith clipart 1.300 / 25.619, woman face clipart 390 / 2.830,
//   watercolor cat 5.400 / 60-87 bin, abstract cat 1.000 / 40.106, abstract clipart 480 / 84 bin, floral cat 140 / 112 bin,
//   watercolor splash clipart 20  -> soyut setlerde ana kelime "watercolor cat", "abstract" ikinci
// =====================================================================
export interface DenemeTarzi { tr: string; resimler: { tr: string; en: string }[] }

const SULU = 'Loose expressive watercolor illustration with fine black ink linework, wet pigment blooms, soft splashes and drips, crisp detail in the face. ';
const SON = ' Natural adult proportions, calm beautiful believable face, symmetrical eyes. Exactly one woman, isolated on a plain pure white background, wide empty margins, nothing cropped, no text, no letters, no signature, no frame, no watermark.';
const EL = ' Simple natural hands, palms flat against each other, fingers straight and close together, five fingers on each hand.';

const KADIN_DENEME: DenemeTarzi[] = [
  {
    tr: 'Dua eden kadın', resimler: [
      { tr: 'Çiçek saçlı, profilden', en: SULU + 'A grown Black woman in her thirties in side profile, eyes gently closed, peaceful face, hands pressed together in prayer in front of her chin, big round afro hair filled with coral, yellow and violet flowers and two small butterflies, gold hoop earring, mustard yellow dress, half figure from the waist up.' + EL + SON },
      { tr: 'Gümüş saçlı nine', en: SULU + 'An elderly woman of about seventy with silver hair in a loose bun, soft wrinkles and a quiet smile, eyes closed, hands pressed together in prayer at her chest, lavender knitted shawl over a cream blouse, small blue and white wildflowers around her shoulders, half figure from the waist up.' + EL + SON },
      { tr: 'Diz çökmüş, kır çiçekleri', en: SULU + 'A grown woman kneeling in side view, full figure, long wavy auburn hair, head bowed, eyes closed, hands pressed together in prayer, long flowing white and sage green dress, meadow flowers in pink, blue and yellow growing around her knees.' + EL + SON },
    ],
  },
  {
    tr: 'Çiçekli yüz', resimler: [
      { tr: 'Mor ve mercan', en: SULU + 'Abstract portrait of a beautiful grown woman, face in three quarter view, clear eyes looking at the viewer, full soft lips, thin sketchy ink lines flowing out into unfinished hair, large abstract flowers in violet, coral and peach painted over one side of her face and hair.' + SON },
      { tr: 'Yarısı çiçek', en: SULU + 'Portrait of a beautiful grown woman seen from the front, one half of her face is finely drawn with one open eye, the other half dissolves into big teal, turquoise and orange poppies and leaves, short dark hair fading into paint splashes.' + SON },
    ],
  },
  {
    tr: 'İnce çizgi', resimler: [
      { tr: 'Siyah çizgi, pembe leke', en: 'Delicate minimalist hand drawn line art, thin confident black ink lines on white. Side profile of a grown woman with a closed eye and long lashes, elegant neck, her hair made of line drawn peonies, leaves and buds, one single soft blush pink watercolor stain behind the flowers.' + SON },
    ],
  },
  {
    tr: 'Şık ve buketli', resimler: [
      { tr: 'Kucağında dev buket', en: SULU + 'Joyful grown woman with curly brown hair walking, full figure from head to shoes, hugging one huge bouquet of pink peonies and tulips with both arms, knee length dusty rose dress, both feet in small matching heels, a few petals falling.' + SON },
      { tr: 'Şapka ve gözlük', en: SULU + 'Stylish grown woman, head and shoulders, wide brim black hat, large round dark sunglasses, glossy red lips, black turtleneck, one gold earring, chin slightly up, blush pink and gold paint splashes behind her.' + SON },
    ],
  },
];

const SOYUT = 'Expressive abstract watercolor splash art with fine black ink linework. ';
const SOYUT_SON = ' Realistic glossy detailed eyes with sharp highlights are the focus, finely drawn nose and fur or feathers near the eyes, everything else dissolves into loose wet color stains, soft pigment blooms, drips running down at the bottom, fine ink splatter, long thin sweeping ink lines. Elegant and dreamy, not a cartoon. Exactly one animal, correct anatomy, isolated on a plain pure white background, wide empty margins, no text, no letters, no signature, no frame, no watermark.';
const SOYUT_DENEME: DenemeTarzi[] = [
  {
    tr: 'Kedi', resimler: [
      { tr: 'Tek göz ve kuş', en: 'Large face of a grey and white tabby cat in three quarter view, one huge turquoise eye, pink nose, long whiskers, loose orange five petal flowers and violet buds on thin ink twigs around the forehead, a small blue black bird perched on top of the head, stains in orange, coral, violet, emerald and soft turquoise.' },
      { tr: 'Renklerden doğan', en: 'Front view face of a white cat with two emerald green eyes, half of the head made of fiery orange and red stains, the other half of violet and deep teal stains, a few small leaves and flowers growing behind the ears.' },
    ],
  },
  { tr: 'Köpek', resimler: [{ tr: 'Golden', en: 'Large face of a golden retriever dog in three quarter view, warm amber eyes looking at the viewer, black nose, loose yellow and coral flowers on thin ink twigs over one ear, a butterfly near the eye, stains in golden yellow, coral, turquoise and violet.' }] },
  { tr: 'At', resimler: [{ tr: 'Rüzgarlı yele', en: 'Head and neck of a white horse in side view, calm dark eye, long mane flowing into wild stains of blue, turquoise, violet and coral, loose poppies and ink twigs woven into the mane.' }] },
  { tr: 'Baykuş', resimler: [{ tr: 'Turuncu gözlü', en: 'Front view face and shoulders of an owl, two huge orange eyes, ink feathers fading into stains of teal, violet, pink and gold, small violet flowers and leaves around the head.' }] },
  { tr: 'Kurt', resimler: [{ tr: 'Mavi gözlü', en: 'Large face of a grey wolf in three quarter view, ice blue eyes, ink fur fading into stains of deep blue, emerald, violet and orange, loose white and orange flowers at the neck.' }] },
  { tr: 'Aslan', resimler: [{ tr: 'Çiçek yele', en: 'Front view face of a male lion, golden eyes, the mane made of loose orange, red and magenta flowers, leaves and wet stains in gold, coral and turquoise.' }] },
  { tr: 'Sinek kuşu', resimler: [{ tr: 'Çiçeğe konan', en: 'One hummingbird in flight in side view, full body with open wings, shiny emerald and violet feathers, one glossy dark eye, its beak near one big loose coral flower, stains in turquoise, violet, coral and yellow behind the wings.' }] },
].map((t) => ({ ...t, resimler: t.resimler.map((r) => ({ tr: r.tr, en: SOYUT + r.en + SOYUT_SON })) }));

/** 8 resimlik denemeler: yalniz bakmak icin, taslaga gitmez, yapay zekaya yazi yazdirmaz. */
export const DENEMELER = {
  deneme_kadin: { ad: 'Kadın denemesi', satir1: 'PRAYING WOMEN', tarif: 'Elegant watercolor clipart of grown women: praying women, floral faces, line art profile, women with flowers', tarzlar: KADIN_DENEME },
  deneme_soyut: { ad: 'Soyut deneme', satir1: 'ABSTRACT ANIMALS', tarif: 'Abstract watercolor splash portraits of animals with flowers and ink lines: cat, dog, horse, owl, wolf, lion, hummingbird', tarzlar: SOYUT_DENEME },
};
export const denemeBul = (id: any) => DENEMELER[id as keyof typeof DENEMELER];
export const denemeResim = (id: any): { tr: string; en: string }[] => (denemeBul(id)?.tarzlar || []).flatMap((t) => t.resimler.map((r) => ({ tr: t.tr + ': ' + r.tr, en: r.en })));

// ---------------------------------------------------------------- 30'luk setler
export interface OzelSet {
  id: string;
  grup: 'kadin' | 'soyut';
  tr: string;
  satir1: string; // kapak, en cok 18 harf
  satir2: string;
  kelime: string; // Etsy'de aranan ana kelime
  baslik: string; // basligin "Clipart PNG" den sonraki bolumu
  etiket: string[]; // cok aranan sabit etiketler
  ruh: string; // lib/etiket.ts RUHLAR icinden
  kim: string;
  dunya: string;
  palet: string;
  ornek: string;
  el?: boolean; // eller birlesik: el tarifi eklenir
  cizgi?: boolean; // ince cizgi tarzi, sulu boya degil
  tarz?: 'altin'; // kendi tarifi olan sanatsal tarz
}

function SOYUT_RENK() { return 'every picture has its own bold mix of three or four colors: orange, coral, violet, emerald, turquoise, magenta, golden yellow, deep blue'; }
function SOYUT_DUNYA(k: string) { return 'dreamy ' + k + ' portraits: extreme close-up of half the face with one huge eye, three quarter view, front view, side profile, head tilted, looking up; color stains take the place of fur at the edges, loose five petal flowers, buds and twigs at the forehead, ear or neck, sometimes a small bird, butterfly, moth or feather.'; }
const INANC = 'About one in four wears a small plain cross necklace. No other religious symbol, nothing written anywhere.';
export const OZEL_SETLER: OzelSet[] = [
  {
    id: 'dua', grup: 'kadin', tr: 'Dua eden kadın', satir1: 'PRAYING WOMEN', satir2: 'CLIPART', kelime: 'praying woman', ruh: 'boho', el: true,
    baslik: 'Watercolor Floral Faith Women | Christian Junk Journal', etiket: ['praying clipart', 'faith clipart', 'christian clipart', 'praying women png'],
    kim: 'grown women of clearly different ages (20 to 80), skin tones, face shapes, hair colors and hair styles', palet: 'varied soft colors: coral, sage green, lavender, sky blue, mustard, cream',
    dunya: 'quiet prayer: eyes closed or looking up, standing, sitting or kneeling, side profile, three quarter or front view, close portraits and full figures; flowers in the hair, flower crowns, shawls, knitwear, simple long dresses, meadow flowers, butterflies, a white dove, a candle. ' + INANC,
    ornek: 'a young freckled woman with long ginger braids and a daisy crown, eyes closed, hands pressed together in prayer at her chest, wearing a sky blue linen dress, two white butterflies beside her, half figure',
  },
  {
    id: 'siyah', grup: 'kadin', tr: 'Dua eden siyah kadın', satir1: 'BLACK WOMEN', satir2: 'PRAYING CLIPART', kelime: 'black woman praying', ruh: 'boho', el: true,
    baslik: 'Watercolor Floral Afro Women | Faith Art', etiket: ['praying clipart', 'black woman clipart', 'afro woman png', 'faith clipart', 'black church lady'],
    kim: 'grown Black women of clearly different ages (20 to 80), brown skin tones, face shapes and hair (round afro, long braids, locs, short natural hair, curly bun, silver curls, colorful head wraps)', palet: 'warm rich colors: mustard, coral, emerald, royal purple, turquoise, gold',
    dunya: 'quiet prayer: eyes closed or looking up, standing, sitting or kneeling, side profile, three quarter or front view, close portraits and full figures; flowers in the hair, head wraps, gold hoop earrings, elegant church hats, patterned dresses, shawls, butterflies. ' + INANC,
    ornek: 'a mature Black woman with silver locs and a purple head wrap, eyes closed, gentle smile, hands pressed together in prayer under her chin, gold hoop earrings, emerald green dress, half figure in three quarter view',
  },
  {
    id: 'nine', grup: 'kadin', tr: 'Dua eden nine', satir1: 'PRAYING GRANDMAS', satir2: 'CLIPART', kelime: 'praying grandma', ruh: 'cottagecore', el: true,
    baslik: 'Watercolor Elderly Church Ladies | Faith Junk Journal', etiket: ['praying clipart', 'church lady clipart', 'elderly woman png', 'faith clipart', 'grandma clipart'],
    kim: 'elderly women of 65 to 90 with clearly different skin tones, faces, wrinkles, hair (white bun, silver curls, short grey bob, long grey braid, head scarf), some with round glasses', palet: 'gentle cottage colors: lavender, dusty rose, moss green, cream, denim blue',
    dunya: 'quiet prayer at home and in the garden: sitting in a chair, standing, kneeling, close portraits; knitted cardigans, shawls, aprons, pearl necklaces, church hats, small wildflowers, a closed plain book on the lap, a candle, a tea cup beside her, a small bird. ' + INANC,
    ornek: 'an elderly woman with a short grey bob and round glasses, soft wrinkles, eyes closed, hands pressed together in prayer at her chest, moss green cardigan over a cream blouse, pearl necklace, pink roses at her shoulder, half figure',
  },
  {
    id: 'yuz', grup: 'kadin', tr: 'Çiçekli yüz', satir1: 'FLORAL FACES', satir2: 'WOMAN CLIPART', kelime: 'woman face', ruh: 'boho',
    baslik: 'Abstract Watercolor Floral Portraits | Junk Journal', etiket: ['floral woman clipart', 'floral woman png', 'woman clipart', 'floral face png'],
    kim: 'beautiful grown women with clearly different faces, ages, skin tones, eye colors, hair colors and hair styles', palet: 'every picture has its own bold pair of flower colors: violet and coral, teal and orange, pink and gold, blue and yellow, red and black, peach and green',
    dunya: 'artistic face portraits: three quarter, front and side profile, looking at the viewer, looking away or eyes closed; large loose flowers painted over one side of the face or growing out of the hair, a butterfly over one eye, petals, leaves, paint splashes, unfinished sketch lines. Only head, neck and shoulders',
    ornek: 'a woman with deep brown skin and short black curls in three quarter view, calm hazel eyes looking at the viewer, huge loose blue and yellow iris flowers painted over her left cheek and hair, sketch lines fading at the shoulders',
  },
  {
    id: 'buket', grup: 'kadin', tr: 'Buketli kadın', satir1: 'WOMEN & FLOWERS', satir2: 'CLIPART', kelime: 'floral woman', ruh: 'wildflower',
    baslik: 'Watercolor Ladies with Bouquets | Mothers Day Cards', etiket: ['mothers day clipart', 'womens day clipart', 'woman clipart', 'flower lady clipart'],
    kim: 'happy grown women of clearly different ages (20 to 75), skin tones, body types, hair colors and hair styles', palet: 'fresh spring colors: dusty rose, butter yellow, sage green, sky blue, lilac, cream',
    dunya: 'joyful flower moments: hugging a huge bouquet, carrying a flower basket, a flower bicycle basket held in the arms, watering can, smelling a rose, flower crown, tulips behind the back, wrapped bouquet as a gift, straw hat; mostly full figure from head to shoes with both shoes visible, some half figures',
    ornek: 'a curvy woman of about fifty with a silver bob, laughing, walking in side view, full figure, carrying a straw basket full of yellow tulips, wearing a sky blue wrap dress and white sneakers',
  },
  {
    id: 'moda', grup: 'kadin', tr: 'Şık kadın', satir1: 'FASHION WOMEN', satir2: 'CLIPART', kelime: 'fashion woman', ruh: 'fashion',
    baslik: 'Watercolor Glam Ladies with Hats | Sublimation Art', etiket: ['fashion clipart', 'woman clipart', 'fashion girl clipart', 'glam clipart'],
    kim: 'stylish grown women with clearly different ages, skin tones, faces, hair colors and hair styles', palet: 'black and cream with one strong accent in each picture: red, blush pink, gold, emerald or cobalt blue',
    dunya: 'elegant fashion portraits and figures: wide brim hats, berets, large sunglasses, head scarves, turtlenecks, trench coats, tailored suits, evening dresses, pearl necklaces, bold earrings, handbags without logos, red lips, paint splashes behind. Tasteful full outfits',
    ornek: 'a Black woman with a sleek high bun, side profile, oversized gold earrings, emerald green turtleneck, glossy red lips, chin slightly up, gold and green paint splashes behind her, head and shoulders',
  },
  {
    id: 'cizgi', grup: 'kadin', tr: 'İnce çizgi kadın', satir1: 'LINE ART WOMEN', satir2: 'CLIPART', kelime: 'woman line art', ruh: 'boho', cizgi: true,
    baslik: 'Minimalist Floral Face Portraits | Junk Journal', etiket: ['woman face clipart', 'floral line art', 'line art clipart', 'woman face png'],
    kim: 'grown women with clearly different faces, head shapes, ages and hair styles', palet: 'black lines and exactly one soft watercolor stain in each picture: blush pink, peach, sage green, lavender, sky blue or gold',
    dunya: 'minimal portraits: side profile, three quarter, front view, head tilted back, looking down; eyes closed or open; hair made of peonies, roses, leaves, wildflowers, feathers or birds; some with a hat, an earring, a hand near the face, a butterfly',
    ornek: 'a woman with a long neck in three quarter view, eyes closed, a loose bun made of line drawn roses and eucalyptus leaves, one drop earring, a soft sage green watercolor stain behind the flowers',
  },
  // Sanatsal ikili, 2 Ocak 2027: goddess clipart 90-320 arama / 3.696 ilan, art nouveau clipart 70-170 / 1.557, fairy clipart 5.400-8.100 / 33-38 bin
  {
    id: 'altin', grup: 'kadin', tr: 'Altın tanrıça', satir1: 'GOLDEN GODDESS', satir2: 'CLIPART', kelime: 'goddess', ruh: 'boho', tarz: 'altin',
    baslik: 'Gold Art Nouveau Floral Women Portraits | Junk Journal', etiket: ['art nouveau clipart', 'woman clipart', 'goddess art png', 'celestial woman png', 'boho woman clipart'],
    kim: 'beautiful grown women with clearly different ages (20 to 70), skin tones, faces, hair colors and hair styles', palet: 'antique gold and cream with two rich colors in each picture: emerald, teal, deep blue, burgundy, violet, peacock green, coral',
    dunya: 'timeless art nouveau portraits: a round disc of gold mosaic circles, moon phases, stars, sun rays, leaves or peacock feathers behind the head, big flowers such as lilies, irises, poppies, magnolias or wisteria, long flowing curling hair, patterned robes with gold leaf ornament, bare neck and shoulders covered by the robe, ornate earrings; front, three quarter and side profile, eyes open, closed or looking up. Mostly head and shoulders, some half figures. The round disc is only an ornament, not a religious sign',
    ornek: 'a woman of about forty with warm olive skin and long curling copper hair in side profile, eyes closed, a round disc of gold leaves and white magnolias behind her head, teal robe with gold leaf ornament, long gold earring, head and shoulders',
  },
  {
    id: 'peri', grup: 'kadin', tr: 'Çiçek perisi', satir1: 'FLOWER FAIRIES', satir2: 'CLIPART', kelime: 'fairy', ruh: 'fantasy',
    baslik: 'Watercolor Floral Fairy Women | Fantasy Junk Journal', etiket: ['flower fairy clipart', 'fairycore clipart', 'fantasy clipart', 'fairy art png', 'fairy junk journal'],
    kim: 'grown woman fairies of clearly different ages (25 to 70), skin tones, body types, hair colors and hair styles', palet: 'every fairy wears the colors of her own flower: bluebell, poppy, lavender, sunflower, rose, daisy, iris, wisteria, orchid, autumn leaves, snowdrop, fern',
    dunya: 'dreamy flower fairies: two big open translucent butterfly wings with fine ink veins, long flowing dresses made of petals or leaves, flower crowns; standing, walking, sitting on one big flower or a mushroom, kneeling, floating; holding one thing such as a long flower stem, a small lantern, a basket of petals, a little bird on the hand. Mostly full figure with the whole dress and both wings visible, some half figures. Tasteful full dresses',
    ornek: 'a fairy of about sixty with long silver hair and a crown of lavender, deep brown skin, three quarter view, full figure, two big open violet butterfly wings with fine ink veins, long flowing dress made of lavender petals, holding a small glowing lantern',
  },
  // Soyut: kim = hayvanin cesitleri
  {
    id: 's_kedi', grup: 'soyut', tr: 'Kedi', satir1: 'ABSTRACT CATS', satir2: 'FLORAL CLIPART', kelime: 'watercolor cat', ruh: 'boho',
    baslik: 'Abstract Floral Splash Cat Portraits | Junk Journal', etiket: ['cat clipart', 'abstract cat', 'abstract cat clipart', 'floral cat clipart', 'cat png'],
    kim: 'one cat: tabby, white, black, ginger, calico, siamese, grey longhair, tuxedo, russian blue, bengal, maine coon and more, with clearly different eye colors', palet: SOYUT_RENK(),
    dunya: SOYUT_DUNYA('cat') + ' Some show the whole cat: sitting in side view, curled up asleep, stretching, looking over the shoulder',
    ornek: 'a grey and white tabby cat, large face in three quarter view, one huge turquoise eye, pink nose, orange flowers and violet buds on ink twigs at the forehead, a small blue black bird on top, stains in orange, violet and emerald',
  },
  {
    id: 's_kopek', grup: 'soyut', tr: 'Köpek', satir1: 'ABSTRACT DOGS', satir2: 'FLORAL CLIPART', kelime: 'watercolor dog', ruh: 'boho',
    baslik: 'Abstract Floral Splash Dog Portraits | Junk Journal', etiket: ['dog clipart', 'abstract dog', 'dog portrait png', 'floral dog clipart', 'dog png'],
    kim: 'one dog, a different breed each time: golden retriever, german shepherd, husky, dachshund, border collie, pug, labrador, poodle, beagle, corgi, boxer, dalmatian, french bulldog, spaniel, greyhound and more', palet: SOYUT_RENK(),
    dunya: SOYUT_DUNYA('dog') + ' Some show the whole dog: sitting in side view, running, lying down',
    ornek: 'a husky dog, front view face, one ice blue and one brown eye, black nose, loose coral poppies and ink twigs behind the ears, a yellow butterfly near the cheek, stains in deep blue, turquoise and coral',
  },
  {
    id: 's_at', grup: 'soyut', tr: 'At', satir1: 'ABSTRACT HORSES', satir2: 'FLORAL CLIPART', kelime: 'watercolor horse', ruh: 'boho',
    baslik: 'Abstract Floral Splash Horse Portraits | Junk Journal', etiket: ['horse clipart', 'abstract horse', 'floral horse png', 'horse png'],
    kim: 'one horse: white, black, chestnut, grey, palomino, pinto, bay, friesian with long mane, foal, and more', palet: SOYUT_RENK(),
    dunya: 'dreamy horse art: head and neck in side view, three quarter or front view, an extreme close-up of one eye, mane flowing in the wind and turning into color stains, flowers and twigs woven into the mane, birds or butterflies; some whole horses running, rearing or grazing with correct four legs',
    ornek: 'a black friesian horse, head and neck in side view, calm glossy eye, long mane flowing into violet, blue and magenta stains, white and coral flowers on thin ink twigs woven into the mane, two small birds above',
  },
  {
    id: 's_kus', grup: 'soyut', tr: 'Kuş', satir1: 'ABSTRACT BIRDS', satir2: 'FLORAL CLIPART', kelime: 'watercolor bird', ruh: 'boho',
    baslik: 'Abstract Floral Owl Hummingbird Splash Art | Junk Journal', etiket: ['bird clipart', 'hummingbird clipart', 'owl clipart', 'abstract bird png', 'bird png'],
    kim: 'one bird, a different kind each time: owl, hummingbird, peacock, parrot, robin, cardinal, blue jay, heron, swan, eagle, kingfisher, crow, flamingo, finch, swallow and more', palet: SOYUT_RENK(),
    dunya: 'dreamy bird art: close-up of the head, whole bird on a thin flowering ink branch, in flight with open wings, looking back over the shoulder; feathers ending in color stains, loose flowers, leaves and sweeping ink lines',
    ornek: 'a hummingbird in flight in side view, open wings, shiny emerald and violet feathers, glossy dark eye, beak near one big loose coral flower, stains in turquoise, violet and yellow behind the wings',
  },
  {
    id: 's_vahsi', grup: 'soyut', tr: 'Vahşi hayvan', satir1: 'ABSTRACT WILDLIFE', satir2: 'FLORAL CLIPART', kelime: 'watercolor animal', ruh: 'boho',
    baslik: 'Abstract Floral Lion Wolf Fox Tiger Splash | Junk Journal', etiket: ['animal clipart', 'lion clipart', 'wolf clipart', 'abstract animal png', 'fox clipart'],
    kim: 'one wild animal, a different kind each time: lion, lioness, wolf, tiger, fox, leopard, deer, stag, elephant, giraffe, zebra, bear, panda, hare, lynx, black panther, otter, raccoon and more', palet: SOYUT_RENK(),
    dunya: SOYUT_DUNYA('animal') + ' A few show the whole animal standing or walking in side view',
    ornek: 'a grey wolf, large face in three quarter view, ice blue eyes, ink fur fading at the neck, loose white and orange flowers on ink twigs under the chin, a small moth at the ear, stains in deep blue, emerald and orange',
  },
  {
    id: 's_kelebek', grup: 'soyut', tr: 'Kelebek', satir1: 'ABSTRACT BUTTERFLY', satir2: 'FLORAL CLIPART', kelime: 'butterfly', ruh: 'boho',
    baslik: 'Watercolor Abstract Floral Splash Butterflies | Junk Journal', etiket: ['butterfly clipart', 'butterfly png', 'abstract butterfly', 'floral butterfly'],
    kim: 'one butterfly or moth, a clearly different wing shape and pattern each time: monarch, blue morpho, swallowtail, peacock butterfly, luna moth, glasswing, painted lady and more', palet: SOYUT_RENK(),
    dunya: 'dreamy butterfly art: seen from above with both wings open, side view with folded wings, in flight at an angle, resting on one loose flower; finely inked wing veins near the body, wing edges dissolving into color stains, drips and petals, thin sweeping ink lines and small buds',
    ornek: 'a blue morpho butterfly seen from above with both wings open, fine black ink veins, wing tips dissolving into turquoise, violet and coral stains, small orange flowers and buds on ink twigs under the lower wings',
  },
];
export const ozelBul = (id: any): OzelSet | undefined => OZEL_SETLER.find((x) => x.id === id);

// Ornegi 2 Ocak 2027'de cizilip gosterilen tarif
const ALTIN = 'Art Nouveau inspired illustration, flowing elegant dark ink contour lines, soft watercolor skin and hair, flat decorative patterns in shimmering antique gold, rich color and cream. ';
const CIZGI = 'Delicate minimalist hand drawn line art, thin confident black ink lines on white, a lot of empty space. ';
export const ozelPrompt = (t: OzelSet, sahne: string) => {
  const k = sahne.trim().replace(/\.*$/, ''), x = k.charAt(0).toUpperCase() + k.slice(1) + '.';
  return t.grup === 'soyut' ? SOYUT + x + SOYUT_SON : (t.cizgi ? CIZGI : t.tarz === 'altin' ? ALTIN : SULU) + x + (t.el ? EL : '') + SON;
};

export const ozelSoru = (t: OzelSet, adet: number) => {
  const soyut = t.grup === 'soyut';
  return 'Write ' + adet + ' different ' + (soyut ? 'pictures' : 'women') + ' for one matching ' + (soyut ? 'abstract ' : '') + 'watercolor clipart set.\nWho: ' + t.kim + '.\n' + (soyut ? 'Look and poses: ' : 'What they do: ') + t.dunya + '.\nColors: ' + t.palet + '.\n' +
    (soyut
      ? 'Each picture shows exactly ONE animal. Every picture must differ clearly from the others in kind or fur, eye color, view, flowers and color mix: always state all of them. About two thirds are large faces. Never the same view twice in a row. Keep each picture simple.\n'
      : 'Each picture shows exactly ONE grown woman, alone. ' + (t.el ? 'In every picture both hands are pressed together in prayer, so nothing is held in the hands. ' : '') +
        'Every woman must differ clearly from the others: always state age or life stage, skin tone, hair color and hair style, the view and pose, the clothes with colors and one or two small details. Never the same hair and skin combination twice, never the same pose twice in a row. Keep each picture simple.\n') +
    'Each "en" is ONE noun phrase of max 45 words starting with "a" or "an", for example: "' + t.ornek + '".\n' +
    (soyut ? 'Calm, noble or dreamy mood. No people, no clothes, no funny faces, no landscape, nothing that looks like blood or injury: call red stains coral or orange. '
      : 'Tasteful complete clothing, calm or happy mood. No children, no men, no background scenery, no furniture except one chair where it is needed, no celebrities, no political items. ') + 'No text, no logos, no known characters.\n' +
    'JSON only: {"karakter":"","sahneler":[{"tr":"short Turkish title","en":"English phrase"}]}';
};

const buyuk = (x: string) => x.replace(/(^| )[a-z]/g, (y) => y.toUpperCase());
/** Baslik koddan: aranan kelime onde, sayi hep dogru. */
export const ozelBaslik = (t: OzelSet, adet: number, png: boolean) => adet + ' ' + buyuk(t.kelime) + ' Clipart ' + (png ? 'PNG' : 'Printable') + ' | ' + t.baslik;

/** Ilan yazisini yazan modele: bu set ne, ne degil. */
export const ozelSeo = (t: OzelSet) =>
  (t.grup === 'soyut'
    ? 'THIS SET SHOWS ABSTRACT WATERCOLOR SPLASH ART: ' + t.kim + '. ' + t.dunya + ' It is elegant, artistic wall-art style, NOT funny and NOT quirky.'
    : 'THIS SET SHOWS GROWN WOMEN: ' + t.kim + '. ' + t.dunya + ' It is elegant and heartfelt, NOT funny and not about animals. Speak of the women with respect.') +
  ' mood = ' + t.ruh + ', holiday none, occasion none. The system writes the title. In the description use "' + t.kelime + ' clipart" 2-3 times and name real uses: cards, junk journals, tumblers, stickers, wall art' + (t.el ? ', bible journaling' : '') +
  '. The 8 tag phrases: max 20 letters, what the pictures show or who they are for, for example "' + t.etiket[1] + '".';
