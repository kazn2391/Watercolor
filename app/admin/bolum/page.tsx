'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { istek } from '../bundle/istek';

const PW_KEY = 'suzy_uret_pw'; // Uret sayfasiyla ayni sifre
const PEMBE = '#c2187f';
const YESIL = '#1b7f3b';
const kart: React.CSSProperties = { background: 'white', borderRadius: 14, padding: 16, marginBottom: 14, border: '1px solid #e8e0d5' };
const dugme = (renk = '#0b0b0b', yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, width: '100%', display: 'block', boxSizing: 'border-box' });
const girdi: React.CSSProperties = { width: '100%', padding: 12, fontSize: 16, border: '1px solid #ddd', borderRadius: 10, boxSizing: 'border-box', background: 'white', color: '#1c1613' };
const SUREN = ['okunuyor', 'uygulaniyor', 'geri'];
const say = (n: number) => (n || 0).toLocaleString('tr-TR');

export default function BolumSayfasi() {
  const [pw, setPw] = useState('');
  const [girdiPw, setGirdiPw] = useState('');
  const [d, setD] = useState<any>(null);
  const [mesaj, setMesaj] = useState('');
  const [acik, setAcik] = useState('');
  const [ic, setIc] = useState<any[] | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const var_ = useRef(true);

  const sor = useCallback(async (p: string, yol = '', govde?: any) => {
    const r = await istek('/api/bolum' + yol, { method: govde ? 'POST' : 'GET', headers: { 'x-admin-key': p, 'Content-Type': 'application/json' }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
    const v = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi, sayfayı yenile' }));
    if (!r.ok) throw new Error(v.error || 'Hata');
    return v;
  }, []);
  /** Is surdukce ilerlemeyi sorar, bitince butun listeyi alir. */
  const izle = useCallback(async (p: string, v: any) => {
    setD(v);
    while (SUREN.includes(v.durum) && !v.durmus && var_.current) {
      await new Promise((o) => setTimeout(o, 4000));
      const h = await sor(p, '?hafif=1');
      v = SUREN.includes(h.durum) && !h.durmus ? { ...v, ...h } : await sor(p);
      if (var_.current) setD(v);
    }
    setMesaj(v.hata || '');
  }, [sor]);

  useEffect(() => { var_.current = true; try { const p = localStorage.getItem(PW_KEY) || ''; setPw(p); setGirdiPw(p); } catch (e) {} return () => { var_.current = false; }; }, []);
  useEffect(() => { if (pw) sor(pw).then((v) => izle(pw, v)).catch((e) => { setMesaj(e.message); setD(null); }); }, [pw, sor, izle]);

  async function yap(is: 'denetle' | 'uygula' | 'geri') {
    if (is === 'uygula' && !window.confirm('Bölüm adları değişecek ve ' + say(d.toplam) + ' ilan yeni bölümüne taşınacak. Başlık, etiket, fiyat ve resimler değişmez. Başlayayım mı?')) return;
    if (is === 'geri' && !window.confirm('Eski bölüm adları ve ilanların eski yerleri geri gelsin mi?')) return;
    setMesgul(true); setMesaj(''); setAcik('');
    try { const v = await sor(pw, '', { is }); setMesgul(false); await izle(pw, v); } catch (e: any) { setMesaj(e.message); }
    setMesgul(false);
  }
  async function ac(id: string) {
    if (acik === id) { setAcik(''); return; }
    setAcik(id); setIc(null);
    try { setIc((await sor(pw, '?ic=' + id)).ilanlar); } catch (e: any) { setMesaj(e.message); }
  }
  async function tasi(no: number, id: string) {
    try { const v = await sor(pw, '', { is: 'degistir', no, id }); setD(v); setIc((l) => (l || []).filter((x) => x.no !== no)); } catch (e: any) { setMesaj(e.message); }
  }

  if (!d) return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <div style={kart}>
        <h1 style={{ fontSize: 22, margin: '0 0 12px' }}>Dükkân bölümleri</h1>
        <label htmlFor="blm-sifre" style={{ fontSize: 14 }}>Admin şifresi (Üret sayfasındakiyle aynı)</label>
        <input id="blm-sifre" type="password" value={girdiPw} onChange={(e) => setGirdiPw(e.target.value)} style={{ ...girdi, margin: '6px 0 8px' }} />
        <button style={dugme()} disabled={!girdiPw} onClick={() => { setMesaj(''); try { localStorage.setItem(PW_KEY, girdiPw); } catch (e) {} if (girdiPw === pw) sor(pw).then((v) => izle(pw, v)).catch((e) => setMesaj(e.message)); else setPw(girdiPw); }}>Gir</button>
        <p role="status" style={{ color: mesaj ? '#c00' : '#666', marginBottom: 0 }}>{mesaj || (pw ? 'Açılıyor…' : '')}</p>
      </div>
    </div>
  );

  const surer = SUREN.includes(d.durum) && !d.durmus, tasiyor = ['uygulaniyor', 'geri'].includes(d.durum), yarim = d.durum === 'durdu' || (tasiyor && d.durmus);
  const liste: any[] = d.bolumler || [], oran = d.toplam ? Math.round((100 * (d.n || 0)) / d.toplam) : 0;
  return (
    <div style={{ padding: 12, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif', color: '#1c1613' }}>
      <h1 style={{ fontSize: 24, margin: '6px 4px 4px' }}>Dükkân bölümleri</h1>
      <p style={{ margin: '0 4px 12px', fontSize: 14, color: '#555', lineHeight: 1.45 }}>SuzyFlowArt’taki bütün ilanları 20 aranabilir bölüme dağıtır. Yalnız bölüm değişir; başlık, etiket, fiyat ve resimlere dokunmaz.</p>
      <div style={{ ...kart, border: '2px solid ' + PEMBE, display: 'grid', gap: 10 }}>
        {d.durum === 'hazir' && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}><b>{say(d.ilan)} ilana bakıldı, {say(d.toplam)} tanesi yer değiştirecek.</b>{d.bolumsuz > 0 && ' ' + say(d.bolumsuz) + ' ilanın hiç bölümü yokmuş.'} Aşağıda bölüme dokun, içini gör.</p>}
        {d.durum === 'bitti' && <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: YESIL }}>Dükkân düzenlendi ✓ {say(d.toplam)} ilan yerleşti.</p>}
        {d.durum === 'geri_alindi' && <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Eski düzen geri geldi.</p>}
        {surer && (
          <div role="status">
            <p style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 600 }}>{d.durum === 'okunuyor' ? 'Bütün ilanlar okunuyor, 1 dakika kadar sürer…' : (d.adim || 'Başlıyor') + (d.toplam ? ' · ' + say(d.n) + ' / ' + say(d.toplam) : '…')}</p>
            {tasiyor && <div style={{ height: 10, borderRadius: 5, background: '#eee', overflow: 'hidden' }}><div style={{ width: oran + '%', height: '100%', background: YESIL }} /></div>}
            {tasiyor && <p style={{ margin: '8px 0 0', fontSize: 14, color: '#555' }}>6-8 dakika sürer. Sayfayı kapatabilirsin, sunucuda devam eder.</p>}
          </div>
        )}
        {d.atlanan?.length > 0 && !surer && <p style={{ margin: 0, fontSize: 14, color: '#a60' }}>{d.atlanan.length} ilanı Etsy kabul etmedi. “Yeniden denetle”ye basınca bir daha denenir.</p>}
        {d.durum === 'hazir' && d.toplam > 0 && <button style={{ ...dugme(YESIL), opacity: mesgul ? 0.6 : 1 }} disabled={mesgul} onClick={() => yap('uygula')}>Beğendim, dükkâna uygula</button>}
        {yarim && <button style={dugme(YESIL)} disabled={mesgul} onClick={() => yap(d.yon === 'geri' ? 'geri' : 'uygula')}>Devam et</button>}
        {!surer && !yarim && <button style={dugme(['yok', 'hata', 'geri_alindi'].includes(d.durum) ? PEMBE : '#eee', ['yok', 'hata', 'geri_alindi'].includes(d.durum) ? 'white' : '#222')} disabled={mesgul} onClick={() => yap('denetle')}>{['yok', 'geri_alindi'].includes(d.durum) ? 'Dükkânı denetle' : 'Yeniden denetle'}</button>}
        {(d.durum === 'bitti' || (yarim && d.yon !== 'geri')) && <button style={dugme('#eee', '#222')} disabled={mesgul} onClick={() => yap('geri')}>Eski düzene dön</button>}
        {mesaj && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#b00' }}>{mesaj}</p>}
      </div>

      {liste.map((b) => (
        <div key={b.id} style={{ ...kart, padding: 0, marginBottom: 8, overflow: 'hidden' }}>
          <button onClick={() => ac(b.id)} aria-expanded={acik === b.id} style={{ width: '100%', background: 'none', border: 'none', padding: '12px 14px', textAlign: 'left', display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', minHeight: 56, color: '#1c1613' }}>
            <span style={{ minWidth: 0 }}>
              <b style={{ fontSize: 16, display: 'block' }}>{b.ad}</b>
              <span style={{ fontSize: 13, color: '#666' }}>{b.tr}{b.yeni ? ' · yeni bölüm' : b.eskiAd && b.eskiAd !== b.ad ? ' · eskiden “' + b.eskiAd + '”' : ''}</span>
            </span>
            <b style={{ fontSize: 16, whiteSpace: 'nowrap' }}>{say(b.adet)} {acik === b.id ? '▴' : '▾'}</b>
          </button>
          {acik === b.id && (
            <div style={{ borderTop: '1px solid #eee', padding: '4px 14px 12px' }}>
              {!ic ? <p style={{ fontSize: 14, color: '#666' }}>Açılıyor…</p> : ic.map((x) => (
                <div key={x.no} style={{ padding: '10px 0', borderBottom: '1px solid #f2ede6' }}>
                  <a href={'https://www.etsy.com/listing/' + x.no} target="_blank" rel="noopener noreferrer" style={{ fontSize: 14, color: '#1c1613', lineHeight: 1.4, overflowWrap: 'anywhere' }}>{!x.emin && '❓ '}{x.t}</a>
                  {d.durum === 'hazir' && (
                    <select aria-label="Başka bölüme taşı" value={b.id} onChange={(e) => tasi(x.no, e.target.value)} style={{ ...girdi, padding: 8, marginTop: 6, color: '#555' }}>
                      {liste.map((q) => <option key={q.id} value={q.id}>{q.ad}</option>)}
                    </select>
                  )}
                </div>
              ))}
              {ic && !ic.length && <p style={{ fontSize: 14, color: '#666' }}>Boş</p>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
