import { NextResponse } from 'next/server';
import { imzaDogru } from '@/lib/uret-yetki';
import { tekResimHazirla } from '@/lib/uret';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Tek resmi 4032 piksele buyutur ve PNG'sini yapar. Yalniz sistemin kendi imzali cagrisi girer.
export async function POST(req: Request) {
  const u = new URL(req.url).searchParams;
  const setId = u.get('s') || '';
  const no = Number(u.get('n'));
  if (!/^uret_set_\d+$/.test(setId) || !Number.isInteger(no) || no < 1 || no > 99 || !imzaDogru(setId, no, u.get('t') || '')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await tekResimHazirla(setId, no);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error('[uret] hazirla', setId, no, e);
    return NextResponse.json({ error: String(e.message || e).slice(0, 200) }, { status: 500 });
  }
}
