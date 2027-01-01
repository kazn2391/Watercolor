'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { istek } from './istek';

const YESIL = '#1b7f3b';
const PEMBE = '#c2187f';
const dugme = (renk: string, yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, width: '100%', display: 'block' });
const say = (n: number) => n.toLocaleString('tr-TR');

/** Whole Shop ilani: gercek sayim, yeni kapak ve video gosterilir; ilana yalniz dugmeyle gider. */
export default function Whole({ pw }: { pw: string }) {
  const [d, setD] = useState<any>(null);
  const [kapak, setKapak] = useState('');
  const [video, setVideo] = useState('');
  const [is, setIs] = useState('');
  const [mesaj, setMesaj] = useState('');
  const acik = useRef(true);

  const sor = useCallback(async (govde?: any) => {
    const r = await istek('/api/bundle/whole', { method: govde ? 'POST' : 'GET', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
    const v = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi, sayfayı yenile' }));
    if (!r.ok) throw new Error(v.error || 'Hata');
    return v;
  }, [pw]);
  const dosya = useCallback(async (ne: string) => {
    const r = await istek('/api/bundle/whole?dosya=' + ne, { headers: { 'x-admin-key': pw } });
    if (!r.ok) throw new Error('Önizleme açılamadı, sayfayı yenile');
    return URL.createObjectURL(await r.blob());
  }, [pw]);

  const izle = useCallback(async (v: any) => {
    while (['bekliyor', 'yapiliyor', 'yukleniyor'].includes(v.durum) && acik.current) {
      setD(v); setIs(v.durum === 'yukleniyor' ? 'koy' : 'hazirla');
      await new Promise((o) => setTimeout(o, 4000));
      v = await sor();
    }
    if (!acik.current) return;
    setD(v); setIs('');
    if (v.hata) setMesaj(v.hata);
    if (v.surum && v.durum !== 'hata') { const [k, f] = await Promise.all([dosya('kapak'), dosya('video')]); if (acik.current) { setKapak(k); setVideo(f); } }
  }, [sor, dosya]);

  useEffect(() => {
    acik.current = true;
    sor().then(izle).catch(() => setD({ durum: 'yok' }));
    return () => { acik.current = false; };
  }, [sor, izle]);

  async function yap(ne: 'hazirla' | 'koy' | 'geri') {
    if (ne === 'koy' && !window.confirm('Whole Shop ilanının kapağı, videosu, başlığı ve açıklaması 40000+ olacak. İlan yayında, müşteriler hemen görür. Koyayım mı?')) return;
    if (ne === 'geri' && !window.confirm('İlan eski kapağına, videosuna ve yazısına dönsün mü?')) return;
    setIs(ne); setMesaj('');
    if (ne === 'hazirla') { setKapak(''); setVideo(''); }
    try {
      const v = await sor({ is: ne });
      await izle(v);
      if (ne === 'koy') setMesaj('Whole Shop ilanı 40000+ oldu ✓ Video Etsy işleyince, birkaç dakikada görünür.');
      if (ne === 'geri') setMesaj('İlan eski haline döndü ✓');
    } catch (e: any) { setMesaj(e.message); setIs(''); try { setD(await sor()); } catch (x) {} }
  }

  if (!d) return null;
  const s = d.sayim, hazir = d.durum === 'hazir' && !!d.surum, oldu = d.durum === 'degisti';
  const satir = String(d.aciklama || '').split(/\n|[.!] /).filter((x: string) => /40[.,]?000/.test(x));
  return (
    <div style={{ background: 'white', borderRadius: 14, padding: 16, marginBottom: 14, border: '2px solid ' + PEMBE, display: 'grid', gap: 10 }}>
      <h2 style={{ fontSize: 18, margin: 0 }}>Whole Shop → 40000+</h2>
      <p style={{ margin: 0, fontSize: 14, color: '#555', lineHeight: 1.45 }}>Önce Drive’daki resimleri tek tek sayar. Kapakta yalnız sayı değişir, video yeni yapılır. Sen basmadan ilana dokunmaz.</p>
      {s && <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{say(s.dosya)} resim dosyası ({say(s.jpg)} JPG + {say(s.png)} PNG), {say(s.cizim)} ayrı çizim</p>}
      {kapak && <img src={kapak} alt="Yeni kapak" style={{ width: '100%', borderRadius: 10, display: 'block' }} />}
      {video && <video src={video} controls autoPlay muted loop playsInline style={{ width: '100%', borderRadius: 10, aspectRatio: '1', background: '#f3ecff' }} />}
      {(hazir || oldu) && d.baslik && (
        <div style={{ fontSize: 14, lineHeight: 1.45, background: '#faf7f2', borderRadius: 10, padding: 12 }}>
          <b>{d.baslik}</b>
          {satir.map((x: string, i: number) => <p key={i} style={{ margin: '6px 0 0' }}>{x}</p>)}
        </div>
      )}
      {hazir && <button style={{ ...dugme(YESIL), opacity: is ? 0.6 : 1 }} disabled={!!is} onClick={() => yap('koy')}>{is === 'koy' ? 'İlana konuyor…' : 'Beğendim, ilana koy'}</button>}
      {!oldu && <button style={{ ...dugme(hazir ? '#eee' : PEMBE, hazir ? '#222' : 'white'), opacity: is ? 0.7 : 1 }} disabled={!!is} onClick={() => yap('hazirla')}>{is === 'hazirla' ? (d.adim || 'Başlıyor') + '… 2-3 dakika sürer' : hazir ? 'Yeniden hazırla' : '40000+ halini hazırla'}</button>}
      {oldu && <a href={'https://www.etsy.com/listing/' + d.ilan} target="_blank" rel="noreferrer" style={{ ...dugme('#0b0b0b'), textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' }}>İlanı aç</a>}
      {oldu && <button style={{ ...dugme('#eee', '#222'), opacity: is ? 0.6 : 1 }} disabled={!!is} onClick={() => yap('geri')}>{is === 'geri' ? 'Geri alınıyor…' : 'Eski haline döndür'}</button>}
      {mesaj && <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: /✓/.test(mesaj) ? YESIL : '#b00' }}>{mesaj}</p>}
    </div>
  );
}
