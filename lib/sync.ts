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
      const slice = allListings.slice(cursor, cursor + BATCH_LIMIT);
      if (slice.length === 0) break;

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

      for (const l of slice) {
        try {
          const e = enrichedMap.get(l.listing_id);
          const withImages = e && e.images && e.images.length > 0 ? { ...l, images: e.images } : l;
          const result = await upsertListing(withImages, slugToCategoryId);
          if (result === 'added') added++;
          else if (result === 'updated') updated++;
        } catch (err: any) {
          errors++;
          if (errorMessages.length < 15) {
            errorMessages.push('Listing ' + l.listing_id + ': ' + err.message);
          }
        }
      }

      cursor += slice.length;
      processed += slice.length;
    }

    const hasMore = cursor < total;

    // Tum liste islendiyse: Etsy'de artik aktif olmayanlari sitede de kapat
    let kapatmaNotu = '';
    if (!hasMore) {
      try {
        kapatmaNotu = await kapananlariIsaretle(db, allListings.map((l) => l.listing_id));
      } catch (err: any) {
        kapatmaNotu = 'Kapananlar isaretlenemedi: ' + err.message;
      }
      errorMessages.push(kapatmaNotu);
    }

    await updateCategoryCounts(db);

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

async function upsertListing(l: EtsyListing, slugToCategoryId: Map<string, number>): Promise<'added' | 'updated'> {
  const db = supabaseAdmin();

  const price = normalizePrice(l.price);
  const originalPrice = l.original_price ? normalizePrice(l.original_price) : null;
  const onSale = !!(originalPrice && price && originalPrice > price);
  const discountPercent = onSale && originalPrice && price
    ? Math.round((1 - price / originalPrice) * 100) : null;

  const slug = makeSlug(l.title, l.listing_id);
  const mainImage = pickBestImage(l.images);
  const images = normalizeImages(l.images);
  const description = stripHtml(l.description || '').slice(0, 2000);
  const seoTitle = l.title.slice(0, 60) + ' | Watercolor Clipart';
  const seoDescription = description.slice(0, 158);

  const { data: existing } = await db.from('listings').select('id').eq('id', l.listing_id).maybeSingle();

  const row = {
    id: l.listing_id,
    slug,
    title: l.title,
    description,
    price,
    original_price: originalPrice,
    currency_code: l.price?.currency_code || 'USD',
    on_sale: onSale,
    discount_percent: discountPercent,
    etsy_url: l.url,
    state: l.state,
    main_image_url: mainImage,
    images,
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
    seo_title: seoTitle,
    seo_description: seoDescription,
    updated_at: new Date().toISOString(),
  };

  const { error } = await db.from('listings').upsert(row, { onConflict: 'id' });
  if (error) throw error;

  const categorySlugs = inferCategoriesFromTags(l.tags || [], l.title);
  await db.from('listing_categories').delete().eq('listing_id', l.listing_id);

  const inserts = categorySlugs
    .map((s) => slugToCategoryId.get(s))
    .filter((id): id is number => typeof id === 'number')
    .map((category_id) => ({ listing_id: l.listing_id, category_id }));

  if (inserts.length > 0) {
    await db.from('listing_categories').insert(inserts);
  }
  return existing ? 'updated' : 'added';
}

// Etsy'nin aktif listesinde olmayan urunleri 'inactive' yapar. Silmez:
// urun Etsy'de tekrar acilirsa sonraki senkron kendiliginden geri getirir.
async function kapananlariIsaretle(db: ReturnType<typeof supabaseAdmin>, aktifIdler: number[]): Promise<string> {
  const aktif = new Set(aktifIdler.map(Number));

  // Emniyet: Etsy'nin soyledigi toplam ile cekilen liste uyusmuyorsa dokunma
  const { count: etsyToplam } = await etsy.getActiveListings(1, 0);
  if (aktif.size === 0 || Math.abs(etsyToplam - aktif.size) > Math.max(5, etsyToplam * 0.01)) {
    return 'Liste eksik gorundu (' + aktif.size + '/' + etsyToplam + '), kapatma atlandi';
  }

  const sitede: number[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('listings').select('id').eq('state', 'active')
      .order('id').range(from, from + 999);
    if (error) throw error;
    sitede.push(...(data || []).map((r: any) => Number(r.id)));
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
