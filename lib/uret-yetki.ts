import { NextResponse } from 'next/server';
import crypto from 'crypto';

/**
 * Bu sayfa para harcatan bir servisi calistirir (fal.ai). Bu yuzden sifre
 * koda YAZILMAZ, sadece Vercel ayarindan (ADMIN_PASSWORD) okunur.
 */
export function yetkiHatasi(req: Request): NextResponse | null {
  const beklenen = process.env.ADMIN_PASSWORD;
  if (!beklenen) {
    return NextResponse.json(
      { error: 'Vercel ayarlarina ADMIN_PASSWORD ekle, sonra Redeploy yap. Bu sayfa onsuz acilmaz.' },
      { status: 503 }
    );
  }
  const gelen = req.headers.get('x-admin-key') || '';
  const a = crypto.createHash('sha256').update(gelen).digest();
  const b = crypto.createHash('sha256').update(beklenen).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Sifre yanlis' }, { status: 401 });
  }
  return null;
}

/** fal.ai geri donus adresini taklit edilemez yapan imza. */
export function webhookImza(setId: string, no: number): string {
  const gizli = process.env.FAL_KEY || '';
  if (!gizli) throw new Error('FAL_KEY yok');
  return crypto.createHmac('sha256', gizli).update(setId + '|' + no).digest('hex').slice(0, 40);
}

export function imzaDogru(setId: string, no: number, imza: string): boolean {
  if (!process.env.FAL_KEY) return false;
  const dogru = webhookImza(setId, no);
  return imza.length === dogru.length && crypto.timingSafeEqual(Buffer.from(imza), Buffer.from(dogru));
}
