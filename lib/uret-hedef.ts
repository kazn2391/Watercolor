import { supabaseAdmin } from './supabase';
import { serviceKlasorler, serviceKlasorAc, serviceMoveFile, renameDriveFolder, getDriveFolderName, type DriveKlasor } from './drive-writer';
import { oauthKlasorAc, oauthKlasorPaylas, oauthMoveFile, oauthAdDegistir } from './drive-oauth-writer';

// Setler SUZYFLOW icindeki '1- New Listings' klasorune, SADECE numarayla (2001, 2002...) kaydedilir.
// Taslak acilinca ad '2001 - Baslik' olur ve SEO'daki Whole Shop notu bu numarayi kullanir.

export const ILK_NO = 2001;

export interface Hedef { id: string; ad: string }

/** 'SUZYFLOW / 1- New Listings (...)' klasorunu bulur. */
export function hedefSec(klasorler: DriveKlasor[]): Hedef | null {
  const ad = new Map(klasorler.map((k) => [k.id, k.name]));
  const aday = klasorler.filter((k) => /^\s*1\s*-\s*new\b/i.test(k.name));
  const uygun = aday.filter((k) => k.parents.some((p) => /^\s*suzy\s*flow\s*$/i.test(ad.get(p) || '')));
  const secilen = uygun.length === 1 ? uygun[0] : uygun.length === 0 && aday.length === 1 ? aday[0] : null;
  return secilen ? { id: secilen.id, ad: secilen.name } : null;
}

export async function hedefDogrula(id: string): Promise<Hedef> {
  return { id, ad: await getDriveFolderName(id) };
}

/** Drive'da basinda bu numara olan klasorler: '2001', '2001 - Cat Clipart' gibi. */
export function doluNumaralar(klasorler: DriveKlasor[]): Set<number> {
  const s = new Set<number>();
  for (const k of klasorler) {
    const m = k.name.match(/^\s*(\d{3,5})(?!\d)/);
    if (m) s.add(Number(m[1]));
  }
  return s;
}

/** Bos numarayi ayirir. Ayni anda biten iki set ayni numarayi alamaz (id benzersiz). */
export async function numaraAyir(baslangic: number, dolu: Set<number>, setId: string): Promise<number> {
  for (let no = baslangic; no < baslangic + 5000; no++) {
    if (dolu.has(no)) continue;
    const { error } = await supabaseAdmin().from('etsy_jobs')
      .insert({ id: 'uret_no_' + no, status: 'done', result: { setId }, steps: [], updated_at: new Date().toISOString() });
    if (!error) return no;
    if (error.code !== '23505') throw new Error('Veritabani: ' + error.message);
  }
  throw new Error('Bos klasor numarasi bulunamadi');
}

export async function klasorleriOku(): Promise<DriveKlasor[]> {
  return serviceKlasorler();
}

/** Hedefte numarali klasoru acar. */
export async function numaraliKlasorAc(no: number, hedefId: string): Promise<string> {
  let id = '';
  try {
    id = await oauthKlasorAc(String(no), hedefId);
  } catch (e) {
    id = await serviceKlasorAc(String(no), hedefId);
  }
  // Ust klasor zaten paylasimliysa bu adim gereksizdir, hatasi onemsiz
  try { await oauthKlasorPaylas(id); } catch (e) { console.error('[uret] paylasim', e); }
  return id;
}

/** Onceden baska yere konmus seti hedefe tasir ve numara verir. Link degismez. */
export async function klasoruTasi(klasorId: string, eskiUst: string, hedefId: string, no: number): Promise<void> {
  try { await oauthKlasorPaylas(klasorId); } catch (e) { console.error('[uret] paylasim', e); }
  try {
    await oauthMoveFile(klasorId, eskiUst, hedefId);
  } catch (e) {
    await serviceMoveFile(klasorId, eskiUst, hedefId);
  }
  await klasorAdla(klasorId, String(no));
}

export async function klasorAdla(klasorId: string, ad: string): Promise<void> {
  try { await oauthAdDegistir(klasorId, ad); } catch (e) { await renameDriveFolder(klasorId, ad); }
}
