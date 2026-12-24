export function inferCategoriesFromTags(tags: string[], title: string): string[] {
  const slugs = new Set<string>();
  const text = (title + ' ' + tags.join(' ')).toLowerCase();

  if (/\bcats?\b|\bkitt(?:en|y|ies)|feline/.test(text)) slugs.add('watercolor-cat-clipart');
  if (/woman|women|female|\blady\b|\bladies\b|\bgirls?\b/.test(text)) slugs.add('woman-art');
  if (/peek|peeking/.test(text)) slugs.add('peeking-art');
  if (/quirky|whimsical|funny/.test(text)) slugs.add('quirky-whimsical');
  if (/birthday|celebration|\bparty\b/.test(text)) slugs.add('birthday-celebration');
  if (/christmas|halloween|santa|pumpkin/.test(text)) slugs.add('christmas-halloween');
  if (/easter|valentine|romantic|\bhearts?\b/.test(text)) slugs.add('easter-valentine');
  if (/mystic|celestial|moon|goddess|spiritual|astrology/.test(text)) slugs.add('mystic-religious');
  if (/nursery|\bbab(?:y|ies)\b|\bchild|\bkids?\b/.test(text)) slugs.add('nursery-art');
  if (/journal|ephemera|scrapbook|sticker/.test(text)) slugs.add('junk-journal-sticker');
  if (/sublimation|png|t-shirt|tshirt/.test(text)) slugs.add('sublimation');
  // Etikette 'bundle' yazmasi yetmez: baslikta buyuk paket oldugu belli olmali
  if (/shop bundle|whole shop|\bmega\b|\b\d{3,}\+?\s.*bundle/.test(title.toLowerCase())) slugs.add('shop-bundles');

  if (slugs.size === 0) slugs.add('cliparts');
  return Array.from(slugs);
}
