// Cizimi BASKI BOYUNA getirir: 4000 x 4000, 300 DPI, JPG. Her sey telefonda olur, resim hicbir yere gitmez.
export const BASKI = 4000;

export async function resimAc(f: Blob): Promise<HTMLImageElement> {
  const u = URL.createObjectURL(f), i = new Image();
  try { i.src = u; await i.decode(); return i; } catch (e) { throw new Error('Resim açılamadı, JPG ya da PNG dene'); } finally { setTimeout(() => URL.revokeObjectURL(u), 60000); }
}
const jpg = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((o, h) => c.toBlob((b) => (b ? o(b) : h(new Error('Telefonun belleği yetmedi, sayfayı yenileyip tek tek dene'))), 'image/jpeg', q));
function ciz(i: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(i, 0, 0, w, h);
  return c;
}
/** Panele yuklenecek ornek: en cok 2000 nokta, 3.5 MB alti. */
export async function kucult(f: Blob): Promise<Blob> {
  const i = await resimAc(f), k = Math.min(1, 2000 / Math.max(i.naturalWidth, i.naturalHeight)), c = ciz(i, Math.round(i.naturalWidth * k), Math.round(i.naturalHeight * k));
  for (const q of [0.92, 0.85, 0.75]) { const b = await jpg(c, q); if (b.size < 3500000) return b; }
  return jpg(c, 0.6);
}
/** Kisa kenar 4000 olur: kare 4000 x 4000, dikey resim kirpilmaz, daha uzun cikar. */
export async function baskiBoyu(f: Blob): Promise<{ b: Blob; w: number; h: number }> {
  const i = await resimAc(f), a = i.naturalWidth, h0 = i.naturalHeight, k = BASKI / Math.min(a, h0);
  const w = Math.round(a * k), h = Math.round(h0 * k);
  if (w * h > 40e6) throw new Error('Bu resim çok uzun, kareye yakın bir resim dene');
  // Iki adimda buyutunce kenarlar daha yumusak ve temiz kalir
  const ara = k > 2 ? ciz(i, Math.round(a * Math.sqrt(k)), Math.round(h0 * Math.sqrt(k))) : i;
  const c = ciz(ara, w, h);
  let b = await jpg(c, 0.95);
  if (b.size > 19e6) b = await jpg(c, 0.88); // Etsy dosya siniri 20 MB
  const v = new Uint8Array(await b.arrayBuffer());
  // JFIF basligina 300 DPI yazilir
  if (v[2] === 0xff && v[3] === 0xe0 && v[6] === 0x4a) { v[13] = 1; v[14] = 1; v[15] = 44; v[16] = 1; v[17] = 44; }
  return { b: new Blob([v], { type: 'image/jpeg' }), w, h };
}
