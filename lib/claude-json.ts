import { claudeHarcama } from './harcama';

const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-6';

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

/** Claude'a sorar, JSON cevap doner. Bozuk cevapta bir kez daha dener. */
export async function claudeJson(
  icerik: any,
  opt: { maxTokens?: number; tools?: any[]; anahtar?: string; is?: string; model?: string } = {}
): Promise<any> {
  let sonHata = '';
  let onceki = '';
  for (let deneme = 0; deneme < 2; deneme++) {
    const mesajlar: any[] = [{ role: 'user', content: icerik }];
    // Ikinci denemede arastirma bastan yapilmaz, yalniz cevabin bicimi duzelttirilir
    if (onceki) {
      mesajlar.push({ role: 'assistant', content: onceki });
      mesajlar.push({ role: 'user', content: 'Return the same final answer again as one single valid JSON object. No other text.' });
    }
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
          model: opt.model || MODEL,
          max_tokens: opt.maxTokens || 2000,
          messages: mesajlar,
          ...(opt.tools && !onceki ? { tools: opt.tools } : {}),
        }),
        cache: 'no-store',
      });
      data = await res.json();
      if (!res.ok) throw new Error(claudeHatasi(data));
      await claudeHarcama(opt.is || 'Diğer', data);
      if (data.stop_reason !== 'pause_turn') break;
      mesajlar.push({ role: 'assistant', content: data.content });
    }
    const metin = (data.content || [])
      .filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('')
      .trim();
    try {
      return jsonBul(metin, opt.anahtar);
    } catch (e: any) {
      onceki = metin;
      sonHata = e.message;
    }
  }
  throw new Error(sonHata);
}
