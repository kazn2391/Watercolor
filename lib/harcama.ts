import { supabaseAdmin } from './supabase';

// Harcama defteri. Her ucretli cagri etsy_jobs tablosuna 'harc_...' satiri olarak yazilir.
// Claude: gercek token sayisindan hesaplanir. fal.ai: liste fiyatindan tahmin.
export type Servis = 'claude' | 'fal';

// Model fiyatlari, 1 milyon token icin [girdi, cikti, onbellekten okuma]; web aramasi 1000'de 10$
const FIYAT: [RegExp, number, number, number][] = [
  [/haiku-5-5/, 0.1, 0.5, 0.01],
  [/sonnet-5-6/, 2, 10, 0.1],
  [/./, 3, 15, 0.3], // claude-sonnet-4-6
];
const ARAMA = 0.01;
// Z-Image Turbo megapiksel basina 0.005$; BiRefNet saniyede 0.0008$
export const RESIM_1024 = 0.005 * 1.048576;
export const PNG_SANIYE = 0.0008;

/** Harcamayi yazar. Asla hata firlatmaz: defter yuzunden uretim durmasin. */
export async function harcamaYaz(servis: Servis, is: string, usd: number, adet: number = 1): Promise<void> {
  if (!(usd > 0)) return;
  try {
    const { error } = await supabaseAdmin().from('etsy_jobs').insert({
      id: 'harc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10),
      status: 'done', steps: [], result: { servis, is, usd, adet }, updated_at: new Date().toISOString(),
    });
    if (error) console.error('[harcama]', error.message);
  } catch (e) {
    console.error('[harcama]', e);
  }
}

/** Claude cevabindaki kullanimi deftere isler. */
export async function claudeHarcama(is: string, data: any): Promise<void> {
  const u = data && data.usage;
  if (!u) return;
  const [, g, c, o] = FIYAT.find((x) => x[0].test(String(data.model || 'x')))!;
  const arama = (u.server_tool_use && u.server_tool_use.web_search_requests) || 0;
  const token = ((u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * 1.25) * g + (u.cache_read_input_tokens || 0) * o + (u.output_tokens || 0) * c;
  await harcamaYaz('claude', is, token / 1e6 + arama * ARAMA);
}

interface Satir { zaman: number; servis: Servis; is: string; usd: number; adet: number }

async function defter(baslangic: Date): Promise<Satir[]> {
  const hepsi: Satir[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await supabaseAdmin().from('etsy_jobs').select('id, result, updated_at')
      .like('id', 'harc\\_%').gte('updated_at', baslangic.toISOString())
      .order('updated_at').order('id').range(from, from + 999);
    if (error) throw new Error('Veritabani: ' + error.message);
    for (const r of data || []) hepsi.push({ zaman: new Date(r.updated_at).getTime(), ...(r.result as any) });
    if (!data || data.length < 1000) break;
  }
  return hepsi;
}

async function falBakiye(): Promise<{ kalan: number | null; neden: string }> {
  const key = process.env.FAL_ADMIN_KEY || process.env.FAL_KEY;
  if (!key) return { kalan: null, neden: 'anahtar' };
  try {
    const r = await fetch('https://api.fal.ai/v1/account/billing?expand=credits', {
      headers: { Authorization: 'Key ' + key }, cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    if (r.status === 401 || r.status === 403) return { kalan: null, neden: 'anahtar' };
    if (!r.ok) return { kalan: null, neden: 'fal.ai cevap vermedi (' + r.status + ')' };
    const b = Number((await r.json())?.credits?.current_balance);
    return Number.isFinite(b) ? { kalan: b, neden: '' } : { kalan: null, neden: 'anahtar' };
  } catch (e) {
    return { kalan: null, neden: 'fal.ai cevap vermedi' };
  }
}

/** Kibris/Turkiye saatiyle (UTC+3) bugunun baslangici. */
function gunBasi(): number {
  const uc = 3 * 3600000;
  return Math.floor((Date.now() + uc) / 86400000) * 86400000 - uc;
}

type Bakiye = { tutar: number; tarih: string } | null;

export async function krediOzeti(claudeBakiye: Bakiye, falGirilen: Bakiye = null) {
  const otuz = Date.now() - 30 * 86400000;
  const an = (b: Bakiye) => (b ? new Date(b.tarih).getTime() : Infinity);
  const [satirlar, fal] = await Promise.all([defter(new Date(Math.min(otuz, an(claudeBakiye), an(falGirilen)))), falBakiye()]);
  const bugun = gunBasi();
  const topla = (l: Satir[]) => l.reduce((t, x) => t + x.usd, 0);
  const servis = (ad: Servis) => {
    const l = satirlar.filter((x) => x.servis === ad && x.zaman >= otuz);
    const isler: Record<string, { usd: number; adet: number }> = {};
    for (const x of l) {
      const y = (isler[x.is] ||= { usd: 0, adet: 0 });
      y.usd += x.usd;
      y.adet += x.adet || 1;
    }
    return {
      bugun: topla(l.filter((x) => x.zaman >= bugun)),
      ay: topla(l),
      isler: Object.entries(isler).map(([ad, v]) => ({ ad, ...v })).sort((a, b) => b.usd - a.usd),
    };
  };
  // Elle yazilan tutardan, o andan sonraki harcamayi duser
  const dus = (ad: Servis, b: Bakiye) =>
    b ? Math.max(0, b.tutar - topla(satirlar.filter((x) => x.servis === ad && x.zaman >= an(b)))) : null;
  const gercek = fal.kalan !== null; // yonetici anahtari varsa fal.ai'nin kendi rakami
  return {
    fal: { ...servis('fal'), kalan: gercek ? fal.kalan : dus('fal', falGirilen), gercek },
    claude: {
      ...servis('claude'),
      kalan: dus('claude', claudeBakiye),
      gercek: false,
    },
  };
}
