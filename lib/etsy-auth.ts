import { supabaseAdmin } from './supabase';

function tokenIzi(t: string | null | undefined): string {
  const s = String(t || '');
  const n = s.indexOf('.');
  return n > 0 ? s.slice(0, n + 7) + '...' : '(yok)';
}

/**
 * shopKey: 'shop1' (SuzyFlowArt, default) veya 'shop2' (SuzyCardPrints)
 * forceRefresh: true ise DB'deki expires_at'e bakmadan yeniler.
 * patlayanToken: forceRefresh sebebi olan (401 alan) token. Verilirse ve DB'de
 *   artik farkli, gecerli bir token varsa yenileme YAPILMAZ, DB'deki kullanilir.
 */
export async function getValidEtsyToken(
  shopKey: string = 'shop1',
  forceRefresh: boolean = false,
  patlayanToken?: string
): Promise<string> {
  const rowId = shopKey === 'shop2' ? 2 : 1;
  const db = supabaseAdmin();
  const { data: row } = await db.from('etsy_oauth').select('*').eq('id', rowId).single();

  if (!row || !row.access_token) {
    throw new Error(
      'Etsy ' + shopKey + ' not connected. Run /api/etsy/authorize?shop=' +
      (rowId === 2 ? '2' : '1') + ' first.'
    );
  }

  const expiresAt = row.expires_at ? new Date(row.expires_at).getTime() : 0;
  const now = Date.now();
  const bufferMs = 10 * 60 * 1000;

  if (!forceRefresh && expiresAt - now > bufferMs) {
    return row.access_token;
  }

  // Zorla yenileme istendi ama DB'deki token, 401 alan token DEGIL:
  // baska bir islem (yeni yetkilendirme ya da paralel yenileme) zaten
  // degistirmis demektir. Yenileme yapip onu ezme, DB'dekini kullan.
  if (
    forceRefresh &&
    patlayanToken &&
    row.access_token !== patlayanToken &&
    expiresAt - now > 60 * 1000
  ) {
    console.log('[etsy-auth] DB zaten guncel, yenileme atlandi: ' + shopKey + ' ' + tokenIzi(row.access_token));
    return row.access_token;
  }

  if (!row.refresh_token) {
    throw new Error('Token expired and no refresh token for ' + shopKey + '. Re-authorize.');
  }

  const apiKey = process.env.ETSY_API_KEY || '';
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: apiKey,
    refresh_token: row.refresh_token,
  });

  const res = await fetch('https://api.etsy.com/v3/public/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
  });

  const tokenData = await res.json();

  if (!res.ok || !tokenData.access_token) {
    // Yenileme basarisiz: baska bir islem az once yenilemis olabilir.
    // DB'yi tekrar oku - orada taze token varsa onu kullan.
    const { data: fresh } = await db.from('etsy_oauth').select('*').eq('id', rowId).single();
    const freshExpires = fresh?.expires_at ? new Date(fresh.expires_at).getTime() : 0;
    if (fresh?.access_token && fresh.access_token !== row.access_token && freshExpires > Date.now()) {
      console.log('[etsy-auth] paralel yenileme tespit edildi, taze token kullaniliyor: ' + shopKey);
      return fresh.access_token;
    }
    throw new Error(
      'Token refresh failed for ' + shopKey + ': ' + JSON.stringify(tokenData).slice(0, 200) +
      ' | /api/etsy/authorize?shop=' + (rowId === 2 ? '2' : '1') + '&key=CRON_SECRET ile yeniden yetkilendir.'
    );
  }

  // -------------------------------------------------------------------------
  // KORUMALI YAZMA: Sadece DB'deki refresh_token hala BIZIM kullandigimiz ise yaz.
  // Arada yeni bir yetkilendirme olduysa (callback yeni token yazdiysa),
  // refresh_token degismistir ve bu eski-zincir yazmasi REDDEDILIR.
  // 14 Aralik 2026: eski token'in yeni yetkilendirmenin ustune yazildigi
  // sorun bu sekilde engelleniyor.
  // -------------------------------------------------------------------------
  const newExpiresAt = new Date(Date.now() + (tokenData.expires_in || 3600) * 1000).toISOString();
  const { data: yazilan } = await db
    .from('etsy_oauth')
    .update({
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || row.refresh_token,
      expires_at: newExpiresAt,
      updated_at: new Date().toISOString(),
    })
    .eq('id', rowId)
    .eq('refresh_token', row.refresh_token)
    .select('id');

  if (!yazilan || yazilan.length === 0) {
    // Satir biz okuduktan sonra degismis - yeni yetkilendirme gelmis.
    // Onun token'ini ezmiyoruz. DB'deki guncel token gecerliyse onu don.
    const { data: guncel } = await db.from('etsy_oauth').select('*').eq('id', rowId).single();
    const guncelExpires = guncel?.expires_at ? new Date(guncel.expires_at).getTime() : 0;
    console.log(
      '[etsy-auth] korumali yazma reddedildi (satir degismis), eski zincir yazilmadi: ' +
      shopKey + ' yazilmayan=' + tokenIzi(tokenData.access_token) +
      ' dbdeki=' + tokenIzi(guncel?.access_token)
    );
    if (guncel?.access_token && guncelExpires > Date.now() + 60 * 1000) {
      return guncel.access_token;
    }
    // DB'deki de gecersizse, elimizdeki taze token bu istek icin yine de kullanilabilir
    return tokenData.access_token;
  }

  console.log(
    '[etsy-auth] token yenilendi: ' + shopKey + ' ' +
    tokenIzi(row.access_token) + ' -> ' + tokenIzi(tokenData.access_token)
  );
  return tokenData.access_token;
}

/**
 * Etsy 401/invalid_token dondurdugunde tek seferlik zorla yenileyip tekrar dener.
 * Paralel islem token'i degistirdiginde olusan hatayi otomatik kurtarir.
 */
export async function withEtsyTokenRetry<T>(
  shopKey: string,
  fn: (token: string) => Promise<T>
): Promise<T> {
  const token = await getValidEtsyToken(shopKey);
  try {
    return await fn(token);
  } catch (e: any) {
    const msg = String(e && e.message ? e.message : e);
    const isTokenError =
      msg.indexOf('invalid_token') !== -1 ||
      msg.indexOf('token is expired') !== -1 ||
      msg.indexOf('access token is expired') !== -1 ||
      msg.indexOf('401') !== -1;
    if (!isTokenError) throw e;

    console.log('[etsy-auth] token hatasi yakalandi, zorla yenileniyor: ' + shopKey + ' ' + tokenIzi(token));
    // Patlayan token'i da gonder: DB'de zaten daha yenisi varsa yenileme yapilmaz
    const fresh = await getValidEtsyToken(shopKey, true, token);
    return await fn(fresh);
  }
}

export function getEtsyApiKeyHeader(): string {
  const key = process.env.ETSY_API_KEY || '';
  const secret = process.env.ETSY_SHARED_SECRET || '';
  return secret ? key + ':' + secret : key;
}

/**
 * Shop key'e gore dogru shop ID'sini doner.
 */
export function getEtsyShopId(shopKey: string = 'shop1'): string {
  if (shopKey === 'shop2') {
    return process.env.ETSY2_SHOP_ID || '1168041937';
  }
  return process.env.ETSY_SHOP_ID || '49999102';
}
