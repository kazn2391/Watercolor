import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { supabaseAdmin } from '@/lib/supabase';
import { yetkiHatasi } from '@/lib/uret-yetki';
import {
  CIZILEN,
  ayarOku,
  ayarYaz,
  konularOku,
  konularYaz,
  konuSec,
  setAc,
  setCiz,
  setleriOku,
  resimleriOku,
  kapakYenile,
  resimYenile,
  yedekleDegistir,
  takilanlariSor,
  taslakSifirla,
  yasakMi,
  type Konu,
} from '@/lib/uret';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const hata = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
const setMi = (x: any): x is string => typeof x === 'string' && /^uret_set_\d+$/.test(x);

export async function GET(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  try {
    const setId = new URL(req.url).searchParams.get('set');
    const [ayar, konular, setler] = await Promise.all([ayarOku(), konularOku(), setleriOku()]);
    let resimler: any[] = [];
    if (setMi(setId)) {
      resimler = await resimleriOku(setId);
      const s = setler.find((x) => x.id === setId);
      if (s && (s.status === 'ilk' || s.status === 'ciziliyor')) {
        waitUntil(takilanlariSor(setId).catch((e) => console.error('[uret] sorgu', e)));
      }
    }
    return NextResponse.json({
      falVar: !!process.env.FAL_KEY,
      ayar,
      konular,
      setler: setler.map((s) => {
        const { sahneler, ...kalan } = s.result || {};
        return { id: s.id, status: s.status, error: s.error, updatedAt: s.updated_at, ...kalan };
      }),
      resimler: resimler.map((x) => ({
        no: x.result.no, tr: x.result.tr, url: x.result.url, driveId: x.result.driveId || '',
        yedek: !!x.result.yedek, status: x.status, error: x.error,
      })),
    });
  } catch (e: any) {
    return hata(e.message, 500);
  }
}

/** Kullanicinin referans resmini herkese acik kovaya koyar, fal.ai oradan okur. */
async function referansKoy(b64: string): Promise<string> {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(b64);
  if (!m || m[1].length > 2_500_000) throw new Error('Referans resim okunamadi ya da cok buyuk');
  const kova = supabaseAdmin().storage.from('etsy-videos');
  const yol = 'uret-referans/' + Date.now() + '.jpg';
  const { error } = await kova.upload(yol, Buffer.from(m[1], 'base64'), { contentType: 'image/jpeg' });
  if (error) throw new Error('Referans yuklenemedi: ' + error.message);
  return kova.getPublicUrl(yol).data.publicUrl;
}

export async function POST(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  const g = await req.json().catch(() => ({}));
  try {
    switch (g.is) {
      case 'konu_sec':
        return NextResponse.json({ konular: await konuSec() });

      case 'konu_durum': {
        const v = await konularOku();
        const hedef = g.durum === 'red' ? 'red' : 'onayli';
        for (const k of v.konular) {
          if ((g.id === 'hepsi' || k.id === g.id) && (k.durum === 'bekliyor' || k.durum === 'onayli')) k.durum = hedef;
        }
        await konularYaz(v);
        return NextResponse.json({ ok: true });
      }

      case 'konu_ekle': {
        const ad = String(g.ad || '').trim().slice(0, 80);
        const tarif = String(g.tarif || g.ad || '').trim().slice(0, 600);
        if (!ad) return hata('Konu yaz');
        if (yasakMi(ad, tarif)) return hata('Bu konu telifli gorunuyor, uretilmez');
        const v = await konularOku();
        const k: Konu = {
          id: Date.now().toString(36) + '_e', ad, tarif, satir1: '', satir2: '',
          neden: 'Sen ekledin', tarz: g.tarz === 'murekkep' ? 'murekkep' : 'suluboya',
          model: g.model === 'gpt' ? 'gpt' : 'zimage', durum: 'onayli',
        };
        v.konular.unshift(k);
        await konularYaz({ tarih: v.tarih, konular: v.konular });
        return NextResponse.json({ ok: true });
      }

      case 'basla': {
        const v = await konularOku();
        const k = v.konular.find((x) => x.id === g.konuId);
        if (!k) return hata('Konu bulunamadi');
        const deneme = g.deneme === true;
        const ref = g.referans ? await referansKoy(String(g.referans)) : '';
        const setId = await setAc(k, deneme ? 3 : CIZILEN, ref);
        if (!deneme) {
          k.durum = 'uretildi';
          await konularYaz(v);
        }
        waitUntil(setCiz(setId));
        return NextResponse.json({ setId });
      }

      case 'kapak': {
        if (!setMi(g.setId)) return hata('Set yok');
        const sira = (Array.isArray(g.sira) ? g.sira : []).map(Number).filter((x: number) => x >= 1 && x <= 99).slice(0, 5);
        const calistir = await kapakYenile(
          g.setId, sira,
          typeof g.satir1 === 'string' ? g.satir1 : undefined,
          typeof g.satir2 === 'string' ? g.satir2 : undefined
        );
        waitUntil(calistir());
        return NextResponse.json({ ok: true });
      }

      case 'resim_yenile':
        if (!setMi(g.setId)) return hata('Set yok');
        await resimYenile(g.setId, Number(g.no));
        return NextResponse.json({ ok: true });

      case 'yedek':
        if (!setMi(g.setId)) return hata('Set yok');
        await yedekleDegistir(g.setId, Number(g.no), Number(g.yedekNo));
        return NextResponse.json({ ok: true });

      case 'taslak_sifirla':
        if (!setMi(g.setId)) return hata('Set yok');
        await taslakSifirla(g.setId);
        return NextResponse.json({ ok: true });

      case 'ayar': {
        const yama: any = {};
        for (const a of ['otomatik', 'png', 'upscale', 'denemeOnay'] as const) if (typeof g[a] === 'boolean') yama[a] = g[a];
        if (g.gunluk === 1 || g.gunluk === 2) yama.gunluk = g.gunluk;
        if (g.sonrakiNo === null || (Number.isInteger(g.sonrakiNo) && g.sonrakiNo > 0)) yama.sonrakiNo = g.sonrakiNo;
        return NextResponse.json({ ayar: await ayarYaz(yama) });
      }
    }
    return hata('Bilinmeyen islem');
  } catch (e: any) {
    return hata(String(e.message || e).slice(0, 300), 500);
  }
}
