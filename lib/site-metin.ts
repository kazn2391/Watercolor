// Koleksiyon sayfalarinin metinleri ve Google'da aranan konulara gore temalar.
// Yeni tema eklemek icin TEMALAR'a satir eklemek yeterli: sayfa, menu ve site
// haritasi kendiliginden olusur. 6'dan az urun varsa sayfa gizli kalir.

export type Metin = {
  baslik: string;   // sayfadaki buyuk baslik (H1)
  seo: string;      // Google basligi, {n} = urun sayisi
  aciklama: string; // Google aciklamasi, {n} = urun sayisi
  giris: string;    // sayfa ustundeki yazi
  detay: string[];  // sayfa altindaki yazilar
};
export type Tema = Metin & { slug: string; ad: string; kelimeler: string[]; yeni?: boolean };

// Bos ya da cift olan eski kategoriler (next.config.js bunlari yonlendiriyor)
export const GIZLI_KATEGORILER = ['cat-lovers', 'artistic-art'];

export const KATEGORI_METIN: Record<string, Metin> = {
  'watercolor-cat-clipart': {
    baslik: 'Watercolor cat clipart',
    seo: 'Watercolor Cat Clipart: {n} Cute, Floral & Funny Cats',
    aciklama: 'Browse {n} watercolor cat clipart sets: floral cats, peeking kittens, black cats and funny cat scenes. Instant digital downloads for cards, stickers and shirts.',
    giris: 'Floral cats, grumpy cats, kittens in teacups and cats driving flower cars. Every set is a digital download you can use the same day.',
    detay: [
      'Cats are the heart of this shop. You will find soft floral portraits for wall art and cards, and wide-eyed, slightly chaotic cats that work well on mugs, stickers and t-shirts.',
      'For stickers and sublimation, look for sets marked PNG in the title. For junk journal pages, prints and card backgrounds, JPG sets are usually all you need.',
    ],
  },
  'woman-art': {
    baslik: 'Watercolor woman clipart',
    seo: 'Watercolor Woman Clipart: {n} Floral & Boho Portraits',
    aciklama: 'Browse {n} watercolor woman clipart sets: floral portraits, butterfly women, boho faces and fashion girls. Instant downloads for wall art, cards and journals.',
    giris: 'Floral portraits, butterfly women, boho faces and fashion girls in loose, colorful watercolor style.',
    detay: [
      'These portraits are popular as printable wall art, greeting card fronts, planner covers and journal pages. Many sets keep one style across every image, so they look good framed together.',
      'Looking for something specific? Try the search box on the shop page with words such as butterfly, praying, afro or fashion.',
    ],
  },
  'peeking-art': {
    baslik: 'Peeking animal clipart',
    seo: 'Peeking Animal Clipart: Cute Peeking Cats, Cows & More',
    aciklama: 'Peeking animal clipart with cats, cows and other curious faces looking over the edge. Instant downloads for t-shirts, mugs, stickers and cards.',
    giris: 'Curious animals looking over an edge, around a corner or straight at you.',
    detay: [
      'Peeking designs are made for edges. Place one at the bottom of a card, over a pocket on a t-shirt, on the rim of a mug or in the corner of a planner page and it looks like the animal is really there.',
    ],
  },
  'quirky-whimsical': {
    baslik: 'Whimsical & quirky clipart',
    seo: 'Whimsical Clipart: {n} Quirky Watercolor Animal Sets',
    aciklama: 'Browse {n} whimsical and quirky watercolor clipart sets: funny animals, odd little characters and storybook scenes. Instant digital downloads.',
    giris: 'Funny animals, odd little characters and storybook scenes with big eyes and a lot of personality.',
    detay: [
      'This is the playful side of the shop: messy fur, surprised faces, strange hats and animals doing human things. They suit children’s party items, humorous cards, stickers and conversation-starting wall prints.',
    ],
  },
  'birthday-celebration': {
    baslik: 'Birthday clipart',
    seo: 'Watercolor Birthday Clipart: {n} Card & Party Designs',
    aciklama: 'Browse {n} watercolor birthday clipart sets for cards, invitations and party decor, from floral numbers to funny animals. Instant digital downloads.',
    giris: 'Birthday art for cards, invitations, cake toppers and party tables.',
    detay: [
      'Pick a set, add a name in Canva or your favorite editor, and print it on card stock. Several sets include ready-made greetings, others are illustrations only so you can write your own message.',
    ],
  },
  'christmas-halloween': {
    baslik: 'Christmas & Halloween clipart',
    seo: 'Christmas & Halloween Clipart: {n} Watercolor Sets',
    aciklama: 'Browse {n} watercolor holiday clipart sets for Christmas and Halloween: festive cats, gnomes, pumpkins and ravens. Instant digital downloads.',
    giris: 'Festive cats, gnomes, pumpkins, ravens and winter scenes for the two biggest crafting seasons of the year.',
    detay: [
      'Use them for gift tags, holiday cards, treat bags, ornaments and seasonal shirts. Because everything is a digital download, there is no shipping deadline to miss.',
    ],
  },
  'easter-valentine': {
    baslik: 'Easter & Valentine clipart',
    seo: 'Easter & Valentine Clipart: {n} Watercolor Sets',
    aciklama: 'Browse {n} watercolor Easter and Valentine clipart sets with bunnies, eggs, hearts and spring flowers. Instant digital downloads for cards and gifts.',
    giris: 'Bunnies, painted eggs, hearts and spring flowers in soft watercolor.',
    detay: [
      'Good for Valentine cards, Easter basket tags, classroom activities and spring wreath printables.',
    ],
  },
  'mystic-religious': {
    baslik: 'Mystic & spiritual clipart',
    seo: 'Mystic & Spiritual Clipart: {n} Celestial Watercolors',
    aciklama: 'Browse {n} mystic and spiritual watercolor clipart sets: moons, celestial art, praying women, lotus and chakra designs. Instant digital downloads.',
    giris: 'Moons, celestial scenes, lotus flowers, praying figures and faith art.',
    detay: [
      'Customers use these for prayer journals, faith cards, tarot-inspired decks, meditation spaces and printable wall art.',
    ],
  },
  'nursery-art': {
    baslik: 'Nursery & baby clipart',
    seo: 'Watercolor Nursery Clipart: {n} Baby & Kids Designs',
    aciklama: 'Browse {n} watercolor nursery clipart sets with gentle animals and storybook characters for baby showers, wall art and kids’ rooms. Instant downloads.',
    giris: 'Gentle animals and storybook characters for nurseries, baby showers and children’s rooms.',
    detay: [
      'Print a matching group of three or four images from one set for an easy nursery gallery wall, or use them on shower invitations and milestone cards.',
    ],
  },
  'junk-journal-sticker': {
    baslik: 'Junk journal clipart & ephemera',
    seo: 'Junk Journal Clipart & Ephemera: {n} Printable Sets',
    aciklama: 'Browse {n} junk journal clipart, ephemera and sticker sets: envelopes, stamps, tickets, florals and vintage pages. Instant printable downloads.',
    giris: 'Printable ephemera, envelopes, stamps, tickets, florals and vintage pages for journals and scrapbooks.',
    detay: [
      'Print ephemera on lightly textured or tea-stained paper for an aged look, or on sticker paper if you prefer to peel and place. Smaller pieces such as tags and tickets fill gaps, larger florals work as page backgrounds.',
    ],
  },
  cliparts: {
    baslik: 'More watercolor clipart',
    seo: 'More Watercolor Clipart Sets',
    aciklama: 'More watercolor clipart sets from SuzyFlowArt that do not fit one theme. Instant digital downloads for crafts, cards and prints.',
    giris: 'Sets that do not fit neatly into one theme.',
    detay: [],
  },
  sublimation: {
    baslik: 'Sublimation & PNG clipart',
    seo: 'Watercolor Sublimation PNG Designs: {n} Clipart Sets',
    aciklama: 'Browse {n} watercolor sublimation and PNG clipart sets for t-shirts, tumblers, mugs and tote bags. Instant digital downloads.',
    giris: 'Colorful designs for t-shirts, tumblers, mugs and tote bags.',
    detay: [
      'Watercolor art suits sublimation because soft edges and color blends print without hard outlines. For the best result, use light-colored polyester or coated blanks, and check each listing for its exact file format and size.',
    ],
  },
  'shop-bundles': {
    baslik: 'Clipart bundles',
    seo: 'Watercolor Clipart Bundles: Whole Shop & Mega Packs',
    aciklama: 'Watercolor clipart bundles, from themed mega packs to the whole shop bundle. One payment, instant digital download.',
    giris: 'Themed mega packs and the whole shop bundle. One payment, a lot of art.',
    detay: [
      'If you make things regularly, a bundle costs far less per image than buying sets one by one. Each listing says exactly what is included.',
    ],
  },
};

export const TEMALAR: Tema[] = [
  { slug: 'new-designs', ad: 'New designs', kelimeler: [], yeni: true,
    baslik: 'New watercolor clipart', seo: 'New Watercolor Clipart: Latest Designs',
    aciklama: 'The newest watercolor clipart sets from SuzyFlowArt, added all the time. Instant digital downloads for cards, stickers, shirts and journals.',
    giris: 'The latest sets, newest first.', detay: [] },
  { slug: 'watercolor-flower-clipart', ad: 'Flowers', kelimeler: ['flower', 'floral', 'bouquet'],
    baslik: 'Watercolor flower clipart', seo: 'Watercolor Flower Clipart: {n} Floral Sets',
    aciklama: 'Browse {n} watercolor flower clipart sets: bouquets, floral portraits and flower-covered animals. Instant downloads for invitations, cards and prints.',
    giris: 'Bouquets, floral portraits and animals covered in blooms.',
    detay: ['Watercolor florals are the easiest way to soften a design. Use them to frame wedding and shower invitations, decorate journal pages or add color behind simple lettering.'] },
  { slug: 'watercolor-animal-clipart', ad: 'Animals', kelimeler: ['animal', 'bunny', 'rabbit', 'fox', 'bear ', 'bears', 'cow ', 'cows', 'sheep', 'goat', 'horse', 'elephant', 'turtle', 'wolf', 'goose', 'raccoon'],
    baslik: 'Watercolor animal clipart', seo: 'Watercolor Animal Clipart: {n} Cute & Funny Sets',
    aciklama: 'Browse {n} watercolor animal clipart sets: highland cows, bunnies, foxes, bears, turtles and more. Instant downloads for nursery art, cards and shirts.',
    giris: 'Highland cows, bunnies, foxes, bears, turtles and other characters.',
    detay: ['From calm woodland portraits to animals riding, dancing and misbehaving, there is a set for nursery walls and one for the funny mug on your desk.'] },
  { slug: 'woodland-animal-clipart', ad: 'Woodland', kelimeler: ['woodland', 'forest', 'mushroom'],
    baslik: 'Woodland & forest clipart', seo: 'Woodland Clipart: Watercolor Forest Animals & Scenes',
    aciklama: 'Watercolor woodland clipart with forest friends, mushrooms and enchanted trees. Instant downloads for nurseries, baby showers and journals.',
    giris: 'Forest friends, mushrooms and enchanted trees.',
    detay: ['A favorite theme for baby showers, nursery walls and cottagecore journals. Mix animal characters with a forest scene as the background.'] },
  { slug: 'watercolor-dog-clipart', ad: 'Dogs', kelimeler: ['dog', 'puppy', 'poodle', 'dachshund'],
    baslik: 'Watercolor dog clipart', seo: 'Watercolor Dog Clipart: Cute & Funny Dog Designs',
    aciklama: 'Watercolor dog and puppy clipart sets for pet lovers. Instant digital downloads for cards, stickers, mugs and pet portraits.',
    giris: 'Dogs and puppies for pet lovers, cards and mugs.',
    detay: ['Pair a design with a pet’s name for a quick personal gift, or use a full set for stickers and gift tags.'] },
  { slug: 'watercolor-christmas-clipart', ad: 'Christmas', kelimeler: ['christmas', 'santa', 'winter', 'snowman'],
    baslik: 'Watercolor Christmas clipart', seo: 'Watercolor Christmas Clipart: {n} Holiday Sets',
    aciklama: 'Browse {n} watercolor Christmas clipart sets with festive cats, dogs, gnomes and winter scenes. Instant downloads for cards, tags and ornaments.',
    giris: 'Festive cats, dogs, gnomes and winter scenes, ready to print today.',
    detay: ['Print them as gift tags, cards, ornaments or treat bag toppers. Downloads arrive right after checkout, so last-minute crafting is fine.'] },
  { slug: 'watercolor-halloween-clipart', ad: 'Halloween', kelimeler: ['halloween', 'witch', 'pumpkin', 'raven', 'skull', 'gothic'],
    baslik: 'Watercolor Halloween clipart', seo: 'Watercolor Halloween Clipart: Witches, Ravens & Pumpkins',
    aciklama: 'Watercolor Halloween clipart with witches, ravens, pumpkins and gothic florals. Instant downloads for party decor, journals and shirts.',
    giris: 'Witches, ravens, pumpkins and gothic florals.',
    detay: ['Moody enough for dark journal pages and playful enough for party invitations and treat bags.'] },
  { slug: 'watercolor-valentine-clipart', ad: 'Valentine', kelimeler: ['valentine', 'romantic', 'hearts', 'heart ', 'couple'],
    baslik: 'Watercolor Valentine clipart', seo: 'Watercolor Valentine Clipart: Love & Heart Designs',
    aciklama: 'Watercolor Valentine clipart with hearts, couples and love-themed animals. Instant downloads for cards, gifts and stickers.',
    giris: 'Hearts, couples and animals in love.',
    detay: ['Use a single illustration for a card front, or a full set for classroom valentines and gift tags.'] },
  { slug: 'watercolor-easter-clipart', ad: 'Easter & spring', kelimeler: ['easter', 'bunny', 'spring'],
    baslik: 'Watercolor Easter clipart', seo: 'Watercolor Easter Clipart: Bunnies, Eggs & Spring',
    aciklama: 'Watercolor Easter clipart with bunnies, eggs and spring flowers. Instant downloads for cards, basket tags and kids’ crafts.',
    giris: 'Bunnies, eggs and spring flowers.',
    detay: ['Print basket tags and egg hunt signs, or use the florals for spring cards after the holiday.'] },
  { slug: 'black-woman-clipart', ad: 'Black women', kelimeler: ['black woman', 'black women', 'black girl', 'african american', 'afro'],
    baslik: 'Black woman clipart', seo: 'Black Woman Clipart: Watercolor Portraits & Faith Art',
    aciklama: 'Watercolor Black woman clipart: praying women, afro florals and elegant portraits. Instant downloads for wall art, planners and cards.',
    giris: 'Praying women, afro florals and elegant portraits.',
    detay: ['These sets are popular for faith journals, planner covers, church cards and framed wall art.'] },
  { slug: 'nurse-clipart', ad: 'Nurse & medical', kelimeler: ['nurse', 'medical', 'doctor'],
    baslik: 'Watercolor nurse clipart', seo: 'Watercolor Nurse Clipart: Medical & Nurse Life Designs',
    aciklama: 'Watercolor nurse and medical clipart for shirts, mugs, badge reels and thank-you cards. Instant digital downloads.',
    giris: 'Nurse life and medical designs for shirts, mugs and thank-you cards.',
    detay: ['Good for Nurses Week gifts, graduation cards and team shirts.'] },
  { slug: 'teacher-clipart', ad: 'Teacher & school', kelimeler: ['teacher', 'school', 'classroom'],
    baslik: 'Watercolor teacher clipart', seo: 'Watercolor Teacher Clipart: School & Classroom Art',
    aciklama: 'Watercolor teacher and school clipart for classroom decor, shirts and appreciation gifts. Instant digital downloads.',
    giris: 'School and classroom designs for decor, shirts and appreciation gifts.',
    detay: ['Use them on classroom labels, end-of-year cards and Teacher Appreciation Week gifts.'] },
  { slug: 'gnome-clipart', ad: 'Gnomes', kelimeler: ['gnome'],
    baslik: 'Watercolor gnome clipart', seo: 'Watercolor Gnome Clipart: Cute Gnomes for Every Season',
    aciklama: 'Watercolor gnome clipart for Christmas, spring and lucky St. Patrick’s designs. Instant downloads for stickers, cards and signs.',
    giris: 'Gnomes for every season.', detay: ['Use them on stickers, seasonal signs, cards and tiered tray decor.'] },
  { slug: 'watercolor-bird-clipart', ad: 'Birds', kelimeler: ['bird', 'raven', 'flamingo', 'swan', 'peacock', 'parrot', 'goose'],
    baslik: 'Watercolor bird clipart', seo: 'Watercolor Bird Clipart: Hummingbirds, Swans & More',
    aciklama: 'Watercolor bird clipart with songbirds, swans, geese and ravens. Instant downloads for cards, journals and nature prints.',
    giris: 'Songbirds, swans, geese and ravens.', detay: ['Lovely for nature journals, sympathy and thank-you cards, and botanical-style prints.'] },
  { slug: 'watercolor-butterfly-clipart', ad: 'Butterflies', kelimeler: ['butterfly', 'butterflies'],
    baslik: 'Watercolor butterfly clipart', seo: 'Watercolor Butterfly Clipart: Floral & Boho Designs',
    aciklama: 'Watercolor butterfly clipart with florals and boho portraits. Instant downloads for cards, journals and wall art.',
    giris: 'Butterflies with florals and boho portraits.', detay: ['Scatter butterflies across a journal spread or use one large illustration as a statement print.'] },
  { slug: 'line-art-clipart', ad: 'Line art', kelimeler: ['line art', 'black & white', 'black and white', 'sketch'],
    baslik: 'Line art & sketch clipart', seo: 'Line Art Clipart: Black & White Animal Sketches',
    aciklama: 'Black and white line art and sketch clipart with funny animals and simple portraits. Instant downloads for shirts, stamps and prints.',
    giris: 'Black and white sketches with a lot of character.', detay: ['Line art prints well on any color, which makes it a safe choice for shirts, tote bags, stamps and coloring pages.'] },
  { slug: 'coffee-clipart', ad: 'Coffee', kelimeler: ['coffee', 'teacup'],
    baslik: 'Coffee & tea clipart', seo: 'Coffee Clipart: Funny Watercolor Coffee & Tea Designs',
    aciklama: 'Funny watercolor coffee and tea clipart for mugs, coffee bar signs and kitchen prints. Instant digital downloads.',
    giris: 'Grumpy morning cats, teacups and coffee bar art.', detay: ['Made for mugs, coffee bar signs and kitchen prints.'] },
];

export function temaBul(slug: string): Tema | undefined {
  return TEMALAR.find((t) => t.slug === slug);
}

export function metinBul(slug: string, ad: string, dbAciklama?: string | null): Metin {
  const t = temaBul(slug) || KATEGORI_METIN[slug];
  if (t) return t;
  return {
    baslik: ad + ' clipart',
    seo: ad + ' Watercolor Clipart: {n} Designs',
    aciklama: 'Browse {n} ' + ad.toLowerCase() + ' watercolor clipart sets. Instant digital downloads for cards, stickers, shirts and journals.',
    giris: dbAciklama || '',
    detay: [],
  };
}

export const SORULAR = [
  { s: 'What do I get when I buy a set?', c: 'A digital download from Etsy, with no physical item shipped. The number of images and the file type, PNG or JPG, are written on each design page and in the Etsy listing.' },
  { s: 'Do the PNG files have transparent backgrounds?', c: 'Many PNG sets do, JPG sets never do. If you need transparency for stickers or shirts, check that the listing says so before buying.' },
  { s: 'Can I use the clipart commercially?', c: 'License terms are written in each Etsy listing. Please read them before selling finished products, and message the shop on Etsy if anything is unclear.' },
  { s: 'How is the art made?', c: 'The designs are created with AI illustration tools, then selected and prepared by SuzyFlowArt.' },
  { s: 'Where do I pay?', c: 'On Etsy. This website is the catalog; the Buy button takes you to the SuzyFlowArt shop for checkout and download.' },
];
