import { NextResponse } from 'next/server';
import { setVideoImzaDogru, setVideoYap } from '@/lib/set-video';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Ilanin kendi resimlerinden 14 saniyelik video yapar.
// Yalniz sistemin kendi imzali cagrisi girer (taslak acilirken).
export async function POST(req: Request) {
  const govde = await req.text();
  try {
    if (!setVideoImzaDogru(govde, req.headers.get('x-imza') || '')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const v = await setVideoYap(JSON.parse(govde));
    return new Response(new Uint8Array(v), { headers: { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store' } });
  } catch (e: any) {
    console.error('[set-video]', e);
    return NextResponse.json({ error: String(e.message || e).slice(0, 200) }, { status: 500 });
  }
}
