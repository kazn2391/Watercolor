'use client';

import { useCallback, useEffect, useState } from 'react';

const PW_KEY = 'suzy_uret_pw'; // Uret sayfasiyla ayni sifre
const KIRMIZI = '#e60023';
const kart: React.CSSProperties = { background: 'white', borderRadius: 14, padding: 16, marginBottom: 14, border: '1px solid #e8e0d5' };
const dugme = (renk = '#0b0b0b', yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, textDecoration: 'none', display: 'inline-block', textAlign: 'center', boxSizing: 'border-box' });
const girdi: React.CSSProperties = { width: '100%', padding: 12, fontSize: 16, border: '1px solid #ddd', borderRadius: 10, marginBottom: 8, boxSizing: 'border-box' };

export default function PinterestSayfasi() {
  const [pw, setPw] = useState('');
  const [girdiPw, setGirdiPw] = useState('');
  const [v, setV] = useState<any>(null);
  const [mesaj, setMesaj] = useState('');
  const [is, setIs] = useState('');
  const [acilan, setAcilan] = useState<string[]>([]);

  useEffect(() => { try { setPw(localStorage.getItem(PW_KEY) || ''); } catch (e) {} }, []);
  const oku = useCallback(async (sifre: string) => {
    if (!sifre) return;
    try {
      const r = await fetch('/api/pinterest/gunluk', { headers: { 'x-admin-key': sifre }, cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) { setMesaj(d.error || 'Hata'); if (r.status === 401) setV(null); return; }
      setV(d);
    } catch (e) { setMesaj('Bağlantı yok, sayfayı yenile'); }
  }, []);
  useEffect(() => { oku(pw); }, [pw, oku]);

  async function yap(ad: string, govde: any, sonra?: (d: any) => void) {
    if (is) return;
    setIs(ad);
    setMesaj('');
    try {
      const r = await fetch('/api/pinterest/gunluk', { method: 'POST', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
      const d = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi' }));
      if (!r.ok) throw new Error(d.error || 'Hata');
      if (sonra) sonra(d);
      await oku(pw);
    } catch (e: any) { setMesaj(e.message); }
    setIs('');
  }
  async function kopyala(metin: string, ne: string) {
    try { await navigator.clipboard.writeText(metin); setMesaj(ne + ' kopyalandı'); } catch (e) { setMesaj('Kopyalanamadı, yazıya basılı tut'); }
  }

  if (!v) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
        <div style={kart}>
          <h1 style={{ fontSize: 22, margin: '0 0 12px' }}>Pinterest</h1>
          <label htmlFor="pin-sifre" style={{ fontSize: 14 }}>Admin şifresi (Üret sayfasındakiyle aynı)</label>
          <input id="pin-sifre" type="password" value={girdiPw} onChange={(e) => setGirdiPw(e.target.value)} style={{ ...girdi, marginTop: 6 }} />
          <button style={{ ...dugme(), width: '100%' }} disabled={!girdiPw} onClick={() => {
            setMesaj('');
            try { localStorage.setItem(PW_KEY, girdiPw); } catch (e) {}
            if (girdiPw === pw) oku(girdiPw); else setPw(girdiPw);
          }}>Gir</button>
          {mesaj && <p role="status" style={{ color: '#c00', marginBottom: 0 }}>{mesaj}</p>}
        </div>
      </div>
    );
  }

  if (v.durdu) return (
    <div style={{ padding: 12, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif', color: '#1c1613' }}>
      <h1 style={{ fontSize: 24, margin: '6px 4px 12px' }}>Pinterest</h1>
      <div style={{ ...kart, fontSize: 15, lineHeight: 1.55 }}>
        <b>Paylaşım şimdilik durduruldu.</b>
        <p style={{ margin: '8px 0 0' }}>Etsy’nin yeni şartları, Etsy bağlantısından gelen bilgiyi pazarlama sitelerine bağlamayı yasaklıyor. Resimleri Drive’dan alan hali hazır olunca yeniden açılacak. Eski pinlerin yerinde duruyor.</p>
      </div>
    </div>
  );
  const biten = v.pinler.filter((p: any) => p.status === 'paylasildi').length;
  return (
    <div style={{ padding: 12, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif', color: '#1c1613' }}>
      <h1 style={{ fontSize: 24, margin: '6px 4px 4px' }}>Pinterest</h1>
      <p style={{ margin: '0 4px 14px', color: '#666', fontSize: 14 }}>Bugünün paylaşımları: <b>{biten}/{v.ayar.adet}</b>. Hepsini aynı anda değil, gün içine yayarak paylaş.</p>
      {mesaj && <div role="status" style={{ ...kart, background: '#fff7d6', position: 'sticky', top: 60, zIndex: 5 }}>{mesaj}</div>}

      {v.pinler.length === 0 && (
        <div style={kart}>
          <p style={{ marginTop: 0 }}>Bugünün listesi henüz hazırlanmadı. Her sabah kendiliğinden hazırlanır.</p>
          <button style={{ ...dugme(KIRMIZI), width: '100%' }} disabled={!!is} onClick={() => yap('hazirla', { is: 'hazirla' })}>{is === 'hazirla' ? 'Hazırlanıyor… (yarım dakika)' : 'Bugünün paylaşımlarını hazırla'}</button>
        </div>
      )}

      {v.pinler.map((p: any, i: number) => {
        const bitti = p.status === 'paylasildi' || p.status === 'gecildi';
        return (
          <article key={p.id} style={{ ...kart, opacity: bitti ? 0.6 : 1 }}>
            <div style={{ display: 'flex', gap: 14 }}>
              <a href={p.resim} target="_blank" rel="noopener noreferrer" style={{ flex: '0 0 38%', maxWidth: 200 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.resim} alt={p.baslik} style={{ width: '100%', aspectRatio: '2 / 3', objectFit: 'cover', borderRadius: 12, background: '#f3efe9', display: 'block' }} />
              </a>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, color: '#777' }}>{i + 1}. paylaşım · {p.dukkan === 2 ? 'SuzyLineArtStudio' : 'SuzyFlowArt'}</div>
                <h2 style={{ fontSize: 16, margin: '4px 0 6px' }}>{p.baslik}</h2>
                <p style={{ fontSize: 13, color: '#555', margin: '0 0 8px' }}>{p.aciklama}</p>
                <p style={{ fontSize: 13, margin: 0 }}>Pano: <b>{p.pano}</b></p>
              </div>
            </div>
            {p.error && <p style={{ color: '#b00', fontSize: 13 }}>{p.error}</p>}
            {bitti ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                <b style={{ color: p.status === 'paylasildi' ? '#1b7f3b' : '#777' }}>{p.status === 'paylasildi' ? 'Paylaşıldı ✓' : 'Geçildi'}</b>
                <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap('d', { is: 'durum', id: p.id, durum: 'bekliyor' })}>Geri al</button>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <a href={p.paylas} target="_blank" rel="noopener noreferrer" onClick={() => setAcilan([...acilan, p.id])} style={{ ...dugme(KIRMIZI), flex: 1 }}>Pinterest’te paylaş</a>
                  {acilan.includes(p.id)
                    ? <button style={{ ...dugme('#1b7f3b'), flex: 1 }} disabled={!!is} onClick={() => yap('d', { is: 'durum', id: p.id, durum: 'paylasildi' })}>Paylaştım</button>
                    : <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap('d', { is: 'durum', id: p.id, durum: 'gecildi' })}>Geç</button>}
                </div>
                <details style={{ marginTop: 10, fontSize: 14 }}>
                  <summary style={{ minHeight: 28, color: '#555' }}>Düğme çalışmazsa elle paylaş</summary>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                    <a href={p.resim} download="pin.jpg" style={dugme('#eee', '#222')}>Resmi indir</a>
                    <button style={dugme('#eee', '#222')} onClick={() => kopyala(p.baslik, 'Başlık')}>Başlık</button>
                    <button style={dugme('#eee', '#222')} onClick={() => kopyala(p.aciklama, 'Açıklama')}>Açıklama</button>
                    <button style={dugme('#eee', '#222')} onClick={() => kopyala(p.link, 'Link')}>Link</button>
                    <button style={dugme('#1b7f3b')} disabled={!!is} onClick={() => yap('d', { is: 'durum', id: p.id, durum: 'paylasildi' })}>Paylaştım</button>
                  </div>
                </details>
              </>
            )}
          </article>
        );
      })}

      {v.pinler.length > 0 && biten < v.ayar.adet && (
        <button style={{ ...dugme('#fff', '#222'), border: '1px solid #ddd', width: '100%', marginBottom: 14 }} disabled={!!is} onClick={() => yap('hazirla', { is: 'hazirla', yeniden: true })}>{is === 'hazirla' ? 'Hazırlanıyor…' : 'Beğenmedim, başka ilanlar seç'}</button>
      )}

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 10px' }}>Ayarlar</h2>
        <label htmlFor="pin-adet" style={{ fontSize: 14 }}>Günde kaç paylaşım</label>
        <select id="pin-adet" value={v.ayar.adet} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', adet: Number(e.target.value) })} style={{ ...girdi, marginTop: 4 }}>
          {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <label htmlFor="pin-hedef" style={{ fontSize: 14 }}>Dokunan nereye gitsin</label>
        <select id="pin-hedef" value={v.ayar.hedef} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', hedef: e.target.value })} style={{ ...girdi, marginTop: 4 }}>
          <option value="etsy">Doğrudan Etsy ilanına</option>
          <option value="site">Önce watercolorclipart.org’a</option>
        </select>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, marginTop: 8 }}>
          <input type="checkbox" checked={v.ayar.otomatik} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', otomatik: e.target.checked })} style={{ width: 22, height: 22, flexShrink: 0 }} />
          <span><b>Kendisi paylaşsın</b><br /><span style={{ fontSize: 13, color: '#777' }}>Pinterest “Standard access” verdikten sonra aç. Önce açarsan paylaşımları yalnız sen görürsün.</span></span>
        </label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap('bag', { is: 'baglanti' }, (d) => setMesaj('Bağlı hesap: ' + d.hesap))}>Bağlantıyı dene</button>
          <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap('bagla', { is: 'bagla' }, (d) => { window.location.href = d.url; })}>Pinterest’i bağla</button>
        </div>
      </section>
    </div>
  );
}
