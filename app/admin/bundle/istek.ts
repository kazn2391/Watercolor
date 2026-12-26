// Telefonda baska uygulamaya gecince ya da internet degisince istek kopar, ama is sunucuda surer.
// Kopan istek yeniden denenir; onceki is hala suruyorsa bitmesi beklenir.
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function istek(yol: string, ayar: RequestInit): Promise<Response> {
  for (let d = 0; ; d++) {
    try { return await fetch(yol, { cache: 'no-store', ...ayar }); } catch (e) {
      if (d >= 5) throw new Error('İnternet bağlantısı koptu. Yeniden basınca kaldığı yerden sürer.');
      await bekle(1500 * (d + 1));
    }
  }
}

export async function gonder(pw: string, govde: any, bilgi?: (t: string) => void): Promise<any> {
  for (let d = 0; ; d++) {
    const r = await istek('/api/bundle', { method: 'POST', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
    const v = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi. Yeniden bas, kaldığı yerden sürer.' }));
    if (r.ok) return v;
    if (!/başka bir iş çalışıyor/.test(v.error || '') || d >= 40) throw new Error(v.error || 'Hata');
    bilgi?.('Önceki adım bitiyor, bekle…');
    await bekle(6000);
  }
}
