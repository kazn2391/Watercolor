import { taslakBolumu } from './bolum';
import { downloadDriveFile } from './drive-reader';
import { oauthDeleteFile, oauthKlasorAc, oauthUploadFileToDrive } from './drive-oauth-writer';
import { createDraftListing, kategoriBul, soruKoy, uploadListingImage, uploadListingVideo } from './etsy-listing';
import { aciklama, KONULAR, konuBul, LISTE_FIYAT, SORULAR } from './portre-konu';
import { ilanResimleri } from './portre-resim';
import { portreVideo } from './portre-video';
import { durumKap, satirOku, satirYaz } from './uret-satir';

// =====================================================================
// OZEL PORTRE ILANLARI (SuzyFlowArt). Kursat kendi ornek cizimlerini yukler, ilan resimleri hazirlanir,
// Etsy'de TASLAK acilir: dijital, siparisle yapilir, foto yuklemek zorunlu. Yayinlamak onundur.
// MUSTERI FOTOSU BURAYA HIC GIRMEZ: burada yalniz ilanda gorunecek kendi ornekleri durur.
//
// etsy_jobs: prt_<fikir> (bos, hazirlaniyor, hazir, gidiyor, taslak, hata)
// =====================================================================

const KLASOR = 'Custom Portraits';
const EN_COK = 4;
const no = (id: string) => 'prt_' + konuBul(id).id;
const SUREN = ['hazirlaniyor', 'gidiyor'];

async function oku(id: string): Promise<{ status: string; r: any; hata: string; yas: number }> {
  const x = await satirOku(no(id));
  return { status: x?.status || 'bos', r: x?.result || {}, hata: x?.error || '', yas: x ? Date.now() - new Date(x.updated_at).getTime() : 0 };
}
async function bosMu(id: string): Promise<{ status: string; r: any }> {
  const x = await oku(id);
  if (SUREN.includes(x.status) && x.yas < 330000) throw new Error('Şu an bu ilanla uğraşıyorum, bitince dene');
  return x;
}

export async function portreDurum(): Promise<any[]> {
  return Promise.all(KONULAR.map(async (k) => {
    const x = await oku(k.id);
    let d = x.status, h = x.hata;
    if (SUREN.includes(d) && x.yas > 330000) { d = 'hata'; h = 'Yarıda kaldı, yeniden bas. Kaldığı yerden sürer.'; }
    return { id: k.id, durum: d, hata: h, cizim: (x.r.cizim || []).length, foto: x.r.foto ? String(x.r.foto).slice(-6) : '', resim: (x.r.resim || []).length, surum: x.r.surum || 0, video: !!x.r.video, asama: x.r.asama || '', url: x.r.etsyUrl || '', uyari: x.r.uyari || '', devam: d === 'hata' && x.r.asama === 'taslak' };
  }));
}

async function klasor(r: any): Promise<string> {
  if (r.klasorId) return r.klasorId;
  const a = await satirOku('prt_klasor');
  r.klasorId = a?.result?.id || (await oauthKlasorAc(KLASOR));
  if (!a) await satirYaz('prt_klasor', 'done', { id: r.klasorId });
  return r.klasorId;
}
const at = async (id?: string) => { if (id) try { await oauthDeleteFile(id); } catch (e) { /* kalirsa zararsiz */ } };

/** Ornek cizim ya da "once" fotosu ekler. */
export async function yukle(id: string, tur: 'cizim' | 'foto', b: Buffer): Promise<void> {
  if (b.length < 2000 || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Resim okunamadı, başka bir dosya dene');
  const { r, status } = await bosMu(id);
  r.cizim ||= [];
  if (tur === 'cizim' && r.cizim.length >= EN_COK) throw new Error('En çok ' + EN_COK + ' çizim. Önce birini sil.');
  const d = await oauthUploadFileToDrive(await klasor(r), id + '-' + (tur === 'foto' ? 'photo' : 'art-' + Date.now()) + '.jpg', b, 'image/jpeg');
  if (tur === 'foto') { await at(r.foto); r.foto = d; } else r.cizim.push(d);
  await satirYaz(no(id), status === 'taslak' ? 'taslak' : 'bos', r);
}
export async function sil(id: string, tur: 'cizim' | 'foto', sira: number): Promise<void> {
  const { r, status } = await bosMu(id);
  if (tur === 'foto') { await at(r.foto); delete r.foto; } else if (r.cizim?.[sira]) await at(r.cizim.splice(sira, 1)[0]);
  await satirYaz(no(id), status === 'taslak' ? 'taslak' : 'bos', r);
}
export async function dosya(id: string, ne: string, sira: number): Promise<Buffer> {
  const { r } = await oku(id);
  const d = ne === 'foto' ? r.foto : ne === 'cizim' ? r.cizim?.[sira] : ne === 'video' ? r.video : r.resim?.[sira];
  if (!d) throw new Error('Resim yok');
  return downloadDriveFile(d, true);
}

/** Ilan resimlerini ve videoyu hazirlar. Etsy'ye dokunmaz. Video yarida kalirsa resimler yeniden yapilmaz. */
export async function hazirlaBasla(id: string): Promise<() => Promise<void>> {
  const { r, status } = await bosMu(id);
  if (!r.cizim?.length) throw new Error('Önce en az bir çizim yükle');
  const yalnizVideo = ['hata', 'hazirlaniyor'].includes(status) && r.asama === 'video' && r.resim?.length > 0;
  if (!yalnizVideo) r.asama = 'resim';
  await satirYaz(no(id), 'hazirlaniyor', r);
  return async () => {
    try {
      const k = konuBul(id), al = (x: string) => downloadDriveFile(x, true);
      const [c, foto] = await Promise.all([Promise.all(r.cizim.map(al)) as Promise<Buffer[]>, r.foto ? al(r.foto) : undefined]);
      const kl = await klasor(r);
      if (!yalnizVideo) {
        const l = await ilanResimleri(k, c, foto), eski = [...(r.resim || []), r.video], yeni: string[] = [];
        for (let i = 0; i < l.length; i++) yeni.push(await oauthUploadFileToDrive(kl, id + '-listing-' + (i + 1) + '.jpg', l[i], 'image/jpeg'));
        r.resim = yeni;
        delete r.video;
        r.surum = Date.now();
        r.asama = 'video';
        await satirYaz(no(id), 'hazirlaniyor', r);
        await Promise.all(eski.map(at));
      }
      r.video = await oauthUploadFileToDrive(kl, id + '-listing-video.mp4', await portreVideo(k, c, foto), 'video/mp4');
      r.asama = 'bitti';
      await satirYaz(no(id), 'hazir', r);
    } catch (e: any) { await satirYaz(no(id), 'hata', r, String(e.message || e).slice(0, 300)); }
  };
}

/** Etsy'de taslak acar; yarida kalirsa ayni taslaktan surer. */
export async function taslakBasla(id: string): Promise<() => Promise<void>> {
  const { r, status } = await bosMu(id);
  if (!r.resim?.length) throw new Error('Önce ilan resimlerini hazırla');
  // Biten taslaktan sonra yeniden basilirsa yeni taslak acilir
  if (status === 'hazir') { delete r.listingId; delete r.etsyUrl; delete r.soru; delete r.gitti; delete r.videoGitti; delete r.uyari; }
  else if (!['hata', 'gidiyor'].includes(status) || r.asama !== 'taslak') throw new Error(status === 'taslak' ? 'Taslak zaten açık' : 'Önce ilan resimlerini hazırla');
  if (!(await durumKap(no(id), status, 'gidiyor'))) throw new Error('Şu an bu ilanla uğraşıyorum');
  r.asama = 'taslak';
  await satirYaz(no(id), 'gidiyor', r);
  return async () => {
    const yaz = () => satirYaz(no(id), 'gidiyor', r);
    try {
      const k = konuBul(id);
      if (!r.listingId) {
        const kat = await kategoriBul([['Art & Collectibles', 'Prints', 'Digital Prints'], ['Prints', 'Digital Prints'], ['Digital Prints']]);
        if (!kat) throw new Error('Etsy kategorisi bulunamadı');
        const bolum = await taslakBolumu(k.baslik, k.etiketler);
        r.bolumYok = !bolum;
        r.listingId = await createDraftListing({ title: k.baslik, shopSectionId: bolum, description: aciklama(k), tags: k.etiketler, taxonomyId: kat.id, materials: ['digital file', 'jpg'], price: LISTE_FIYAT, isSupply: false, siparisle: true, adet: 20 }, 'shop1');
        r.kategori = kat.yol;
        r.etsyUrl = 'https://www.etsy.com/your/shops/me/listing-editor/edit/' + r.listingId;
        await yaz();
      }
      if (!r.soru) {
        try { await soruKoy(r.listingId, SORULAR); delete r.uyari; } catch (e: any) {
          // Foto kutusu olmadan yayinlanmamali: taslak yine acilir, panelde acikca yazilir
          r.uyari = 'Etsy foto yükleme kutusunu kabul etmedi. Yayınlamadan önce taslakta “Custom options → Add field → File upload” ekle ve zorunlu yap. (' + String(e.message || e).slice(0, 140) + ')';
        }
        if (r.bolumYok) r.uyari = (r.uyari ? r.uyari + ' ' : '') + 'Dükkânda “Custom Portraits” bölümü daha açılmamış, taslak bölümsüz kaldı. Bölümü açınca taslakta Section kısmından seç.';
        r.soru = true;
        await yaz();
      }
      for (let i = r.gitti || 0; i < r.resim.length; i++) {
        const b = await downloadDriveFile(r.resim[i], true);
        for (let d = 0; ; d++) try { await uploadListingImage(r.listingId, b, i + 1, k.baslik.split(' | ')[0] + (i ? ', picture ' + (i + 1) : ', funny hand painted style portrait in a wooden frame'), 'shop1'); break; } catch (e) { if (d >= 2) throw e; await new Promise((z) => setTimeout(z, 1500 * (d + 1))); }
        r.gitti = i + 1;
        await yaz();
      }
      if (r.video && !r.videoGitti) {
        // Video gitmezse taslak bosa gitmez: panelde indirip elle ekleyebilir
        try {
          const b = await downloadDriveFile(r.video, true);
          for (let d = 0; ; d++) try { await uploadListingVideo(r.listingId, b, 'custom-portrait.mp4', 'shop1'); break; } catch (e) { if (d >= 2) throw e; await new Promise((z) => setTimeout(z, 1500 * (d + 1))); }
        } catch (e: any) { r.uyari = (r.uyari ? r.uyari + ' ' : '') + 'Video Etsy’ye gitmedi. Yukarıdan indir, taslağa elle ekle. (' + String(e.message || e).slice(0, 100) + ')'; }
        r.videoGitti = true;
        await yaz();
      }
      await satirYaz(no(id), 'taslak', r);
    } catch (e: any) { await satirYaz(no(id), 'hata', r, String(e.message || e).slice(0, 300)); }
  };
}
/** Yeni ornekle bastan baslamak icin: Etsy'deki taslak kalir, panel temizlenir. */
export async function yeniden(id: string): Promise<void> {
  const { r } = await bosMu(id);
  await satirYaz(no(id), r.resim?.length ? 'hazir' : 'bos', r);
}
