import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.watercolorclipart.org';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  if (!code || !state) {
    return NextResponse.json({ error: 'Missing code or state' }, { status: 400 });
  }

  const db = supabaseAdmin();

  // Bu state'e ait bekleyen kaydi bul - her deneme kendi satirinda
  const { data: pending } = await db
    .from('etsy_oauth_pending')
    .select('*')
    .eq('state', state)
    .maybeSingle();

  if (!pending) {
    return NextResponse.json(
      { error: 'Bu state icin bekleyen yetkilendirme yok - authorize linkini tekrar ac' },
      { status: 400 }
    );
  }

  const rowId = pending.row_id === 2 ? 2 : 1;
  const shopName = rowId === 2 ? 'SuzyCardPrints' : 'SuzyFlowArt';

  const redirectUri = SITE_URL + '/api/etsy/callback';
  const apiKey = process.env.ETSY_API_KEY || '';

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: apiKey,
    redirect_uri: redirectUri,
    code: code,
    code_verifier: pending.code_verifier,
  });

  const res = await fetch('https://api.etsy.com/v3/public/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const tokenData = await res.json();
  if (!res.ok || !tokenData.access_token) {
    return NextResponse.json(
      { error: 'Token exchange failed', detail: tokenData },
      { status: 500 }
    );
  }

  const expiresAt = new Date(Date.now() + (tokenData.expires_in || 3600) * 1000).toISOString();

  await db.from('etsy_oauth').update({
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token,
    expires_at: expiresAt,
    code_verifier: null,
    oauth_state: null,
    updated_at: new Date().toISOString(),
  }).eq('id', rowId);

  // Kullanilan kaydi sil
  await db.from('etsy_oauth_pending').delete().eq('state', state);

  // -------------------------------------------------------------------------
  // Etsy'nin GERCEKTE verdigi yetkiler. Istenenin alt kumesi olabilir, o yuzden
  // ekranda gosteriyoruz. transactions_r burada yoksa sorun Etsy tarafinda.
  // -------------------------------------------------------------------------
  const verilenScope = String(tokenData.scope || '(Etsy scope alani dondurmedi)');
  const transactionsVarMi = verilenScope.indexOf('transactions_r') !== -1;

  // Token parmak izi - analyze?tanila=1 ciktisiyla karsilastirmak icin
  const tokenStr = String(tokenData.access_token);
  const nokta = tokenStr.indexOf('.');
  const parmakIzi = tokenStr.slice(0, nokta + 7) + '...';

  const durumRengi = transactionsVarMi ? '#2e7d32' : '#c62828';
  const durumYazi = transactionsVarMi
    ? 'transactions_r VERILDI - satis verisi artik okunabilir'
    : 'transactions_r VERILMEDI - Etsy bu yetkiyi vermedi, uygulama ayarlarina bak';

  return new NextResponse(
    '<html><head><meta charset="utf-8"></head>' +
    '<body style="font-family:sans-serif;text-align:center;padding:50px;background:#fdf8f3;color:#3b2f2a">' +
    '<h1 style="margin-bottom:8px">' + shopName + ' baglandi!</h1>' +
    '<p style="color:#7a6a60">Yetkilendirme basarili.</p>' +
    '<div style="max-width:620px;margin:30px auto;text-align:left;background:#fff;border:1px solid #e6dcd2;border-radius:10px;padding:20px">' +
    '<p style="margin:0 0 6px"><b>Token parmak izi</b></p>' +
    '<code style="display:block;background:#f6efe8;padding:10px;border-radius:6px;margin-bottom:18px">' + parmakIzi + '</code>' +
    '<p style="margin:0 0 6px"><b>Etsy&#39;nin verdigi yetkiler</b></p>' +
    '<code style="display:block;background:#f6efe8;padding:10px;border-radius:6px;word-break:break-word;margin-bottom:18px">' + verilenScope + '</code>' +
    '<p style="margin:0;padding:12px;border-radius:6px;color:#fff;background:' + durumRengi + '">' + durumYazi + '</p>' +
    '</div>' +
    '<p style="color:#7a6a60;font-size:14px">Bu sekmeyi kapatabilirsin.</p>' +
    '</body></html>',
    { headers: { 'Content-Type': 'text/html' } }
  );
}
