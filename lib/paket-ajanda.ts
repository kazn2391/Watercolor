import { type Tuval, type Tema, type Font, yaziGen, ZEMIN, MUREKKEP, CIZGI, SOLUK } from './paket-tuval';

// Baglantili ajanda. yil verilirse tarihli, null ise her yil kullanilan surum.
export const AW = 1080;
export const AH = 810;
const AY = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const GUN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const GRI = '#8A7763';

const t0 = (y: number, m: number, d: number) => Date.UTC(y, m, d) / 86400000;
const gunu = (g: number) => (((g + 4) % 7) + 7) % 7; // 0 = Pazar
const ayir = (g: number) => { const d = new Date(g * 86400000); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() }; };

/** Eylulden itibaren gelecek yilin ajandasi satilir. */
export function ajandaYili(simdi: Date = new Date()): number {
  return simdi.getUTCFullYear() + (simdi.getUTCMonth() >= 7 ? 1 : 0);
}

/** adet: cizim sayisi (0. cizim kapaktadir), ilkGun: 0 Pazar, 1 Pazartesi */
export function ajandaCiz(c: Tuval, tema: Tema, adet: number, yil: number | null, ilkGun: 0 | 1): void {
  const RK = [tema.r, tema.g];
  const mc = (m: number) => RK[m % 2];
  const G = tema.g;
  const art = (i: number) => ((i % adet) + adet) % adet;
  const gunler = Array.from({ length: 7 }, (_, i) => GUN[(i + ilkGun) % 7]);
  const uz = (m: number) => (yil ? new Date(Date.UTC(yil, m + 1, 0)).getUTCDate() : [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m]);
  const yaz = (s: string, x: number, y: number, f: Font = 'K', b = 14, r = MUREKKEP, h: 'sol' | 'orta' | 'sag' = 'sol', d = 0) => c.yazi(s, x, y, f, b, r, h, d);
  const kart = (x: number, y: number, w: number, h: number) => c.kutu(x, y, w, h, '#FFFFFF', CIZGI, 10);

  function sayfa(k: string, m: number | null = null, menu = true) {
    c.sayfa(k);
    if (!menu) return;
    for (let i = 0; i < 12; i++) {
      const y = AH - 64 - (i + 1) * 58, on = m === i;
      c.kutu(AW - (on ? 58 : 48), y, 80, 54, on ? mc(i) : SOLUK, null, 10);
      yaz(AY[i].slice(0, 3).toUpperCase(), AW - (on ? 24 : 19) - 4, y + 27, 'B', 12, on ? '#FFFFFF' : MUREKKEP, 'orta', -90);
      c.baglanti('m' + i, AW - 58, y, 58, 54);
    }
    let x = AW - 76;
    for (const [t, h] of [['Notes', 'n0'], ['Reading', 'r0'], ['Habits', 'h' + (m || 0)], ['Year', 'yil']]) {
      const w = yaziGen(t, 'B', 12) + 24;
      x -= w;
      c.kutu(x, AH - 46, w, 26, SOLUK, null, 13);
      yaz(t, x + w / 2, AH - 37, 'B', 12, MUREKKEP, 'orta');
      c.baglanti(h, x, AH - 46, w, 26);
      x -= 8;
    }
  }
  const bas = (t: string, alt = '', r = tema.r) => { yaz(t, 44, AH - 74, 'T', 40, r); if (alt) yaz(alt, 46, AH - 98, 'K', 15); };
  // Gecis yazilari basligin bittigi yerden sonra baslar
  function gecis(x0: number, l: [string, string | null][]) {
    let x = x0;
    for (const [t, h] of l) {
      const w = yaziGen(t, 'B', 13);
      if (h) { yaz(t, x, AH - 72, 'B', 13, G); c.baglanti(h, x - 8, AH - 82, w + 16, 30); }
      x += w + 24;
    }
  }

  // ---- kapak
  sayfa('kapak', null, false);
  c.kutu(40, 40, AW - 80, AH - 80, ZEMIN, tema.r, 26, 3);
  yaz(yil ? String(yil) : 'Any Year', AW / 2, yil ? 600 : 612, 'T', yil ? 150 : 120, tema.r, 'orta');
  const altBas = tema.ad.toLowerCase() + ' planner';
  yaz(altBas, AW / 2, 556, 'T', Math.min(34, (34 * 860) / yaziGen(altBas, 'T', 34)), G, 'orta');
  c.resim(0, AW / 2 - 290, 72, 580, 446);
  c.baglanti('yil', 0, 0, AW, AH);

  // ---- yil
  sayfa('yil');
  bas(yil ? String(yil) : 'My year', yil ? 'Tap a month or a date' : 'Tap a month to open it');
  for (let m = 0; m < 12; m++) {
    if (yil) {
      const x = 44 + (m % 4) * 238, y = 470 - Math.floor(m / 4) * 205;
      yaz(AY[m], x, y + 182, 'T', 17, mc(m));
      c.baglanti('m' + m, x, y + 176, 150, 24);
      gunler.forEach((g, j) => yaz(g[0], x + 12 + j * 30, y + 160, 'B', 10, GRI, 'orta'));
      const kay = (gunu(t0(yil, m, 1)) - ilkGun + 7) % 7;
      for (let d = 1; d <= uz(m); d++) {
        const xx = x + 12 + ((kay + d - 1) % 7) * 30, yy = y + 140 - Math.floor((kay + d - 1) / 7) * 22;
        yaz(String(d), xx, yy, 'K', 12.5, MUREKKEP, 'orta');
        c.baglanti('d' + m + '_' + d, xx - 14, yy - 7, 28, 21);
      }
    } else {
      const x = 44 + (m % 4) * 240, y = 476 - Math.floor(m / 4) * 212;
      kart(x, y, 228, 200);
      yaz(AY[m], x + 16, y + 168, 'T', 19, mc(m));
      for (let q = 0; q < 5; q++) c.hat(x + 16, y + 136 - q * 28, x + 212);
      c.baglanti('m' + m, x, y + 156, 228, 44);
    }
  }

  // Tarihli surumde haftalar yil boyu surer
  const ilk = yil ? t0(yil, 0, 1) - ((gunu(t0(yil, 0, 1)) - ilkGun + 7) % 7) : 0;
  const haftaSay = yil ? Math.floor((t0(yil, 11, 31) - ilk) / 7) + 1 : 0;

  // ---- aylar
  for (let m = 0; m < 12; m++) {
    sayfa('m' + m, m);
    bas(AY[m], yil ? String(yil) : 'Write in your dates', mc(m));
    const X0 = 74, CW = 97, ust = AH - 140;
    const kay = yil ? (gunu(t0(yil, m, 1)) - ilkGun + 7) % 7 : 0;
    const sat = yil ? Math.ceil((kay + uz(m)) / 7) : 6;
    const RH = (ust - 40) / sat;
    gunler.forEach((g, j) => yaz(g.slice(0, 3).toUpperCase(), X0 + j * CW + CW / 2, ust + 8, 'B', 12, G, 'orta'));
    for (let r = 0; r < sat; r++) {
      const y = ust - (r + 1) * RH;
      const h = yil ? Math.floor((t0(yil, m, 1) - kay + r * 7 - ilk) / 7) : r;
      c.kutu(42, y + 3, 26, RH - 6, SOLUK, null, 8);
      yaz('WEEK ' + (h + 1), 59, y + RH / 2, 'B', 10, MUREKKEP, 'orta', 90);
      c.baglanti(yil ? 'w' + h : 'w' + m + '_' + r, 42, y, 26, RH);
      for (let j = 0; j < 7; j++) {
        const d = r * 7 + j - kay + 1;
        if (yil && (d < 1 || d > uz(m))) continue;
        kart(X0 + j * CW + 2, y + 3, CW - 4, RH - 6);
        if (yil) {
          yaz(String(d), X0 + j * CW + 13, y + RH - 23, 'T', 16, mc(m));
          c.baglanti('d' + m + '_' + d, X0 + j * CW, y, CW, RH);
        } else c.daire(X0 + j * CW + 18, y + RH - 19, 10, SOLUK, null);
      }
    }
    kart(764, 300, 240, AH - 440);
    yaz(yil ? 'This month' : 'Open a day', 782, AH - 172, 'T', 19, mc(m));
    if (yil) for (let k = 0; k < 10; k++) c.hat(782, AH - 206 - k * 28, 988);
    else for (let k = 0; k < uz(m); k++) {
      const x = 798 + (k % 6) * 34, y = AH - 212 - Math.floor(k / 6) * 44;
      c.kutu(x - 15, y - 12, 30, 34, SOLUK, null, 8);
      yaz(String(k + 1), x, y, 'B', 13, MUREKKEP, 'orta');
      c.baglanti('d' + m + '_' + (k + 1), x - 17, y - 14, 34, 40);
    }
    c.resim(art(m + 1), 766, 42, 236, 236);
  }

  // ---- haftalar
  function hafta(k: string, m: number, baslik: string, alt: string, once: string | null, sonra: string | null, g7: ({ d: number; h: string | null } | null)[], resim: number) {
    sayfa(k, m);
    bas(baslik, alt, mc(m));
    gecis(Math.max(300, 44 + yaziGen(baslik, 'T', 40) + 36), [['< previous', once], ['next >', sonra]]);
    const w = 238, h = 300;
    for (let i = 0; i < 7; i++) {
      const x = 44 + (i % 4) * (w + 4), y = AH - 122 - h - Math.floor(i / 4) * (h + 14);
      kart(x, y, w - 4, h);
      yaz(gunler[i], x + 16, y + h - 30, 'T', 18, mc(m));
      const g = g7[i];
      if (g) yaz(String(g.d), x + w - 20, y + h - 31, 'T', 20, MUREKKEP, 'sag');
      else c.daire(x + w - 30, y + h - 24, 13, SOLUK, null);
      for (let q = 0; q < 8; q++) c.hat(x + 16, y + h - 66 - q * 29, x + w - 20);
      if (g && g.h) c.baglanti(g.h, x, y + h - 42, w - 4, 42);
    }
    c.resim(art(resim), 774, 104, 226, 240);
  }
  if (yil) {
    for (let i = 0; i < haftaSay; i++) {
      const g = Array.from({ length: 7 }, (_, k) => ayir(ilk + i * 7 + k));
      const icinde = g.filter((x) => x.y === yil);
      const m = icinde[Math.floor(icinde.length / 2)].m;
      hafta('w' + i, m, 'Week ' + (i + 1), AY[g[0].m] + ' ' + g[0].d + ' to ' + AY[g[6].m] + ' ' + g[6].d,
        i ? 'w' + (i - 1) : null, i < haftaSay - 1 ? 'w' + (i + 1) : null,
        g.map((x) => ({ d: x.d, h: x.y === yil ? 'd' + x.m + '_' + x.d : null })), i * 3 + 1);
    }
  } else {
    for (let m = 0; m < 12; m++) for (let i = 0; i < 6; i++) {
      hafta('w' + m + '_' + i, m, AY[m] + ', week ' + (i + 1), 'Write in your dates', i ? 'w' + m + '_' + (i - 1) : null, i < 5 ? 'w' + m + '_' + (i + 1) : null, Array(7).fill(null), i * 3 + m + 1);
    }
  }

  // ---- gunler
  const hepsi: [number, number][] = [];
  for (let m = 0; m < 12; m++) for (let d = 1; d <= uz(m); d++) hepsi.push([m, d]);
  hepsi.forEach(([m, d], ix) => {
    const k = (x: number) => (hepsi[x] ? 'd' + hepsi[x][0] + '_' + hepsi[x][1] : null);
    const r = mc(m);
    sayfa('d' + m + '_' + d, m);
    const b = AY[m] + ' ' + d;
    bas(b, yil ? GUN[gunu(t0(yil, m, d))] : '', r);
    if (!yil) gunler.forEach((g, j) => { c.daire(56 + j * 30, AH - 94, 11, null, CIZGI, 1.2); yaz(g[0], 56 + j * 30, AH - 98, 'B', 11, MUREKKEP, 'orta'); });
    gecis(Math.max(330, 44 + yaziGen(b, 'T', 40) + 36), [
      ['< previous', k(ix - 1)], ['next >', k(ix + 1)],
      yil ? ['week', 'w' + Math.floor((t0(yil, m, d) - ilk) / 7)] : ['month', 'm' + m],
    ]);
    kart(44, 40, 330, 644);
    yaz('Schedule', 62, 656, 'T', 20, r);
    for (let q = 0; q < 16; q++) {
      const y = 624 - q * 37, h = 6 + q;
      yaz((((h - 1) % 12) + 1) + (h < 12 ? ' am' : ' pm'), 62, y + 4, 'B', 12, GRI);
      c.hat(112, y, 358);
    }
    kart(388, 330, 300, 360);
    yaz('To do', 406, 656, 'T', 20, r);
    for (let q = 0; q < 9; q++) { const y = 618 - q * 33; c.kutu(406, y, 16, 16, null, G, 4, 1.4); c.hat(432, y, 670); }
    kart(702, 330, 302, 360);
    yaz('Top three', 720, 656, 'T', 20, r);
    for (let q = 0; q < 3; q++) { yaz(String(q + 1), 720, 612 - q * 42, 'T', 20, G); c.hat(746, 608 - q * 42, 986); }
    yaz('Grateful for', 720, 482, 'T', 20, r);
    for (let q = 0; q < 3; q++) c.hat(720, 444 - q * 36, 986);
    kart(388, 40, 360, 276);
    yaz('Notes', 406, 282, 'T', 20, r);
    for (let q = 0; q < 7; q++) c.hat(406, 248 - q * 31, 732);
    c.resim(art(ix), 762, 46, 240, 262);
  });

  // ---- aliskanlik, okuma, not
  for (let m = 0; m < 12; m++) {
    sayfa('h' + m, m);
    bas(AY[m] + ' habits', 'Fill a circle for every day you keep it', mc(m));
    kart(44, 270, 960, 430);
    for (let q = 0; q < uz(m); q++) yaz(String(q + 1), 232 + q * 24.6, 672, 'B', 10.5, GRI, 'orta');
    for (let r = 0; r < 10; r++) {
      c.hat(60, 634 - r * 38, 214);
      for (let q = 0; q < uz(m); q++) c.daire(232 + q * 24.6, 640 - r * 38, 9, null, mc(r));
    }
    c.resim(art(m), 60, 40, 330, 215);
    c.resim(art(m + 2), 420, 40, 330, 215);
    yaz('One small thing a day.', 785, 140, 'T', 19, G);
  }
  for (let k = 0; k < 2; k++) {
    sayfa('r' + k);
    bas('Reading log', 'Page ' + (k + 1) + ' of 2');
    gecis(330, [[k ? '< previous' : 'next >', 'r' + (1 - k)]]);
    kart(44, 60, 730, 632);
    for (const [t, x] of [['Title', 62], ['Author', 350], ['Finished', 520], ['My rating', 640]] as [string, number][]) yaz(t, x, 662, 'T', 17, tema.r);
    for (let q = 0; q < 16; q++) { const y = 622 - q * 36; c.hat(62, y, 756); for (let z = 0; z < 5; z++) c.daire(648 + z * 22, y + 13, 7, null, tema.r); }
    c.resim(art(k + 1), 788, 60, 226, 260);
  }
  for (let k = 0; k < 6; k++) {
    sayfa('n' + k);
    bas('Notes', 'Page ' + (k + 1) + ' of 6');
    kart(44, 40, 960, 650);
    if (k % 2) for (let q = 0; q < 19; q++) c.hat(66, 650 - q * 32, 982);
    else for (let a = 0; a < 38; a++) for (let e = 0; e < 25; e++) c.daire(66 + a * 24.7, 664 - e * 25, 1.2, '#D9C8AE', null);
    gecis(300, [['< previous', k ? 'n' + (k - 1) : null], ['next >', k < 5 ? 'n' + (k + 1) : null]]);
  }
}
