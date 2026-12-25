'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const PW_KEY = 'suzy_uret_pw'; // Uret sayfasiyla ayni sifre
const PEMBE = '#ff5fc4';
const YESIL = '#c3ff4d';
const DURUM: Record<string, string> = {
  bak: 'Çizimlere bakılıyor, en uygunları seçiliyor', uygunsuz: 'Bu çizimler uygun değil', yapiliyor: 'Ajanda, setler, kapaklar ve video yapılıyor (2-4 dakika)',
  hazir: 'Hazır, kontrolünü bekliyor', taslak: 'Etsy taslakları açılıyor (3-4 dakika)', bitti: 'Taslaklar açıldı', hata: 'Yarım kaldı',
};
const MESGUL = ['bak', 'yapiliyor', 'taslak'];
const URUN: Record<string, string> = { ajanda: 'Ajanda', okuma: 'Okuma seti', kit: 'Süsleme kiti', paket: '3’ü 1 arada', buyuk: 'Büyük paket (3 tema)', model: 'Çok satan modeller' };
const PARCA: Record<string, string> = {
  pazar: 'Ajanda (Pazar)', pazartesi: 'Ajanda (Pazartesi)', okuma: 'Okuma seti', kit: 'Süsleme kiti', cikartma: 'Çıkartmalar', gajanda: 'Ajanda görselleri',
  gokuma: 'Okuma görselleri', gkit: 'Kit görselleri', gpaket: 'Paket kapağı', video: 'Video', bkapak: 'Büyük kapak', bpdf: 'İndirme dosyası', kilavuz: 'Nasıl kullanılır dosyası',
};

// Kursat'in kendi anlattigi (25 Aralik 2026), Ingilizceye cevrilmis hali. Okuyup kaydetmeden hicbir yere girmez.
const ANLATTIGIN_AJANDA = `You can use it in GoodNotes, Notability, Noteshelf, Samsung Notes or Xodo.
I tried it on my phone. First I opened my notes app, then I added the planner from the PDF option.
Before you tap the links, tap the book icon at the top.
Then you can tap the days and the months to move between pages.
Turn the book icon off and you can tap and write as normal.
You can also add any stickers you like on top.`;
const ANLATTIGIN_BASKI = `You can print the bookmarks on any paper, A4 size is fine.
Then cut them with scissors any way you like and punch the holes.
The rest is up to your own creative hands!`;

const kart: React.CSSProperties = { background: 'white', borderRadius: 14, padding: 16, marginBottom: 14, border: '1px solid #e8e0d5' };
const dugme = (renk = '#0b0b0b', yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700 });
const girdi: React.CSSProperties = { width: '100%', padding: 12, fontSize: 16, border: '1px solid #ddd', borderRadius: 10, marginBottom: 8, boxSizing: 'border-box' };
const izgara: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 8 };

export default function PaketSayfasi() {
  const [pw, setPw] = useState('');
  const [girdiPw, setGirdiPw] = useState('');
  const [v, setV] = useState<any>(null);
  const [acik, setAcik] = useState('');
  const [mesaj, setMesaj] = useState('');
  const [is, setIs] = useState('');
  const [link, setLink] = useState('');
  const [seciliSet, setSeciliSet] = useState('');
  const [sec, setSec] = useState<number[] | null>(null);
  const [tema, setTema] = useState({ ad: '', r: '#C62F35', g: '#4B7332' });
  const [buyutulen, setBuyutulen] = useState('');
  const [fiyat, setFiyat] = useState<Record<string, string>>({});
  const [metin, setMetin] = useState<{ a?: string; b?: string; c?: string }>({});
  const [bag, setBag] = useState<any>(null);
  const [duk, setDuk] = useState<any>(null);
  const [dukYazi, setDukYazi] = useState<any>(null);
  const [dukSor, setDukSor] = useState(false);
  const acikRef = useRef('');
  acikRef.current = acik;

  useEffect(() => { try { setPw(localStorage.getItem(PW_KEY) || ''); } catch (e) {} }, []);
  const oku = useCallback(async (sifre: string) => {
    if (!sifre) return;
    const istenen = acikRef.current;
    try {
      const r = await fetch('/api/paket' + (istenen ? '?paket=' + istenen : ''), { headers: { 'x-admin-key': sifre }, cache: 'no-store' });
      const d = await r.json();
      if (istenen !== acikRef.current) return;
      if (!r.ok) { setMesaj(d.error || 'Hata'); if (r.status === 401) setV(null); return; }
      setV(d);
    } catch (e) { setMesaj('Bağlantı yok, tekrar deneniyor'); }
  }, []);
  useEffect(() => { oku(pw); }, [pw, acik, oku]);
  const suruyor = (x: any) => x?.status === 'calisiyor' && Date.now() - new Date(x.updatedAt).getTime() < 6 * 60000;
  const mesgul = !!v && (v.arastirma.durum === 'calisiyor' || v.paketler.some((x: any) => MESGUL.includes(x.status) || Object.values(x.parca).some(suruyor)));
  useEffect(() => {
    if (!mesgul) return;
    const t = setInterval(() => oku(pw), 6000);
    return () => clearInterval(t);
  }, [mesgul, pw, oku]);

  async function yap(ad: string, govde: any, sonra?: (d: any) => void) {
    if (is) return;
    setIs(ad);
    setMesaj('');
    try {
      const r = await fetch('/api/paket', { method: 'POST', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
      const d = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi' }));
      if (!r.ok) throw new Error(d.error || 'Hata');
      if (sonra) sonra(d);
      await oku(pw);
    } catch (e: any) { setMesaj(e.message); }
    setIs('');
  }
  const paketeGit = (d: any) => { setAcik(d.id); setSec(null); };

  if (!v) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
        <div style={kart}>
          <h1 style={{ fontSize: 22, margin: '0 0 12px' }}>Ajanda paketleri</h1>
          <label htmlFor="paket-sifre" style={{ fontSize: 14 }}>Admin şifresi (Üret sayfasındakiyle aynı)</label>
          <input id="paket-sifre" type="password" value={girdiPw} onChange={(e) => setGirdiPw(e.target.value)} style={{ ...girdi, marginTop: 6 }} />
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

  const bosSet = v.setler.filter((s: any) => !s.yapildi);
  // Etsy izni dolduysa ham hata yerine tek dugme goster
  const izinMi = (m: any) => /Token refresh failed|not connected|Re-authorize|invalid_grant/i.test(String(m || ''));
  const temizHata = (m: any) => (izinMi(m) ? 'İkinci dükkânın Etsy izni dolmuş, yukarıdan yeniden bağla' : m);
  const kopuk = izinMi(mesaj) || v.paketler.some((p: any) => p.status === 'hazir' && izinMi(p.error));
  const bagla = () => yap('bagla', { is: 'bagla' }, (d) => { window.location.href = d.url; });
  const modelAd = (k: string) => v.modeller.find((m: any) => m.kod === k.replace(/^(taslak_)?m_/, ''))?.tr || k;
  const eskiDakika = (p: any) => (Date.now() - new Date(p.updatedAt).getTime()) / 60000;

  return (
    <div style={{ padding: 12, maxWidth: 900, margin: '0 auto', fontFamily: 'system-ui, sans-serif', color: '#1c1613' }}>
      <h1 style={{ fontSize: 24, margin: '6px 4px 4px' }}>Ajanda paketleri</h1>
      <p style={{ margin: '0 4px 14px', color: '#666', fontSize: 14 }}>Bir çizim setinden ajanda, okuma seti, süsleme kiti ve üçlü paket. Taslaklar ikinci dükkânda açılır, sen yayınlarsın.</p>
      {mesaj && !izinMi(mesaj) && <div role="status" style={{ ...kart, background: '#fff7d6' }}>{mesaj}</div>}
      {kopuk && (
        <div role="status" style={{ ...kart, background: '#fff0fa', border: '2px solid ' + PEMBE }}>
          <b>İkinci dükkânın Etsy izni dolmuş</b>
          <p style={{ fontSize: 14, margin: '6px 0 12px' }}>Bu tarayıcıda Etsy’ye <b>SuzyLineArtStudio</b> hesabıyla gir, sonra düğmeye bas ve Etsy sayfasında izin ver. Dönünce “Etsy taslağını aç”a yeniden bas.</p>
          <button style={{ ...dugme(PEMBE, '#0b0b0b'), width: '100%' }} disabled={!!is} onClick={bagla}>{is === 'bagla' ? 'Etsy açılıyor…' : 'İkinci dükkânı bağla'}</button>
        </div>
      )}

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 10px' }}>Yeni paket</h2>
        <label htmlFor="drive-link" style={{ fontSize: 14, fontWeight: 700 }}>Eski çizimlerinden</label>
        <input id="drive-link" placeholder="Drive klasör linkini yapıştır" value={link} onChange={(e) => setLink(e.target.value)} style={{ ...girdi, marginTop: 6 }} />
        <button style={{ ...dugme(PEMBE, '#0b0b0b'), width: '100%' }} disabled={!!is || !link.trim()} onClick={() => yap('ac', { is: 'ac', link }, (d) => { setLink(''); paketeGit(d); })}>
          {is === 'ac' ? 'Başlıyor…' : 'Bu klasörden paket yap'}
        </button>
        <p style={{ fontSize: 13, color: '#777', margin: '8px 0 18px' }}>Beyaz ya da saydam zeminli en az 5 çizim gerekir. Sistem uygun olanları kendisi seçer.</p>
        <label htmlFor="set-sec" style={{ fontSize: 14, fontWeight: 700 }}>Üret sayfasındaki setlerden</label>
        {bosSet.length === 0 ? <p style={{ fontSize: 14, color: '#666', margin: '6px 0 0' }}>Paketi yapılmamış hazır set yok.</p> : (
          <>
            <select id="set-sec" value={seciliSet} onChange={(e) => setSeciliSet(e.target.value)} style={{ ...girdi, marginTop: 6 }}>
              <option value="">Set seç</option>
              {bosSet.map((s: any) => <option key={s.id} value={s.id}>{s.no ? s.no + ' · ' : ''}{s.ad}</option>)}
            </select>
            <button style={{ ...dugme(), width: '100%' }} disabled={!!is || !seciliSet} onClick={() => yap('ac', { is: 'ac', setId: seciliSet }, (d) => { setSeciliSet(''); paketeGit(d); })}>Bu setten paket yap</button>
          </>
        )}
      </section>

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>Paketler</h2>
        {v.paketler.length === 0 && <p style={{ color: '#666', margin: 0 }}>Henüz paket yok.</p>}
        {v.paketler.map((p: any) => {
          const biten = Object.entries(p.parca).filter(([k, x]: any) => !k.startsWith('taslak_') && k !== 'kilavuz' && !k.startsWith('m_') && x.status === 'tamam').length;
          const taslaklar = Object.entries(p.parca).filter(([k]) => k.startsWith('taslak_') && !k.startsWith('taslak_m_')) as [string, any][];
          const surdur = p.status === 'hata' || (['bak', 'yapiliyor'].includes(p.status) && eskiDakika(p) > 6);
          return (
            <div key={p.id} style={{ borderTop: '1px solid #eee' }}>
              <button onClick={() => { setAcik(acik === p.id ? '' : p.id); setSec(null); setBuyutulen(''); }} aria-expanded={acik === p.id} style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '14px 0', fontSize: 15, color: 'inherit' }}>
                <b>{p.no ? p.no + ' · ' : ''}{p.tip === 'buyuk' ? p.ad : p.tema?.ad || p.ad}</b>
                <div style={{ fontSize: 13, color: ['hata', 'uygunsuz'].includes(p.status) ? '#b00' : '#666', marginTop: 3 }}>
                  {p.status === 'hazir' && !p.error && v.ayar.otoTaslak && !p.eskiSurum ? 'Hazır. Taslakları gün içinde kendiliğinden açılacak' : DURUM[p.status] || p.status}{p.status === 'yapiliyor' && acik === p.id && p.tip !== 'buyuk' ? ' · ' + biten + '/' + v.parcaSay : ''}{p.error ? ': ' + temizHata(p.error) : ''}{p.status === 'uygunsuz' && p.neden ? ': ' + p.neden : ''}
                </div>
              </button>
              {acik === p.id && (
                <div style={{ paddingBottom: 16 }}>
                  {p.gorseller.length > 0 && (
                    <>
                      {buyutulen && p.gorseller.some((g: any) => g.url === buyutulen) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={buyutulen} alt="Seçilen görsel" style={{ width: '100%', maxWidth: 520, display: 'block', margin: '0 auto 10px', borderRadius: 10, border: '1px solid #ddd' }} />
                      )}
                      <div style={izgara}>
                        {p.gorseller.map((g: any, i: number) => (
                          <button key={i} aria-label={'Görsel ' + (i + 1) + ' büyüt'} onClick={() => setBuyutulen(buyutulen === g.url ? '' : g.url)} style={{ padding: 0, aspectRatio: '1', overflow: 'hidden', borderRadius: 10, background: '#fff', border: '2px solid ' + (buyutulen === g.url ? PEMBE : '#e8e0d5') }}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={g.url} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {Object.entries(p.parca).some(([, x]: any) => x.status === 'hata') && (
                    <ul style={{ fontSize: 13, color: '#b00', paddingLeft: 18 }}>
                      {Object.entries(p.parca).filter(([, x]: any) => x.status === 'hata').map(([k, x]: any) => <li key={k}>{PARCA[k] || URUN[k.replace('taslak_', '')] || modelAd(k)}: {temizHata(x.error)}</li>)}
                    </ul>
                  )}
                  {taslaklar.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      {taslaklar.filter(([, x]) => x.etsyUrl).map(([k, x]) => (
                        <a key={k} href={x.etsyUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'block', background: '#eef8f0', borderRadius: 10, padding: 12, marginBottom: 8, color: '#14532d', textDecoration: 'none' }}>
                          <b>{URUN[k.replace('taslak_', '')]} · ${x.fiyat}</b> · {x.status === 'tamam' ? 'Etsy’de aç' : 'sürüyor'}
                          <div style={{ fontSize: 12, marginTop: 3 }}>{x.kategori}</div>
                          {x.videoHata && <div style={{ fontSize: 12, color: '#a60', marginTop: 3 }}>Video yüklenemedi, Drive’dan elle ekle: {x.videoHata}</div>}
                        </a>
                      ))}
                    </div>
                  )}

                  {sec && (
                    <div style={{ background: '#fff0fa', borderRadius: 10, padding: 12, marginTop: 12 }}>
                      <p style={{ margin: '0 0 8px', fontSize: 14 }}>5-9 çizime dokun. <b>İlk dokunduğun kapakta büyük durur.</b></p>
                      <div style={izgara}>
                        {p.adaylar.map((a: any) => {
                          const i = sec.indexOf(a.no);
                          return (
                            <button key={a.no} aria-label={'Çizim ' + a.no} aria-pressed={i >= 0} onClick={() => setSec(i >= 0 ? sec.filter((x) => x !== a.no) : sec.length < 9 ? [...sec, a.no] : sec)} style={{ position: 'relative', padding: 0, aspectRatio: '1', overflow: 'hidden', borderRadius: 10, background: '#fff', border: '3px solid ' + (i >= 0 ? PEMBE : '#e8e0d5') }}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={a.url} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                              {(i >= 0 || a.dolu) && <span style={{ position: 'absolute', left: 4, bottom: 4, background: i >= 0 ? PEMBE : '#0b0b0b', color: i >= 0 ? '#0b0b0b' : 'white', fontSize: 12, borderRadius: 6, padding: '1px 6px' }}>{i >= 0 ? i + 1 : 'dolu zemin'}</span>}
                            </button>
                          );
                        })}
                      </div>
                      <label htmlFor="tema-ad" style={{ display: 'block', fontSize: 14, marginTop: 12 }}>Tema adı (İngilizce, kapakta yazar)</label>
                      <input id="tema-ad" value={tema.ad} maxLength={24} onChange={(e) => setTema({ ...tema, ad: e.target.value })} style={{ ...girdi, marginTop: 4 }} />
                      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 12, fontSize: 14 }}>
                        <label>1. renk <input type="color" value={tema.r} onChange={(e) => setTema({ ...tema, r: e.target.value })} style={{ width: 52, height: 40, verticalAlign: 'middle' }} /></label>
                        <label>2. renk <input type="color" value={tema.g} onChange={(e) => setTema({ ...tema, g: e.target.value })} style={{ width: 52, height: 40, verticalAlign: 'middle' }} /></label>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button style={dugme(PEMBE, '#0b0b0b')} disabled={!!is || sec.length < 5} onClick={() => yap('secim', { is: 'secim', id: p.id, secim: sec, tema }, () => setSec(null))}>Bunlarla yap ({sec.length})</button>
                        <button style={dugme('#eee', '#222')} onClick={() => setSec(null)}>Vazgeç</button>
                      </div>
                    </div>
                  )}

                  {['hazir', 'bitti'].includes(p.status) && p.tip !== 'buyuk' && (
                    <details style={{ marginTop: 14, background: '#faf6ff', borderRadius: 10, padding: 12 }} open={v.modeller.some((m: any) => p.parca['m_' + m.kod])}>
                      <summary style={{ fontSize: 15, fontWeight: 700, minHeight: 28 }}>En çok satan modelleri bu çizimlerle yap</summary>
                      {v.modeller.map((m: any) => {
                        const x = p.parca['m_' + m.kod], t = p.parca['taslak_m_' + m.kod], dolu = suruyor(x) || suruyor(t);
                        return (
                          <div key={m.kod} style={{ borderTop: '1px solid #e9dff5', padding: '10px 0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
                              <span style={{ fontSize: 14 }}><b>{m.tr}</b><br /><span style={{ color: '#777', fontSize: 13 }}>{m.ad} · {m.sayfa} sayfa</span></span>
                              {t?.status === 'tamam' ? <a href={t.etsyUrl} target="_blank" rel="noopener noreferrer" style={{ ...dugme('#eef8f0', '#14532d'), textDecoration: 'none', flexShrink: 0 }}>Etsy’de aç</a>
                                : <button style={{ ...dugme(x?.status === 'tamam' ? '#1b7f3b' : '#0b0b0b'), flexShrink: 0 }} disabled={!!is || dolu} onClick={() => yap('model', { is: x?.status === 'tamam' ? 'modeltaslak' : 'model', id: p.id, kod: m.kod })}>{suruyor(t) ? 'Taslak açılıyor…' : suruyor(x) ? 'Yapılıyor…' : x?.status === 'tamam' ? 'Taslağını aç' : 'Yap'}</button>}
                            </div>
                            {x?.status === 'tamam' && <div style={{ ...izgara, marginTop: 8 }}>{(x.gorseller || []).map((u: string, i: number) => (
                              <button key={i} aria-label={m.tr + ' görseli ' + (i + 1)} onClick={() => setBuyutulen(buyutulen === u ? '' : u)} style={{ padding: 0, aspectRatio: '1', overflow: 'hidden', borderRadius: 10, background: '#fff', border: '2px solid ' + (buyutulen === u ? PEMBE : '#e8e0d5') }}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={u} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              </button>
                            ))}</div>}
                            {(x?.gorseller || []).includes(buyutulen) && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={buyutulen} alt="Seçilen görsel" style={{ width: '100%', maxWidth: 520, display: 'block', margin: '10px auto 0', borderRadius: 10 }} />
                            )}
                          </div>
                        );
                      })}
                    </details>
                  )}

                  {p.eskiSurum && p.status === 'hazir' && (
                    <div style={{ background: '#fff7d6', borderRadius: 10, padding: 12, marginTop: 12, fontSize: 14 }}>
                      Bu pakette 2028 ajandası yok, o yüzden taslağı kendiliğinden açılmaz.
                      <button style={{ ...dugme(YESIL, '#0b0b0b'), marginTop: 8, width: '100%' }} disabled={!!is} onClick={() => yap('secim', { is: 'secim', id: p.id, secim: p.secim, tema: p.tema })}>2028 ekleyip yenile</button>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                    {(p.status === 'hazir' || (p.status === 'taslak' && eskiDakika(p) > 6)) && <button style={dugme('#1b7f3b')} disabled={!!is} onClick={() => yap('taslak', { is: 'taslak', id: p.id })}>{p.tip === 'buyuk' ? 'Etsy taslağını aç' : '4 Etsy taslağını aç'}</button>}
                    {surdur && <button style={dugme(YESIL, '#0b0b0b')} disabled={!!is} onClick={() => yap('devam', { is: 'devam', id: p.id })}>Devam et</button>}
                    {!sec && ['hazir', 'hata', 'uygunsuz'].includes(p.status) && p.tip !== 'buyuk' && !p.telif && p.adaylar.length >= 5 && !Object.values(p.parca).some((x: any) => x.etsyUrl) && (
                      <button style={dugme('#eee', '#222')} onClick={() => { setSec(p.secim || []); setTema({ ad: p.tema?.ad || '', r: p.tema?.r || '#C62F35', g: p.tema?.g || '#4B7332' }); }}>Çizimleri, adı, rengi değiştir</button>
                    )}
                    {['hazir', 'bitti'].includes(p.status) && p.tip !== 'buyuk' && <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap('kilavuz', { is: 'kilavuz', id: p.id })}>{is === 'kilavuz' ? 'Hazırlanıyor…' : p.parca.kilavuz?.pdf ? 'Nasıl kullanılırı yenile' : 'Nasıl kullanılırı hazırla'}</button>}
                    {p.parca.kilavuz?.pdf && <a href={'https://drive.google.com/file/d/' + p.parca.kilavuz.pdf + '/view'} target="_blank" rel="noopener noreferrer" style={{ ...dugme('#eee', '#222'), textDecoration: 'none' }}>Kılavuz PDF’ini aç</a>}
                    {p.klasorId && <a href={'https://drive.google.com/drive/folders/' + p.klasorId} target="_blank" rel="noopener noreferrer" style={{ ...dugme('#eee', '#222'), textDecoration: 'none' }}>Drive’da aç</a>}
                    {['uygunsuz', 'hata'].includes(p.status) && <button style={dugme('#fff', '#a33')} disabled={!!is} onClick={() => yap('sil', { is: 'sil', id: p.id }, () => setAcik(''))}>Listeden kaldır</button>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 6px' }}>En çok satan modeller</h2>
        <p style={{ fontSize: 14, color: '#666', margin: '0 0 12px' }}>Sistem pazarı araştırır, en çok arananları sıralar. Eksik olan çeşidi de listeye kendisi ekler. Sonra yukarıdan bir paketi açıp istediğin modeli yaptırırsın.</p>
        <button style={{ ...dugme(v.arastirma.eski ? PEMBE : '#eee', '#0b0b0b'), width: '100%' }} disabled={!!is || v.arastirma.durum === 'calisiyor'} onClick={() => yap('arastir', { is: 'arastir' })}>{v.arastirma.durum === 'calisiyor' ? 'Araştırılıyor… (1-3 dakika)' : v.arastirma.tarih ? 'Yeniden araştır' : 'En çok satanları araştır'}</button>
        {v.arastirma.tarih && <p style={{ fontSize: 13, color: '#777', margin: '8px 0 0' }}>Son araştırma: {new Date(v.arastirma.tarih).toLocaleDateString('tr-TR')}</p>}
        {v.arastirma.durum === 'hata' && <p style={{ fontSize: 13, color: '#b00', margin: '8px 0 0' }}>{v.arastirma.hata}</p>}
        <ol style={{ paddingLeft: 22, margin: '12px 0 0' }}>
          {v.modeller.map((m: any) => (
            <li key={m.kod} style={{ marginBottom: 10, fontSize: 14 }}>
              <b>{m.tr}</b> <span style={{ color: '#777' }}>· {m.ad} · {m.sayfa} sayfa{m.fiyat ? ' · pazarda ' + m.fiyat : ''}</span>
              {m.neden && <div style={{ fontSize: 13, color: '#555', marginTop: 2 }}>{m.neden} {m.kaynak && <a href={m.kaynak} target="_blank" rel="noopener noreferrer">Kaynak</a>}</div>}
            </li>
          ))}
        </ol>
      </section>

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 6px' }}>Büyük paket</h2>
        <p style={{ fontSize: 14, color: '#666', margin: '0 0 12px' }}>3 ajanda, 3 okuma seti ve 3 süsleme kiti tek üründe. Hazır tema: <b>{Math.min(v.buyukHazir, 3)}/3</b></p>
        <button style={dugme()} disabled={!!is || v.buyukHazir < 3} onClick={() => yap('buyuk', { is: 'buyuk' }, paketeGit)}>3 temadan büyük paket yap</button>
      </section>

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 6px' }}>Dükkân yazıları</h2>
        <p style={{ fontSize: 14, color: '#666', margin: '0 0 12px' }}>SuzyLineArtStudio’nun yeni karşılama yazıları. Sen onaylamadan Etsy’de hiçbir şey değişmez.</p>
        {!duk ? <button style={{ ...dugme(), width: '100%' }} disabled={!!is} onClick={() => yap('duk', { is: 'dukkan' }, (d) => { setDuk(d); setDukYazi(d.yeni); })}>{is === 'duk' ? 'Getiriliyor…' : 'Yeni yazıları göster'}</button> : (
          <>
            <h3 style={{ fontSize: 15, margin: '4px 0 8px' }}>1. Sistemin yazabildikleri</h3>
            {([['title', 'Dükkân başlığı', 2], ['announcement', 'Duyuru (dükkânın girişinde)', 12], ['digital_sale_message', 'Satın alana giden mesaj', 9], ['sale_message', 'Genel teşekkür mesajı', 4]] as [string, string, number][]).map(([k, ad, sat]) => (
              <div key={k} style={{ marginBottom: 10 }}>
                <label htmlFor={'duk-' + k} style={{ fontSize: 13, fontWeight: 700 }}>{ad}</label>
                <textarea id={'duk-' + k} rows={sat} value={dukYazi[k]} onChange={(e) => { setDukYazi({ ...dukYazi, [k]: e.target.value }); setDukSor(false); }} style={{ ...girdi, marginTop: 4, marginBottom: 2 }} />
                <details style={{ fontSize: 13, color: '#777' }}><summary>Şu an Etsy’de olan</summary><p style={{ whiteSpace: 'pre-wrap' }}>{duk.simdi[k] || '(boş)'}</p></details>
              </div>
            ))}
            {dukSor ? (
              <div style={{ background: '#fff0fa', borderRadius: 10, padding: 12 }}>
                <p style={{ margin: '0 0 8px', fontSize: 14 }}>Bu dört yazı Etsy’de eskilerin yerine geçecek, yeni bölümler açılacak. Eski yazılar panelde saklanır.</p>
                <button style={dugme(PEMBE, '#0b0b0b')} disabled={!!is} onClick={() => yap('dukyaz', { is: 'dukkanyaz', yazi: dukYazi }, (d) => { setDuk({ ...duk, simdi: d.simdi }); setDukSor(false); setMesaj('Dükkân yazıları güncellendi, ' + d.bolumlenen + ' taslak bölümüne kondu'); })}>{is === 'dukyaz' ? 'Yazılıyor…' : 'Evet, değiştir'}</button>{' '}
                <button style={dugme('#eee', '#222')} onClick={() => setDukSor(false)}>Vazgeç</button>
              </div>
            ) : <button style={{ ...dugme('#1b7f3b'), width: '100%' }} disabled={!!is} onClick={() => setDukSor(true)}>Etsy’ye yaz</button>}
            {duk.eski && <button style={{ ...dugme('#eee', '#222'), width: '100%', marginTop: 8 }} onClick={() => { setDukYazi(duk.eski); setDukSor(false); }}>En eski yazıları kutulara geri koy</button>}

            <h3 style={{ fontSize: 15, margin: '20px 0 4px' }}>2. Senin yapıştıracakların</h3>
            <p style={{ fontSize: 13, color: '#777', margin: '0 0 8px' }}>Etsy bunları dışarıdan değiştirmeye izin vermiyor.</p>
            {duk.elle.map((e: any) => (
              <details key={e.ad} style={{ borderTop: '1px solid #eee', padding: '10px 0' }}>
                <summary style={{ fontSize: 14, fontWeight: 700, minHeight: 26 }}>{e.ad}</summary>
                <p style={{ fontSize: 13, color: '#777', margin: '6px 0' }}>Yeri: {e.yer}</p>
                <p style={{ whiteSpace: 'pre-wrap', fontSize: 14, background: '#faf7f2', borderRadius: 10, padding: 12, margin: '0 0 8px' }}>{e.metin}</p>
                <button style={dugme('#eee', '#222')} onClick={async () => { try { await navigator.clipboard.writeText(e.metin); setMesaj(e.ad + ' kopyalandı'); } catch (x) { setMesaj('Kopyalanamadı, yazıya basılı tut'); } }}>Kopyala</button>
              </details>
            ))}
          </>
        )}
      </section>

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 10px' }}>Ayarlar</h2>
        <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap('bag', { is: 'baglanti' }, setBag)}>{is === 'bag' ? 'Bakılıyor…' : 'İkinci dükkân bağlantısını dene'}</button>{' '}
        <button style={dugme('#eee', '#222')} disabled={!!is} onClick={bagla}>Yeniden bağla</button>
        {bag && (
          <div style={{ background: '#eef8f0', borderRadius: 10, padding: 12, marginTop: 10, fontSize: 14 }}>
            Bağlı dükkân: <b>{bag.dukkan}</b> · {bag.para}
            {Object.entries(bag.kategori).filter(([k]) => ['ajanda', 'okuma', 'kit'].includes(k)).map(([k, y]: any) => <div key={k} style={{ marginTop: 4 }}>{URUN[k]}: {y || 'kategori bulunamadı'}</div>)}
          </div>
        )}
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, marginTop: 12 }}>
          <input type="checkbox" checked={v.ayar.otoTaslak} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', otoTaslak: e.target.checked })} style={{ width: 22, height: 22, flexShrink: 0 }} />
          <span><b>Hazır olanların taslağını kendin aç</b><br /><span style={{ fontSize: 13, color: '#777' }}>Yaptığın paket ve modeller gün içinde sırayla Etsy taslağına gider. Yayınlamaz, sen seçersin.</span></span>
        </label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, marginTop: 12 }}>
          <input type="checkbox" checked={v.ayar.otomatik} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', otomatik: e.target.checked })} style={{ width: 22, height: 22 }} />
          <span><b>Her gün kendiliğinden çalış</b><br /><span style={{ fontSize: 13, color: '#777' }}>Sen basmadan da her akşam yeni bir paket yapar. Yayınlamaz.</span></span>
        </label>
        <h3 style={{ fontSize: 15, margin: '16px 0 8px' }}>Taslak fiyatları (dolar)</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
          {['ajanda', 'okuma', 'kit', 'paket', 'buyuk', 'model'].map((u) => (
            <label key={u} style={{ fontSize: 13 }}>{URUN[u]}
              <input inputMode="decimal" value={fiyat[u] ?? String(v.ayar.fiyat[u])} onChange={(e) => setFiyat({ ...fiyat, [u]: e.target.value })} style={{ ...girdi, marginTop: 4 }} />
            </label>
          ))}
        </div>
        <button style={dugme()} disabled={!!is || Object.keys(fiyat).length === 0} onClick={() => yap('ayar', { is: 'ayar', fiyat }, () => { setFiyat({}); setMesaj('Fiyatlar kaydedildi'); })}>Fiyatları kaydet</button>
        <h3 style={{ fontSize: 15, margin: '18px 0 4px' }}>“Nasıl kullanılır” yazısı</h3>
        <p style={{ fontSize: 13, color: '#777', margin: '0 0 8px' }}>Etsy yönergelerin senin yazın olmasını istiyor. İngilizce yaz, her satır bir adım olur. Aynı yazı ilan açıklamasına, ilan resmine ve müşterinin PDF kılavuzuna girer. Boş kalırsa hiçbiri çıkmaz.</p>
        {!v.ayar.kullanimAjanda && !v.ayar.kullanimBaski && metin.a === undefined && metin.b === undefined && (
          <button style={{ ...dugme('#fff0fa', '#0b0b0b'), marginBottom: 10 }} onClick={() => setMetin({ a: ANLATTIGIN_AJANDA, b: ANLATTIGIN_BASKI })}>Sana anlattığım yazıyı kutulara koy</button>
        )}
        <label htmlFor="kul-a" style={{ fontSize: 13 }}>Ajanda</label>
        <textarea id="kul-a" rows={5} value={metin.a ?? v.ayar.kullanimAjanda} onChange={(e) => setMetin({ ...metin, a: e.target.value })} style={{ ...girdi, marginTop: 4 }} />
        <label htmlFor="kul-b" style={{ fontSize: 13 }}>Okuma seti (ayraçlar)</label>
        <textarea id="kul-b" rows={4} value={metin.b ?? v.ayar.kullanimBaski} onChange={(e) => setMetin({ ...metin, b: e.target.value })} style={{ ...girdi, marginTop: 4 }} />
        <label htmlFor="kul-c" style={{ fontSize: 13 }}>Süsleme kiti (etiket, kart, desenli kâğıt)</label>
        <textarea id="kul-c" rows={3} value={metin.c ?? v.ayar.kullanimKit} onChange={(e) => setMetin({ ...metin, c: e.target.value })} style={{ ...girdi, marginTop: 4 }} />
        <button style={dugme()} disabled={!!is || Object.keys(metin).length === 0} onClick={() => yap('ayar', { is: 'ayar', kullanimAjanda: metin.a ?? v.ayar.kullanimAjanda, kullanimBaski: metin.b ?? v.ayar.kullanimBaski, kullanimKit: metin.c ?? v.ayar.kullanimKit }, () => { setMetin({}); setMesaj('Yazı kaydedildi'); })}>Yazıyı kaydet</button>
      </section>
    </div>
  );
}
