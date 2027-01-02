import { denemeResim } from '@/lib/ozel-liste';
import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { krediOzeti } from '@/lib/harcama';
import { extractFolderId } from '@/lib/drive-reader';
import { yetkiHatasi } from '@/lib/uret-yetki';
import {
  kacResim,
  ayarOku,
  ayarYaz,
  konularOku,
  konularYaz,
  konuSec,
  takimKonu,
  denemeKonu,
  ozelKonu,
  kitKonu,
  setAc,
  setCiz,
  setleriOku,
  acikSetler,
  resimleriOku,
  kapakYenile,
  resimYenile,
  yedekleDegistir,
  takilanlariSor,
  taslakSifirla,
  hedefBul,
  hedefElle,
  yasakMi,
  satirOku,
  iptalTarz,
  setHareketli,
  hareketIster,
  type Konu,
} from '@/lib/uret';
import { siraBaslat, siradaMi } from '@/lib/uret-sira';
import { birakilanlariAc } from '@/lib/taslak-tamamla';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const hata = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
const setMi = (x: any): x is string => typeof x === 'string' && /^uret_set_\d+$/.test(x);

export async function GET(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  try {
    const setId = new URL(req.url).searchParams.get('set');
    const [ayar, konular, sonSetler, acik, tur, tara] = await Promise.all([ayarOku(), konularOku(), setleriOku(), acikSetler(), satirOku('uret_tur'), satirOku('uret_tara')]);
    // Son 8 set ve taslagi hala acilmamis eskiler gorunur
    const setler = [...sonSetler, ...acik.filter((x) => x.result.adet >= 10 && !sonSetler.some((y) => y.id === x.id))].sort((x, y) => (x.id < y.id ? 1 : -1));
    let resimler: any[] = [];
    if (setMi(setId)) {
      resimler = await resimleriOku(setId);
      const s = setler.find((x) => x.id === setId);
      if (s && s.status === 'ciziliyor') {
        waitUntil(takilanlariSor(setId).catch((e) => console.error('[uret] sorgu', e)));
      }
    }
    return NextResponse.json({
      falVar: !!process.env.FAL_KEY,
      ayar,
      konular,
      sirada: acik.filter(siradaMi).length,
      sonIs: tur?.result || null,
      yarim: acik.filter((x) => ['tamamla', 'tamamlaniyor'].includes(x.status)).length,
      tara: tara?.result || null,
      setler: setler.map((s) => {
        const { sahneler, hareket: h, ...kalan } = s.result || {};
        return {
          id: s.id, status: s.status, error: s.error, updatedAt: s.updated_at, ...kalan, iptal: iptalTarz(s.result?.konu),
          hareketli: hareketIster(s.result || {}, ayar), hareket: h ? { adet: h.adet, tamam: h.tamam, klasorId: h.klasorId, not: h.not || '' } : null,
        };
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

export async function POST(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  const g = await req.json().catch(() => ({}));
  try {
    switch (g.is) {
      case 'konu_sec':
        return NextResponse.json({ konular: await konuSec(typeof g.kelime === 'string' ? g.kelime : '') });

      case 'sira': {
        const gizli = process.env.CRON_SECRET;
        if (!gizli) return hata('CRON_SECRET yok');
        await birakilanlariAc();
        waitUntil(siraBaslat(gizli, 1));
        return NextResponse.json({ ok: true });
      }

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
          model: 'zimage', tek: g.tek === true, durum: 'onayli',
        };
        v.konular.unshift(k);
        await konularYaz({ tarih: v.tarih, konular: v.konular });
        return NextResponse.json({ ok: true });
      }

      case 'takim_ekle': {
        const k = takimKonu(String(g.id || ''));
        const v = await konularOku();
        if (v.konular.some((x) => x.takim === k.takim && (x.durum === 'bekliyor' || x.durum === 'onayli'))) return hata('Bu takım zaten aşağıda, listede duruyor');
        await konularYaz({ tarih: v.tarih, konular: [k, ...v.konular] });
        return NextResponse.json({ ok: true });
      }

      case 'ozel_ekle': {
        const k = ozelKonu(String(g.id || ''));
        const v = await konularOku();
        if (v.konular.some((x) => x.ozel === k.ozel && (x.durum === 'bekliyor' || x.durum === 'onayli'))) return hata('Bu set zaten aşağıda, listede duruyor');
        await konularYaz({ tarih: v.tarih, konular: [k, ...v.konular] });
        return NextResponse.json({ ok: true });
      }

      case 'efemera_ekle': {
        const k = kitKonu(String(g.id || ''));
        const v = await konularOku();
        if (v.konular.some((x) => x.efemera === k.efemera && (x.durum === 'bekliyor' || x.durum === 'onayli'))) return hata('Bu kit zaten aşağıda, listede duruyor');
        await konularYaz({ tarih: v.tarih, konular: [k, ...v.konular] });
        return NextResponse.json({ ok: true });
      }

      case 'ozel_deneme': {
        const id = String(g.id || ''), setId = await setAc(denemeKonu(id), denemeResim(id).length);
        waitUntil(setCiz(setId));
        return NextResponse.json({ setId });
      }

      case 'basla': {
        const v = await konularOku();
        const k = v.konular.find((x) => x.id === g.konuId);
        if (!k) return hata('Konu bulunamadi');
        const deneme = g.deneme === true;
        const setId = await setAc(k, deneme ? 3 : kacResim(k));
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

      case 'hareketli':
        if (!setMi(g.setId)) return hata('Set yok');
        await setHareketli(g.setId, g.acik === true);
        return NextResponse.json({ ok: true });

      case 'taslak_sifirla':
        if (!setMi(g.setId)) return hata('Set yok');
        await taslakSifirla(g.setId);
        return NextResponse.json({ ok: true });

      case 'kredi': {
        const a = await ayarOku();
        return NextResponse.json({ kredi: await krediOzeti(a.claudeBakiye || null, a.falBakiye || null) });
      }

      case 'bakiye': {
        const tutar = Number(g.tutar);
        if (g.tutar === '' || !Number.isFinite(tutar) || tutar < 0 || tutar > 100000) return hata('Tutari rakamla yaz, ornek: 9.50');
        const yeni = { tutar, tarih: new Date().toISOString() };
        const a = await ayarYaz(g.servis === 'fal' ? { falBakiye: yeni } : { claudeBakiye: yeni });
        return NextResponse.json({ kredi: await krediOzeti(a.claudeBakiye || null, a.falBakiye || null) });
      }

      case 'hedef': {
        const link = String(g.link || '').trim();
        if (link) {
          const id = extractFolderId(link);
          if (!id) return hata('Bu bir Drive klasor linki degil');
          return NextResponse.json({ hedef: await hedefElle(id) });
        }
        const h = await hedefBul(true);
        if (!h) return hata('"1- New Listings" klasoru bulunamadi. Klasorun linkini yapistir.');
        return NextResponse.json({ hedef: h });
      }

      case 'ayar': {
        const yama: any = {};
        for (const a of ['otomatik', 'otoTaslak', 'png', 'upscale', 'hareketli', 'usta', 'denemeOnay'] as const) if (typeof g[a] === 'boolean') yama[a] = g[a];
        if ([0, 1, 2, 4, 6].includes(g.gunSinir)) yama.gunSinir = g.gunSinir;
        if (g.sonrakiNo === null || (Number.isInteger(g.sonrakiNo) && g.sonrakiNo > 0)) yama.sonrakiNo = g.sonrakiNo;
        return NextResponse.json({ ayar: await ayarYaz(yama) });
      }
    }
    return hata('Bilinmeyen islem');
  } catch (e: any) {
    return hata(String(e.message || e).slice(0, 300), 500);
  }
}
