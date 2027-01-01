import { revalidatePath } from 'next/cache';
import { bolumSec } from './bolum-kural';
import { supabaseAdmin } from './supabase';
import { etsy, normalizePrice, pickBestImage, normalizeImages, type EtsyListing } from './etsy';
import { makeSlug } from './slugify';
import { stripHtml } from './seo';
import { inferCategoriesFromTags } from './categories';

export interface SyncResult {
  total: number;
  processed: number;
  added: number;
  updated: number;
  skipped: number;
  errors: number;
  hasMore: boolean;
  nextOffset: number;
  durationMs: number;
  errorMessages: string[];
}

const BATCH_LIMIT = 100;
const DEFAULT_BUDGET_MS = 230000; // 300s limitin altinda guvenli pay

export async function fullSync(offset = 0, budgetMs = DEFAULT_BUDGET_MS): Promise<SyncResult> {
  const start = Date.now();
  const db = supabaseAdmin();

  const { data: logEntry } = await db
    .from('sync_logs')
    .insert({ sync_type: 'partial', status: 'running' })
    .select()
    .single();
  const logId = logEntry?.id;

  let added = 0;
  let updated = 0;
  let skipped = 0;
  let errors = 0;
  let processed = 0;
  const errorMessages: string[] = [];
  const degisen = new Set<string>();

  try {
    // Listeyi SADECE BIR KEZ cek, sonra batch batch isle
    const allListings = await etsy.getAllActiveListingsLight();
    const total = allListings.length;

    const { data: categories } = await db.from('categories').select('id, slug');
    const slugToCategoryId = new Map<string, number>();
    for (const cat of categories || []) slugToCategoryId.set(cat.slug, cat.id);

    let cursor = offset;

    // ZAMAN BUTCESI DOLANA KADAR BATCH BATCH DEVAM ET
    while (cursor < total && Date.now() - start < budgetMs) {
      const dilim = allListings.slice(cursor, cursor + BATCH_LIMIT);
      if (dilim.length === 0) break;
      // Ozel portreler clipart degildir: sitedeki "instant download" yazilari onlara uymaz
      const slice = dilim.filter((l) => bolumSec(l.title).id !== 'portre');

      const sliceIds = slice.map((l) => l.listing_id);

      let enrichedMap = new Map<number, EtsyListing>();
      try {
        const enriched = await etsy.getListingsByIds(sliceIds);
        for (const e of enriched) enrichedMap.set(e.listing_id, e);
      } catch (err: any) {
        if (errorMessages.length < 15) {
          errorMessages.push('Batch enrich (offset ' + cursor + '): ' + err.message);
        }
      }

      const tam = slice.map((l) => { const e = enrichedMap.get(l.listing_id); return e?.images?.length ? { ...l, images: e.images } : l; });
      for (let i = 0; i < tam.length; i += 50) {
        const grup = tam.slice(i, i + 50);
        try {
          const r = await topluYaz(db, grup, slugToCategoryId, degisen);
          added += r.added; updated += r.updated;
        } catch (err: any) {
          // Bir satir bozuksa digerleri beklemesin: teker teker dene
          for (const l of grup) try {
            const r = await topluYaz(db, [l], slugToCategoryId, degisen);
            added += r.added; updated += r.updated;
          } catch (e2: any) {
            errors++;
            if (errorMessages.length < 15) errorMessages.push('Listing ' + l.listing_id + ': ' + e2.message);
          }
        }
      }

      cursor += dilim.length;
      processed += dilim.length;
    }

    const hasMore = cursor < total;

    // Tum liste islendiyse: Etsy'de artik aktif olmayanlari sitede de kapat
    let kapatmaNotu = '';
    if (!hasMore) {
      try {
        kapatmaNotu = await kapananlariIsaretle(db, allListings.map((l) => l.listing_id), degisen);
      } catch (err: any) {
        kapatmaNotu = 'Kapananlar isaretlenemedi: ' + err.message;
      }
      errorMessages.push(kapatmaNotu);
    }

    await updateCategoryCounts(db);
    sayfalariYenile(degisen, !hasMore);

    const result: SyncResult = {
      total,
      processed,
      added,
      updated,
      skipped,
      errors,
      hasMore,
      nextOffset: hasMore ? cursor : 0,
      durationMs: Date.now() - start,
      errorMessages,
    };

    if (logId) {
      await db.from('sync_logs').update({
        status: errors > processed / 2 ? 'failed' : 'success',
        listings_added: added,
        listings_updated: updated,
        completed_at: new Date().toISOString(),
        error_message: hasMore
          ? 'Partial OK. Next offset: ' + cursor + ' / ' + total
          : 'Full sync complete: ' + total + ' listings. ' + kapatmaNotu,
      }).eq('id', logId);
    }

    return result;
  } catch (err: any) {
    if (logId) {
      await db.from('sync_logs').update({
        status: 'failed',
        error_message: err.message,
        completed_at: new Date().toISOString(),
      }).eq('id', logId);
    }
    throw err;
  }
}

/** En cok 50 ilani tek seferde yazar. Icerigi degisenlerin sayfa adreslerini degisen'e koyar. */
async function topluYaz(db: ReturnType<typeof supabaseAdmin>, l: EtsyListing[], slugToCategoryId: Map<string, number>, degisen: Set<string>): Promise<{ added: number; updated: number }> {
  const ids = l.map((x) => x.listing_id);
  const [{ data: eskiler, error: h1 }, { data: bag, error: h2 }] = await Promise.all([
    db.from('listings').select('id, slug, title, description, price, state, main_image_url, images').in('id', ids),
    db.from('listing_categories').select('listing_id, category_id').in('listing_id', ids),
  ]);
  if (h1 || h2) throw h1 || h2;
  const eski = new Map<number, any>((eskiler || []).map((x: any) => [Number(x.id), x]));
  const satirlar = l.map((x) => satir(x, eski.get(x.listing_id)));
  const { error } = await db.from('listings').upsert(satirlar, { onConflict: 'id' });
  if (error) throw error;
  for (const r of satirlar) {
    const e = eski.get(r.id);
    if (e && e.state === 'active' && e.slug === r.slug && e.title === r.title && e.description === r.description && Number(e.price) === Number(r.price) && e.main_image_url === r.main_image_url) continue;
    degisen.add(r.slug);
    if (e && e.slug !== r.slug) degisen.add(e.slug);
  }

  // Kategoriler: yalniz fark yazilir, sayfalar bir an bile bos kalmaz
  const var_ = new Set((bag || []).map((b: any) => Number(b.listing_id) + '|' + Number(b.category_id))), olmali = new Set<string>();
  for (const x of l) for (const s of inferCategoriesFromTags(x.tags || [], x.title)) { const c = slugToCategoryId.get(s); if (c !== undefined) olmali.add(x.listing_id + '|' + Number(c)); }
  const ekle = Array.from(olmali).filter((k) => !var_.has(k)).map((k) => { const [a, b] = k.split('|').map(Number); return { listing_id: a, category_id: b }; });
  const sil = new Map<number, number[]>();
  var_.forEach((k) => { if (!olmali.has(k)) { const [a, b] = k.split('|').map(Number); sil.set(b, [...(sil.get(b) || []), a]); } });
  if (ekle.length) { const { error: e } = await db.from('listing_categories').insert(ekle); if (e) throw e; }
  for (const [kategori, ilan] of Array.from(sil.entries())) { const { error: e } = await db.from('listing_categories').delete().eq('category_id', kategori).in('listing_id', ilan); if (e) throw e; }
  return { added: l.filter((x) => !eski.has(x.listing_id)).length, updated: l.filter((x) => eski.has(x.listing_id)).length };
}

function satir(l: EtsyListing, eski?: any) {
  const price = normalizePrice(l.price);
  const originalPrice = l.original_price ? normalizePrice(l.original_price) : null;
  const onSale = !!(originalPrice && price && originalPrice > price);
  const description = stripHtml(l.description || '').slice(0, 2000);
  const resimli = !!l.images?.length;
  return {
    id: l.listing_id,
    slug: makeSlug(l.title, l.listing_id),
    title: l.title,
    description,
    price,
    original_price: originalPrice,
    currency_code: l.price?.currency_code || 'USD',
    on_sale: onSale,
    discount_percent: onSale && originalPrice && price ? Math.round((1 - price / originalPrice) * 100) : null,
    etsy_url: l.url,
    state: l.state,
    // Etsy resimleri vermediyse eldeki resimler silinmez
    main_image_url: resimli ? pickBestImage(l.images) : eski?.main_image_url ?? null,
    images: resimli ? normalizeImages(l.images) : eski?.images ?? [],
    tags: l.tags || [],
    materials: l.materials || [],
    views: l.views || 0,
    num_favorers: l.num_favorers || 0,
    quantity: l.quantity,
    who_made: l.who_made,
    when_made: l.when_made,
    is_digital: l.is_digital,
    etsy_created_at: new Date(l.creation_timestamp * 1000).toISOString(),
    etsy_updated_at: new Date(l.updated_timestamp * 1000).toISOString(),
    last_synced_at: new Date().toISOString(),
    seo_title: l.title.slice(0, 60) + ' | Watercolor Clipart',
    seo_description: description.slice(0, 158),
    updated_at: new Date().toISOString(),
  };
}

/** Degisen sayfalar hemen yenilenir: eski ad ve fiyat bir sonraki ziyareti beklemez. */
function sayfalariYenile(degisen: Set<string>, liste: boolean): void {
  try {
    degisen.forEach((s) => revalidatePath('/listing/' + s));
    if (!degisen.size && !liste) return;
    for (const y of ['/', '/shop', '/categories']) revalidatePath(y);
    revalidatePath('/[category]', 'page');
    revalidatePath('/[category]/[page]', 'page');
  } catch (e) { console.error('[esitleme] sayfa yenileme', e); }
}

// Etsy'nin aktif listesinde olmayan urunleri 'inactive' yapar. Silmez:
// urun Etsy'de tekrar acilirsa sonraki senkron kendiliginden geri getirir.
async function kapananlariIsaretle(db: ReturnType<typeof supabaseAdmin>, aktifIdler: number[], degisen: Set<string>): Promise<string> {
  const aktif = new Set(aktifIdler.map(Number));

  // Emniyet: Etsy'nin soyledigi toplam ile cekilen liste uyusmuyorsa dokunma
  const { count: etsyToplam } = await etsy.getActiveListings(1, 0);
  if (aktif.size === 0 || Math.abs(etsyToplam - aktif.size) > Math.max(5, etsyToplam * 0.01)) {
    return 'Liste eksik gorundu (' + aktif.size + '/' + etsyToplam + '), kapatma atlandi';
  }

  const sitede: number[] = [], adres = new Map<number, string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('listings').select('id, slug').eq('state', 'active')
      .order('id').range(from, from + 999);
    if (error) throw error;
    for (const r of data || []) { sitede.push(Number(r.id)); adres.set(Number(r.id), r.slug); }
    if (!data || data.length < 1000) break;
  }

  const kapanan = sitede.filter((id) => !aktif.has(id));
  // Emniyet: bir seferde sitenin yarisindan fazlasi kapanacaksa bir terslik vardir
  if (kapanan.length > sitede.length / 2) {
    return 'Kapanacak urun sayisi cok yuksek (' + kapanan.length + '), kapatma atlandi';
  }
  for (let i = 0; i < kapanan.length; i += 100) {
    const { error } = await db.from('listings')
      .update({ state: 'inactive', updated_at: new Date().toISOString() })
      .in('id', kapanan.slice(i, i + 100));
    if (error) throw error;
  }
  kapanan.forEach((id) => degisen.add(adres.get(id)!));
  return 'Etsy\'de kapanmis ' + kapanan.length + ' urun sitede de kapatildi';
}

// Sayimi veritabanina yaptirir. (Eskiden satirlar cekilip sayiliyordu ve
// Supabase'in 1000 satir siniri yuzunden sayilar yanlis cikiyordu.)
async function updateCategoryCounts(db: ReturnType<typeof supabaseAdmin>) {
  const { data: kategoriler } = await db.from('categories').select('id');
  for (const k of kategoriler || []) {
    const { count, error } = await db.from('listings')
      .select('id, listing_categories!inner(category_id)', { count: 'exact', head: true })
      .eq('listing_categories.category_id', k.id)
      .eq('state', 'active');
    if (!error && count !== null) {
      await db.from('categories').update({ listing_count: count }).eq('id', k.id);
    }
  }
}
