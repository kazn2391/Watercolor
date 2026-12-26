'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { istek } from './istek';

const YESIL = '#1b7f3b';
const PEMBE = '#c2187f';
const dugme = (renk: string, yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, width: '100%', display: 'block' });

/** Paket videosu: sunucuda yapilir (telefon kapansa da surer), izlenir, begenilirse ayni video ilana girer. */
export default function Video({ id, pw, var_, onBitti }: { id: string; pw: string; var_: boolean; onBitti: () => void }) {
  const [adres, setAdres] = useState('');
  const [is, setIs] = useState('');
  const [mesaj, setMesaj] = useState('');
  const [tamam, setTamam] = useState(false);
  const acik = useRef(true);

  const sor = useCallback(async (method: string, ek = '') => {
    const r = await istek('/api/bundle/video?id=' + id + ek, { method, headers: { 'x-admin-key': pw } });
    if (ek && r.ok) return r.blob();
    const v = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi, yeniden dene' }));
    if (!r.ok) throw new Error(v.error || 'Hata');
    return v;
  }, [id, pw]);

  /** Video bitene kadar durumu sorar, bitince gosterir. */
  const izle = useCallback(async (d: any) => {
    while (d.durum === 'yapiliyor' && acik.current) { setIs('hazirla'); await new Promise((o) => setTimeout(o, 4000)); d = await sor('GET'); }
    if (!acik.current) return;
    if (d.durum === 'hata') setMesaj(d.hata || 'Video yapılamadı');
    if (d.durum === 'hazir') { const b = await sor('GET', '&dosya=1'); if (acik.current) setAdres(URL.createObjectURL(b)); }
    setIs('');
  }, [sor]);

  // Sayfa yeniden acilinca kaldigi yerden: hazir video varsa gosterir, yapiliyorsa bekler
  useEffect(() => {
    acik.current = true;
    sor('GET').then((d) => { if (d.durum !== 'yok') return izle(d); }).catch(() => setIs(''));
    return () => { acik.current = false; };
  }, [sor, izle]);
  useEffect(() => () => { if (adres) URL.revokeObjectURL(adres); }, [adres]);

  async function hazirla() {
    setIs('hazirla'); setMesaj('');
    try { await izle(await sor('POST')); } catch (e: any) { setMesaj(e.message); setIs(''); }
  }
  async function ekle() {
    if (!window.confirm('Bu video ilana eklenecek. İlan yayındaysa Etsy işleyince görünür. Ekleyeyim mi?')) return;
    setIs('ekle'); setMesaj('');
    try {
      const c = await sor('PUT');
      setTamam(true); setMesaj(c.zaten ? 'İlanda zaten bir video var, ikincisi eklenmedi. Değiştirmek için önce onu Etsy’de sil.' : 'Video ilana eklendi ✓');
      onBitti();
    } catch (e: any) { setMesaj(e.message); }
    setIs('');
  }

  const bekleyen = 'Hazırlanıyor, 1 dakika kadar sürer. Başka uygulamaya geçebilirsin.';
  if (var_ && !adres) return <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: YESIL }}>Video ilanda ✓ <button style={{ background: 'none', border: 'none', color: '#777', fontSize: 14, minHeight: 40, textDecoration: 'underline', fontWeight: 400 }} disabled={!!is} onClick={hazirla}>{is ? bekleyen : 'Sildim, yenisini yap'}</button>{mesaj && <span role="status" style={{ display: 'block', color: '#b00' }}>{mesaj}</span>}</p>;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {adres && <video src={adres} controls autoPlay muted loop playsInline style={{ width: '100%', borderRadius: 10, background: '#f3ecff', aspectRatio: '1' }} />}
      {!tamam && <button style={{ ...dugme(adres ? '#eee' : PEMBE, adres ? '#222' : 'white'), opacity: is ? 0.7 : 1 }} disabled={!!is} onClick={hazirla}>{is === 'hazirla' ? bekleyen : adres ? 'Başka çizimlerle yeniden yap' : 'Videoyu hazırla'}</button>}
      {adres && !tamam && <button style={{ ...dugme(YESIL), opacity: is ? 0.6 : 1 }} disabled={!!is} onClick={ekle}>{is === 'ekle' ? 'Ekleniyor…' : 'Videoyu ilana ekle'}</button>}
      {mesaj && <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: /✓/.test(mesaj) ? YESIL : '#b00' }}>{mesaj}</p>}
    </div>
  );
}
