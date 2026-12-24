// Herkese acik sayfalarin veri okumalari.
// ONEMLI: Supabase tek istekte en fazla 1000 satir verir. Tum satirlar
// gerektiginde tumSatirlar() ile sayfa sayfa okunur, sayilar count ile alinir.
// Hata olursa bos donmek yerine hata firlatilir: boylece Next.js eski saglam
// sayfayi gostermeye devam eder, yanlislikla 404 onbellege alinmaz.
import { supabase, type Listing, type Category } from './supabase';
import { getEtsyApiKeyHeader } from './etsy-auth';
import { temaBul, TEMALAR, GIZLI_KATEGORILER, type Tema } from './site-metin';

export const SAYFA_BOYU = 48;
export const EN_AZ_TEMA_URUNU = 6;
const KART = 'id, slug, title, price, original_price, currency_code, on_sale, discount_percent, main_image_url, num_favorers, state';

function kontrol(error: any, nerede: string) {
  if (error) throw new Error(nerede + ': ' + (error.message || 'veri okunamadi'));
}

export async function tumSatirlar<T = any>(
  sorgu: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: any }>
): Promise<T[]> {
  const hepsi: T[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await sorgu(from, from + 999);
    kontrol(error, 'tumSatirlar');
    hepsi.push(...((data || []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return hepsi;
}

export type UrunSayfasi = { urunler: Listing[]; toplam: number };

export async function tumUrunler(sayfa = 1, arama = ''): Promise<UrunSayfasi> {
  const from = (sayfa - 1) * SAYFA_BOYU;
  let q = supabase.from('listings').select(KART, { count: 'exact' }).eq('state', 'active');
  // Aranan her kelime baslikta gecmeli
  for (const k of aramaKelimeleri(arama)) q = q.ilike('title', '%' + k + '%');
  const { data, count, error } = await q
    .order('num_favorers', { ascending: false }).order('id', { ascending: false })
    .range(from, from + SAYFA_BOYU - 1);
  // PGRST103: istenen sayfa toplam sayfadan buyuk
  if (error && (error as any).code === 'PGRST103') return { urunler: [], toplam: 0 };
  kontrol(error, 'tumUrunler');
  return { urunler: (data || []) as any, toplam: count || 0 };
}

export function aramaKelimeleri(arama: string): string[] {
  return arama.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((k) => k.length > 1).slice(0, 6);
}

async function temaUrunleri(t: Tema, from: number, adet: number): Promise<UrunSayfasi> {
  if (t.yeni && from > 0) return { urunler: [], toplam: 0 }; // 'Yeni' tek sayfadir
  let q = supabase.from('listings').select(KART, { count: 'exact' }).eq('state', 'active');
  if (t.kelimeler.length > 0) q = q.or(t.kelimeler.map((k) => 'title.ilike."%' + k + '%"').join(','));
  const sirali = t.yeni
    ? q.order('etsy_created_at', { ascending: false }).order('id', { ascending: false })
    : q.order('num_favorers', { ascending: false }).order('id', { ascending: false });
  const { data, count, error } = await sirali.range(from, from + adet - 1);
  if (error && (error as any).code === 'PGRST103') return { urunler: [], toplam: 0 };
  kontrol(error, 'temaUrunleri');
  const toplam = t.yeni ? Math.min(count || 0, SAYFA_BOYU) : count || 0;
  return { urunler: (data || []) as any, toplam };
}

async function kategoriUrunleri(kategoriId: number, from: number, adet: number): Promise<UrunSayfasi> {
  const { data, count, error } = await supabase
    .from('listings')
    .select(KART + ', listing_categories!inner(category_id)', { count: 'exact' })
    .eq('listing_categories.category_id', kategoriId)
    .eq('state', 'active')
    .order('num_favorers', { ascending: false }).order('id', { ascending: false })
    .range(from, from + adet - 1);
  if (error && (error as any).code === 'PGRST103') return { urunler: [], toplam: 0 };
  kontrol(error, 'kategoriUrunleri');
  return { urunler: (data || []) as any, toplam: count || 0 };
}

export type Koleksiyon = { slug: string; ad: string; tema?: Tema; kategori?: Category };

export async function koleksiyonBul(slug: string): Promise<Koleksiyon | null> {
  const tema = temaBul(slug);
  if (tema) return { slug, ad: tema.ad, tema };
  if (GIZLI_KATEGORILER.includes(slug)) return null;
  const { data, error } = await supabase.from('categories').select('*').eq('slug', slug).maybeSingle();
  kontrol(error, 'koleksiyonBul');
  return data ? { slug, ad: data.name, kategori: data as Category } : null;
}

export async function koleksiyonUrunleri(k: Koleksiyon, sayfa = 1, adet = SAYFA_BOYU): Promise<UrunSayfasi> {
  const from = (sayfa - 1) * SAYFA_BOYU;
  return k.tema ? temaUrunleri(k.tema, from, adet) : kategoriUrunleri(k.kategori!.id, from, adet);
}

export type KoleksiyonOzeti = { slug: string; ad: string; adet: number; resim: string | null };

// Ana kategoriler, GERCEK urun sayilariyla
export async function kategoriOzetleri(): Promise<KoleksiyonOzeti[]> {
  const { data, error } = await supabase.from('categories').select('*').order('display_order');
  kontrol(error, 'kategoriOzetleri');
  const liste = ((data || []) as Category[]).filter((c) => !GIZLI_KATEGORILER.includes(c.slug) && !temaBul(c.slug));
  const sonuc = await Promise.all(liste.map(async (c) => {
    const { urunler, toplam } = await kategoriUrunleri(c.id, 0, 1);
    return { slug: c.slug, ad: c.name, adet: toplam, resim: c.hero_image_url || urunler[0]?.main_image_url || null };
  }));
  return sonuc.filter((s) => s.adet > 0);
}

// Temalar: yeterli urunu olmayan tema sitede hic gorunmez
export async function temaOzetleri(): Promise<KoleksiyonOzeti[]> {
  const sonuc = await Promise.all(TEMALAR.map(async (t) => {
    const { urunler, toplam } = await temaUrunleri(t, 0, 1);
    return { slug: t.slug, ad: t.ad, adet: toplam, resim: urunler[0]?.main_image_url || null };
  }));
  return sonuc.filter((s) => s.adet >= EN_AZ_TEMA_URUNU);
}

// Slug'in sonunda Etsy numarasi var. Etsy'de baslik degisince slug da degisiyor;
// eski adresi numaradan bulup yenisine yonlendiriyoruz ki Google'daki yer kaybolmasin.
export async function urunBul(slug: string): Promise<{ urun: Listing | null; yonlendir: boolean }> {
  const tam = await supabase.from('listings').select('*').eq('slug', slug).maybeSingle();
  kontrol(tam.error, 'urunBul');
  if (tam.data) return { urun: tam.data as Listing, yonlendir: false };
  const no = slug.match(/(?:^|-)(\d{8,12})$/)?.[1];
  if (!no) return { urun: null, yonlendir: false };
  const eski = await supabase.from('listings').select('*').eq('id', Number(no)).maybeSingle();
  kontrol(eski.error, 'urunBul');
  return { urun: (eski.data as Listing) || null, yonlendir: !!eski.data };
}

// Magazanin GERCEK sayilari (herkese acik Etsy bilgisi). Alinamazsa null doner
// ve sitede hic sayi gosterilmez; uydurma rakam yazilmaz.
export type MagazaSayilari = { satis: number; puan: number | null; yorum: number };
export async function magazaSayilari(): Promise<MagazaSayilari | null> {
  try {
    const id = process.env.ETSY_SHOP_ID || '49999102';
    const r = await fetch('https://api.etsy.com/v3/application/shops/' + id, {
      headers: { 'x-api-key': getEtsyApiKeyHeader() },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return null;
    const d = await r.json();
    if (!d.transaction_sold_count) return null;
    return { satis: d.transaction_sold_count, puan: d.review_average || null, yorum: d.review_count || 0 };
  } catch {
    return null;
  }
}

// 1918 -> "1,900+"  |  78 -> "70+"  |  7 -> "7"
export function yuvarla(n: number): string {
  if (n < 20) return String(n);
  const b = n >= 1000 ? 100 : 10;
  return (Math.floor(n / b) * b).toLocaleString('en-US') + '+';
}
