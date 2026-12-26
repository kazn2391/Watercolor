// =====================================================================
// INSANLAR NE ARIYOR: "Yeni konu bul" bu listeden secer.
// Elle arastirildi (TARIH). Etsy sayfalari sistemce TARANMAZ; liste ancak yeniden bakilinca degisir.
//   ara / ilan : aylik arama ve o kelimeyi kullanan ilan sayisi (acik arama verisi, yaklasik)
//   kutu       : Etsy arama kutusuna "clipart" yazilinca Etsy'nin kendi onerdigi kelime
// Saf dosya: veritabani ya da anahtar kullanmaz, panel de ayni listeyi gosterir.
// =====================================================================
export const TARIH = '2026-12-26';

export type Grup = 'cok' | 'az' | 'kutu';
export interface Aranan {
  id: string;
  tr: string;
  en: string; // yapay zekaya verilen konu
  kelime: string; // etiketlerdeki ana arama kelimesi
  cins?: string; // etiketlerdeki dar kelime
  ara?: number;
  ilan?: number;
  kutu?: boolean;
  grup: Grup;
}

export const ARANANLAR: Aranan[] = [
  { id: 'kopek', tr: 'Köpek', en: 'dogs of different breeds', kelime: 'dog', ara: 90500, ilan: 111779, kutu: true, grup: 'cok' },
  { id: 'kedi', tr: 'Kedi', en: 'cats', kelime: 'cat', ara: 74000, ilan: 89093, kutu: true, grup: 'cok' },
  { id: 'kelebek', tr: 'Kelebek', en: 'butterflies with animals and flowers', kelime: 'butterfly', ara: 60500, ilan: 34163, grup: 'cok' },
  { id: 'inek', tr: 'İnek', en: 'cows', kelime: 'cow', ara: 49500, ilan: 39077, grup: 'cok' },
  { id: 'kus', tr: 'Kuş', en: 'birds', kelime: 'bird', ara: 40500, ilan: 49286, grup: 'cok' },
  { id: 'kurbaga', tr: 'Kurbağa', en: 'frogs', kelime: 'frog', ara: 40500, ilan: 9876, grup: 'az' },
  { id: 'kaplumbaga', tr: 'Kaplumbağa', en: 'turtles and tortoises', kelime: 'turtle', ara: 27100, ilan: 9639, grup: 'az' },
  { id: 'ordek', tr: 'Ördek', en: 'ducks', kelime: 'duck', ara: 40500, ilan: 17389, grup: 'az' },
  { id: 'at', tr: 'At', en: 'horses and ponies', kelime: 'horse', ara: 40500, ilan: 19793, kutu: true, grup: 'az' },
  { id: 'kopekbaligi', tr: 'Köpek balığı', en: 'silly friendly sharks', kelime: 'shark', ara: 27100, ilan: 4362, grup: 'az' },
  { id: 'ortacag', tr: 'Orta Çağ', en: 'animals in a medieval world: tiny knights, castles, scrolls, lutes', kelime: 'medieval', kutu: true, grup: 'kutu' },
  { id: 'muzik', tr: 'Müzik', en: 'animals playing instruments and singing', kelime: 'music', kutu: true, grup: 'kutu' },
  { id: 'ev', tr: 'Ev hali', en: 'animals at home: cooking, cleaning, sofa, laundry, tiny houses', kelime: 'house', kutu: true, grup: 'kutu' },
  { id: 'bebek', tr: 'Bebek odası', en: 'gentle baby animals for a nursery', kelime: 'nursery', kutu: true, grup: 'kutu' },
  { id: 'mahjong', tr: 'Mahjong', en: 'animals playing a tile game with friends, tea and snacks, plain tiles without letters', kelime: 'mahjong', kutu: true, grup: 'kutu' },
  { id: 'ogretmen', tr: 'Öğretmen', en: 'animal teachers and pupils in class', kelime: 'teacher', kutu: true, grup: 'kutu' },
  { id: 'aile', tr: 'Aile', en: 'animal families together', kelime: 'family', kutu: true, grup: 'kutu' },
];
export const aranan = (id: string) => ARANANLAR.find((x) => x.id === id);

// Yil boyu ana tema: kopekler, cins cins (karisik set de var). Sosis kopegin kendi arama sayisi olculdu.
const KOPEK: { id: string; tr: string; cins: string; ara?: number; ilan?: number }[] = [
  { id: 'k_karisik', tr: 'karışık cins', cins: '' }, { id: 'k_golden', tr: 'golden', cins: 'golden retriever' },
  { id: 'k_sosis', tr: 'sosis köpek', cins: 'dachshund', ara: 3600, ilan: 6234 }, { id: 'k_corgi', tr: 'corgi', cins: 'corgi' },
  { id: 'k_french', tr: 'fransız bulldog', cins: 'french bulldog' }, { id: 'k_kanis', tr: 'kaniş', cins: 'poodle' },
  { id: 'k_beagle', tr: 'beagle', cins: 'beagle' }, { id: 'k_collie', tr: 'border collie', cins: 'border collie' },
  { id: 'k_yavru', tr: 'yavru köpek', cins: 'puppy' }, { id: 'k_labrador', tr: 'labrador', cins: 'labrador' },
  { id: 'k_pug', tr: 'pug', cins: 'pug' }, { id: 'k_shihtzu', tr: 'shih tzu', cins: 'shih tzu' },
  { id: 'k_husky', tr: 'husky', cins: 'husky' }, { id: 'k_danua', tr: 'danua', cins: 'great dane' }, { id: 'k_chi', tr: 'chihuahua', cins: 'chihuahua' },
];

export interface Yuva { id: string; en: string; not: string; neden: string; kelime?: string; cins?: string }

const say = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
const GUNLUK = 'Year-round: everyday life scenes, NO holiday or season props.';

function neden(a: Aranan): string {
  const k = a.kutu ? 'Etsy arama kutusu öneriyor' : '';
  if (!a.ara || !a.ilan) return k + '. Yıl boyu.';
  return 'Ayda yaklaşık ' + say(a.ara) + ' arama, ' + say(a.ilan) + ' ilan' + (a.grup === 'az' ? ', rakibi az' : '') + (k ? '. ' + k : '') + '. Yıl boyu.';
}
const yuva = (a: Aranan): Yuva => ({ id: a.id, en: a.en, not: GUNLUK, neden: neden(a), kelime: a.kelime });

// ---------------------------------------------------------------- yaklasan gunler
const gun = (y: number, a: number, g: number) => new Date(Date.UTC(y, a - 1, g));
/** Ayin n. pazari (Anneler Gunu: mayis 2, Babalar Gunu: haziran 3) */
const pazar = (y: number, a: number, n: number) => gun(y, a, 1 + ((7 - gun(y, a, 1).getUTCDay()) % 7) + (n - 1) * 7);
export function paskalya(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const t = h + l - 7 * m + 114;
  return gun(y, Math.floor(t / 31), (t % 31) + 1);
}
const GUNLER: { id: string; tr: string; en: string; t: (y: number) => Date }[] = [
  { id: 'm_sevgili', tr: 'Sevgililer Günü', en: "Valentine's Day: pairs of animals in love, hearts, love letters", t: (y) => gun(y, 2, 14) },
  { id: 'm_patrick', tr: 'St. Patrick Günü', en: "St Patrick's Day: animals with clovers and green hats", t: (y) => gun(y, 3, 17) },
  { id: 'm_paskalya', tr: 'Paskalya', en: 'Easter: funny bunnies, chicks, lambs, painted eggs, spring flowers', t: paskalya },
  { id: 'm_anne', tr: 'Anneler Günü', en: "Mother's Day: animal mothers with their babies, flowers", t: (y) => pazar(y, 5, 2) },
  { id: 'm_mezun', tr: 'mezuniyet', en: 'Graduation: animals in caps and gowns with diplomas', t: (y) => gun(y, 6, 1) },
  { id: 'm_baba', tr: 'Babalar Günü', en: "Father's Day: animal fathers with their little ones, fishing, tools", t: (y) => pazar(y, 6, 3) },
  { id: 'm_temmuz', tr: '4 Temmuz', en: 'American Independence Day: animals with stars, stripes, picnics and fireworks', t: (y) => gun(y, 7, 4) },
  { id: 'm_okul', tr: 'okul açılışı', en: 'Back to school: animal pupils with backpacks, books, pencils', t: (y) => gun(y, 8, 25) },
  { id: 'm_cadi', tr: 'Cadılar Bayramı', en: 'Halloween: funny animals as witches, ghosts, pumpkins', t: (y) => gun(y, 10, 31) },
  { id: 'm_sukran', tr: 'Şükran Günü', en: 'Thanksgiving and autumn: animals with turkeys, pies, leaves', t: (y) => gun(y, 11, 25) },
  { id: 'm_noel', tr: 'Noel', en: 'Christmas: funny animals with trees, lights, stockings', t: (y) => gun(y, 12, 25) },
];
const HAFTA = 7 * 86400000;

/** 5-14 hafta kalan gunler, yakindan uzaga: alicilar urunlerini onceden hazirlar. */
export function yaklasan(simdi: Date): Yuva[] {
  const o: (Yuva & { h: number })[] = [];
  for (const g of GUNLER) for (const y of [simdi.getUTCFullYear(), simdi.getUTCFullYear() + 1]) {
    const h = (g.t(y).getTime() - simdi.getTime()) / HAFTA;
    if (h >= 5 && h <= 14) o.push({ id: g.id, en: g.en, not: 'Seasonal: every picture belongs to this occasion.', neden: g.tr + ' yaklaşıyor, ' + Math.round(h) + ' hafta var. Alıcılar önceden hazırlanır.', h });
  }
  return o.sort((a, b) => a.h - b.h).map(({ h, ...x }) => x);
}

/** Listede sirasi gelen: en az kullanilan, esitse ustteki. */
function siradaki<T extends { id: string }>(liste: T[], n: number, sayac: Record<string, number>): T[] {
  return liste.map((x, i) => ({ x, i, s: sayac[x.id] || 0 })).sort((a, b) => a.s - b.s || a.i - b.i).slice(0, n).map((k) => k.x);
}

/** 7 konunun yerleri: 3 kopek, 2 rakibi az hayvan, 1 Etsy arama kutusu, 1 yaklasan gun (yoksa az rakipli). */
export function yuvaSec(simdi: Date, sayac: Record<string, number> = {}): Yuva[] {
  const kopek = aranan('kopek')!;
  const k: Yuva[] = siradaki(KOPEK, 3, sayac).map((x) => ({
    id: x.id, not: GUNLUK, kelime: 'dog', ...(x.cins ? { cins: x.cins } : {}),
    en: x.cins === 'puppy' ? 'puppies' : x.cins ? x.cins + ' dogs (this breed only, clearly recognisable)' : kopek.en,
    neden: 'Köpek (' + x.tr + '): köpek ayda yaklaşık ' + say(kopek.ara!) + ' kez aranıyor' + (x.ara ? ', ' + x.tr + ' ' + say(x.ara) + ' kez' : '') + '. Etsy arama kutusu da öneriyor. Yıl boyu.',
  }));
  const m = siradaki(yaklasan(simdi), 1, sayac);
  return [
    ...k,
    ...siradaki(ARANANLAR.filter((x) => x.grup === 'az'), m.length ? 2 : 3, sayac).map(yuva),
    ...siradaki(ARANANLAR.filter((x) => x.grup === 'kutu'), 1, sayac).map(yuva),
    ...m,
  ];
}

/** Panelde bir kelimeye basilinca ya da elle yazilinca: ayni konudan 3 ayri fikir. */
export function yuvaTek(istek: string): Yuva[] {
  const a = aranan(istek);
  const y: Yuva = a ? yuva(a) : { id: '', en: 'the theme the shop owner typed (may be Turkish): "' + istek.replace(/["\n]/g, ' ') + '"', not: 'Keep exactly to this theme.', neden: 'Sen istedin: ' + istek };
  return [y, y, y];
}
