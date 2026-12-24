import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { readDriveFolder, downloadDriveFile } from '@/lib/drive-reader';
import { kapakIcinSec } from '@/lib/kapak-sec';
import { kapakYap } from '@/lib/kapak';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const ADMIN_PASSWORD = 'Kuzey2391';

// Mevcut Draft panelindeki "Kapagi goster" dugmesi. Etsy'ye ve Drive'a dokunmaz.
export async function POST(req: Request) {
  const key = new URL(req.url).searchParams.get('key');
  const uygun = !!key && (key === ADMIN_PASSWORD || key === process.env.ADMIN_PASSWORD);
  if (!uygun) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const g = await req.json();
    const klasor = await readDriveFolder(String(g.driveUrl || ''));
    if (klasor.imageCount === 0) throw new Error('Klasorde resim bulunamadi. Herkese acik mi?');
    const aday = klasor.images.slice(0, 18);
    const buf = (await Promise.all(aday.map((f) => downloadDriveFile(f.id).catch(() => null)))).filter((b): b is Buffer => !!b);
    if (buf.length === 0) throw new Error('Resimler indirilemedi');
    const s = await kapakIcinSec(buf);
    const kapak = await kapakYap({
      resimler: s.sira.map((i) => buf[i]),
      satir1: String(g.satir1 || s.satir1),
      satir2: g.satir1 ? String(g.satir2 || '') : s.satir2,
      adet: klasor.imageCount,
      format: g.png || klasor.hasPngSubfolder ? 'PNG' : 'JPG',
      marka: g.shopKey === 'shop2' ? 'SuzyCardPrints' : 'SuzyFlowArt',
    });
    const kucuk = await sharp(kapak).resize(1400).jpeg({ quality: 85 }).toBuffer();
    return NextResponse.json({
      resim: 'data:image/jpeg;base64,' + kucuk.toString('base64'),
      satir1: g.satir1 || s.satir1,
      satir2: g.satir1 ? g.satir2 || '' : s.satir2,
    });
  } catch (e: any) {
    return NextResponse.json({ error: String(e.message || e).slice(0, 300) }, { status: 500 });
  }
}
