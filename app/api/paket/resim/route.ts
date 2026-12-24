import sharp from 'sharp';
import { resimIzni } from '@/lib/paket';
import { downloadDriveFile } from '@/lib/drive-reader';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Panelde kucuk resim gosterir: Drive klasoru herkese acik olmadigi icin imzali adres
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams;
  const f = u.get('f') || '';
  if (!resimIzni(f, u.get('t') || '')) return new Response('Unauthorized', { status: 401 });
  try {
    const b = await sharp(await downloadDriveFile(f, true)).resize(640, 640, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).webp({ quality: 80 }).toBuffer();
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=86400', 'X-Robots-Tag': 'noindex' } });
  } catch (e) {
    return new Response('Resim yok', { status: 404 });
  }
}
