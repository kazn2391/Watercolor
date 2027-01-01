import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { yetkiHatasi } from '@/lib/uret-yetki';
import { etsyIzinAdresi } from '@/lib/etsy-baglan';
import { ELLE, YENI, dukkanOku, dukkanYaz } from '@/lib/dukkan-yazi';
import { satirOku, satirYaz, setleriOku } from '@/lib/uret';
import { getEtsyApiKeyHeader, getEtsyShopId, getValidEtsyToken } from '@/lib/etsy-auth';
import { supabaseAdmin } from '@/lib/supabase';
import { arastir, arastirmaBasla, arastirmaOku, modelleriOku } from '@/lib/paket-arastir';
import { sayfaSay } from '@/lib/paket-model';
import {
  PARCALAR, modelIsi, taslaklariBolumle, URUNLER, buyukAc, buyukIcinBos, devamEt, kategoriler, pAyarOku, pAyarYaz, paketAc, paketMi, paketYurut, paketleriOku,
  drivesiIngilizce, kilavuzHazirla, parcalariOku, resimAdres, secimDegistir, taslakBasla, taslaklariAc,
} from '@/lib/paket';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const hata = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function GET(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  try {
    const acik = new URL(req.url).searchParams.get('paket');
    const [ayar, setler, paketler, arastirma, modeller] = await Promise.all([pAyarOku(), setleriOku(30), paketleriOku(20), arastirmaOku(), modelleriOku()]);
    waitUntil(drivesiIngilizce().catch((e) => console.error('[paket] adlar', e)));
    const yapilan = new Set(paketler.map((p) => p.result?.kaynak?.setId).filter(Boolean));
    const pr = paketMi(acik) ? await parcalariOku(acik) : {};
    const liste = paketler.map((s) => {
      const p = s.result || {};
      const benim = s.id === acik ? pr : null;
      return {
        id: s.id, status: s.status, error: s.error, updatedAt: s.updated_at, ad: p.ad, no: p.no, tip: p.tip, tema: p.tema, neden: p.neden, telif: !!p.telif,
        secim: p.secim || [], sayfaTop: p.sayfaTop || 0, yil: p.yil, eskiSurum: p.tip !== 'buyuk' && !!p.malzeme && !p.yil2, otoDeneme: p.otoDeneme || 0, klasorId: p.klasorId || '',
        adaylar: benim ? (p.adaylar || []).map((a: any) => ({ no: a.no, dolu: a.dolu, url: resimAdres(a.id) })) : [],
        parca: benim ? Object.fromEntries(Object.entries(benim).map(([k, v]: any) => [k, { status: v.status, error: v.error, etsyUrl: v.result?.etsyUrl, fiyat: v.result?.fiyat, kategori: v.result?.kategori, videoHata: v.result?.videoHata, updatedAt: v.updated_at, gorseller: k.startsWith('m_') ? (v.result?.gorsel || []).map((g: any) => resimAdres(g.id)) : undefined, pdf: k === 'kilavuz' ? v.result?.dosya?.[0]?.id : undefined }])) : {},
        gorseller: benim
          ? ['gpaket', 'gajanda', 'kilavuz', 'gokuma', 'gkit', 'bkapak'].flatMap((k) => (benim[k]?.result?.gorsel || []).slice(0, k === 'bkapak' ? 1 : 8).map((g: any) => ({ k, url: resimAdres(g.id) })))
          : [],
        yazilar: benim ? p.yazilar : undefined,
      };
    });
    return NextResponse.json({
      ayar: { otomatik: ayar.otomatik, otoTaslak: ayar.otoTaslak, fiyat: ayar.fiyat, kullanimAjanda: ayar.kullanimAjanda, kullanimBaski: ayar.kullanimBaski, kullanimKit: ayar.kullanimKit },
      parcaSay: PARCALAR.length, urunler: URUNLER,
      setler: setler.filter((s) => ['hazir', 'bitti'].includes(s.status) && s.result.adet >= 6 && !s.result.konu?.kadin && !String(s.result.konu?.ozel || '').startsWith('deneme')).map((s) => ({ id: s.id, ad: s.result.ad, no: s.result.numara || '', yapildi: yapilan.has(s.id) })),
      arastirma: { ...arastirma, eski: !arastirma.tarih || Date.now() - new Date(arastirma.tarih).getTime() > 45 * 86400000 },
      // Once arastirmanin sirasi, sonra elde hazir duran digerleri
      modeller: [
        ...arastirma.liste.map((b) => ({ ...b, sayfa: sayfaSay(modeller.find((m) => m.kod === b.kod) || modeller[0]) })),
        ...modeller.filter((m) => !arastirma.liste.some((b) => b.kod === m.kod)).map((m) => ({ kod: m.kod, ad: m.ad, tr: m.tr, neden: '', kaynak: '', fiyat: '', sayfa: sayfaSay(m) })),
      ],
      paketler: liste, buyukHazir: buyukIcinBos(paketler).length,
    });
  } catch (e: any) {
    return hata(String(e.message || e).slice(0, 300), 500);
  }
}

export async function POST(req: Request) {
  const y = yetkiHatasi(req);
  if (y) return y;
  const g = await req.json().catch(() => ({}));
  try {
    switch (g.is) {
      case 'ac': {
        const id = await paketAc({ setId: /^uret_set_\d+$/.test(String(g.setId || '')) ? g.setId : undefined, link: typeof g.link === 'string' ? g.link : undefined });
        waitUntil(paketYurut(id));
        return NextResponse.json({ id });
      }
      case 'devam':
        if (!paketMi(g.id)) return hata('Paket yok');
        await devamEt(g.id);
        waitUntil(paketYurut(g.id));
        return NextResponse.json({ ok: true });
      case 'secim':
        if (!paketMi(g.id)) return hata('Paket yok');
        await secimDegistir(g.id, (Array.isArray(g.secim) ? g.secim : []).map(Number), g.tema || {});
        waitUntil(paketYurut(g.id));
        return NextResponse.json({ ok: true });
      case 'taslak':
        if (!paketMi(g.id)) return hata('Paket yok');
        await taslakBasla(g.id);
        waitUntil(taslaklariAc(g.id));
        return NextResponse.json({ ok: true });
      case 'buyuk': {
        const id = await buyukAc();
        waitUntil(paketYurut(id));
        return NextResponse.json({ id });
      }
      case 'sil': {
        // Yalniz listeden kaldirir; Drive ve Etsy'ye dokunmaz
        if (!paketMi(g.id)) return hata('Paket yok');
        const p = (await paketleriOku(200)).find((x) => x.id === g.id);
        if (!p || !['uygunsuz', 'hata'].includes(p.status)) return hata('Yalniz olmayan paketler kaldirilir');
        const { error } = await supabaseAdmin().from('etsy_jobs').delete().eq('id', g.id);
        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true });
      }
      case 'ayar': {
        const yama: any = {};
        if (typeof g.otomatik === 'boolean') yama.otomatik = g.otomatik;
        if (typeof g.otoTaslak === 'boolean') yama.otoTaslak = g.otoTaslak;
        for (const k of ['kullanimAjanda', 'kullanimBaski', 'kullanimKit'] as const) if (typeof g[k] === 'string') yama[k] = g[k].slice(0, 2500);
        if (g.fiyat && typeof g.fiyat === 'object') {
          const f: any = { ...(await pAyarOku()).fiyat };
          for (const u of ['ajanda', 'okuma', 'kit', 'paket', 'buyuk', 'model']) if (g.fiyat[u] !== undefined) {
            const n = Number(String(g.fiyat[u]).replace(',', '.'));
            if (!Number.isFinite(n) || n < 0.5 || n > 200) return hata('Fiyati rakamla yaz, ornek: 9.99');
            f[u] = Math.round(n * 100) / 100;
          }
          yama.fiyat = f;
        }
        await pAyarYaz(yama);
        return NextResponse.json({ ok: true });
      }
      case 'dukkan':
        return NextResponse.json({ simdi: await dukkanOku(), yeni: YENI, elle: ELLE, eski: (await satirOku('pk_dukkan_eski'))?.result || null });
      case 'dukkanyaz': {
        const y: any = {};
        for (const [k, n] of [['title', 55], ['announcement', 4500], ['digital_sale_message', 4500], ['sale_message', 4500]] as [string, number][]) {
          const m = String(g.yazi?.[k] || '').trim();
          if (!m || m.length > n) return hata(k === 'title' ? 'Baslik en cok 55 harf olmali' : 'Yazi bos ya da cok uzun');
          y[k] = m;
        }
        // Ilk eski hal saklanir: begenilmezse geri konabilsin
        if (!(await satirOku('pk_dukkan_eski'))) await satirYaz('pk_dukkan_eski', 'done', await dukkanOku());
        await dukkanYaz(y);
        return NextResponse.json({ simdi: await dukkanOku(), bolumlenen: await taslaklariBolumle() });
      }
      case 'arastir':
        if (!(await arastirmaBasla())) return hata('Arastirma zaten suruyor');
        waitUntil(arastir().catch((e) => console.error('[paket] arastirma', e)));
        return NextResponse.json({ ok: true });
      case 'model':
      case 'modeltaslak': {
        if (!paketMi(g.id) || !/^[a-z0-9]{2,16}$/.test(String(g.kod || ''))) return hata('Model yok');
        const isi = modelIsi(g.id, g.kod, g.is === 'modeltaslak').then(() => '', (e) => { console.error('[paket] model', e); return String(e.message || e); });
        waitUntil(isi);
        // Ilk saniyelerdeki hata (izin yok, zaten calisiyor) hemen gorunsun; uzun is arkada surer
        const h = await Promise.race([isi, new Promise<string>((r) => setTimeout(() => r(''), 4000))]);
        return h ? hata(h) : NextResponse.json({ ok: true });
      }
      case 'kilavuz':
        if (!paketMi(g.id)) return hata('Paket yok');
        if (!(await kilavuzHazirla(g.id, Date.now() + 120000))) return hata('Once Ayarlar bolumunde "Nasil kullanilir" yazisini kaydet');
        return NextResponse.json({ ok: true });
      case 'bagla':
        return NextResponse.json({ url: await etsyIzinAdresi(2) });
      case 'baglanti': {
        // Ikinci dukkan bagli mi, dogru dukkan mi, kategoriler bulunuyor mu
        const token = await getValidEtsyToken('shop2');
        const r = await fetch('https://api.etsy.com/v3/application/shops/' + getEtsyShopId('shop2'), {
          headers: { Authorization: 'Bearer ' + token, 'x-api-key': getEtsyApiKeyHeader() }, cache: 'no-store',
        });
        const d = await r.json();
        if (!r.ok) return hata('Etsy cevabi: ' + JSON.stringify(d).slice(0, 180));
        return NextResponse.json({ dukkan: d.shop_name, para: d.currency_code, kategori: await kategoriler() });
      }
    }
    return hata('Bilinmeyen islem');
  } catch (e: any) {
    return hata(String(e.message || e).slice(0, 300), 500);
  }
}
