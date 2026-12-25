import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from './etsy-auth';

// Ikinci dukkanin (SuzyLineArtStudio) vitrin yazilari ve bolumleri.
// Kural: yalniz dogru olan yazilir. Satis sayisi yazilmaz: Etsy zaten gercegini gosteriyor.
const API = 'https://api.etsy.com/v3/application';
const DUKKAN = 'shop2';

/** Etsy'nin disaridan degistirmeye izin verdigi alanlar. */
export interface DukkanYazi { title: string; announcement: string; digital_sale_message: string; sale_message: string }
export const YENI: DukkanYazi = {
  title: 'Cute Digital Planners, Bookmarks and Clipart',
  announcement: `Welcome to our cozy little corner!

We make digital planners, printable bookmarks and junk journal kits full of scruffy cats, woodland friends and other funny characters. You will also find our line art and clipart here.

• Everything is a digital download. Nothing is shipped.
• Planners work in apps like GoodNotes, Notability, Samsung Notes and Xodo.
• Planners, bookmarks and journal kits are for personal use. For clipart, please see the license in each listing.
• Our illustrations are made with AI tools from our own ideas, then chosen and edited by us.

Can't find something, or need help with a file? Send us a message. We are happy to help.

Suzan and Kursat`,
  digital_sale_message: `Thank you so much for your order! It means a lot to our small shop.

Your files are ready on Etsy. Open your account, go to Purchases and reviews, and choose Download files next to your order. If the Etsy app does not show the files, please try it in your web browser.

If something does not open or does not look right, please write to us first. We will help you.

We hope it brings you a little smile.

Suzan and Kursat`,
  sale_message: `Thank you so much for your order! It means a lot to our small shop. If you need anything, just send us a message.

Suzan and Kursat`,
};
/** Etsy bunlari disaridan degistirmeye izin vermiyor: Kursat kopyalayip yapistirir. */
export const ELLE: { ad: string; yer: string; metin: string }[] = [
  { ad: 'Hakkında başlığı', yer: 'Shop Manager > Settings > Info & Appearance ya da dükkân sayfasında Edit shop > About', metin: 'Funny little characters for planning, reading and paper crafts' },
  { ad: 'Hakkında yazısı', yer: 'Edit shop > About > Story', metin: `Hi, we are Suzan and Kursat, and we run this small shop together.

We love characters with a bit of attitude: scruffy cats peeking around corners, badgers cooking soup, foxes who would rather read. This shop started with line art and clipart. Now those characters are moving into digital planners, printable bookmarks and junk journal kits, so you can use them every day.

How we work: we come up with the themes and characters, create the illustrations with AI tools, pick the ones we like and clean them up. Then we arrange them into planners, papers and tags that match. We tell you this openly because we think you should know how your purchase was made.

If you have an idea for a theme or need help with a file, write to us. We read every message.` },
  { ad: 'Gizlilik yazısı', yer: 'Shop Manager > Settings > Policy settings > Privacy policy', metin: `Privacy policy for SuzyLineArtStudio

What we receive: when you buy from us, Etsy shares your name, your order details and any message you send us. Etsy handles your payment. We never see your card number.

How we use it: only to deliver your order, answer your questions and keep the records the law asks for.

Sharing: we do not sell your information. We share it only when the law requires it.

How long we keep it: only as long as we need it for the reasons above.

Your choices: you can ask us to show, correct or delete the information we hold about you. Just send us a message on Etsy.` },
  { ad: 'Soru: Bu fiziksel bir ürün mü?', yer: 'Edit shop > FAQ', metin: `Is this a physical product?

No. Everything in this shop is a digital download. Nothing is shipped.` },
  { ad: 'Soru: Ajanda hangi uygulamalarda çalışır?', yer: 'Edit shop > FAQ', metin: `Which apps do the planners work with?

They are PDF files with tappable links. They work in GoodNotes, Notability and Noteshelf on iPad, and in Samsung Notes and Xodo on Android. They are not made for Kindle or reMarkable.` },
  { ad: 'Soru: Ürettiğim şeylerde satabilir miyim?', yer: 'Edit shop > FAQ', metin: `Can I sell things I make with your files?

Planners, bookmarks and journal kits are for personal use only. Our clipart listings have their own license in the description, so please check it there. If you are not sure, ask us first.` },
];

async function istek(yol: string, yontem = 'GET', govde?: Record<string, string>): Promise<any> {
  return withEtsyTokenRetry(DUKKAN, async (token) => {
    const r = await fetch(API + yol, {
      method: yontem, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'x-api-key': getEtsyApiKeyHeader(), ...(govde ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
      body: govde ? new URLSearchParams(govde).toString() : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Etsy ' + r.status + ': ' + JSON.stringify(d).slice(0, 200));
    return d;
  });
}
const kok = () => '/shops/' + getEtsyShopId(DUKKAN);

export async function dukkanOku(): Promise<DukkanYazi> {
  const d = await istek(kok());
  return { title: d.title || '', announcement: d.announcement || '', digital_sale_message: d.digital_sale_message || '', sale_message: d.sale_message || '' };
}
export async function dukkanYaz(y: DukkanYazi): Promise<void> { await istek(kok(), 'PUT', { ...y }); }

// ---------------------------------------------------------------- bolumler
const BOLUM: Record<string, string> = { ajanda: 'Digital Planners', paket: 'Planner Bundles', buyuk: 'Planner Bundles', okuma: 'Bookmarks and Reading', kit: 'Junk Journal Kits', m_reading: 'Bookmarks and Reading' };
const bolumAdi = (urun: string) => BOLUM[urun] || (urun.startsWith('m_') ? 'Digital Planners' : '');

/** Bolumleri okur; kur verilirse eksik olanlari acar. Ad -> kimlik. */
export async function bolumler(kur: boolean): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  for (const s of (await istek(kok() + '/sections')).results || []) m.set(String(s.title), Number(s.shop_section_id));
  if (kur) for (const ad of Array.from(new Set(Object.values(BOLUM)))) if (!m.has(ad)) m.set(ad, Number((await istek(kok() + '/sections', 'POST', { title: ad })).shop_section_id));
  return m;
}
/** Bolum bulunamazsa taslak yine acilir, yalniz bolumsuz kalir. */
export async function bolumNo(urun: string): Promise<number | undefined> {
  try { return (await bolumler(false)).get(bolumAdi(urun)) || undefined; } catch (e) { console.error('[dukkan] bolum', e); return undefined; }
}
export async function ilanBolumle(listingId: number, urun: string, b: Map<string, number>): Promise<void> {
  const no = b.get(bolumAdi(urun));
  if (no) await istek(kok() + '/listings/' + listingId, 'PATCH', { shop_section_id: String(no) });
}
