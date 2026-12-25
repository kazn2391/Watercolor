import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getEtsyApiKeyHeader, getEtsyShopId } from '@/lib/etsy-auth';

export const dynamic = 'force-dynamic';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.watercolorclipart.org';

function kacis(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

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
  const shopName = rowId === 2 ? 'SuzyLineArtStudio' : 'SuzyFlowArt';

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

  // Yanlis dukkanin hesabi aciksa kaydetme: yoksa taslaklar yanlis yere gider ya da hic acilmaz
  try {
    const me = await (await fetch('https://api.etsy.com/v3/application/users/me', {
      headers: { Authorization: 'Bearer ' + tokenData.access_token, 'x-api-key': getEtsyApiKeyHeader() }, cache: 'no-store',
    })).json();
    if (me.shop_id && String(me.shop_id) !== getEtsyShopId(rowId === 2 ? 'shop2' : 'shop1')) {
      return new NextResponse(
        '<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>' +
        '<body style="font-family:sans-serif;padding:30px;background:#fff5f5;color:#3b2f2a;font-size:18px">' +
        '<h1 style="color:#c62828">Yanlis Etsy hesabi acik</h1>' +
        '<p>Hicbir sey degismedi. Etsy&#39;de cikis yap, ' + (rowId === 2 ? 'SuzyLineArtStudio' : 'SuzyFlowArt') + ' hesabiyla gir, sonra panelden tekrar baglan.</p>' +
        '<p><a href="/admin/paket">Panele don</a></p></body></html>',
        { status: 409, headers: { 'Content-Type': 'text/html' } }
      );
    }
  } catch (e) { console.error('[etsy-callback] dukkan kontrolu', e); }

  const expiresAt = new Date(Date.now() + (tokenData.expires_in || 3600) * 1000).toISOString();

  // -------------------------------------------------------------------------
  // ONEMLI: Sadece kesin var olan kolonlar yaziliyor.
  // Eski kod burada code_verifier ve oauth_state'i de null yapiyordu. O kolonlar
  // etsy_oauth tablosunda yoksa Supabase update'in TAMAMINI reddediyor ve
  // token hic kaydedilmiyordu. Hata da kontrol edilmedigi icin ekranda
  // "basarili" yaziyordu. Artik hata yutulmuyor, ekrana basiliyor.
  // -------------------------------------------------------------------------
  // 1. deneme: updated_at dahil
  let { data: guncellenen, error: guncelleHatasi } = await db
    .from('etsy_oauth')
    .update({
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    })
    .eq('id', rowId)
    .select();

  let kullanilanYol = 'tam (updated_at dahil)';

  // 2. deneme: bir kolon eksikse sadece zorunlu uclusuyle tekrar dene
  if (guncelleHatasi) {
    const ikinci = await db
      .from('etsy_oauth')
      .update({
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        expires_at: expiresAt,
      })
      .eq('id', rowId)
      .select();
    if (!ikinci.error) {
      guncellenen = ikinci.data;
      guncelleHatasi = null;
      kullanilanYol = 'yedek (sadece token alanlari)';
    }
  }

  if (guncelleHatasi) {
    return new NextResponse(
      '<html><head><meta charset="utf-8"></head>' +
      '<body style="font-family:sans-serif;padding:40px;background:#fff5f5;color:#3b2f2a">' +
      '<h1 style="color:#c62828">Token KAYDEDILEMEDI</h1>' +
      '<p>Etsy token verdi ama veritabanina yazilamadi. Eski token kullanilmaya devam edecek.</p>' +
      '<pre style="background:#fff;border:1px solid #e6c9c9;padding:14px;border-radius:8px;white-space:pre-wrap">' +
      kacis(JSON.stringify(guncelleHatasi, null, 2)) +
      '</pre>' +
      '<p>Bu hatayi oldugu gibi gonder.</p>' +
      '</body></html>',
      { status: 500, headers: { 'Content-Type': 'text/html' } }
    );
  }

  const yazilanSatir = Array.isArray(guncellenen) ? guncellenen.length : 0;
  if (yazilanSatir === 0) {
    return new NextResponse(
      '<html><head><meta charset="utf-8"></head>' +
      '<body style="font-family:sans-serif;padding:40px;background:#fff5f5;color:#3b2f2a">' +
      '<h1 style="color:#c62828">Hicbir satir guncellenmedi</h1>' +
      '<p>etsy_oauth tablosunda id=' + rowId + ' olan satir bulunamadi. ' +
      'Tabloda o id ile bir kayit var mi kontrol et.</p>' +
      '</body></html>',
      { status: 500, headers: { 'Content-Type': 'text/html' } }
    );
  }

  // Kullanilan bekleyen kaydi sil
  await db.from('etsy_oauth_pending').delete().eq('state', state);

  // -------------------------------------------------------------------------
  // Etsy'nin GERCEKTE verdigi yetkiler. Istenenin alt kumesi olabilir.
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
    : 'transactions_r VERILMEDI - Etsy bu yetkiyi vermedi, Etsy uygulama ayarlarina bak';

  return new NextResponse(
    '<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>' +
    '<body style="font-family:sans-serif;text-align:center;padding:24px;background:#fdf8f3;color:#3b2f2a">' +
    '<h1 style="margin-bottom:8px">' + shopName + ' baglandi!</h1>' +
    '<p style="color:#7a6a60">Token veritabanina yazildi (' + yazilanSatir + ' satir, ' + kullanilanYol + ').</p>' +
    '<div style="max-width:620px;margin:30px auto;text-align:left;background:#fff;border:1px solid #e6dcd2;border-radius:10px;padding:20px">' +
    '<p style="margin:0 0 6px"><b>Token parmak izi</b></p>' +
    '<code style="display:block;background:#f6efe8;padding:10px;border-radius:6px;margin-bottom:18px">' + kacis(parmakIzi) + '</code>' +
    '<p style="margin:0 0 6px"><b>Etsy&#39;nin verdigi yetkiler</b></p>' +
    '<code style="display:block;background:#f6efe8;padding:10px;border-radius:6px;word-break:break-word;margin-bottom:18px">' + kacis(verilenScope) + '</code>' +
    '<p style="margin:0;padding:12px;border-radius:6px;color:#fff;background:' + durumRengi + '">' + durumYazi + '</p>' +
    '</div>' +
    '<p><a href="' + (rowId === 2 ? '/admin/paket' : '/admin') + '" style="display:inline-block;background:#1b7f3b;color:#fff;padding:16px 26px;border-radius:10px;font-size:18px;text-decoration:none">Panele don</a></p>' +
    '</body></html>',
    { headers: { 'Content-Type': 'text/html' } }
  );
}
