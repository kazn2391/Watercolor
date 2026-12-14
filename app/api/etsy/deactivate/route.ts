import { NextRequest, NextResponse } from 'next/server';
import { getEtsyApiKeyHeader, getEtsyShopId, withEtsyTokenRetry } from '@/lib/etsy-auth';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';
// Supabase token okumasinin onbellege takilmamasi icin
export const fetchCache = 'force-no-store';
export const revalidate = 0;

const ETSY_API = 'https://api.etsy.com/v3/application';

// ---------------------------------------------------------------------------
// TOPLU PASIFE ALMA / GERI ACMA
//
// GUVENLIK: Varsayilan olarak HICBIR SEY DEGISTIRMEZ. Sadece ne yapacagini
// listeler. Gercekten islem yapmasi icin onay=KAPAT ya da onay=AC gerekir.
//
// Kullanim:
//   ?key=CRON_SECRET&liste=satmayan                      -> kuru calisma, sadece gosterir
//   ?key=CRON_SECRET&liste=satmayan&tek=4506188665        -> TEK ilanda dene, ham cevabi goster
//   ?key=CRON_SECRET&liste=satmayan&onay=KAPAT&adet=50    -> ilk 50 ilani pasife al
//   ?key=CRON_SECRET&liste=satmayan&onay=KAPAT&adet=50&baslangic=50  -> sonraki 50
//   ?key=CRON_SECRET&liste=satmayan&onay=AC&adet=50       -> geri ac (pisman olursan)
//
// Vercel 300 saniye siniri var, bu yuzden adet varsayilani 50.
// Her seferinde baslangic degerini 50 arttirarak devam et.
// ---------------------------------------------------------------------------

// Iki yil boyunca hic satmayan, olgun, 300 alti goruntulenmeli ilanlar (438 adet)
const HIC_SATMAYAN: number[] = [
  4570290959, 4487094844, 4487081899, 4485998893, 4485995113, 4348008924, 4347835041, 4485367174, 4347481658, 4347470524,
  4347455186, 4347444737, 4347203306, 1884257872, 4346980698, 4346405865, 4346402092, 4346393468, 4346395530, 4346397236,
  4551693216, 4483485663, 4345801271, 4345732601, 4483092920, 4417028870, 4483038462, 4483040822, 4482640750, 4344789605,
  4370686563, 4414919804, 4414827350, 4414741960, 4414670059, 4446069619, 4413364568, 4478115128, 4410866208, 4410870283,
  4410871473, 4410866421, 4339937674, 1891789965, 4339060372, 4409898862, 4539732886, 4542737326, 4409702682, 4409680059,
  4409221851, 4475903327, 4338378878, 4409052198, 1875949846, 1890125299, 4408629528, 4337691448, 4407414613, 1874960078,
  1874940588, 4407186469, 1873644482, 1873564310, 4405535704, 4405474009, 4335062456, 4404427643, 1872036924, 4471528463,
  4403558345, 4470876521, 4470857875, 4470855898, 4402412847, 4401746199, 4401598687, 4401360549, 4401350025, 4401205092,
  4401053522, 4400808441, 4400741735, 4400641158, 4400640879, 4400092590, 4400021792, 4400025771, 4399893199, 4399863881,
  4399857361, 4399834528, 1868653070, 4399545265, 4399507499, 4399286627, 4398903835, 4467190404, 4398493299, 4398123276,
  4398050493, 4466093956, 4466082748, 4397315454, 4397288778, 4465517222, 4465513872, 1867322582, 1866792792, 1881456655,
  1881454593, 4326837855, 4326627915, 4326389081, 4392904014, 4392671913, 4392481927, 4392377889, 4392367183, 4462532107,
  4462511200, 4527865568, 4527855529, 4527852185, 4527849809, 4527854842, 4391329728, 4390852549, 4390818386, 4390821619,
  4390760127, 4390697079, 4390695625, 4460879517, 4460874111, 4460871641, 4460874008, 4460865097, 4460863356, 4460854133,
  4390002983, 4389970378, 4460401582, 4460393301, 4389332772, 4388840963, 4388794101, 4388624062, 4388236707, 4523301139,
  4523314042, 4523311475, 4386978151, 4458126071, 4522384587, 4522381627, 4457734792, 4457690552, 4385710121, 4520924363,
  4520926021, 4520934439, 4520937025, 4457108212, 4385571161, 4385194369, 4318411679, 4385149266, 4456641527, 4456219589,
  4456194729, 4384689192, 4384692261, 4384683843, 4456162253, 4456165517, 4456155849, 4456115451, 4384197794, 4317466852,
  4519614501, 4455078956, 4455056335, 4454914431, 4454915916, 4383163848, 4383150077, 4383140698, 4454835155, 4454829180,
  4454819417, 4454815672, 4454657099, 4519143427, 4382594275, 4453966985, 4518236770, 4517929176, 4517940152, 4517926633,
  4516992536, 4517653780, 4517662037, 4517432583, 4517429005, 4517418812, 4517417334, 4517405192, 4380904223, 4380412711,
  4516747276, 4516753287, 4379918335, 4379906931, 4451825483, 4516323475, 4379754923, 4451323037, 4515353124, 4378679541,
  4513784759, 4513779879, 4513777963, 4392461917, 4512640659, 4512638939, 4512625079, 4447586057, 4511788073, 4511785664,
  4511771112, 4309772482, 4447130166, 4447119445, 4309141613, 4309118496, 4446468680, 4446452763, 4510978128, 4510954540,
  4510952568, 4510708975, 4510703049, 4446079500, 4510609348, 4510605398, 4510603744, 4510590112, 4510566877, 4510564709,
  4510566254, 4510542586, 4510124156, 4445780083, 4373004173, 4373001509, 4307263498, 4509251262, 4372595528, 4508674412,
  4508667978, 4508648978, 4508530476, 4508526686, 4507847033, 4507837356, 4371224071, 4507308880, 4507301070, 4507247488,
  4507241572, 4507238152, 4442652812, 4507118036, 4507076245, 4305374420, 4441785876, 4506199932, 4506188665, 4506180179,
  4439993413, 4439948585, 4439944833, 4439939742, 4503807611, 4503813318, 4503752485, 4503275618, 4302631494, 4438951749,
  4438954703, 4438496722, 4438491831, 4502583385, 4502575807, 4502539155, 4502544720, 4502533075, 4502415098, 4502406071,
  4502212363, 4502144886, 4502005460, 4436751536, 1876862435, 4570292881, 4570281280, 4570294585, 4570281373, 4363703277,
  4363234985, 4570213269, 4569665081, 4570207321, 4570218122, 4435539890, 4435501053, 4435379781, 4560583961, 4362540360,
  4568944753, 4568741557, 4568944880, 4434154326, 4497842967, 4497846076, 4497701791, 4497695011, 4360316022, 4497669050,
  4359951331, 4565488848, 4565579691, 4565491158, 4565421937, 4565448504, 4565458042, 4564503416, 4565439736, 4565452976,
  4563882639, 4564496188, 4564479134, 4564471064, 4564463306, 4564235307, 4564233374, 4564200647, 4563880047, 4295570809,
  4495040264, 4563777422, 4563743131, 4563730885, 4563739213, 4563728609, 4563715819, 4563712096, 4295428710, 4430321117,
  4430319820, 4494594027, 4494582444, 4430164831, 4430092671, 4356183193, 4356044649, 4355641322, 4560598825, 4560599560,
  4560569271, 4560587277, 4560571459, 4560595437, 4560579289, 4560605524, 4354590296, 4354600781, 4353649003, 4491020494,
  4558932052, 4558808297, 4558809419, 4490361544, 4352739571, 4352719794, 4425836773, 4425641555, 1902602873, 4425186794,
  4425170513, 4489621467, 4351872786, 4351874088, 4351871526, 4351859230, 4351811146, 4556740072, 4556737380, 4489221944,
  4489159078, 4489155854, 4489139391, 4556740518, 4556724395, 4556722505, 4556722337, 4556727946, 4556686307, 4488612753,
  4556460304, 4556443029, 4556440549, 4556453880, 4556384151, 4556273279, 4556258807, 4555937885, 4556260299, 4488072375,
  4555940698, 4555946788, 4555943932, 4555938182, 4555919839, 4555934572, 4555927626, 4555924814, 4555919694, 4555899806,
  4555892667, 4555903117, 4555908212, 4555911358, 4555816746, 4555812098, 4555796904, 4555757723
];

// Birthday A grubu - testin kapatilacak kolu (44 adet)
const BIRTHDAY_A: number[] = [
  4304770108, 4307691586, 4325414503, 4319097144, 4442806700, 4400728741, 4307257751, 1885115252, 4334655154, 4307208589,
  4519138120, 4312459733, 4494572253, 4535016799, 4297755118, 1899249811, 4377509706, 1902164045, 4380878864, 4528511716,
  4456327335, 4482650397, 4332131362, 4324835240, 4299365446, 4509264779, 4384197794, 4362451926, 1891789965, 4388624062,
  4416344637, 4482640750, 4471528463, 4385691778, 4519143427, 4510609348, 4510605398, 4510590112, 4510566877, 4510566254,
  4439993413, 4565579691, 4565458042, 4565452976
];

async function durumDegistir(
  shopId: string,
  token: string,
  listingId: number,
  yeniDurum: string
): Promise<{ ok: boolean; durum: number; cevap: string }> {
  const body = new URLSearchParams();
  body.append('state', yeniDurum);

  const res = await fetch(ETSY_API + '/shops/' + shopId + '/listings/' + listingId, {
    method: 'PATCH',
    headers: {
      Authorization: 'Bearer ' + token,
      'x-api-key': getEtsyApiKeyHeader(),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const metin = await res.text();
  if (res.status === 401) throw new Error('401 invalid_token');
  return { ok: res.ok, durum: res.status, cevap: metin.slice(0, 200) };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  if ((searchParams.get('key') || '') !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'yetkisiz' }, { status: 401 });
  }

  const listeAdi = searchParams.get('liste') || '';
  const onay = searchParams.get('onay') || '';
  const tek = searchParams.get('tek') || '';
  const adet = Math.min(parseInt(searchParams.get('adet') || '50', 10), 100);
  const baslangic = parseInt(searchParams.get('baslangic') || '0', 10);
  const shopKey = 'shop' + (searchParams.get('shop') || '1');
  const shopId = getEtsyShopId(shopKey);

  try {
  let liste: number[];
  if (listeAdi === 'satmayan') liste = HIC_SATMAYAN;
  else if (listeAdi === 'birthday') liste = BIRTHDAY_A;
  else {
    return NextResponse.json({
      hata: 'liste parametresi gerekli',
      secenekler: {
        satmayan: HIC_SATMAYAN.length + ' ilan - iki yilda hic satmayanlar',
        birthday: BIRTHDAY_A.length + ' ilan - Birthday testinin A kolu',
      },
    }, { status: 400 });
  }

  // --- TEK ILAN DENEMESI ---
  if (tek) {
    const id = parseInt(tek, 10);
    if (liste.indexOf(id) === -1) {
      return NextResponse.json({ hata: 'bu id listede yok, guvenlik icin reddedildi', id }, { status: 400 });
    }
    const yeniDurum = onay === 'AC' ? 'active' : 'inactive';
    let sonuc;
    try {
      sonuc = await withEtsyTokenRetry(shopKey, async (token: string) =>
        durumDegistir(shopId, token, id, yeniDurum)
      );
    } catch (e: any) {
      return NextResponse.json({
        mod: 'tek_deneme',
        listing_id: id,
        denenen_durum: yeniDurum,
        ok: false,
        hata: String(e && e.message ? e.message : e).slice(0, 500),
        not: 'Istek Etsy\'ye gonderilirken patladi. Yukaridaki hatayi gonder.',
      }, { status: 200 });
    }
    return NextResponse.json({
      mod: 'tek_deneme',
      listing_id: id,
      denenen_durum: yeniDurum,
      ...sonuc,
      not: sonuc.ok
        ? 'Calisti. Etsy magazanda kontrol et, sonra toplu islemi baslat.'
        : 'Calismadi. cevap alanindaki hatayi gonder, duzeltelim.',
    });
  }

  const dilim = liste.slice(baslangic, baslangic + adet);

  // --- KURU CALISMA (varsayilan) ---
  if (onay !== 'KAPAT' && onay !== 'AC') {
    return NextResponse.json({
      mod: 'KURU_CALISMA',
      uyari: 'Hicbir sey degistirilmedi. Gercek islem icin onay=KAPAT ekle.',
      liste: listeAdi,
      listedeki_toplam: liste.length,
      baslangic,
      bu_turda_islenecek: dilim.length,
      kalan: Math.max(0, liste.length - baslangic - dilim.length),
      ornek_idler: dilim.slice(0, 10),
      onerilen_sira: [
        'once: ...&tek=' + liste[0] + ' ile tek ilanda dene',
        'sonra: ...&onay=KAPAT&adet=50&baslangic=0',
        'sonra baslangic degerini 50 arttirarak tekrarla',
      ],
    });
  }

  // --- GERCEK ISLEM ---
  const yeniDurum = onay === 'AC' ? 'active' : 'inactive';
  const basarili: number[] = [];
  const basarisiz: any[] = [];

  await withEtsyTokenRetry(shopKey, async (token: string) => {
    for (const id of dilim) {
      try {
        const s = await durumDegistir(shopId, token, id, yeniDurum);
        if (s.ok) basarili.push(id);
        else basarisiz.push({ id, durum: s.durum, cevap: s.cevap });
      } catch (e: any) {
        const msg = String(e.message || e);
        if (msg.indexOf('401') !== -1) throw e; // token hatasi -> disarida yenilensin
        basarisiz.push({ id, hata: msg.slice(0, 150) });
      }
      // Etsy'yi bogmamak icin kucuk bekleme
      await new Promise((r) => setTimeout(r, 120));
    }
    return true;
  });

  const sonrakiBaslangic = baslangic + dilim.length;
  const kalan = Math.max(0, liste.length - sonrakiBaslangic);

  return NextResponse.json({
    mod: yeniDurum === 'inactive' ? 'PASIFE_ALINDI' : 'GERI_ACILDI',
    liste: listeAdi,
    islenen: dilim.length,
    basarili: basarili.length,
    basarisiz: basarisiz.length,
    basarisiz_detay: basarisiz.slice(0, 10),
    sonraki_baslangic: sonrakiBaslangic,
    kalan,
    bitti_mi: kalan === 0,
    sonraki_link: kalan > 0
      ? '?key=CRON_SECRET&liste=' + listeAdi + '&onay=' + onay + '&adet=' + adet + '&baslangic=' + sonrakiBaslangic
      : null,
  });

  } catch (e: any) {
    // Cıplak 500 yerine gercek hatayi goster
    return NextResponse.json({
      mod: 'HATA',
      hata: String(e && e.message ? e.message : e).slice(0, 600),
      not: 'Hicbir toplu islem tamamlanmadi sayilmaz - basarili olanlar Etsy tarafinda kalmis olabilir. Kuru calisma ile durumu kontrol et.',
    }, { status: 200 });
  }
}

