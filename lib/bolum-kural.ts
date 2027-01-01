// =====================================================================
// DUKKAN BOLUMLERI: 20 bolum (Etsy siniri), adlar en cok 24 harf ve alicinin aradigi kelimeyle baslar.
// Ilanin bolumu BASLIGINDAN bulunur, para harcamaz. Once bayram ve ozel gun, sonra basligin
// asil konusu ("Hummingbird Woman Clipart" -> kadin, "Floral Highland Cow" -> ciftlik).
// =====================================================================

export interface Bolum { id: string; ad: string; tr: string; eski?: RegExp }
/** eski: bugunku hangi bolum yeniden adlandirilir (linki ve icindekiler korunur). */
export const BOLUMLER: Bolum[] = [
  { id: 'paket', ad: 'Clipart Bundles', tr: 'Büyük paketler', eski: /bundle/i },
  { id: 'kedi', ad: 'Cat Clipart', tr: 'Kediler', eski: /^cat\b/i },
  { id: 'kopek', ad: 'Dog Clipart', tr: 'Köpekler', eski: /^dog\b/i },
  { id: 'ciftlik', ad: 'Farm Animal Clipart', tr: 'İnek, koyun, at, kaz', eski: /farm/i },
  { id: 'hayvan', ad: 'Animal Clipart', tr: 'Orman, deniz, safari hayvanları', eski: /^animal/i },
  { id: 'kus', ad: 'Bird & Butterfly Clipart', tr: 'Kuşlar, kelebekler, böcekler', eski: /bird/i },
  { id: 'peek', ad: 'Peeking Animal Clipart', tr: 'Köşeden bakanlar', eski: /peek/i },
  { id: 'kadin', ad: 'Woman Clipart', tr: 'Kadınlar, moda', eski: /^wom[ae]n/i },
  { id: 'kiz', ad: 'Girl & Nursery Clipart', tr: 'Kız çocukları, bebek odası', eski: /nursery|^girl/i },
  { id: 'dua', ad: 'Praying & Faith Clipart', tr: 'Dua, melek, inanç', eski: /religi|faith|pray/i },
  { id: 'cicek', ad: 'Flower Clipart', tr: 'Çiçek, ağaç, bitki', eski: /flower/i },
  { id: 'noel', ad: 'Christmas Clipart', tr: 'Noel, kış', eski: /christmas/i },
  { id: 'cadi', ad: 'Halloween & Fall Clipart', tr: 'Cadılar Bayramı, sonbahar', eski: /^halloween/i },
  { id: 'paskalya', ad: 'Easter & Spring Clipart', tr: 'Paskalya, tavşan, St Patrick', eski: /easter/i },
  { id: 'sevgili', ad: 'Valentine & Love Clipart', tr: 'Sevgililer Günü, düğün', eski: /^valentine/i },
  { id: 'dogum', ad: 'Birthday & Mothers Day', tr: 'Doğum günü, parti, Anneler Günü', eski: /birthday/i },
  { id: 'peri', ad: 'Fairy & Fantasy Clipart', tr: 'Peri, cüce, ejderha, gök', eski: /fairy|fantasy/i },
  { id: 'defter', ad: 'Junk Journal Ephemera', tr: 'Zarf, kâğıt, etiket, çıkartma', eski: /junk/i },
  { id: 'gezi', ad: 'Food & Travel Clipart', tr: 'Kahve, yemek, kitap, şehir', eski: /^food/i },
  { id: 'portre', ad: 'Custom Portraits', tr: 'Özel portreler', eski: /^custom|sublimation/i },
];
/** Yerini Custom Portraits'e birakan bolum: eski planlarda adi okunsun diye durur. */
export const EMEKLI: Bolum[] = [{ id: 'yazi', ad: 'Sublimation & Word Art', tr: 'Yazılı ve baskılık tasarımlar' }];
export const bolumBul = (id: string): Bolum => { const b = BOLUMLER.find((x) => x.id === id); if (!b) throw new Error('Bolum yok: ' + id); return b; };

const r = (s: string) => new RegExp('\\b(?:' + s + ')\\b', 'gi');
// Basligin sonundaki kullanim sozleri konu degildir: "for Junk Journals, Card Making, Wall Art"
const SUS = /\b(?:junk ?-?journal(?:s|ing)?(?: (?:crafts?|pages?|kits?|art|supplies|tattoo|elements|collage))?|scrapbook(?:s|ing)?(?: crafts?| art)?|card[- ]?making|(?:greeting |birthday |invitation )?cards?(?: ?(?:&|and|,) ?(?:invitations?|gifts?|journals?|decor|crafts?|stickers?|party))|wall (?:art|decor)(?: prints?)?|digital (?:download|gifts?|paper crafts?|crafts?|prints?)|commercial use|instant download|stickers? (?:crafts?|making)|nursery (?:decor|prints?|wall|art)(?: prints?)?|holiday crafts?|party (?:decor|invit\w+|printables?|decorations?)|home decor|tattoo flash|fantasy (?:art|crafts?|illustrations?)|cozy (?:home|holiday)|cat lovers?|book lovers? gifts?)\b/gi;

const OZEL: [string, RegExp][] = [
  ['noel', r("christmas|xmas|santas?|claus|snowm[ae]n|reindeers?|gingerbread|nutcrackers?|elf|elves|krampus|noel|mistletoe|ornaments?|advent|grinch")],
  ['cadi', r("hallowe+n|witch(?:es|y|craft)?|spooky|pumpkins?|skeletons?|skulls?|ghosts?|boo|tric or threat|vampires?|zombies?|creepy|day of the dead|thanksgiving|haunted|trick or treat|sugar skull")],
  ['paskalya', r("easter|st\\.? ?patrick'?s?|saint patrick'?s?|leprechauns?|shamrocks?|lucky clover|clovers?")],
  ['sevgili', r("valentines?|valentine'?s|wedding|bride|brides|bridal|romantic|romance|cupids?|engagement|proposal|love (?:birds?|letters?|hearts?|story)|king of hearts|couples?|honeymoon|hearts? balloons?")],
  ['dogum', r("birthdays?|b-?days?|happy birth ?day|(?:mother|father)'?s'? ?day|best (?:mom|dad)|mom ever|baby shower")],
];
const PEEK = r('peek(?:ing|aboo|-a-boo)?|peep(?:ing)?');
const DUA = r("pray(?:ing|er|ers)?|faith|blessed|christian|jesus|christ|angels?|angelic|church(?:es)?|crosse?s?|bible|religious|religion|virgin mary|nativity|nuns?|worship|gospel|rosary|saints?|holy|memorial|heaven(?:ly)?");

// Asil konu: bir canli. Basliktaki son gecen kazanir.
const CANLI: [string, RegExp][] = [
  ['kedi', r("cats?|kitt(?:y|en|ens|ies)|felines?|tabby|tabbies|meow|sphynx|siamese|maine coon|catnip")],
  ['kopek', r("dogs?|pupp(?:y|ies)|dachshunds?|chihuahuas?|bulldogs?|frenchie|poodles?|retrievers?|labradors?|corgis?|pugs?|dalmatians?|terriers?|husk(?:y|ies)|schnauzers?|shih tzu|maltese|beagles?|griffons?|doodles? dogs?|canines?|spaniels?|rottweilers?|pitbulls?|yorkies?|shiba|greyhounds?|weenie")],
  ['ciftlik', r("cows?|highland|sheep|lambs?|goats?|pigs?|piglets?|chickens?|chicks?|hens?|roosters?|roasters?|goose|geese|ducks?|ducklings?|donkeys?|horses?|pon(?:y|ies)|bulls?|farm(?:yard)?|llamas?|alpacas?|turkeys?|calf|cattle")],
  ['kus', r("birds?|songbirds?|owls?|hummingbirds?|peacocks?|flamingos?|parrots?|swans?|crows?|ravens?|robins?|cardinals?|ostrich(?:es)?|toucans?|pelicans?|puffins?|sparrows?|eagles?|kingfishers?|cranes?|herons?|doves?|magpies?")],
  ['paskalya', r("bunn(?:y|ies)|rabbits?|rabits?|hares?")],
  ['hayvan', r("animals?|bears?|fox(?:es)?|wol(?:f|ves)|lions?|lioness|tigers?|leopards?|cheetahs?|elephants?|giraffes?|zebras?|monkeys?|gorillas?|raccoons?|racoons?|frogs?|toads?|turtles?|tortoises?|fish(?:es)?|koi|whales?|dolphins?|sharks?|octopus|jell?yfish|seahorses?|crabs?|deers?|fawns?|stags?|moose|elks?|squirrels?|squriel|hedgehogs?|otters?|pandas?|koalas?|sloths?|mouse|mice|rats?|hamsters?|guinea pigs?|hippos?|hippopotamus|rhinos?|camels?|dino(?:saur)?s?|capybaras?|axolotls?|chameleons?|lizards?|geckos?|crocodiles?|alligators?|snakes?|snails?|penguins?|seals?|badgers?|beavers?|bats?|kangaroos?|possums?|opossums?|skunks?|meerkats?|sea creatures?|sea life|safari|woodland|pets?|critters?|ferrets?|minks?|armadillos?|platypus|lemurs?|bison|buffalos?|yaks?")],
  ['peri', r("fair(?:y|ies)|fairtales|fairytales?|pix(?:ie|ies)|dragons?|unicorns?|mermaids?|gnomes?|wizards?|goddess(?:es)?|phoenix|monsters?|aliens?|astrona?o?uts?|robots?|spirits?|druids?|trolls?|goblins?|centaurs?|pegasus|nymphs?|superhero(?:es)?")],
  ['kadin', r("wom[ae]n|lad(?:y|ies)|females?|feminine|fashion(?:able|ista)?|afro|divas?|ballerinas?|dancers?|dancing|mothers?|mama|moms?|mommy|grandmas?|grandmothers?|grann(?:y|ies)|glam|queens?|princess(?:es)?|geishas?|pin-?ups?|flapper|stilettos?|high heels?|handbags?|purses?|perfumes?|lipsticks?|makeup|cosmetics?|lingerie|gowns?|yoga|surfers?|frida|mona ?lisa|muse|sisterhood|bestfriends?")],
  ['kiz', r("girls?|girly|boys?|kids?|child(?:ren)?|bab(?:y|ies)|toddlers?|nursery|dolls?|schoolgirls?|teens?|students?|friends?|little (?:ones?|artist)")],
];
const YUZ_COCUK = r('girls?|boys?|kids?|child(?:ren)?|bab(?:y|ies)|little');
// Canli yoksa: nesne ve doga
const NESNE: [string, RegExp][] = [
  ['defter', r("sewing|knitting|typewriters?|clocks?|gramophones?|cameras?|lanterns?|candles?|furniture|armchairs?|apothecary|cassettes?|mixtapes?|gardening tools?|keys?|buttons?|lace|quill|violins?|pianos?")],
  ['kus', r("butterfl(?:y|ies)|dragonfl(?:y|ies)|ladybugs?|lady ?bugs?|bees?|bumblebees?|moths?|beetles?|insects?|bugs?|feathers?|fireflies")],
  ['gezi', r("coffees?|teas?|teapots?|teacups?|lattes?|cappuccino|food|foods|fruits?|lemons?|strawberr(?:y|ies)|cherr(?:y|ies)|apples?|wines?|cocktails?|drinks?|champagne|whiskey|bakery|bread|donuts?|cupcakes?|ice ?cream|desserts?|pizza|sushi|ramen|kitchen|chef|cook(?:ing|ware)?|baking|books?|bookish|bookshel(?:f|ves)|library|reading|paris|parisian|eiffel|london|new york|istanbul|amsterdam|rome|berlin|tokyo|venice|barcelona|los angeles|chicago|miami|dubai|athens|greece|holland|seashells?|t[uü]rkiye|turkey travel|italy|italian|egypt|japan(?:ese)?|cit(?:y|ies)|cityscapes?|skylines?|street|travel|beach|summer|tropical|landscapes?|mountains?|lighthouses?|houses?|cottages?|caf[eé]s?|cars?|trucks?|vans?|campers?|camping|bicycles?|bikes?|scooters?|motorcycles?|trains?|airplanes?|hot air balloons?|boats?|ships?|sailing|waterfall|windmills?|doors?|windows?|macarons?|honey|jars?|grapes?|vegetables?|music(?:al)?|guitars?|jazz|school|sports?|football|chess|cowboys?|western|boots?|bar")],
  ['cicek', r("flowers?|florals?|botanicals?|botany|roses?|trees?|lea(?:f|ves)|wildflowers?|dais(?:y|ies)|sunflowers?|bouquets?|gardens?|popp(?:y|ies)|vases?|blossoms?|lavenders?|plants?|cact(?:us|i)|succulents?|tulips?|peon(?:y|ies)|lil(?:y|ies)|orchids?|hydrangeas?|magnolias?|lotus|wreaths?|greenery|eucalyptus|ferns?|herbs?|mushrooms?|forests?|nature|meadow|branch(?:es)?|bonsai|delft|dandelions?|iris|sakura|petals?|foliage")],
  ['peri', r("fantas(?:y|tic)|celestial|moons?|lunar|galax(?:y|ies)|cosmic|stars?|zodiac|astrolog\\w*|myst\\w+|magic(?:al)?|enchanted|steampunk|tarot|crystals?|mandalas?|chakras?|zen|meditation|spiritual|boho|surreal|planets?|space|universe|potions?|castles?|dream ?catchers?|dreamy|eyes?")],
];
const KAGIT = r("ephemera|emphemera\\w*|envelopes?|stationery|stationary|journal(?:s|ing)?|scrapbook\\w*|stickers?|tags?|fuss[y]? cuts?|fusy|collage|pages?|paper|papers|planners?|notebooks?|playing cards?|cards?|frames?|borders?|labels?|washi|stamps?|postcards?|letters?|patterns?|backgrounds?|textures?|bookmarks?|calendars?|alphabet");
const YUZ = r("portraits?|faces?|lips|body|bodies|dress(?:es)?|hair|beauty|silhouettes?");
const SEHIR = r('graff?itt?[iy]|surf|patriotic|4th (?:of )?july|american flag|usa');
const YAZI = r('sayings?|lettering|sublimation|tumblers?|mugs?|t-?shirts?|memes?|word ?art|typography|quotes?');
const VETER = r('veterinary|veterinarian|vet');
const MESLEK = r('nurses?|doctors?|medical|teachers?|stethoscopes?|firefighters?');
// En zayif isaretler: baska hicbir sey tutmazsa
const SON: [string, RegExp][] = [
  ['noel', r("winter|snow(?:y|flakes?|ing)?|holidays?|ice skating|skiing")],
  ['cadi', r("autumn|fall|harvest|gothic")],
  ['dogum', r("cakes?|party|parties|celebrations?|celebrate|balloons?|confetti")],
  ['sevgili', r("love|lovely|hearts?|kiss(?:es|ing)?")],
  ['paskalya', r("eggs?|spring")],
  ['defter', r("vintage|retro|victorian")],
];

const tut = (x: RegExp, t: string) => { x.lastIndex = 0; return x.test(t); };
/** Listede basliktaki en son gecen konu (Ingilizcede asil ad sondadir). */
function son(l: [string, RegExp][], t: string): string {
  let yer = -1, o = '';
  for (const [id, x] of l) { x.lastIndex = 0; for (let m = x.exec(t); m; m = x.exec(t)) { const b = m.index + m[0].length; if (b > yer) { yer = b; o = id; } } }
  return o;
}

export interface Sonuc { id: string; emin: boolean }
/** Basligin bolumu. emin=false ise panelde soru isaretiyle gorunur; id bos ise hic ipucu yok demektir. */
export function bolumSec(baslik: string, etiketler: string[] = []): Sonuc {
  const ham = ' ' + String(baslik || '').normalize('NFKC').replace(/&#39;|’/g, "'").replace(/&amp;/g, '&').replace(/[\u200b_]/g, ' ').replace(/\s+/g, ' ').toLowerCase() + ' ';
  if (/\b(?:mega|whole ?shop|shop) ?bundle|\b(?:1000|[2-9]\d{2}|\d{4,5})\s*\+|\bwhole shop\b/.test(ham) && !/\b(?:ephemera|envelope)/.test(ham)) return { id: 'paket', emin: true };
  // Musterinin fotografindan yapilan portre ilani
  if (/\bcustom\b[^|]*\bportrait\b[^|]*\bfrom (?:a |your )?photo\b/.test(ham)) return { id: 'portre', emin: true };
  const t = ham.replace(SUS, ' ');
  // Bas: ilk ayraca kadar olan parca; icinden "clipart" sozune kadar olan kisim asil addir
  const parca = t.split(/\s[|:–—-]\s|[|:–—(]|,\s/).map((x) => x.trim()).filter((x) => /[a-z]{3}/.test(x));
  const ilk = parca[0] || t;
  const ad = ilk.replace(/\b(?:with|in|on|for|under|from|by|holding|wearing|riding|inspired)\b.*$/, '').split(/\b(?:clip ?arts?|png|jpe?g|svg|illustrations?|graphics?|bundle|printables?|designs?)\b/)[0];
  const bas = /[a-z]{3}/.test(ad) ? ad : ilk;

  for (const [id, x] of OZEL) if (tut(x, t)) return { id, emin: true };
  if (tut(PEEK, t)) return { id: 'peek', emin: true };
  if (tut(DUA, bas) || tut(DUA, ilk)) return { id: 'dua', emin: true };
  for (const y of [bas, ilk]) {
    if (/\b(?:eph?em[ep]h?era\w*|ephemera|envelopes?|stationery|stickers?|fuss?y cuts?|playing cards?|writing paper|bookmarks?)\b/.test(y)) return { id: 'defter', emin: true };
    let c = son(CANLI, y);
    // Kediyle birlikte baska hayvan varsa alici kedi arar; peri kizi peridir
    if (['kus', 'kopek', 'hayvan', 'ciftlik'].includes(c) && tut(CANLI[0][1], y)) c = 'kedi';
    if (['kiz', 'kadin'].includes(c) && /\b(?:fair(?:y|ies)|mermaids?|unicorns?|dragons?|goddess)\b/.test(y)) c = 'peri';
    if (!c && tut(VETER, y)) c = 'hayvan';
    if (!c && tut(MESLEK, y)) c = 'kadin';
    if (c) return { id: c === 'kadin' && tut(YUZ_COCUK, y) && !/\b(?:wom[ae]n|lad(?:y|ies)|fashion|glam|afro queen)\b/.test(y) ? 'kiz' : c, emin: true };
  }
  if (tut(YUZ, ilk)) return { id: tut(YUZ_COCUK, ilk) ? 'kiz' : 'kadin', emin: true };
  for (const y of [bas, ilk]) { const n = son(NESNE, y); if (n) return { id: n, emin: true }; }
  if (tut(KAGIT, ilk)) return { id: 'defter', emin: true };
  // Ilk parca bir sey soylemiyor: basligin kalani, sonra zayif isaretler, sonra etiketler
  for (const [l, e] of [[CANLI, true], [NESNE, true]] as [[string, RegExp][], boolean][]) { const n = son(l, t); if (n) return { id: n, emin: e }; }
  if (tut(DUA, t)) return { id: 'dua', emin: true };
  if (/\blove\b/.test(ilk)) return { id: 'sevgili', emin: true };
  if (tut(SEHIR, t)) return { id: 'gezi', emin: true };
  if (tut(YAZI, ilk)) return { id: 'defter', emin: false };
  for (const y of [ilk, t]) for (const [id, x] of SON) if (tut(x, y)) return { id, emin: y === ilk && id !== 'defter' };
  const et = ' ' + etiketler.join(' , ').toLowerCase().replace(SUS, ' ') + ' ';
  const e = son(CANLI, et) || son(NESNE, et);
  return { id: e || (tut(KAGIT, t) ? 'defter' : ''), emin: false };
}
