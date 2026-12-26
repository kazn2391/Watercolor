'use client';

import { useRef, useState } from 'react';

const YESIL = '#1b7f3b';
const PEMBE = '#c2187f';
const dugme = (renk: string, yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, width: '100%', display: 'block' });
const kucuk: React.CSSProperties = { flex: 1, minHeight: 44, background: '#eee', color: '#222', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600 };

interface Kart { id: string; ad: string; tohum: number; dosyalar?: string[]; resim?: string; hata?: string; bekle?: boolean; al: boolean; eklendi?: boolean }

/** Paketin alt klasor resimleri: once gosterir, begenilenleri ilana ekler. */
export default function Resimler({ id, pw, onBitti }: { id: string; pw: string; onBitti: () => void }) {
  const [l, setL] = useState<Kart[] | null>(null);
  const [yer, setYer] = useState(0);
  const [is, setIs] = useState('');
  const [mesaj, setMesaj] = useState('');
  const son = useRef<Kart[]>([]);

  const yaz = (yeni: Kart[]) => { son.current = yeni; setL(yeni); };
  const degis = (kid: string, y: Partial<Kart>) => yaz(son.current.map((x) => (x.id === kid ? { ...x, ...y } : x)));
  async function sor(g: any) {
    const r = await fetch('/api/bundle', { method: 'POST', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...g }) });
    const v = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi, yeniden dene' }));
    if (!r.ok) throw new Error(v.error || 'Hata');
    return v;
  }
  async function bak(k: Kart) {
    degis(k.id, { bekle: true, hata: '' });
    try { const v = await sor({ is: 'resimBak', grup: k.id, tohum: k.tohum }); degis(k.id, { bekle: false, resim: v.resim, dosyalar: v.dosyalar, tohum: k.tohum }); }
    catch (e: any) { degis(k.id, { bekle: false, hata: e.message }); }
  }
  async function basla() {
    setIs('hazirla'); setMesaj('');
    try {
      const v = await sor({ is: 'resimler' });
      const yeni: Kart[] = v.resimler.filter((x: any) => !x.var).map((x: any) => ({ id: x.id, ad: x.ad, tohum: 1, al: true, bekle: true }));
      setYer(v.yer);
      if (!yeni.length) { setMesaj('Bütün klasör resimleri zaten ilanda.'); yaz([]); return; }
      // Yer azsa "nasil indirilir" once gelir, sondaki klasorler secilmemis baslar
      const nasil = yeni.length - 1;
      yaz(yeni.map((x, i) => ({ ...x, al: i === nasil || i < v.yer - 1 })));
      const sira = [...yeni];
      await Promise.all([0, 1].map(async () => { for (let k = sira.shift(); k; k = sira.shift()) await bak(k); }));
    } catch (e: any) { setMesaj(e.message); }
    finally { setIs(''); }
  }
  async function ekle() {
    const secili = son.current.filter((x) => x.al && x.dosyalar && !x.eklendi);
    if (!window.confirm(secili.length + ' resim ilanın sonuna eklenecek. İlan yayındaysa hemen görünür. Ekleyeyim mi?')) return;
    setMesaj('');
    let n = 0;
    try {
      for (const k of secili) {
        setIs('Ekleniyor ' + (n + 1) + ' / ' + secili.length);
        await sor({ is: 'resimEkle', grup: k.id, dosyalar: k.dosyalar });
        degis(k.id, { eklendi: true });
        n++;
      }
      setMesaj(n + ' resim ilana eklendi ✓');
      onBitti();
    } catch (e: any) { setMesaj((n ? n + ' resim eklendi, sonra durdu: ' : '') + e.message + ' Yeniden basınca kaldığı yerden sürer.'); }
    setIs('');
  }

  const secili = (l || []).filter((x) => x.al && x.dosyalar && !x.eklendi).length;
  const bekleyen = (l || []).filter((x) => x.bekle).length;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {!l && <button style={{ ...dugme(PEMBE), opacity: is ? 0.6 : 1 }} disabled={!!is} onClick={basla}>{is ? 'Hazırlanıyor…' : 'Klasör resimlerini hazırla'}</button>}
      {l && l.length > 0 && <p style={{ margin: 0, fontSize: 14, color: '#444' }}>Etsy’ye daha bir şey gitmedi. Beğenmediğini değiştir ya da çıkar. İlanda {yer} resimlik yer var.</p>}
      {l && l.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
          {l.map((k) => (
            <div key={k.id} style={{ border: '1px solid #e8e0d5', borderRadius: 10, overflow: 'hidden', opacity: k.al || k.eklendi ? 1 : 0.45, minWidth: 0 }}>
              <div style={{ aspectRatio: '1', background: '#f6f1ea', display: 'grid', placeItems: 'center', fontSize: 13, color: '#666', textAlign: 'center' }}>
                {k.resim && !k.bekle ? <img src={k.resim} alt={k.ad} style={{ width: '100%', height: '100%', display: 'block' }} /> : <span style={{ padding: 8, color: k.hata ? '#b00' : '#666' }}>{k.hata || 'Hazırlanıyor…'}</span>}
              </div>
              <div style={{ padding: 8, display: 'grid', gap: 6 }}>
                <b style={{ fontSize: 13, overflowWrap: 'anywhere' }}>{k.ad}</b>
                {k.eklendi ? <span style={{ color: YESIL, fontSize: 14, fontWeight: 700 }}>Eklendi ✓</span> : (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button style={kucuk} disabled={!!is || k.bekle} onClick={() => bak({ ...k, tohum: k.tohum + 1 })}>{k.hata ? 'Dene' : 'Değiştir'}</button>
                    <button style={kucuk} disabled={!!is} onClick={() => degis(k.id, { al: !k.al })}>{k.al ? 'Çıkar' : 'Geri al'}</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {mesaj && <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: /✓|zaten/.test(mesaj) ? YESIL : '#b00' }}>{mesaj}</p>}
      {secili > 0 && <button style={{ ...dugme(YESIL), opacity: is || bekleyen || secili > yer ? 0.6 : 1 }} disabled={!!is || bekleyen > 0 || secili > yer} onClick={ekle}>{is && is !== 'hazirla' ? is : bekleyen ? bekleyen + ' resim hazırlanıyor…' : secili > yer ? 'En çok ' + yer + ' resim seçebilirsin' : secili + ' resmi ilana ekle'}</button>}
    </div>
  );
}
