import { type Font, type Tema, type Tuval, CIZGI, MUREKKEP, SOLUK, ZEMIN, yaziGen } from './paket-tuval';
import { AH, AW } from './paket-ajanda';

// =====================================================================
// AJANDA MODELLERI (butce, okuma gunlugu, yemek...). Hepsi tarihsiz: yil degisince eskimez.
// Bir model = bolumler; bir bolum = bloklardan kurulu sayfa duzeni. Boylece arastirmanin
// buldugu yeni bir cesit de ayni parcalarla, kod yazmadan yapilir (modelTemizle denetler).
// =====================================================================

export type Blok =
  | { tur: 'tablo'; baslik: string; sutun: string[]; en?: number }
  | { tur: 'liste' | 'kontrol' | 'not'; baslik: string; en?: number }
  | { tur: 'alan'; baslik: string; satir: string[]; en?: number } // sonu * olan satir: 5 daire puan
  | { tur: 'hafta'; baslik: string; satir: string[]; en?: number } // 7 gun x satirlar
  | { tur: 'takip'; baslik: string; satir: string[]; en?: number } // 31 gun x satirlar
  | { tur: 'takvim'; baslik: string; en?: number }
  | { tur: 'kareler'; baslik: string; adet: number; en?: number }
  | { tur: 'cizim'; en?: number };
export interface Bolum { ad: string; sekme: string; tekrar: number | 'ay'; birim: string; satirlar: { boy: number; bloklar: Blok[] }[] }
export interface Model { kod: string; ad: string; tr: string; etiketler: string[]; bolumler: Bolum[] }

const AY = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const GUN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const GRI = '#8A7763';
const cz: Blok = { tur: 'cizim', en: 1 };

// ---------------------------------------------------------------- hazir modeller
export const HAZIR: Model[] = [
  {
    kod: 'budget', ad: 'Budget Planner', tr: 'Bütçe ajandası',
    etiketler: ['budget planner', 'digital budget', 'expense tracker', 'savings tracker', 'finance planner', 'goodnotes budget', 'ipad budget planner', 'bill tracker', 'money planner', 'monthly budget', 'undated budget', 'debt tracker', 'cute budget planner'],
    bolumler: [
      { ad: 'Yearly overview', sekme: 'Year', tekrar: 1, birim: '', satirlar: [{ boy: 3, bloklar: [{ tur: 'tablo', baslik: 'My year', sutun: ['Month', 'Income', 'Expenses', 'Saved'], en: 3 }, cz] }] },
      { ad: 'Monthly budget', sekme: 'Budget', tekrar: 'ay', birim: '', satirlar: [{ boy: 2, bloklar: [{ tur: 'tablo', baslik: 'Income', sutun: ['Source', 'Expected', 'Actual'], en: 2 }, { tur: 'alan', baslik: 'At a glance', satir: ['Total income', 'Total expenses', 'Left over'], en: 1 }] }, { boy: 3, bloklar: [{ tur: 'tablo', baslik: 'Spending plan', sutun: ['Category', 'Budget', 'Actual', 'Difference'], en: 3 }, cz] }] },
      { ad: 'Bills', sekme: 'Bills', tekrar: 'ay', birim: '', satirlar: [{ boy: 1, bloklar: [{ tur: 'tablo', baslik: 'Bills this month', sutun: ['Bill', 'Due date', 'Amount', 'Paid'], en: 3 }, cz] }] },
      { ad: 'Expense log', sekme: 'Expenses', tekrar: 'ay', birim: '', satirlar: [{ boy: 1, bloklar: [{ tur: 'tablo', baslik: 'Every little thing', sutun: ['Date', 'What', 'Category', 'Amount'], en: 4 }, cz] }] },
      { ad: 'Savings goals', sekme: 'Savings', tekrar: 12, birim: 'Goal', satirlar: [{ boy: 1, bloklar: [{ tur: 'alan', baslik: 'My goal', satir: ['Saving for', 'Target amount', 'Start date', 'Target date'], en: 2 }, cz] }, { boy: 2, bloklar: [{ tur: 'kareler', baslik: 'Color one for each step', adet: 50, en: 2 }, { tur: 'not', baslik: 'Notes', en: 1 }] }] },
      { ad: 'Debt tracker', sekme: 'Debt', tekrar: 6, birim: 'Debt', satirlar: [{ boy: 1, bloklar: [{ tur: 'tablo', baslik: 'Payments', sutun: ['Date', 'Payment', 'Balance left'], en: 2 }, { tur: 'alan', baslik: 'Details', satir: ['Name', 'Starting balance', 'Interest rate', 'Minimum payment'], en: 1 }] }] },
      { ad: 'Notes', sekme: 'Notes', tekrar: 6, birim: 'Page', satirlar: [{ boy: 1, bloklar: [{ tur: 'not', baslik: 'Notes', en: 3 }, cz] }] },
    ],
  },
  {
    kod: 'reading', ad: 'Reading Journal', tr: 'Okuma günlüğü',
    etiketler: ['reading journal', 'digital book journal', 'book tracker', 'reading log', 'book review journal', 'goodnotes reading', 'ipad book journal', 'digital reading log', 'reading planner', 'bookish gift', 'book lover gift', 'cute reading journal', 'to be read list'],
    bolumler: [
      { ad: 'Reading goals', sekme: 'Goals', tekrar: 1, birim: '', satirlar: [{ boy: 1, bloklar: [{ tur: 'kareler', baslik: 'Color one for each book', adet: 100, en: 2 }, { tur: 'alan', baslik: 'This year', satir: ['Books I want to read', 'New genres to try', 'Favorite reading spot'], en: 1 }] }, { boy: 1, bloklar: [{ tur: 'not', baslik: 'Why I read', en: 2 }, cz] }] },
      { ad: 'To be read', sekme: 'To read', tekrar: 4, birim: 'List', satirlar: [{ boy: 1, bloklar: [{ tur: 'tablo', baslik: 'To be read', sutun: ['Title', 'Author', 'Genre', 'Got it'], en: 3 }, cz] }] },
      { ad: 'Reading tracker', sekme: 'Tracker', tekrar: 'ay', birim: '', satirlar: [{ boy: 3, bloklar: [{ tur: 'takip', baslik: 'Days I read', satir: ['Read today', '10 pages', '30 pages', 'Before bed'], en: 1 }] }, { boy: 4, bloklar: [{ tur: 'tablo', baslik: 'Finished this month', sutun: ['Title', 'Author', 'Date'], en: 2 }, cz] }] },
      { ad: 'Book reviews', sekme: 'Reviews', tekrar: 60, birim: 'Book', satirlar: [{ boy: 5, bloklar: [{ tur: 'alan', baslik: 'The book', satir: ['Title', 'Author', 'Genre', 'Started', 'Finished', 'Rating*'], en: 1 }, { tur: 'not', baslik: 'What I thought', en: 1 }] }, { boy: 4, bloklar: [{ tur: 'liste', baslik: 'Characters', en: 1 }, { tur: 'liste', baslik: 'Lines I loved', en: 1 }, cz] }] },
      { ad: 'Series tracker', sekme: 'Series', tekrar: 6, birim: 'Series', satirlar: [{ boy: 1, bloklar: [{ tur: 'tablo', baslik: 'Books in order', sutun: ['Number', 'Title', 'Read'], en: 3 }, cz] }] },
      { ad: 'Notes', sekme: 'Notes', tekrar: 6, birim: 'Page', satirlar: [{ boy: 1, bloklar: [{ tur: 'not', baslik: 'Notes', en: 3 }, cz] }] },
    ],
  },
  {
    kod: 'meal', ad: 'Meal Planner', tr: 'Yemek ajandası',
    etiketler: ['meal planner', 'digital meal planner', 'grocery list', 'recipe book digital', 'weekly meal plan', 'goodnotes meal plan', 'ipad meal planner', 'menu planner', 'recipe journal', 'kitchen planner', 'family meal planner', 'undated meal planner', 'cute meal planner'],
    bolumler: [
      { ad: 'Family favorites', sekme: 'Favorites', tekrar: 2, birim: 'List', satirlar: [{ boy: 1, bloklar: [{ tur: 'liste', baslik: 'Breakfasts', en: 1 }, { tur: 'liste', baslik: 'Lunches', en: 1 }, { tur: 'liste', baslik: 'Dinners', en: 1 }] }, { boy: 1, bloklar: [{ tur: 'liste', baslik: 'Snacks', en: 1 }, { tur: 'liste', baslik: 'Sweet things', en: 1 }, cz] }] },
      { ad: 'Weekly menu', sekme: 'Menu', tekrar: 52, birim: 'Week', satirlar: [{ boy: 2, bloklar: [{ tur: 'hafta', baslik: 'This week', satir: ['Breakfast', 'Lunch', 'Dinner', 'Snack'], en: 1 }] }, { boy: 1, bloklar: [{ tur: 'kontrol', baslik: 'To buy', en: 1 }, { tur: 'liste', baslik: 'Prepare ahead', en: 1 }, cz] }] },
      { ad: 'Shopping lists', sekme: 'Shopping', tekrar: 24, birim: 'List', satirlar: [{ boy: 1, bloklar: [{ tur: 'kontrol', baslik: 'Fruit and vegetables', en: 1 }, { tur: 'kontrol', baslik: 'Fridge', en: 1 }, { tur: 'kontrol', baslik: 'Bakery', en: 1 }] }, { boy: 1, bloklar: [{ tur: 'kontrol', baslik: 'Pantry', en: 1 }, { tur: 'kontrol', baslik: 'Home', en: 1 }, cz] }] },
      { ad: 'My recipes', sekme: 'Recipes', tekrar: 40, birim: 'Recipe', satirlar: [{ boy: 1, bloklar: [{ tur: 'alan', baslik: 'The dish', satir: ['Name', 'Serves', 'Time', 'We loved it*'], en: 2 }, cz] }, { boy: 2, bloklar: [{ tur: 'kontrol', baslik: 'Ingredients', en: 1 }, { tur: 'liste', baslik: 'Steps', en: 2 }] }] },
      { ad: 'Pantry', sekme: 'Pantry', tekrar: 4, birim: 'List', satirlar: [{ boy: 1, bloklar: [{ tur: 'tablo', baslik: 'What we have', sutun: ['Item', 'How much', 'Use by'], en: 3 }, cz] }] },
      { ad: 'Notes', sekme: 'Notes', tekrar: 4, birim: 'Page', satirlar: [{ boy: 1, bloklar: [{ tur: 'not', baslik: 'Notes', en: 3 }, cz] }] },
    ],
  },
  {
    kod: 'student', ad: 'Student Planner', tr: 'Öğrenci ajandası',
    etiketler: ['student planner', 'digital student', 'study planner', 'college planner', 'goodnotes student', 'assignment tracker', 'ipad study planner', 'exam planner', 'school planner', 'class schedule', 'undated student', 'back to school', 'cute study planner'],
    bolumler: [
      { ad: 'Class schedule', sekme: 'Classes', tekrar: 2, birim: 'Term', satirlar: [{ boy: 1, bloklar: [{ tur: 'hafta', baslik: 'My classes', satir: ['8 am', '9 am', '10 am', '11 am', '12 pm', '1 pm', '2 pm', '3 pm', '4 pm'], en: 1 }] }] },
      { ad: 'Monthly calendar', sekme: 'Months', tekrar: 'ay', birim: '', satirlar: [{ boy: 1, bloklar: [{ tur: 'takvim', baslik: 'This month', en: 4 }, { tur: 'liste', baslik: 'Do not forget', en: 1 }] }] },
      { ad: 'Weekly study plan', sekme: 'Weeks', tekrar: 40, birim: 'Week', satirlar: [{ boy: 3, bloklar: [{ tur: 'hafta', baslik: 'Study plan', satir: ['Morning', 'Afternoon', 'Evening'], en: 1 }] }, { boy: 2, bloklar: [{ tur: 'kontrol', baslik: 'Due this week', en: 1 }, { tur: 'liste', baslik: 'To review', en: 1 }, cz] }] },
      { ad: 'Assignments', sekme: 'Tasks', tekrar: 10, birim: 'List', satirlar: [{ boy: 1, bloklar: [{ tur: 'tablo', baslik: 'Assignments', sutun: ['Class', 'Task', 'Due date', 'Grade', 'Done'], en: 4 }, cz] }] },
      { ad: 'Exam prep', sekme: 'Exams', tekrar: 16, birim: 'Exam', satirlar: [{ boy: 1, bloklar: [{ tur: 'alan', baslik: 'The exam', satir: ['Class', 'Date', 'Place', 'How ready am I*'], en: 1 }, { tur: 'kontrol', baslik: 'Topics to study', en: 1 }, cz] }, { boy: 1, bloklar: [{ tur: 'liste', baslik: 'Hard parts', en: 1 }, { tur: 'not', baslik: 'Notes', en: 2 }] }] },
      { ad: 'Class notes', sekme: 'Notes', tekrar: 30, birim: 'Note', satirlar: [{ boy: 4, bloklar: [{ tur: 'liste', baslik: 'Key words', en: 1 }, { tur: 'not', baslik: 'Notes', en: 3 }] }, { boy: 1, bloklar: [{ tur: 'liste', baslik: 'In short', en: 4 }, cz] }] },
    ],
  },
  {
    kod: 'focus', ad: 'Focus Planner', tr: 'Odak ajandası (sade, dağılmadan)',
    etiketler: ['focus planner', 'brain dump planner', 'productivity planner', 'simple daily planner', 'priority planner', 'goodnotes planner', 'ipad daily planner', 'to do list digital', 'undated planner', 'routine planner', 'task planner', 'cute daily planner', 'daily focus planner'],
    bolumler: [
      { ad: 'Brain dump', sekme: 'Dump', tekrar: 20, birim: 'Page', satirlar: [{ boy: 3, bloklar: [{ tur: 'not', baslik: 'Everything on my mind', en: 2 }, cz] }, { boy: 2, bloklar: [{ tur: 'kontrol', baslik: 'Do now', en: 1 }, { tur: 'kontrol', baslik: 'Do later', en: 1 }, { tur: 'kontrol', baslik: 'Let it go', en: 1 }] }] },
      { ad: 'Daily focus', sekme: 'Days', tekrar: 92, birim: 'Day', satirlar: [{ boy: 2, bloklar: [{ tur: 'alan', baslik: 'Only three things', satir: ['First', 'Second', 'Third'], en: 2 }, { tur: 'alan', baslik: 'Check in', satir: ['Energy*', 'Mood*', 'Water*'], en: 1 }] }, { boy: 3, bloklar: [{ tur: 'kontrol', baslik: 'Small and quick', en: 1 }, { tur: 'liste', baslik: 'If I get stuck', en: 1 }, cz] }] },
      { ad: 'Weekly reset', sekme: 'Weeks', tekrar: 26, birim: 'Week', satirlar: [{ boy: 1, bloklar: [{ tur: 'hafta', baslik: 'One thing a day', satir: ['Main thing', 'Appointment'], en: 1 }] }, { boy: 1, bloklar: [{ tur: 'liste', baslik: 'What went well', en: 1 }, { tur: 'liste', baslik: 'What was hard', en: 1 }, cz] }] },
      { ad: 'Routines', sekme: 'Routines', tekrar: 4, birim: 'Routine', satirlar: [{ boy: 1, bloklar: [{ tur: 'kontrol', baslik: 'Morning', en: 1 }, { tur: 'kontrol', baslik: 'After work', en: 1 }, { tur: 'kontrol', baslik: 'Evening', en: 1 }] }, { boy: 1, bloklar: [{ tur: 'liste', baslik: 'What helps me start', en: 2 }, cz] }] },
      { ad: 'Habit tracker', sekme: 'Habits', tekrar: 'ay', birim: '', satirlar: [{ boy: 3, bloklar: [{ tur: 'takip', baslik: 'Color a circle', satir: ['', '', '', '', '', ''], en: 1 }] }, { boy: 2, bloklar: [{ tur: 'liste', baslik: 'My reward', en: 2 }, cz] }] },
      { ad: 'Notes', sekme: 'Notes', tekrar: 6, birim: 'Page', satirlar: [{ boy: 1, bloklar: [{ tur: 'not', baslik: 'Notes', en: 3 }, cz] }] },
    ],
  },
  {
    kod: 'selfcare', ad: 'Self Care Journal', tr: 'Kendine bakım günlüğü',
    etiketler: ['self care journal', 'self care planner', 'gratitude journal', 'digital journal', 'mood tracker', 'goodnotes journal', 'ipad journal', 'wellness journal', 'daily reflection', 'habit tracker', 'undated journal', 'cute digital journal', 'gift for her'],
    bolumler: [
      { ad: 'About me', sekme: 'Me', tekrar: 1, birim: '', satirlar: [{ boy: 1, bloklar: [{ tur: 'liste', baslik: 'Things that make me smile', en: 1 }, { tur: 'liste', baslik: 'People I love', en: 1 }, cz] }, { boy: 1, bloklar: [{ tur: 'kontrol', baslik: 'My cozy list', en: 1 }, { tur: 'not', baslik: 'A note to myself', en: 2 }] }] },
      { ad: 'Mood tracker', sekme: 'Mood', tekrar: 'ay', birim: '', satirlar: [{ boy: 3, bloklar: [{ tur: 'takip', baslik: 'Color how the day felt', satir: ['Happy', 'Calm', 'Okay', 'Tired', 'Sad'], en: 1 }] }, { boy: 2, bloklar: [{ tur: 'not', baslik: 'About this month', en: 2 }, cz] }] },
      { ad: 'Daily pages', sekme: 'Days', tekrar: 92, birim: 'Day', satirlar: [{ boy: 1, bloklar: [{ tur: 'alan', baslik: 'Grateful for', satir: ['One', 'Two', 'Three'], en: 2 }, cz] }, { boy: 1, bloklar: [{ tur: 'not', baslik: 'How today was', en: 2 }, { tur: 'kontrol', baslik: 'Kind to myself', en: 1 }] }] },
      { ad: 'Weekly check in', sekme: 'Weeks', tekrar: 26, birim: 'Week', satirlar: [{ boy: 1, bloklar: [{ tur: 'alan', baslik: 'This week', satir: ['Rest*', 'Fun*', 'Fresh air*', 'Friends*'], en: 1 }, { tur: 'liste', baslik: 'Best moment', en: 1 }, cz] }, { boy: 1, bloklar: [{ tur: 'liste', baslik: 'Let go of', en: 1 }, { tur: 'liste', baslik: 'Look forward to', en: 1 }] }] },
      { ad: 'Little wishes', sekme: 'Wishes', tekrar: 4, birim: 'List', satirlar: [{ boy: 1, bloklar: [{ tur: 'kontrol', baslik: 'To see', en: 1 }, { tur: 'kontrol', baslik: 'To learn', en: 1 }, { tur: 'kontrol', baslik: 'To make', en: 1 }] }, { boy: 1, bloklar: [{ tur: 'not', baslik: 'Dream page', en: 2 }, cz] }] },
      { ad: 'Free pages', sekme: 'Free', tekrar: 12, birim: 'Page', satirlar: [{ boy: 1, bloklar: [{ tur: 'not', baslik: 'Dear diary', en: 3 }, cz] }] },
    ],
  },
];

// ---------------------------------------------------------------- denetim
const metin = (x: any, n: number) => String(x || '').normalize('NFD').replace(/[^A-Za-z0-9 ,.'?!-]/g, '').replace(/\s+/g, ' ').trim().slice(0, n).trim();
const say = (x: any, a: number, b: number, y: number) => { const n = Math.round(Number(x)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : y; };
/** Arastirmanin onerdigi modeli guvenli hale getirir. Eksik ya da anlamsizsa null. */
export function modelTemizle(g: any): Model | null {
  if (!g || typeof g !== 'object') return null;
  const ad = metin(g.ad, 24);
  const kod = 'x' + ad.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14);
  if (ad.length < 5 || !Array.isArray(g.bolumler)) return null;
  const bolumler: Bolum[] = [];
  for (const b of g.bolumler.slice(0, 7)) {
    const bAd = metin(b?.ad, 24), sekme = metin(b?.sekme || bAd.split(' ')[0], 9);
    if (!bAd || !sekme || !Array.isArray(b.satirlar)) continue;
    const satirlar: Bolum['satirlar'] = [];
    let resim = false;
    for (const s of b.satirlar.slice(0, 3)) {
      const bl: Blok[] = [];
      for (const k of (Array.isArray(s?.bloklar) ? s.bloklar : []).slice(0, 3)) {
        const en = say(k?.en, 1, 4, 1), baslik = metin(k?.baslik, 26);
        const satir = (Array.isArray(k?.satir) ? k.satir : []).map((x: any) => metin(String(x).replace(/\*$/, ''), 20) + (/\*$/.test(String(x)) ? '*' : '')).slice(0, 9);
        const sutun = (Array.isArray(k?.sutun) ? k.sutun : []).map((x: any) => metin(x, 14)).filter(Boolean).slice(0, 6);
        if (k?.tur === 'cizim') { bl.push({ tur: 'cizim', en: 1 }); resim = true; }
        else if (!baslik) continue;
        else if (k.tur === 'tablo' && sutun.length >= 2) bl.push({ tur: 'tablo', baslik, sutun, en });
        else if (k.tur === 'kareler') bl.push({ tur: 'kareler', baslik, adet: say(k.adet, 10, 100, 50), en });
        else if (k.tur === 'takvim') bl.push({ tur: 'takvim', baslik, en });
        else if (k.tur === 'alan' && satir.filter((x: string) => x.replace('*', '')).length >= 2) bl.push({ tur: 'alan', baslik, satir: satir.filter((x: string) => x.replace('*', '')).slice(0, 6), en });
        else if ((k.tur === 'hafta' || k.tur === 'takip') && satir.length) bl.push({ tur: k.tur, baslik, satir, en });
        else if (k.tur === 'liste' || k.tur === 'kontrol' || k.tur === 'not') bl.push({ tur: k.tur, baslik, en });
      }
      // Hafta, takip ve takvim genis yer ister: yanina baska blok konmaz
      const genis = bl.find((x) => x.tur === 'hafta' || x.tur === 'takip');
      if (bl.length) satirlar.push({ boy: say(s.boy, 1, 5, 1), bloklar: genis ? [genis] : bl });
    }
    if (!satirlar.length) continue;
    const enCok = Math.max(...satirlar.map((x) => x.boy)), enAz = enCok / 3; // cok ince satir olmasin
    satirlar.forEach((x) => { x.boy = Math.max(enAz, x.boy); });
    if (!resim) { const son = satirlar[satirlar.length - 1]; if (son.bloklar.length < 3 && !['hafta', 'takip', 'takvim'].includes(son.bloklar[0].tur)) son.bloklar.push({ tur: 'cizim', en: 1 }); }
    bolumler.push({ ad: bAd, sekme, tekrar: b.tekrar === 'ay' ? 'ay' : say(b.tekrar, 1, 100, 1), birim: metin(b.birim, 9) || 'Page', satirlar });
  }
  if (bolumler.length < 3 || sayfaSay({ bolumler } as Model) < 25) return null;
  const etiketler = (Array.isArray(g.etiketler) ? g.etiketler : []).map((x: any) => metin(x, 40).toLowerCase()).filter((x: string) => x && x.length <= 20).slice(0, 13);
  return { kod, ad, tr: String(g.tr || ad).slice(0, 50), etiketler, bolumler };
}
const adet = (b: Bolum) => (b.tekrar === 'ay' ? 12 : b.tekrar);
const listeli = (b: Bolum) => b.tekrar !== 'ay' && b.tekrar > 1;
export const sayfaSay = (m: Model) => 2 + m.bolumler.reduce((t, b) => t + adet(b) + (listeli(b) ? 1 : 0), 0);
/** Bolumun gosterilecek ilk gercek sayfasi. */
export const ilkSayfa = (i: number) => 's' + i + '_0';
const giris = (m: Model, i: number) => (listeli(m.bolumler[i]) ? 's' + i : ilkSayfa(i));
export const bolumOzeti = (b: Bolum) => { const l = b.satirlar.flatMap((s) => s.bloklar).map((x) => (x.tur === 'cizim' ? '' : x.baslik)).filter(Boolean); return (l.length > 1 ? l.slice(0, 3) : [l[0]]).map((x, i) => (i ? x.toLowerCase() : x)).join(', '); };

// ---------------------------------------------------------------- cizim
export function modelCiz(c: Tuval, tema: Tema, adetResim: number, m: Model): void {
  const RK = [tema.r, tema.g];
  const art = (i: number) => ((i % adetResim) + adetResim) % adetResim;
  const yaz = (s: string, x: number, y: number, f: Font = 'K', b = 14, r = MUREKKEP, h: 'sol' | 'orta' | 'sag' = 'sol', d = 0) => c.yazi(s, x, y, f, b, r, h, d);
  const sig = (s: string, f: Font, b: number, w: number) => Math.min(b, (b * w) / Math.max(1, yaziGen(s, f, b)));
  const kart = (x: number, y: number, w: number, h: number) => c.kutu(x, y, w, h, '#FFFFFF', CIZGI, 10);

  function sayfa(k: string, bol: number | null) {
    c.sayfa(k);
    const h = Math.min(92, (AH - 130) / m.bolumler.length);
    m.bolumler.forEach((b, i) => {
      const y = AH - 64 - (i + 1) * h, on = bol === i;
      c.kutu(AW - (on ? 58 : 48), y, 80, h - 5, on ? RK[i % 2] : SOLUK, null, 10);
      yaz(b.sekme, AW - (on ? 26 : 22), y + (h - 5) / 2, 'B', sig(b.sekme, 'B', 13, h - 16), on ? '#FFFFFF' : MUREKKEP, 'orta', -90);
      c.baglanti(giris(m, i), AW - 58, y, 58, h - 5);
    });
    c.kutu(AW - 148, AH - 46, 76, 26, SOLUK, null, 13);
    yaz('Index', AW - 110, AH - 37, 'B', 12, MUREKKEP, 'orta');
    c.baglanti('index', AW - 148, AH - 46, 76, 26);
  }
  const bas = (t: string, alt: string, r: string) => { yaz(t, 44, AH - 74, 'T', sig(t, 'T', 40, 560), r); if (alt) yaz(alt, 46, AH - 98, 'K', 15); };

  // Bir blogu verilen dikdortgene cizer (sol alt kose x,y)
  function blok(b: Blok, x: number, y: number, w: number, h: number, r: string, no: number) {
    if (b.tur === 'cizim') { c.resim(art(no), x + 4, y, w - 8, Math.min(h, w * 1.25)); return; }
    kart(x, y, w, h);
    const ust = y + h - 30;
    yaz(b.baslik, x + 16, ust, 'T', sig(b.baslik, 'T', 19, w - 32), r);
    const alt = y + 16, yuk = ust - 16 - alt;
    if (b.tur === 'liste' || b.tur === 'not') { const a = b.tur === 'not' ? 30 : 29, n = Math.floor(yuk / a); for (let q = 1; q <= n; q++) c.hat(x + 16, ust - 12 - q * a, x + w - 16); }
    if (b.tur === 'kontrol') { const n = Math.floor(yuk / 31); for (let q = 1; q <= n; q++) { const Y = ust - 12 - q * 31; c.kutu(x + 16, Y, 16, 16, null, tema.g, 4, 1.4); c.hat(x + 42, Y, x + w - 16); } }
    if (b.tur === 'tablo') {
      const cw = (w - 32) / b.sutun.length;
      const k = b.sutun.map((s, i) => (i === 0 ? 1.35 : 1)), top = k.reduce((p, q) => p + q, 0);
      let X = x + 16;
      const xs = k.map((q) => { const o = X; X += ((w - 32) * q) / top; return o; });
      b.sutun.forEach((s, i) => yaz(s, xs[i] + (i ? 8 : 0), ust - 26, 'B', sig(s, 'B', 13, cw - 14), GRI));
      const n = Math.floor((yuk - 20) / 29);
      for (let q = 1; q <= n; q++) c.hat(x + 16, ust - 32 - q * 29, x + w - 16);
      for (let i = 1; i < xs.length; i++) c.kutu(xs[i], ust - 32 - n * 29, 0.8, n * 29 + 18, CIZGI, null, 0);
    }
    if (b.tur === 'alan') {
      const a = Math.min(46, yuk / b.satir.length);
      const lw = Math.min(w * 0.48, Math.max(...b.satir.map((s) => yaziGen(s.replace('*', ''), 'B', 13))) + 14);
      b.satir.forEach((s, q) => {
        const Y = ust - 8 - (q + 0.72) * a, t = s.replace('*', '');
        yaz(t, x + 16, Y, 'B', sig(t, 'B', 13, lw - 8), MUREKKEP);
        if (s.endsWith('*')) { const ad = Math.min(24, (w - lw - 40) / 5); for (let z = 0; z < 5; z++) c.daire(x + 16 + lw + ad * (z + 0.5), Y + 5, ad * 0.36, null, r, 1.4); }
        else c.hat(x + 16 + lw, Y - 3, x + w - 16);
      });
    }
    if (b.tur === 'hafta') {
      const L = 86, cw = (w - 32 - L) / 7, rh = (yuk - 16) / b.satir.length;
      GUN.forEach((g, i) => yaz(g, x + 16 + L + (i + 0.5) * cw, ust - 22, 'B', 13, r, 'orta'));
      b.satir.forEach((s, q) => {
        const Y = ust - 30 - (q + 1) * rh;
        yaz(s, x + 16, Y + rh / 2 - 4, 'B', sig(s, 'B', 13, L - 8), MUREKKEP);
        for (let i = 0; i < 7; i++) c.kutu(x + 16 + L + i * cw + 2, Y + 2, cw - 4, rh - 4, null, CIZGI, 6);
      });
    }
    if (b.tur === 'takip') {
      const L = 118, cw = (w - 32 - L) / 31, rh = (yuk - 14) / b.satir.length;
      for (let i = 0; i < 31; i++) yaz(String(i + 1), x + 16 + L + (i + 0.5) * cw, ust - 20, 'B', 10.5, GRI, 'orta');
      b.satir.forEach((s, q) => {
        const Y = ust - 26 - (q + 0.5) * rh;
        if (s) yaz(s, x + 16, Y - 4, 'B', sig(s, 'B', 13, L - 10), MUREKKEP); else c.hat(x + 16, Y - 6, x + 8 + L);
        for (let i = 0; i < 31; i++) c.daire(x + 16 + L + (i + 0.5) * cw, Y, Math.min(9, rh * 0.42, cw * 0.42), null, RK[q % 2]);
      });
    }
    if (b.tur === 'takvim') {
      const cw = (w - 32) / 7, rh = (yuk - 14) / 6;
      GUN.forEach((g, i) => yaz(g, x + 16 + (i + 0.5) * cw, ust - 20, 'B', 12, r, 'orta'));
      for (let q = 0; q < 6; q++) for (let i = 0; i < 7; i++) { const X = x + 16 + i * cw, Y = ust - 28 - (q + 1) * rh; c.kutu(X + 2, Y + 2, cw - 4, rh - 4, null, CIZGI, 6); c.daire(X + 14, Y + rh - 14, 7, SOLUK, null); }
    }
    if (b.tur === 'kareler') {
      let s = 1;
      for (let q = 1; q <= b.adet; q++) if (Math.ceil(b.adet / q) * ((w - 32) / q) <= yuk) { s = q; break; }
      const k = Math.min((w - 32) / s, yuk / Math.ceil(b.adet / s));
      for (let q = 0; q < b.adet; q++) { const X = x + 16 + (q % s) * ((w - 32) / s), Y = ust - 12 - (Math.floor(q / s) + 1) * k; c.kutu(X + 2, Y + 2, k - 4, k - 4, null, RK[Math.floor(q / s) % 2], k * 0.22, 1.3); yaz(String(q + 1), X + k / 2, Y + k / 2 - 4, 'K', Math.min(12, k * 0.34), GRI, 'orta'); }
    }
  }

  // ---- kapak
  c.sayfa('kapak');
  c.kutu(40, 40, AW - 80, AH - 80, ZEMIN, tema.r, 26, 3);
  yaz(m.ad, AW / 2, 620, 'T', sig(m.ad, 'T', 104, 900), tema.r, 'orta');
  yaz(tema.ad.toLowerCase(), AW / 2, 562, 'T', sig(tema.ad.toLowerCase(), 'T', 38, 860), tema.g, 'orta');
  c.resim(0, AW / 2 - 290, 72, 580, 452);
  c.baglanti('index', 0, 0, AW, AH);

  // ---- icindekiler
  sayfa('index', null);
  bas(m.ad, 'Tap a section to open it', tema.r);
  const n = m.bolumler.length, sat = Math.ceil((n + 1) / 3), CW = 316, CH = Math.min(214, 640 / sat);
  m.bolumler.forEach((b, i) => {
    const x = 44 + (i % 3) * (CW + 6), y = AH - 118 - (Math.floor(i / 3) + 1) * CH;
    kart(x, y, CW - 4, CH - 10);
    yaz(b.ad, x + 20, y + CH - 54, 'T', sig(b.ad, 'T', 25, CW - 44), RK[i % 2]);
    yaz(b.tekrar === 'ay' ? 'One for every month' : adet(b) > 1 ? adet(b) + ' pages' : 'One page', x + 20, y + CH - 80, 'K', 15);
    for (let q = 0; q < Math.floor((CH - 116) / 26); q++) c.hat(x + 20, y + CH - 112 - q * 26, x + CW - 26);
    c.baglanti(giris(m, i), x, y, CW - 4, CH - 10);
  });
  for (let i = n; i < sat * 3; i++) { const x = 44 + (i % 3) * (CW + 6), y = AH - 118 - (Math.floor(i / 3) + 1) * CH; c.resim(art(1 + i - n), x + 20, y + 4, CW - 44, CH - 16); }

  // ---- bolumler
  m.bolumler.forEach((b, i) => {
    const r = RK[i % 2], N = adet(b);
    if (listeli(b)) {
      sayfa('s' + i, i);
      bas(b.ad, 'Tap a number, write the name next to it', r);
      const sut = N <= 24 ? 2 : N <= 60 ? 3 : 4, sr = Math.ceil(N / sut), RH = Math.min(58, 640 / sr), W = 960 / sut;
      kart(44, AH - 130 - sr * RH, 960, sr * RH + 14);
      for (let q = 0; q < N; q++) {
        const x = 60 + Math.floor(q / sr) * W, y = AH - 122 - ((q % sr) + 1) * RH, k = Math.min(30, RH - 5);
        c.kutu(x, y + (RH - k) / 2, 42, k, SOLUK, null, 8);
        yaz(String(q + 1), x + 21, y + RH / 2 - 5, 'B', Math.min(14, k * 0.62), MUREKKEP, 'orta');
        c.hat(x + 52, y + RH / 2 - 8, x + W - 30);
        c.baglanti('s' + i + '_' + q, x - 4, y, 50, RH);
      }
      if (sr * RH < 420) { c.resim(art(i + 2), 660, 44, 330, 560 - sr * RH); }
    }
    for (let k = 0; k < N; k++) {
      sayfa('s' + i + '_' + k, i);
      if (b.tekrar === 'ay') {
        bas(b.ad, AY[k], r);
        AY.forEach((a, q) => { const x = 330 + q * 45, on = q === k; c.kutu(x, AH - 104, 41, 24, on ? r : SOLUK, null, 8); yaz(a.slice(0, 3), x + 20.5, AH - 96, 'B', 12, on ? '#FFFFFF' : MUREKKEP, 'orta'); c.baglanti('s' + i + '_' + q, x, AH - 106, 41, 28); });
      } else {
        bas(b.ad, N > 1 ? b.birim + ' ' + (k + 1) : '', r);
        if (N > 1) {
          let x = 700;
          for (const [t, hd] of [['< previous', k ? 's' + i + '_' + (k - 1) : null], ['all', 's' + i], ['next >', k < N - 1 ? 's' + i + '_' + (k + 1) : null]] as [string, string | null][]) {
            const w = yaziGen(t, 'B', 13);
            if (hd) { yaz(t, x, AH - 96, 'B', 13, tema.g); c.baglanti(hd, x - 8, AH - 106, w + 16, 30); }
            x += w + 26;
          }
        }
      }
      const top = b.satirlar.reduce((p, s) => p + s.boy, 0), yuk = AH - 122 - 36 - (b.satirlar.length - 1) * 12;
      let Y = AH - 122;
      b.satirlar.forEach((s) => {
        const h = (yuk * s.boy) / top, te = s.bloklar.reduce((p, q) => p + (q.en || 1), 0), gen = 960 - (s.bloklar.length - 1) * 12;
        let X = 44;
        Y -= h;
        s.bloklar.forEach((q, z) => { const w = (gen * (q.en || 1)) / te; blok(q, X, Y, w, h, z % 2 ? RK[(i + 1) % 2] : r, i + k + z); X += w + 12; });
        Y -= 12;
      });
    }
  });
}
