import { supabaseAdmin } from './supabase';
import { USTA, claudeJson } from './claude-json';
import { satirOku, satirYaz, yasakMi } from './uret';
import { HAZIR, type Model, modelTemizle, sayfaSay } from './paket-model';

// En cok satan ajanda cesitlerini arastirir. Etsy sayfalari TARANMAZ (kural): veri satis
// arastirma siteleri ve pazar yazilarindan gelir, yani kesin satis adedi degil isarettir.
export interface Bulgu { kod: string; ad: string; tr: string; neden: string; kaynak: string; fiyat: string }

/** Yeni modeller burada birikir: eski paketlerin modeli kaybolmasin. */
export async function modelleriOku(): Promise<Model[]> {
  const r = await satirOku('pk_modeller');
  return [...HAZIR, ...((r?.result?.liste || []) as Model[])];
}
// 25 Aralik 2026'da elle yapilan ilk arastirma: panel bos baslamasin. Yeni arastirma bunun yerine gecer.
const ILK_TARIH = '2026-12-25T10:00:00.000Z';
const ILK: [string, string, string, string][] = [
  ['budget', 'Satış araştırma sitesi EtsyHunt’ın Kasım 2026 listesinde birinci ürün dijital bütçe ajandası.', 'https://ehunt.ai/etsy-competitor-research/best-etsy-digital-planner', '2-10 $'],
  ['focus', 'Odak ve dikkat ajandalarının üst sıradaki ilanları ortalama 32 bin kez görüntüleniyor, rakip de daha az.', 'https://www.listadum.com/blog/digital-products-to-sell-on-etsy', '2-10 $'],
  ['meal', 'Yemek ajandaları on binlerce görüntülenme alıyor.', 'https://www.listadum.com/blog/digital-products-to-sell-on-etsy', ''],
  ['reading', 'Etsy’de çok sayıda dükkân satıyor, okuma setimizle de uyumlu.', 'https://www.etsy.com/market/goodnotes_reading_journal', '1.5-12 $'],
  ['student', '2026’nın en çok satan ajanda çeşitleri arasında sayılıyor.', 'https://resellready.co/blogs/news/digital-downloads-that-sell-on-etsy-in-2026', ''],
  ['selfcare', '2027 için önerilen 20 ajanda çeşidi arasında.', 'https://planifypro.com/blog/sell/planner-niche-ideas', ''],
];
export async function arastirmaOku(): Promise<{ tarih: string; liste: Bulgu[]; durum: string; hata: string }> {
  const r = await satirOku('pk_arastirma');
  if (!r?.result?.liste?.length) {
    const liste = ILK.map(([kod, neden, kaynak, fiyat]) => { const m = HAZIR.find((x) => x.kod === kod)!; return { kod, ad: m.ad, tr: m.tr, neden, kaynak, fiyat }; });
    return { tarih: ILK_TARIH, liste, durum: r?.status || '', hata: r?.error || '' };
  }
  return { tarih: r?.result?.tarih || '', liste: r?.result?.liste || [], durum: r?.status || '', hata: r?.error || '' };
}

/** Ayni anda iki arastirma baslamasin (her biri ucretli). */
export async function arastirmaBasla(): Promise<boolean> {
  const r = await satirOku('pk_arastirma');
  if (!r) { const { error } = await supabaseAdmin().from('etsy_jobs').insert({ id: 'pk_arastirma', status: 'calisiyor', result: {}, steps: [], updated_at: new Date().toISOString() }); return !error; }
  if (r.status === 'calisiyor' && Date.now() - new Date(r.updated_at).getTime() < 6 * 60000) return false;
  const { data } = await supabaseAdmin().from('etsy_jobs').update({ status: 'calisiyor', error: null, updated_at: new Date().toISOString() }).eq('id', 'pk_arastirma').eq('updated_at', r.updated_at).select('id');
  return !!(data && data.length);
}

export async function arastir(): Promise<void> {
  const eski = (await satirOku('pk_arastirma'))?.result || {};
  try {
    const hepsi = await modelleriOku();
    const j = await claudeJson(
      'Research which kinds of digital planners and digital journals (hyperlinked PDFs for GoodNotes, Notability, Samsung Notes) sell best on Etsy right now. Today is ' + new Date().toISOString().slice(0, 10) + '. Search several recent sources: marketplace sales research tools, bestseller lists, trend reports, seller blogs.\n' +
      'Our products use cute watercolor animal art and are undated, English, for adults who like cozy things. Rank the 8 kinds with the strongest evidence that fit us. Leave out kinds that need medical, legal, tax or religious expertise, and anything with brand or celebrity names.\n' +
      'We can already make these (use the code in "hazir"): ' + hepsi.map((m) => m.kod + ' = ' + m.ad).join('; ') + '.\n' +
      'For a kind we cannot make yet, set "hazir" to "" and describe it in "model". At most 3 new ones. Model rules: 5 to 7 sections, 40 to 180 pages in total. Each section: "ad" (max 24 letters), "sekme" (max 9 letters), "tekrar" (number of copies, or "ay" for one per month), "birim" (what one copy is called, like Trip), "satirlar": 1 to 3 rows from top to bottom, each {"boy": relative height 1-5, "bloklar": 1 to 3 blocks from left to right}. Blocks, each with "en" relative width 1-4:\n' +
      '{"tur":"tablo","baslik":"","sutun":[2-5 short column names]} | {"tur":"liste","baslik":""} lines | {"tur":"kontrol","baslik":""} checkboxes | {"tur":"not","baslik":""} free writing | {"tur":"alan","baslik":"","satir":[2-6 short field labels, end with * for a five circle rating]} | {"tur":"hafta","baslik":"","satir":[2-9 row labels]} seven day grid, alone in its row | {"tur":"takip","baslik":"","satir":[3-8 labels]} month tracker, alone in its row | {"tur":"takvim","baslik":""} blank month | {"tur":"kareler","baslik":"","adet":10-100} squares to color | {"tur":"cizim"} our art, one per section.\n' +
      'Labels only: no advice, no instructions, no health or money claims.\n' +
      'JSON only: {"bulgular":[{"hazir":"code or empty","ad":"English product name, max 24 letters","tr":"short Turkish name","neden":"one short plain Turkish sentence: what evidence you found, with numbers if the source gives them","kaynak":"https url of the best source","fiyat":"typical price range like 3-10 $","model":null or {"etiketler":[13 Etsy search phrases, max 20 characters each],"bolumler":[]}}]}',
      { maxTokens: 9000, anahtar: 'bulgular', is: 'Ajanda model araştırması', model: USTA, tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 6, blocked_domains: ['etsy.com'] }] }
    );
    const yeni: Model[] = [], liste: Bulgu[] = [];
    for (const b of (Array.isArray(j.bulgular) ? j.bulgular : []).slice(0, 10)) {
      let m = hepsi.find((x) => x.kod === b?.hazir);
      if (!m && b?.model && yeni.length < 3) {
        const t = modelTemizle({ ...b.model, ad: b.ad, tr: b.tr });
        const yazi = t ? JSON.stringify(t) : '';
        if (t && !yasakMi(yazi) && sayfaSay(t) <= 400) { m = hepsi.find((x) => x.kod === t.kod) || t; if (m === t && !yeni.some((x) => x.kod === t.kod)) yeni.push(t); }
      }
      if (!m || liste.some((x) => x.kod === m!.kod)) continue;
      const kaynak = /^https:\/\/[^\s"<>]+$/.test(String(b.kaynak || '')) ? String(b.kaynak).slice(0, 300) : '';
      liste.push({ kod: m.kod, ad: m.ad, tr: m.tr, neden: String(b.neden || '').slice(0, 260), kaynak, fiyat: String(b.fiyat || '').slice(0, 30) });
    }
    if (liste.length < 2) throw new Error('Arastirmadan yeterli sonuc cikmadi, tekrar dene');
    if (yeni.length) await satirYaz('pk_modeller', 'done', { liste: [...hepsi.filter((x) => !HAZIR.includes(x)), ...yeni].slice(-40) });
    await satirYaz('pk_arastirma', 'done', { tarih: new Date().toISOString(), liste });
  } catch (e: any) {
    await satirYaz('pk_arastirma', 'hata', eski, String(e.message || e).slice(0, 300));
    throw e;
  }
}
