import { supabaseAdmin } from './supabase';

// etsy_jobs tablosunda tek satir okuma/yazma. Butun otomatik isler bunu kullanir.
const simdi = () => new Date().toISOString();

export async function satirOku(id: string): Promise<any | null> {
  const { data, error } = await supabaseAdmin().from('etsy_jobs').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error('Veritabani: ' + error.message);
  return data;
}

export async function satirYaz(id: string, status: string, result: any, error: string | null = null) {
  const { error: e } = await supabaseAdmin()
    .from('etsy_jobs')
    .upsert({ id, status, result, error, steps: [], updated_at: simdi() });
  if (e) throw new Error('Veritabani: ' + e.message);
}

/** Durumu SADECE beklenen durumdaysa degistirir. Iki islemden yalniz biri true alir. */
export async function durumKap(id: string, eski: string, yeni: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin()
    .from('etsy_jobs')
    .update({ status: yeni, error: null, updated_at: simdi() })
    .eq('id', id)
    .eq('status', eski)
    .select('id');
  if (error) throw new Error('Veritabani: ' + error.message);
  return !!data && data.length > 0;
}
