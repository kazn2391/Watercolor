import { NextResponse } from 'next/server';
import { imzaDogru } from '@/lib/uret-yetki';
import { hareketTek, isNoMu } from '@/lib/hareket-is';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Tek resmi hareketli yapar (GIF + MP4) ve Drive'a koyar. Yalniz sistemin kendi imzali cagrisi girer.
export async function POST(req: Request) {
  const u = new URL(req.url).searchParams;
  const i = u.get('i') || '', n = Number(u.get('n'));
  if (!isNoMu(i) || !Number.isInteger(n) || n < 1 || n > 999 || !imzaDogru('hareket|' + i, n, u.get('t') || '')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await hareketTek(i, n);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error('[hareket]', i, n, e);
    return NextResponse.json({ error: String(e.message || e).slice(0, 200) }, { status: 500 });
  }
}
