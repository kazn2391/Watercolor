import { NextResponse } from 'next/server';
import { parcaImzaDogru, parcaYap } from '@/lib/paket';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Paketin tek parcasini yapar (bir PDF, bir kapak grubu, video ya da bir taslak).
// Yalniz sistemin kendi imzali cagrisi girer.
export async function POST(req: Request) {
  const u = new URL(req.url).searchParams;
  const id = u.get('s') || '', kod = u.get('k') || '';
  if (!parcaImzaDogru(id, kod, u.get('t') || '')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await parcaYap(id, kod);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error('[paket]', id, kod, e);
    return NextResponse.json({ error: kod + ': ' + String(e.message || e).slice(0, 220) }, { status: 500 });
  }
}
