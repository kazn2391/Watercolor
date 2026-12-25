import { pinResimCoz, pinResmi } from '@/lib/pinterest-gunluk';
import { satirOku } from '@/lib/uret';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Dik Pinterest resmi. Pinterest'in okuyabilmesi icin /api disinda durur; yalniz imzali adres acilir.
export async function GET(_: Request, { params }: { params: { ad: string } }) {
  const id = pinResimCoz(params.ad);
  if (!id) return new Response('Yok', { status: 404 });
  try {
    const s = await satirOku(id);
    if (!s) return new Response('Yok', { status: 404 });
    return new Response(new Uint8Array(await pinResmi(s.result)), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable', 'X-Robots-Tag': 'noindex' } });
  } catch (e) {
    console.error('[pin] resim', e);
    return new Response('Resim yapilamadi', { status: 502 });
  }
}
