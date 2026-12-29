'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { istek } from './istek';

const PEMBE = '#c2187f';
const ADLAR = ['Kapak', 'İçinde ne var', 'Ömür boyu', 'Tarzlar'];

/** Paketin 4 ilan resmi: sunucuda yapilir (telefon kapansa da surer), burada gorunur. Etsy'ye bir sey gitmez. */
export default function Ana({ id, pw, var_, kilit, onBitti }: { id: string; pw: string; var_: boolean; kilit: boolean; onBitti: () => void }) {
  const [resim, setResim] = useState<string[]>([]);
  const [buyuk, setBuyuk] = useState(-1);
  const [is, setIs] = useState(false);
  const [adim, setAdim] = useState('');
  const [mesaj, setMesaj] = useState('');
  const acik = useRef(true), bitti = useRef(onBitti);
  bitti.current = onBitti;

  const sor = useCallback(async (method: string) => {
    const r = await istek('/api/bundle/ana?id=' + id, { method, headers: { 'x-admin-key': pw } });
    const v = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi, yeniden dene' }));
    if (!r.ok) throw new Error(v.error || 'Hata');
    return v;
  }, [id, pw]);

  /** Resimler bitene kadar durumu sorar, bitince gosterir ve sayfayi tazeler (Etsy dugmesi cikar). */
  const izle = useCallback(async (d: any) => {
    let yapildi = false;
    while (d.durum === 'yapiliyor' && acik.current) { yapildi = true; setIs(true); setAdim(d.adim || ''); await new Promise((o) => setTimeout(o, 4000)); d = await sor('GET'); }
    if (!acik.current) return;
    if (d.durum === 'hata') setMesaj(d.hata || 'Resimler yapılamadı');
    if (d.durum === 'hazir') { setResim(d.resimler || []); if (yapildi) bitti.current(); }
    setIs(false);
  }, [sor]);

  // Hic yapilmamissa basmadan baslar. Sayfa yeniden acilinca kaldigi yerden: hazirsa gosterir, yapiliyorsa bekler
  useEffect(() => {
    acik.current = true;
    sor('GET').then(async (d) => izle(d.durum === 'yok' ? await sor('POST') : d)).catch((e) => { if (acik.current) { setMesaj(e.message); setIs(false); } });
    return () => { acik.current = false; };
  }, [sor, izle]);

  async function hazirla() {
    setIs(true); setMesaj(''); setBuyuk(-1);
    try { await izle(await sor('POST')); } catch (e: any) { setMesaj(e.message); setIs(false); }
  }

  const ilk = !resim.length && !var_;
  return (
    <div style={{ display: 'grid', gap: 10, minWidth: 0 }}>
      {resim.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, opacity: is ? 0.4 : 1 }}>
          {resim.map((x, i) => (
            <button key={i} type="button" aria-label={ADLAR[i] + (buyuk === i ? ', küçült' : ', büyüt')} onClick={() => setBuyuk(buyuk === i ? -1 : i)} style={{ padding: 0, border: '1px solid #ddd', borderRadius: 10, overflow: 'hidden', background: 'white', gridColumn: buyuk === i ? '1 / -1' : undefined }}>
              <img src={x} alt="" style={{ display: 'block', width: '100%', aspectRatio: '1' }} />
            </button>
          ))}
        </div>
      )}
      <button style={{ padding: '12px 16px', minHeight: 46, background: ilk ? PEMBE : '#eee', color: ilk ? 'white' : '#222', border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, width: '100%', opacity: is || kilit ? 0.7 : 1 }} disabled={is || kilit} onClick={hazirla}>
        {is ? 'Resimler yapılıyor, 1-2 dakika. Başka uygulamaya geçebilirsin.' + (adim ? ' (' + adim + ')' : '') : ilk ? 'İlan resimlerini hazırla' : 'Başka çizimlerle yeniden yap'}
      </button>
      {mesaj && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#b00' }}>{mesaj}</p>}
    </div>
  );
}
