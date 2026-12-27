import { claudeHarcama } from './harcama';

const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages';
// 27 Aralik 2026 fiyatlari, 1 milyon token (girdi / cikti): HIZLI 0,10$ / 0,50$, USTA 2$ / 10$, ESKI 3$ / 15$
export const HIZLI = 'claude-haiku-5-5';
export const USTA = 'claude-sonnet-5-6';
const ESKI = 'claude-sonnet-4-6'; // yalniz yenileri cevap vermezse

/** Claude API hatasini anlasilir Turkceye cevirir. */
export function claudeHatasi(data: any): string {
  const m = typeof data === 'string' ? data : JSON.stringify(data);
  if (/credit balance is too low/i.test(m)) {
    return 'Claude API kredisi bitmis. platform.claude.com adresinde Billing bolumunden kredi yukle, sonra tekrar bas.';
  }
  return 'Claude hatasi: ' + m.slice(0, 250);
}

/** bas konumundaki '{' ile baslayan nesnenin bittigi yeri bulur (yazi icindeki parantezleri saymaz). */
function nesneSonu(m: string, bas: number): number {
  let derinlik = 0;
  let yazida = false;
  for (let i = bas; i < m.length; i++) {
    const c = m[i];
    if (yazida) {
      if (c === '\\') i++;
      else if (c === '"') yazida = false;
    } else if (c === '"') yazida = true;
    else if (c === '{') derinlik++;
    else if (c === '}' && --derinlik === 0) return i;
  }
  return -1;
}

/**
 * Metindeki JSON nesnesini bulup cozer. Oncesinde/sonrasinda yazi olmasi ya da
 * birden fazla nesne gelmesi sorun olmaz: aranan anahtari tasiyan SON nesne alinir.
 */
export function jsonBul(metin: string, anahtar?: string): any {
  let bulunan: any;
  let i = metin.indexOf('{');
  while (i !== -1) {
    const son = nesneSonu(metin, i);
    let nesne: any;
    if (son !== -1) {
      try { nesne = JSON.parse(metin.slice(i, son + 1)); } catch { /* bu nesne degil, ilerle */ }
    }
    if (nesne && (!anahtar || anahtar in nesne)) bulunan = nesne;
    i = metin.indexOf('{', nesne ? son + 1 : i + 1);
  }
  if (bulunan === undefined) throw new Error('Yapay zeka cevabi okunamadi, tekrar dene');
  return bulunan;
}

type Efor = 'low' | 'medium' | 'high';
interface Soru {
  icerik: any;
  system?: string;
  maxTokens?: number; // cevap icin; dusunme payi ayrica eklenir
  tools?: any[];
  is?: string; // harcama defterindeki ad
  model?: string; // USTA: yazi kalitesi onemli isler
  efor?: Efor;
}
// Yeni modeller cevaptan once dusunur ve bu max_tokens'a sayilir: pay verilmezse cevap yarida kesilir
const PAY: Record<Efor, number> = { low: 3000, medium: 8000, high: 16000 };

/** Denenecek modeller: ucuz model tutmazsa usta, o da olmazsa eski model. */
const zincir = (model: string) => (model === HIZLI ? [HIZLI, HIZLI, USTA, ESKI] : model === USTA ? [USTA, ESKI] : [model]);

class SonHata extends Error {}

/** Tek modele tek soru. Hata olursa firlatir. */
async function tekSor(model: string, g: Soru, mesajlar: any[]): Promise<string> {
  const efor = g.efor || 'medium';
  const ilk = mesajlar.length;
  let data: any = null;
  // Web aramasi uzun surerse API 'pause_turn' doner, kaldigi yerden surdurulur
  for (let tur = 0; tur < 4; tur++) {
    const res = await fetch(ANTHROPIC_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY || '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: model === ESKI ? g.maxTokens || 2000 : Math.ceil((g.maxTokens || 2000) * 1.4) + PAY[efor],
        ...(g.system ? { system: g.system } : {}),
        messages: mesajlar,
        ...(model === ESKI ? {} : { output_config: { effort: efor } }),
        ...(g.tools ? { tools: g.tools } : {}),
      }),
      cache: 'no-store',
    });
    data = await res.json();
    if (!res.ok) {
      // Kredi ve anahtar hatasinda baska model denemek bosuna
      const m = claudeHatasi(data);
      throw res.status === 401 || /kredi/i.test(m) ? new SonHata(m) : new Error(m);
    }
    await claudeHarcama(g.is || 'Diğer', { ...data, model: data.model || model });
    if (data.stop_reason !== 'pause_turn') break;
    mesajlar.push({ role: 'assistant', content: data.content });
  }
  mesajlar.length = ilk;
  if (data.stop_reason === 'refusal') throw new Error('Yapay zeka bu soruya cevap vermedi');
  const metin = (data.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('').trim();
  if (!metin) throw new Error('Yapay zeka bos cevap verdi, tekrar dene');
  return metin;
}

/** Duz yazi cevap. */
export async function claudeMetin(g: Soru): Promise<string> {
  let son: any;
  for (const model of zincir(g.model || HIZLI)) {
    try { return await tekSor(model, g, [{ role: 'user', content: g.icerik }]); }
    catch (e: any) { if (e instanceof SonHata) throw e; son = e; console.error('[claude]', g.is, model, e.message); }
  }
  throw son;
}

/**
 * Claude'a sorar, JSON cevap doner. Once ucuz model; cevap bozuksa, eksikse (dogru) ya da
 * model hata verirse siradaki model denenir. Hicbiri tam degilse eldeki en son cevap doner.
 */
export async function claudeJson(
  icerik: any,
  opt: Omit<Soru, 'icerik'> & { anahtar?: string; dogru?: (j: any) => boolean } = {}
): Promise<any> {
  const g: Soru = { ...opt, icerik };
  let son: any, eksik: any;
  for (const model of zincir(opt.model || HIZLI)) {
    try {
      const mesajlar: any[] = [{ role: 'user', content: icerik }];
      let metin = await tekSor(model, g, mesajlar), j: any;
      try { j = jsonBul(metin, opt.anahtar); } catch (e) {
        if (!opt.tools) throw e;
        // Arastirma bastan yapilmaz, yalniz cevabin bicimi duzelttirilir
        metin = await tekSor(model, { ...g, tools: undefined }, [...mesajlar, { role: 'assistant', content: metin }, { role: 'user', content: 'Return the same final answer again as one single valid JSON object. No other text.' }]);
        j = jsonBul(metin, opt.anahtar);
      }
      if (!opt.dogru || opt.dogru(j)) return j;
      eksik = j;
      console.error('[claude]', g.is, model, 'cevap eksik');
    } catch (e: any) {
      if (e instanceof SonHata) throw e;
      son = e;
      console.error('[claude]', g.is, model, e.message);
    }
  }
  if (eksik !== undefined) return eksik;
  throw son;
}
