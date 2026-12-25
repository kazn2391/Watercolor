import sharp from 'sharp';
import { kutu, sigdir, temizle, YESIL } from './kapak';
import { PdfTuval, ResimTuval, ZEMIN, resimSvg, svgCiz, veri, zeminli } from './paket-tuval';
import { AH, AW } from './paket-ajanda';
import { type Malzeme, kucult, kutula } from './paket-baski';
import { bas, jpg, karakterler, pano, S, SIYAH, tablet } from './paket-kapak';
import { adimSayfalari, ilanResmi, minik } from './paket-kilavuz';
import { baskiPdf } from './paket-tuval';
import { type Model, bolumOzeti, ilkSayfa, modelCiz, sayfaSay } from './paket-model';
import { B, type Ham, type Parca, karistir, kodla, koy, parca, yum } from './video-arac';

// Bir modelin PDF'i, ilan resimleri, videosu ve kilavuzu.
export async function modelPdf(m: Malzeme, md: Model): Promise<Buffer> {
  const J = await Promise.all(m.cizim.map((g) => zeminli(g)));
  const t = await PdfTuval.ac(AW, AH, J, m.tema.ad + ' ' + md.ad);
  modelCiz(t, m.tema, J.length, md);
  return (await t.bitir()).pdf;
}

/** Vitrin sayfalari: en dolu bolumler, notlar en sona. */
const vitrin = (md: Model) => md.bolumler.map((b, i) => ({ b, i })).filter((x) => !/^(notes|free pages|class notes)$/i.test(x.b.ad)).slice(0, 5);

export async function modelSunum(m: Malzeme, md: Model, kullanim: string[]): Promise<{ resimler: Buffer[]; video: Buffer; kilavuz: Buffer | null }> {
  const { r, g } = m.tema;
  const v = vitrin(md), anahtar = ['index', ...v.map((x) => ilkSayfa(x.i))];
  const J = await Promise.all(m.cizim.map((c) => zeminli(c)));
  const t = new ResimTuval(AW, AH, J.map((j) => veri(j.jpg, 'jpeg')), J, new Set(anahtar));
  modelCiz(t, m.tema, J.length, md);
  const p: Record<string, Buffer> = {}, U: Record<string, string> = {};
  for (const k of anahtar) { p[k] = await t.al(k, 1.6); U[k] = veri(p[k]); }
  const ch = await karakterler(m);
  const orta = U[ilkSayfa(v[Math.min(1, v.length - 1)].i)];

  const resimler: Buffer[] = [];
  const b1 = bas(m.tema.ad, 100, 250, g), b2 = bas(md.ad, b1.alt - 6, 340, r), b3 = bas('Digital + undated', b2.alt + 4, 170, YESIL, SIYAH);
  resimler.push(await jpg(b1.svg + b2.svg + b3.svg + tablet(U.index, 60, 1180, 1250, -7) + tablet(U[ilkSayfa(v[v.length - 1].i)], 1690, 1180, 1250, 7) + tablet(orta, 660, 1240, 1680) +
    ch(0, -20, 2930, 900, 800, 'sol') + ch(1, 2120, 2930, 900, 800, 'sag') +
    bas(sayfaSay(md) + ' linked pages', 2630, 150, SIYAH, '#fff', -1, 1500, 1160).svg + bas('iPad + Android', 2800, 110, YESIL, SIYAH, -1, 1500, 1100).svg));
  for (let q = 0; q < v.length; q++) resimler.push(await pano(m, v[q].b.ad, bolumOzeti(v[q].b), tablet(U[ilkSayfa(v[q].i)], 230, 780, 2540) + ch(q + 2, 60, 2960, 560, 520, 'sol'), q % 2 ? r : g));

  // Kilavuz: yalniz Kursat'in metni. Bu urunde gun sayfasi yok, "days" gecen satir musteriyi yaniltir
  const adim = kullanim.filter((s) => !/\bdays\b/i.test(s));
  let kilavuz: Buffer | null = null;
  if (adim.length) {
    const yan = [minik(U.index, 610, 150, 400) + minik(orta, 610, 470, 400)];
    kilavuz = await baskiPdf(await adimSayfalari('How to use it', m.tema.ad + ' ' + md.ad, adim, r, yan), 792, 612, 'How to use');
    resimler.push(await ilanResmi(m, 'How to use', adim, r, tablet(orta, 700, 2120, 1000) + ch(1, 1840, 2950, 760, 700)));
  }
  return { resimler, video: await modelVideo(m, md, p, v.map((x) => ({ k: ilkSayfa(x.i), ad: x.b.ad }))), kilavuz };
}

async function modelVideo(m: Malzeme, md: Model, p: Record<string, Buffer>, v: { k: string; ad: string }[]): Promise<Buffer> {
  const { r, g } = m.tema, GIR = 2.3, SAH = 1.95, X0 = 70, Y0 = 230, SG = 940, SY = 705;
  const ham = (s: sharp.Sharp) => s.flatten({ background: ZEMIN }).removeAlpha().toColourspace('srgb').raw().toBuffer();
  const yz = (t: string, y: number, boy: number, renk: string, yazi = '#ffffff') => { const a = temizle(t.toUpperCase()); return kutu(a, B / 2, y, sigdir(a, boy, 1000), renk, yazi, -1).svg; };
  const zem = '<rect width="1080" height="1080" fill="' + ZEMIN + '"/>';
  const spr = async (i: number, w: number, h: number): Promise<Parca> => { const c = m.cizim[i % m.cizim.length], b = kutula(c, w, h); return parca(sharp((await kucult(c, 900)).png).resize(Math.round(b.w), Math.round(b.h), { fit: 'fill' })); };
  const [k0, k1, k2] = await Promise.all([spr(0, 430, 380), spr(1, 330, 340), spr(2, 215, 205)]);
  const [i1, i2] = [veri(p.index), veri(p[v[0].k])];
  const giris = await ham(svgCiz(zem + yz(m.tema.ad, 46, 92, g) + yz(md.ad, 134, 128, r) + minik(i1, 40, 330, 600) + minik(i2, 440, 440, 600), B, B));
  const son = await ham(svgCiz(zem + yz(sayfaSay(md) + ' linked pages', 52, 96, r) + yz('iPad + Android tablets', 152, 66, YESIL, SIYAH) + minik(i1, 150, 300, 780), B, B));
  const sah = await Promise.all([{ k: 'index', ad: 'Tap a section' }, ...v.slice(0, 4)].map(async (x, i) => ({
    c: await ham(svgCiz(zem + yz(x.ad, 52, 92, i % 2 ? r : g) + '<rect x="50" y="210" width="980" height="745" rx="40" fill="#1d1b1a"/>', B, B)),
    e: await sharp(p[x.k]).resize(SG, SY, { fit: 'fill' }).flatten().removeAlpha().raw().toBuffer(),
  })));
  const BIT = GIR + sah.length * SAH, SURE = Math.min(14.8, BIT + 2.4);
  const ekran = (t: number): Ham => {
    const i = Math.max(0, Math.min(sah.length - 1, Math.floor((t - GIR) / SAH))), s = sah[i], on = sah[Math.max(0, i - 1)], h = Buffer.from(s.c);
    const q = i ? yum((t - GIR - i * SAH) / 0.35) : 1, kes = Math.round((1 - q) * SG), es = Math.round(q * 0.3 * SG);
    for (let y = 0; y < SY; y++) {
      const hed = ((Y0 + y) * B + X0) * 3, k = y * SG * 3;
      if (kes > 0) on.e.copy(h, hed, k + es * 3, k + Math.min(SG, es + kes) * 3);
      if (kes < SG) s.e.copy(h, hed + kes * 3, k, k + (SG - kes) * 3);
    }
    koy(h, k2, 16, 1068 - k2.h + Math.sin(t * 3) * 3);
    return h;
  };
  const gir = (t: number): Ham => { const h = Buffer.from(giris); koy(h, k1, 60, 1070 - k1.h + (1 - yum((t - 0.1) / 0.6)) * 380 + Math.sin(t * 3) * 3); return h; };
  const bitis = (t: number): Ham => { const h = Buffer.from(son); koy(h, k0, 325, 1072 - k0.h + (1 - yum((t - BIT - 0.1) / 0.6)) * 400); return h; };
  return kodla((t) => (t < GIR - 0.2 ? gir(t) : t < GIR ? karistir(gir(t), ekran(GIR), (t - GIR + 0.2) / 0.2) : t < BIT ? ekran(t) : t < BIT + 0.25 ? karistir(ekran(t), bitis(t), (t - BIT) / 0.25) : bitis(t)), SURE);
}
