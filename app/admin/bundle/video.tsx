'use client';

import { useEffect, useState } from 'react';

const YESIL = '#1b7f3b';
const PEMBE = '#c2187f';
const dugme = (renk: string, yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, width: '100%', display: 'block' });

/** Paket videosu: once izletir, begenilirse ayni videoyu ilana koyar. */
export default function Video({ id, pw, var_, onBitti }: { id: string; pw: string; var_: boolean; onBitti: () => void }) {
  const [v, setV] = useState<{ adres: string; dosya: Blob } | null>(null);
  const [tohum, setTohum] = useState(0);
  const [is, setIs] = useState('');
  const [mesaj, setMesaj] = useState('');
  const [tamam, setTamam] = useState(false);
  useEffect(() => () => { if (v) URL.revokeObjectURL(v.adres); }, [v]);

  async function hazirla() {
    const n = tohum + 1;
    setIs('hazirla'); setMesaj('');
    try {
      const r = await fetch('/api/bundle/video', { method: 'POST', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, body: JSON.stringify({ id, tohum: n }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Sunucu cevap vermedi, yeniden dene');
      const dosya = await r.blob();
      setV({ dosya, adres: URL.createObjectURL(dosya) }); setTohum(n);
    } catch (e: any) { setMesaj(e.message); }
    setIs('');
  }
  async function ekle() {
    if (!v || !window.confirm('Bu video ilana eklenecek. İlan yayındaysa Etsy işleyince görünür. Ekleyeyim mi?')) return;
    setIs('ekle'); setMesaj('');
    try {
      const r = await fetch('/api/bundle/video?id=' + id, { method: 'PUT', headers: { 'x-admin-key': pw, 'Content-Type': 'video/mp4' }, body: v.dosya });
      const c = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi, yeniden dene' }));
      if (!r.ok) throw new Error(c.error || 'Hata');
      setTamam(true); setMesaj(c.zaten ? 'İlanda zaten bir video var, ikincisi eklenmedi. Değiştirmek için önce onu Etsy’de sil.' : 'Video ilana eklendi ✓');
      onBitti();
    } catch (e: any) { setMesaj(e.message); }
    setIs('');
  }

  if (var_ && !v) return <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: YESIL }}>Video ilanda ✓ <button style={{ background: 'none', border: 'none', color: '#777', fontSize: 14, minHeight: 40, textDecoration: 'underline', fontWeight: 400 }} disabled={!!is} onClick={hazirla}>{is ? 'Hazırlanıyor, 1 dakika kadar sürer…' : 'Sildim, yenisini yap'}</button></p>;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {v && <video src={v.adres} controls autoPlay muted loop playsInline style={{ width: '100%', borderRadius: 10, background: '#f3ecff', aspectRatio: '1' }} />}
      {!tamam && <button style={{ ...dugme(v ? '#eee' : PEMBE, v ? '#222' : 'white'), opacity: is ? 0.6 : 1 }} disabled={!!is} onClick={hazirla}>{is === 'hazirla' ? 'Hazırlanıyor, 1 dakika kadar sürer…' : v ? 'Başka çizimlerle yeniden yap' : 'Videoyu hazırla'}</button>}
      {v && !tamam && <button style={{ ...dugme(YESIL), opacity: is ? 0.6 : 1 }} disabled={!!is} onClick={ekle}>{is === 'ekle' ? 'Ekleniyor…' : 'Videoyu ilana ekle'}</button>}
      {mesaj && <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: /✓/.test(mesaj) ? YESIL : '#b00' }}>{mesaj}</p>}
    </div>
  );
}
