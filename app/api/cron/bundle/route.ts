import { NextResponse } from 'next/server';
import { yenileriEkle } from '@/lib/bundle';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Gunde bir: yeni cizilen setlerin kisayolunu, dizilmis paketlere ekler. Etsy'ye dokunmaz.
export async function GET(req: Request) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli || req.headers.get('authorization') !== 'Bearer ' + gizli) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try { return NextResponse.json({ eklenen: await yenileriEkle(270000) }); } catch (e: any) {
    console.error('[bundle] cron', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
