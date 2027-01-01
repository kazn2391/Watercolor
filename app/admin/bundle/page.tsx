'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { gonder, istek } from './istek';
import Ana from './ana';
import Resimler from './resimler';
import Video from './video';
import Whole from './whole';

const PW_KEY = 'suzy_uret_pw'; // Uret sayfasiyla ayni sifre
const PEMBE = '#c2187f';
const YESIL = '#1b7f3b';
const kart: React.CSSProperties = { background: 'white', borderRadius: 14, padding: 16, marginBottom: 14, border: '1px solid #e8e0d5' };
const dugme = (renk = '#0b0b0b', yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box', width: '100%', display: 'block' });
const girdi: React.CSSProperties = { width: '100%', padding: 12, fontSize: 16, border: '1px solid #ddd', borderRadius: 10, boxSizing: 'border-box', background: 'white', color: '#1c1613' };
const say = (n: number) => n.toLocaleString('tr-TR');

export default function BundleSayfasi() {
  const [pw, setPw] = useState('');
  const [girdiPw, setGirdiPw] = useState('');
  const [d, setD] = useState<any>(null);
  const [mesaj, setMesaj] = useState('');
  const [is, setIs] = useState('');
  const [ilerleme, setIlerleme] = useState('');
  const dur = useRef(false);

  useEffect(() => { try { const p = localStorage.getItem(PW_KEY) || ''; setPw(p); setGirdiPw(p); } catch (e) {} }, []);
  const oku = useCallback(async (p: string) => {
    try {
      const r = await istek('/api/bundle', { headers: { 'x-admin-key': p } });
      const v = await r.json();
      if (!r.ok) { setMesaj(v.error || 'Hata'); if (r.status === 401) setD(null); return; }
      setD(v);
    } catch (e) { setMesaj('Bağlantı yok, sayfayı yenile'); }
  }, []);
  useEffect(() => { if (pw) oku(pw); }, [pw, oku]);
  // Telefonda acik kalan eski sayfa: geri donunce yeni surum varsa kendini yeniler (is surerken degil)
  const mesgul = useRef(false);
  mesgul.current = !!is;
  useEffect(() => {
    const bak = async () => {
      if (document.visibilityState !== 'visible' || mesgul.current) return;
      try { const v = await (await fetch('/api/surum', { cache: 'no-store' })).json(); if (v.surum && process.env.SURUM && v.surum !== process.env.SURUM && !mesgul.current) window.location.reload(); } catch (e) {}
    };
    document.addEventListener('visibilitychange', bak);
    return () => document.removeEventListener('visibilitychange', bak);
  }, []);

  async function yap(k: any, ne: 'dene' | 'diz' | 'taslak' | 'unut') {
    if (is) return;
    dur.current = false;
    setIs(k.id + ne); setMesaj(''); setIlerleme('Başlıyor…');
    try {
      for (let tur = 0; tur < 60 && !dur.current; tur++) {
        const v = await gonder(pw, { is: ne, id: k.id }, setIlerleme);
        setIlerleme(ne === 'taslak' ? v.yazi || '' : v.toplam ? v.dizili + ' / ' + v.toplam + ' set' : '');
        if (!v.devam) {
          if (ne === 'dene') setMesaj('3 set kondu. "Müşteri gibi aç" ile klasöre bak.');
          if (ne === 'diz') setMesaj(k.ad + ' hazır: ' + v.dizili + ' set dizildi.');
          if (ne === 'taslak') setMesaj('Taslak Etsy’de. Bak, beğenirsen sen yayınla.');
          break;
        }
      }
      if (dur.current) setMesaj('Durdu. Yeniden basınca kaldığı yerden sürer.');
    } catch (e: any) { setMesaj(e.message); }
    await oku(pw);
    setIs(''); setIlerleme('');
  }

  if (!d) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
        <div style={kart}>
          <h1 style={{ fontSize: 22, margin: '0 0 12px' }}>Bundle yap</h1>
          <label htmlFor="bnd-sifre" style={{ fontSize: 14 }}>Admin şifresi (Üret sayfasındakiyle aynı)</label>
          <input id="bnd-sifre" type="password" value={girdiPw} onChange={(e) => setGirdiPw(e.target.value)} style={{ ...girdi, margin: '6px 0 8px' }} />
          <button style={dugme()} disabled={!girdiPw} onClick={() => { setMesaj(''); try { localStorage.setItem(PW_KEY, girdiPw); } catch (e) {} if (girdiPw === pw) oku(girdiPw); else setPw(girdiPw); }}>Gir</button>
          <p role="status" style={{ color: mesaj ? '#c00' : '#666', marginBottom: 0 }}>{mesaj || (pw ? 'Drive okunuyor, 10 saniye sürebilir…' : '')}</p>
        </div>
      </div>
    );
  }
  return (
    <div style={{ padding: 12, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif', color: '#1c1613' }}>
      <h1 style={{ fontSize: 24, margin: '6px 4px 4px' }}>Bundle yap</h1>
      <p style={{ margin: '0 4px 12px', fontSize: 14, color: '#555' }}>Drive’da {say(d.toplamSet)} set, yaklaşık {say(d.toplamCizim)} çizim. Setlerin yeri değişmez, yalnız kısayol konur.</p>
      {mesaj && <div role="status" style={{ ...kart, background: '#fff7d6', position: 'sticky', top: 60, zIndex: 5 }}>{mesaj}</div>}
      <Whole pw={pw} />
      {d.paketler.map((k: any) => {
        const benim = is.startsWith(k.id) && ['dene', 'diz', 'taslak', 'unut'].includes(is.slice(k.id.length));
        return (
          <article key={k.id} style={kart}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}>
              <h2 style={{ fontSize: 18, margin: 0, minWidth: 0, overflowWrap: 'anywhere' }}>{k.tr}</h2>
              <b style={{ fontSize: 13, whiteSpace: 'nowrap', color: k.taslakTamam || k.tamam ? YESIL : k.dizili ? PEMBE : '#666' }}>{k.taslakTamam ? 'Etsy’de ✓' : k.tamam ? 'Dizildi ✓' : k.dizili ? k.dizili + ' / ' + k.set : 'Başlamadı'}</b>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: '#444' }}>{k.ad} · gerçekte {say(k.cizim)} çizim, {say(k.set)} set · {say(k.png)} PNG</p>
            {!k.yeterli && <p style={{ color: '#a60', fontSize: 14, margin: '6px 0 0' }}>Sayı daha yetmiyor, taslak açılmaz.</p>}
            {k.hata && <p role="alert" style={{ color: '#b00', fontSize: 14, margin: '6px 0 0' }}>{k.hata}</p>}
            <details style={{ margin: '8px 0' }}>
              <summary style={{ minHeight: 32, fontSize: 15 }}>{k.gruplar.length} alt klasör</summary>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.7 }}>{k.gruplar.map((g: any) => <li key={g.ad}>{g.ad} ({g.set} set)</li>)}</ul>
            </details>
            <div style={{ display: 'grid', gap: 8 }}>
              {k.klasorId && <a href={'https://drive.google.com/drive/folders/' + k.klasorId} target="_blank" rel="noopener noreferrer" style={dugme('#eee', '#222')}>Müşteri gibi aç</a>}
              {!k.dizili && <button style={{ ...dugme('#eee', '#222'), opacity: is && !benim ? 0.5 : 1 }} disabled={!!is} onClick={() => yap(k, 'dene')}>{is === k.id + 'dene' ? ilerleme : 'Önce 3 setle dene'}</button>}
              {!k.tamam && <button style={{ ...dugme(PEMBE), opacity: is && !benim ? 0.5 : 1 }} disabled={!!is} onClick={() => yap(k, 'diz')}>{is === k.id + 'diz' ? ilerleme : k.dizili ? 'Kalan ' + Math.max(0, k.set - k.dizili) + ' seti diz' : 'Hepsini diz'}</button>}
              {k.tamam && !k.taslakTamam && !k.listingId && (k.ana || !k.resimHazir) && <Ana id={k.id} pw={pw} var_={k.ana} kilit={!!is} onBitti={() => oku(pw)} />}
              {k.tamam && !k.taslakTamam && k.resimHazir && <button style={{ ...dugme(YESIL), opacity: (is && !benim) || !k.yeterli ? 0.5 : 1 }} disabled={!!is || !k.yeterli} onClick={() => yap(k, 'taslak')}>{is === k.id + 'taslak' ? ilerleme : k.listingId ? 'Taslağı tamamla' : 'Etsy taslağı aç ($' + k.fiyat.toFixed(2) + ')'}</button>}
              {k.taslakTamam && <a href={'https://www.etsy.com/your/shops/me/listing-editor/edit/' + k.listingId} target="_blank" rel="noopener noreferrer" style={dugme(YESIL)}>Etsy’de aç</a>}
              {k.taslakTamam && <Video id={k.id} pw={pw} var_={k.video} onBitti={() => oku(pw)} />}
              {k.taslakTamam && <Resimler id={k.id} pw={pw} onBitti={() => oku(pw)} />}
              {k.listingId > 0 && <button style={{ background: 'none', border: 'none', color: '#777', fontSize: 14, minHeight: 40, textDecoration: 'underline' }} disabled={!!is} onClick={() => { if (window.confirm('Etsy’deki taslağı sildiysen bas. Yeniden taslak açabilirsin.')) yap(k, 'unut'); }}>Taslağı sildim, yeniden açacağım</button>}
              {benim && is.endsWith('diz') && <button style={{ background: 'none', border: 'none', color: '#777', fontSize: 14, minHeight: 40, textDecoration: 'underline' }} onClick={() => { dur.current = true; }}>Durdur</button>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
