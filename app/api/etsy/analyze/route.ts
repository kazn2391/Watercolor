import { NextRequest, NextResponse } from 'next/server';
import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from '@/lib/etsy-auth';
import { supabaseAdmin } from '@/lib/supabase';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';
// Next.js fetch onbellegini tamamen kapat. Supabase okumalari da fetch ile
// yapildigi icin onbellege takilip ESKI token'i dondurebiliyordu.
export const fetchCache = 'force-no-store';
export const revalidate = 0;

const ETSY_API = 'https://api.etsy.com/v3/application';

// ---------------------------------------------------------------------------
// TESHIS ROUTE - SADECE OKUR, HICBIR SEYI DEGISTIRMEZ
//
// Kullanim:
//   /api/etsy/analyze?key=CRON_SECRET&probe=1       -> API hangi alanlari donuyor, ham gosterir
//   /api/etsy/analyze?key=CRON_SECRET               -> tam analiz (shop1, son 90 gun)
//   /api/etsy/analyze?key=CRON_SECRET&shop=2&days=180
//   /api/etsy/analyze?key=CRON_SECRET&olu=1         -> sadece olu listing listesi (uzun)
// ---------------------------------------------------------------------------

interface ListingRow {
  listing_id: number;
  title: string;
  views: number;
  favorites: number;
  created: number;        // epoch saniye
  state: string;
  price: number;
  sales90: number;
}

function epochNow(): number {
  return Math.floor(Date.now() / 1000);
}

function fmtDate(epoch: number): string {
  if (!epoch) return '?';
  return new Date(epoch * 1000).toISOString().slice(0, 10);
}

// Bir sayfa listing ceker
async function fetchListingPage(
  shopId: string,
  token: string,
  offset: number,
  state: string
): Promise<any> {
  const url =
    ETSY_API +
    '/shops/' +
    shopId +
    '/listings?state=' +
    state +
    '&limit=100&offset=' +
    offset;

  const res = await fetch(url, {
    headers: {
      Authorization: 'Bearer ' + token,
      'x-api-key': getEtsyApiKeyHeader(),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401) throw new Error('401 invalid_token');
    throw new Error('listings cekilemedi (' + res.status + '): ' + JSON.stringify(data).slice(0, 300));
  }
  return data;
}

// Bir sayfa receipt ceker (satislar)
async function fetchReceiptPage(
  shopId: string,
  token: string,
  offset: number,
  minCreated: number
): Promise<any> {
  const url =
    ETSY_API +
    '/shops/' +
    shopId +
    '/receipts?min_created=' +
    minCreated +
    '&limit=100&offset=' +
    offset;

  const res = await fetch(url, {
    headers: {
      Authorization: 'Bearer ' + token,
      'x-api-key': getEtsyApiKeyHeader(),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401) throw new Error('401 invalid_token');
    throw new Error('receipts cekilemedi (' + res.status + '): ' + JSON.stringify(data).slice(0, 300));
  }
  return data;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const key = searchParams.get('key') || '';
  if (key !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'yetkisiz' }, { status: 401 });
  }

  const shopKey = 'shop' + (searchParams.get('shop') || '1');
  const days = parseInt(searchParams.get('days') || '90', 10);
  const probeMode = searchParams.get('probe') === '1';
  const oluMode = searchParams.get('olu') === '1';
  const tanilaMode = searchParams.get('tanila') === '1';
  const tamMode = searchParams.get('tam') === '1';
  const listingState = searchParams.get('state') || 'active';

  const shopId = getEtsyShopId(shopKey);
  const minCreated = epochNow() - days * 86400;

  try {
    // -----------------------------------------------------------------------
    // TANILA MODU - hangi token kullaniliyor, yetkisi var mi
    // Yetkilendirme oncesi ve sonrasi calistirip token_parmak_izi degerini
    // karsilastir. Ayni kaliyorsa yeni token kaydedilmemis demektir.
    // -----------------------------------------------------------------------
    if (tanilaMode) {
      const tanila = await withEtsyTokenRetry(shopKey, async (token: string) => {
        const tokenStr = String(token || '');
        // Etsy token formati: <kullanici_id>.<rastgele>. Sadece basini gosteriyoruz,
        // tamamini asla loglamiyoruz.
        const nokta = tokenStr.indexOf('.');
        const kullaniciId = nokta > 0 ? tokenStr.slice(0, nokta) : '?';
        const parmakIzi = tokenStr.slice(0, nokta + 7) + '...';

        // 1) Token calisiyor mu
        const meRes = await fetch(ETSY_API + '/users/me', {
          headers: {
            Authorization: 'Bearer ' + tokenStr,
            'x-api-key': getEtsyApiKeyHeader(),
          },
        });
        const meText = await meRes.text();

        // 2) Receipts yetkisi var mi
        const recRes = await fetch(
          ETSY_API + '/shops/' + shopId + '/receipts?limit=1',
          {
            headers: {
              Authorization: 'Bearer ' + tokenStr,
              'x-api-key': getEtsyApiKeyHeader(),
            },
          }
        );
        const recText = await recRes.text();

        // Veritabaninin GERCEKTE ne tuttugu - etsy-auth'u atlayarak dogrudan oku
        let dbBasi = '?';
        let dbExpires: any = null;
        let dbUpdated: any = null;
        let dbHata: string | null = null;
        try {
          const rowId = shopKey === 'shop2' ? 2 : 1;
          const { data: dbSatir, error: dbErr } = await supabaseAdmin()
            .from('etsy_oauth')
            .select('access_token, expires_at, updated_at')
            .eq('id', rowId)
            .single();
          if (dbErr) dbHata = JSON.stringify(dbErr).slice(0, 200);
          if (dbSatir) {
            const t = String(dbSatir.access_token || '');
            const n = t.indexOf('.');
            dbBasi = t.slice(0, n + 7) + '...';
            dbExpires = dbSatir.expires_at;
            dbUpdated = dbSatir.updated_at;
          }
        } catch (e: any) {
          dbHata = String(e.message || e).slice(0, 200);
        }

        return {
          veritabaninda_duran: dbBasi,
          veritabani_expires_at: dbExpires,
          veritabani_updated_at: dbUpdated,
          veritabani_hata: dbHata,
          kodun_kullandigi_ayni_mi: dbBasi === parmakIzi,
          shop: shopKey,
          kullanici_id: kullaniciId,
          token_parmak_izi: parmakIzi,
          token_uzunluk: tokenStr.length,
          users_me_durum: meRes.status,
          users_me_cevap: meText.slice(0, 200),
          receipts_durum: recRes.status,
          receipts_cevap: recText.slice(0, 300),
          yetki_var_mi: recRes.ok,
        };
      });

      return NextResponse.json({
        mod: 'tanila',
        nasil_okunur: [
          'yetki_var_mi true ise is tamam, analizi calistir.',
          'receipts_durum 403 ve token_parmak_izi yetkilendirme oncesiyle AYNI ise: yeni token kaydedilmemis, callback calismamis.',
          'token_parmak_izi DEGISTI ama hala 403 ise: Etsy transactions_r yetkisini vermiyor, sorun Etsy uygulama ayarlarinda.',
          'users_me_durum 401 ise token komple olmus, yeniden yetkilendir.',
        ],
        ...tanila,
      });
    }

    // -----------------------------------------------------------------------
    // PROBE MODU - API gercekte hangi alanlari donuyor, once onu gorelim
    // -----------------------------------------------------------------------
    if (probeMode) {
      const probe = await withEtsyTokenRetry(shopKey, async (token: string) => {
        const lp = await fetchListingPage(shopId, token, 0, listingState);
        const ornekListing = (lp.results || [])[0] || null;

        let ornekReceipt: any = null;
        let receiptHata: string | null = null;
        try {
          const rp = await fetchReceiptPage(shopId, token, 0, minCreated);
          ornekReceipt = (rp.results || [])[0] || null;
        } catch (e: any) {
          receiptHata = String(e.message || e);
        }

        return {
          shop: shopKey,
          shopId: shopId,
          toplam_listing: lp.count,
          listing_alanlari: ornekListing ? Object.keys(ornekListing).sort() : [],
          ornek_listing: ornekListing
            ? {
                listing_id: ornekListing.listing_id,
                title: String(ornekListing.title || '').slice(0, 80),
                views: ornekListing.views,
                num_favorers: ornekListing.num_favorers,
                original_creation_timestamp: ornekListing.original_creation_timestamp,
                created_timestamp: ornekListing.created_timestamp,
                state: ornekListing.state,
              }
            : null,
          receipt_hata: receiptHata,
          receipt_alanlari: ornekReceipt ? Object.keys(ornekReceipt).sort() : [],
          receipt_transaction_var_mi: ornekReceipt
            ? Array.isArray(ornekReceipt.transactions)
            : null,
          ornek_transaction_alanlari:
            ornekReceipt && Array.isArray(ornekReceipt.transactions) && ornekReceipt.transactions[0]
              ? Object.keys(ornekReceipt.transactions[0]).sort()
              : [],
        };
      });

      return NextResponse.json({
        mod: 'probe',
        not: 'Bu mod sadece API hangi alanlari donduruyor onu gosterir. Analiz yapmaz.',
        ...probe,
      });
    }

    // -----------------------------------------------------------------------
    // TAM DOKUM MODU - butun ilanlarin ham verisi
    // Satis CSV'si ile disarida birlestirmek icin. Kisa anahtar isimleri
    // kullaniliyor ki JSON kucuk kalsin (1900 ilan).
    //   i = listing_id, b = baslik, g = goruntulenme, f = favori,
    //   t = acilis tarihi (YYYY-AA-GG), d = durum
    // -----------------------------------------------------------------------
    if (tamMode) {
      const dokum = await withEtsyTokenRetry(shopKey, async (token: string) => {
        const cikti: any[] = [];
        let offset = 0;
        let sayfa = 0;
        let etsyToplam = 0;

        while (sayfa < 40) {
          const page = await fetchListingPage(shopId, token, offset, listingState);
          const satirlar = page.results || [];
          etsyToplam = page.count || 0;

          for (const r of satirlar) {
            cikti.push({
              i: r.listing_id,
              b: String(r.title || '').slice(0, 80),
              g: typeof r.views === 'number' ? r.views : null,
              f: typeof r.num_favorers === 'number' ? r.num_favorers : null,
              t: fmtDate(r.original_creation_timestamp || r.created_timestamp || 0),
              d: r.state || '?',
            });
          }

          if (satirlar.length < 100) break;
          offset += 100;
          sayfa++;
        }

        return { cikti, etsyToplam };
      });

      return NextResponse.json({
        mod: 'tam_dokum',
        shop: shopKey,
        durum: listingState,
        cekilen: dokum.cikti.length,
        etsy_diyor_ki: dokum.etsyToplam,
        anahtarlar: 'i=listing_id, b=baslik, g=goruntulenme, f=favori, t=acilis, d=durum',
        ilanlar: dokum.cikti,
      });
    }

    // -----------------------------------------------------------------------
    // TAM ANALIZ
    // -----------------------------------------------------------------------
    const sonuc = await withEtsyTokenRetry(shopKey, async (token: string) => {
      // --- 1) Tum listingleri cek ---
      const listings: ListingRow[] = [];
      let offset = 0;
      let toplamSayi = 0;
      let sayfa = 0;
      const MAX_SAYFA = 40; // 4000 listing tavani, sonsuz donguye karsi

      while (sayfa < MAX_SAYFA) {
        const page = await fetchListingPage(shopId, token, offset, listingState);
        const rows = page.results || [];
        toplamSayi = page.count || 0;

        for (const r of rows) {
          listings.push({
            listing_id: r.listing_id,
            title: String(r.title || ''),
            views: typeof r.views === 'number' ? r.views : -1,
            favorites: typeof r.num_favorers === 'number' ? r.num_favorers : -1,
            created: r.original_creation_timestamp || r.created_timestamp || 0,
            state: r.state || '?',
            price: r.price && r.price.amount ? r.price.amount / (r.price.divisor || 100) : 0,
            sales90: 0,
          });
        }

        if (rows.length < 100) break;
        offset += 100;
        sayfa++;
      }

      // --- 2) Son N gunun satislarini cek ---
      const satisAdedi: Record<number, number> = {};
      let receiptSayisi = 0;
      let receiptHata: string | null = null;
      let transactionAlaniYok = false;

      try {
        let rOffset = 0;
        let rSayfa = 0;
        const MAX_R_SAYFA = 30; // 3000 siparis tavani

        while (rSayfa < MAX_R_SAYFA) {
          const page = await fetchReceiptPage(shopId, token, rOffset, minCreated);
          const rows = page.results || [];
          receiptSayisi += rows.length;

          for (const rec of rows) {
            if (!Array.isArray(rec.transactions)) {
              transactionAlaniYok = true;
              continue;
            }
            for (const t of rec.transactions) {
              const lid = t.listing_id;
              if (!lid) continue;
              const adet = typeof t.quantity === 'number' ? t.quantity : 1;
              satisAdedi[lid] = (satisAdedi[lid] || 0) + adet;
            }
          }

          if (rows.length < 100) break;
          rOffset += 100;
          rSayfa++;
        }
      } catch (e: any) {
        receiptHata = String(e.message || e);
      }

      for (const l of listings) {
        l.sales90 = satisAdedi[l.listing_id] || 0;
      }

      // --- 3) Veri saglik kontrolu ---
      const viewsYok = listings.filter((l) => l.views < 0).length;
      const favYok = listings.filter((l) => l.favorites < 0).length;
      const tarihYok = listings.filter((l) => !l.created).length;

      const uyarilar: string[] = [];
      if (viewsYok > 0) uyarilar.push(viewsYok + ' listingde "views" alani gelmedi - Etsy bu alani vermiyor olabilir');
      if (favYok > 0) uyarilar.push(favYok + ' listingde "num_favorers" alani gelmedi');
      if (tarihYok > 0) uyarilar.push(tarihYok + ' listingde olusturma tarihi gelmedi');
      if (receiptHata) uyarilar.push('Satis verisi cekilemedi: ' + receiptHata);
      if (transactionAlaniYok) uyarilar.push('Bazi receiptlerde transactions alani yok - satis sayilari eksik olabilir');
      if (listings.length < toplamSayi) {
        uyarilar.push('Etsy ' + toplamSayi + ' listing oldugunu soyluyor ama ' + listings.length + ' tanesi cekilebildi');
      }

      // --- 4) Donemlere ayir (Eylul 2026 SEO degisikligi kirilma noktasi) ---
      const EYLUL_2026 = Math.floor(new Date('2026-09-01T00:00:00Z').getTime() / 1000);
      const HAZIRAN_2026 = Math.floor(new Date('2026-06-01T00:00:00Z').getTime() / 1000);
      const OCAK_2026 = Math.floor(new Date('2026-01-01T00:00:00Z').getTime() / 1000);

      function ozet(grup: ListingRow[], ad: string) {
        if (grup.length === 0) {
          return { donem: ad, adet: 0 };
        }
        const gecerliViews = grup.filter((l) => l.views >= 0);
        const toplamViews = gecerliViews.reduce((s, l) => s + l.views, 0);
        const toplamFav = grup.filter((l) => l.favorites >= 0).reduce((s, l) => s + l.favorites, 0);
        const toplamSatis = grup.reduce((s, l) => s + l.sales90, 0);
        const satanAdet = grup.filter((l) => l.sales90 > 0).length;

        return {
          donem: ad,
          adet: grup.length,
          ort_goruntulenme: gecerliViews.length ? Math.round(toplamViews / gecerliViews.length) : null,
          ort_favori: Math.round((toplamFav / grup.length) * 10) / 10,
          toplam_satis_son_donem: toplamSatis,
          satan_listing_adedi: satanAdet,
          satan_oran_yuzde: Math.round((satanAdet / grup.length) * 1000) / 10,
          // Donusum: 1000 goruntulenme basina kac satis
          binde_donusum: toplamViews > 0 ? Math.round((toplamSatis / toplamViews) * 1000 * 100) / 100 : null,
        };
      }

      const donemler = [
        ozet(listings.filter((l) => l.created >= EYLUL_2026), 'Eylul 2026 ve sonrasi (YENI SEO)'),
        ozet(listings.filter((l) => l.created >= HAZIRAN_2026 && l.created < EYLUL_2026), 'Haziran-Agustos 2026'),
        ozet(listings.filter((l) => l.created >= OCAK_2026 && l.created < HAZIRAN_2026), 'Ocak-Mayis 2026'),
        ozet(listings.filter((l) => l.created > 0 && l.created < OCAK_2026), '2026 oncesi (ESKILER)'),
      ];

      // --- 5) Olu listing adaylari ---
      // Kriter: en az 180 gun once acilmis + cok dusuk goruntulenme + favori yok + satis yok
      const ALTI_AY = epochNow() - 180 * 86400;
      const oluAdaylar = listings
        .filter(
          (l) =>
            l.created > 0 &&
            l.created < ALTI_AY &&
            l.views >= 0 &&
            l.views < 50 &&
            l.favorites <= 0 &&
            l.sales90 === 0
        )
        .sort((a, b) => a.views - b.views);

      // Goruntulenme var ama satis yok - bunlar SILINMEZ, duzeltilir
      const duzeltilecekler = listings
        .filter((l) => l.views >= 200 && l.sales90 === 0)
        .sort((a, b) => b.views - a.views);

      // En iyi performans gosterenler
      const enIyiler = listings
        .filter((l) => l.sales90 > 0)
        .sort((a, b) => b.sales90 - a.sales90)
        .slice(0, 25)
        .map((l) => ({
          listing_id: l.listing_id,
          title: l.title.slice(0, 70),
          satis: l.sales90,
          goruntulenme: l.views,
          favori: l.favorites,
          acilis: fmtDate(l.created),
        }));

      // --- 6) Olu listing detay modu ---
      if (oluMode) {
        return {
          mod: 'olu_liste',
          uyarilar,
          kriter: '180 gunden eski + 50 altinda goruntulenme + 0 favori + son ' + days + ' gunde 0 satis',
          adet: oluAdaylar.length,
          tahmini_yillik_ucret_usd: Math.round(oluAdaylar.length * 0.2 * 3),
          liste: oluAdaylar.map((l) => ({
            listing_id: l.listing_id,
            title: l.title.slice(0, 70),
            goruntulenme: l.views,
            favori: l.favorites,
            acilis: fmtDate(l.created),
          })),
        };
      }

      // --- 7) Genel ozet ---
      const gecerliViewsHepsi = listings.filter((l) => l.views >= 0);
      const toplamViewsHepsi = gecerliViewsHepsi.reduce((s, l) => s + l.views, 0);
      const toplamSatisHepsi = listings.reduce((s, l) => s + l.sales90, 0);
      const hicSatmayan = listings.filter((l) => l.sales90 === 0).length;

      return {
        mod: 'analiz',
        shop: shopKey,
        donem_gun: days,
        uyarilar: uyarilar.length ? uyarilar : ['veri temiz'],

        genel: {
          toplam_listing: listings.length,
          etsy_diyor_ki: toplamSayi,
          toplam_goruntulenme_tum_zamanlar: toplamViewsHepsi,
          toplam_satis_son_donem: toplamSatisHepsi,
          son_donemde_hic_satmayan: hicSatmayan,
          son_donemde_hic_satmayan_yuzde: Math.round((hicSatmayan / listings.length) * 1000) / 10,
        },

        // ASIL SORU BURADA CEVAPLANIYOR
        donemler,

        teshis: {
          olu_aday_adedi: oluAdaylar.length,
          olu_aday_yillik_ucret_usd: Math.round(oluAdaylar.length * 0.2 * 3),
          goruntulenme_var_satis_yok_adedi: duzeltilecekler.length,
          not: 'goruntulenme_var_satis_yok olanlar SILINMEZ. Bunlar Listing Doctor isi - ilan goruntuleniyor demek, sorun donusumde.',
        },

        en_iyi_25: enIyiler,

        duzeltilecek_ilk_25: duzeltilecekler.slice(0, 25).map((l) => ({
          listing_id: l.listing_id,
          title: l.title.slice(0, 70),
          goruntulenme: l.views,
          favori: l.favorites,
          satis: l.sales90,
          acilis: fmtDate(l.created),
        })),

        olu_aday_ilk_25: oluAdaylar.slice(0, 25).map((l) => ({
          listing_id: l.listing_id,
          title: l.title.slice(0, 70),
          goruntulenme: l.views,
          acilis: fmtDate(l.created),
        })),
      };
    });

    return NextResponse.json(sonuc);
  } catch (e: any) {
    return NextResponse.json(
      { hata: String(e.message || e) },
      { status: 500 }
    );
  }
}
