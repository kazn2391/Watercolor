const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-6';

/** Metindeki JSON nesnesini bulup cozer. */
export function jsonBul(metin: string): any {
  const bas = metin.indexOf('{');
  const son = metin.lastIndexOf('}');
  if (bas === -1 || son <= bas) throw new Error('Yapay zeka JSON dondurmedi');
  return JSON.parse(metin.slice(bas, son + 1));
}

/** Claude'a sorar, JSON cevap doner. Bozuk cevapta bir kez daha dener. */
export async function claudeJson(
  icerik: any,
  opt: { maxTokens?: number; tools?: any[] } = {}
): Promise<any> {
  let sonHata = '';
  for (let deneme = 0; deneme < 2; deneme++) {
    const mesajlar: any[] = [{ role: 'user', content: icerik }];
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
          model: MODEL,
          max_tokens: opt.maxTokens || 2000,
          messages: mesajlar,
          ...(opt.tools ? { tools: opt.tools } : {}),
        }),
        cache: 'no-store',
      });
      data = await res.json();
      if (!res.ok) throw new Error('Claude hatasi: ' + JSON.stringify(data).slice(0, 250));
      if (data.stop_reason !== 'pause_turn') break;
      mesajlar.push({ role: 'assistant', content: data.content });
    }
    const metin = (data.content || [])
      .filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('');
    try {
      return jsonBul(metin);
    } catch (e: any) {
      sonHata = e.message;
    }
  }
  throw new Error(sonHata);
}
