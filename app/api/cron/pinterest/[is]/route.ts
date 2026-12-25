import { NextResponse } from 'next/server';
import { gunHazirla, pinAyarOku, siradakiniPaylas } from '@/lib/pinterest-gunluk';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// hazirla  : sabah gunun paylasim listesini hazirlar (paylasmaz)
// paylas1-4: gune yayilmis saatlerde birer paylasim; yalniz otomatik ACIKSA
export async function GET(req: Request, { params }: { params: { is: string } }) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli || req.headers.get('authorization') !== 'Bearer ' + gizli) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    if (params.is === 'hazirla') return NextResponse.json({ adet: await gunHazirla() });
    if (!/^paylas[1-4]$/.test(params.is)) return NextResponse.json({ atlandi: params.is });
    if (!(await pinAyarOku()).otomatik) return NextResponse.json({ atlandi: 'otomatik kapali' });
    return NextResponse.json({ sonuc: await siradakiniPaylas() });
  } catch (e: any) {
    console.error('[pin] cron', params.is, e);
    return NextResponse.json({ error: String(e.message || e).slice(0, 300) }, { status: 500 });
  }
}
