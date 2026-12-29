import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Yayindaki surum. Telefonda acik kalan eski sayfa bununla kendini yeniler. Gizli bilgi degildir (depo acik).
export const GET = () => NextResponse.json({ surum: process.env.SURUM || '' }, { headers: { 'Cache-Control': 'no-store' } });
