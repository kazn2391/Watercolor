import { NextResponse } from 'next/server';
import { getValidEtsyToken } from '@/lib/etsy-auth';
import { setleriOku } from '@/lib/uret';
import { arastirmaOku } from '@/lib/paket-arastir';
import { modelIsi, parcalariOku, buyukAc, buyukIcinBos, pAyarOku, paketAc, paketYurut, paketleriOku, taslakBasla, taslaklariAc } from '@/lib/paket';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// yap    : paketi olmayan en eski hazir setten ajanda paketi yapar
// taslak : hazir paketin Etsy TASLAKLARINI ikinci dukkanda acar
// buyuk  : uc tema biriktiyse buyuk paketi ve taslagini hazirlar
// Hicbiri ilani YAYINLAMAZ. Otomatik kapaliyken hicbiri is yapmaz.
export async function GET(req: Request, { params }: { params: { is: string } }) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli || req.headers.get('authorization') !== 'Bearer ' + gizli) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  // Etsy izni kullanilmazsa 90 gunde biter: her gun tazelenir (otomatik kapaliyken de)
  if (params.is === 'yap') await getValidEtsyToken('shop2').catch((e) => console.error('[paket] shop2 izni', e.message));
  try {
    if (!(await pAyarOku()).otomatik) return NextResponse.json({ atlandi: 'otomatik kapali' });
    const paketler = await paketleriOku(100);
    if (params.is === 'yap') {
      const var_ = new Set(paketler.map((p) => p.result?.kaynak?.setId));
      const s = (await setleriOku(20)).reverse().find((x) => ['hazir', 'bitti'].includes(x.status) && x.result.adet >= 10 && !var_.has(x.id));
      if (!s) return NextResponse.json({ atlandi: 'yeni set yok' });
      const id = await paketAc({ setId: s.id });
      await paketYurut(id, 280000);
      return NextResponse.json({ paket: id });
    }
    if (params.is === 'taslak') {
      const p = paketler.reverse().find((x) => x.status === 'hazir' && !x.error && x.result.tip !== 'buyuk');
      if (!p) return NextResponse.json({ atlandi: 'hazir paket yok' });
      await taslakBasla(p.id);
      await taslaklariAc(p.id, 280000);
      return NextResponse.json({ paket: p.id });
    }
    if (params.is === 'buyuk') {
      if (buyukIcinBos(paketler).filter((x) => x.status === 'bitti').length < 3) {
        // Buyuk paket gunu degilse: son pakete arastirmanin en usttekilerinden bir model ekler (paket basina en cok 3)
        const a = await arastirmaOku(), p = paketler.find((x) => x.status === 'bitti' && x.result.tip !== 'buyuk');
        if (!p || !a.liste.length) return NextResponse.json({ atlandi: 'uc tema birikmedi' });
        const pr = await parcalariOku(p.id);
        const b = a.liste.slice(0, 3).find((x) => pr['taslak_m_' + x.kod]?.status !== 'tamam');
        if (!b) return NextResponse.json({ atlandi: 'modeller tamam' });
        await modelIsi(p.id, b.kod, false, 140000);
        await modelIsi(p.id, b.kod, true, 130000);
        return NextResponse.json({ paket: p.id, model: b.kod });
      }
      const id = await buyukAc();
      await paketYurut(id, 130000);
      await taslakBasla(id);
      await taslaklariAc(id, 130000);
      return NextResponse.json({ paket: id });
    }
    return NextResponse.json({ atlandi: params.is });
  } catch (e: any) {
    console.error('[paket] cron', params.is, e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
