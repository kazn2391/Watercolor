'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { istek } from '../bundle/istek';
import { cizimYazisi, KONULAR, MESAJLAR, type PortreKonu } from '@/lib/portre-konu';
import { baskiBoyu, kucult } from './buyut';

const PW_KEY = 'suzy_uret_pw'; // Uret sayfasiyla ayni sifre
const PEMBE = '#c2187f', YESIL = '#1b7f3b';
const kart: React.CSSProperties = { background: 'white', borderRadius: 14, padding: 16, marginBottom: 12, border: '1px solid #e8e0d5' };
const dugme = (renk = '#0b0b0b', yazi = 'white'): React.CSSProperties => ({ padding: '12px 14px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, width: '100%', display: 'block', boxSizing: 'border-box', textAlign: 'center', textDecoration: 'none' });
const girdi: React.CSSProperties = { width: '100%', padding: 12, fontSize: 16, border: '1px solid #ddd', borderRadius: 10, boxSizing: 'border-box', background: 'white', color: '#1c1613' };
const baslik: React.CSSProperties = { margin: '14px 0 6px', fontSize: 15, fontWeight: 700 };
const SUREN = ['hazirlaniyor', 'gidiyor'];

function Kopya({ yazi, ad }: { yazi: string; ad: string }) {
  const [t, setT] = useState('');
  return <button style={{ ...dugme('#f3ecff', '#3b2166'), textAlign: 'left', fontWeight: 600 }} onClick={async () => { try { await navigator.clipboard.writeText(yazi); setT('Kopyalandı ✓'); } catch (e) { setT('Kopyalanamadı'); } setTimeout(() => setT(''), 2500); }}>{t || '📋 ' + ad}</button>;
}

/** Yuklenen cizim: kucuk kare, silme dugmesiyle. */
function Kucuk({ al, sil, ad }: { al: () => Promise<string>; sil?: () => void; ad: string }) {
  const [u, setU] = useState('');
  const f = useRef(al);
  useEffect(() => { let v = true; f.current().then((x) => v && setU(x)).catch(() => {}); return () => { v = false; }; }, []);
  return (
    <div style={{ position: 'relative', aspectRatio: '1', background: '#f3eee6', borderRadius: 10, overflow: 'hidden' }}>
      {u && <img src={u} alt={ad} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
      {sil && <button aria-label={ad + ' sil'} onClick={sil} style={{ position: 'absolute', top: 4, right: 4, width: 34, height: 34, borderRadius: 17, border: 'none', background: 'rgba(0,0,0,.65)', color: 'white', fontSize: 18, lineHeight: '34px', padding: 0 }}>×</button>}
    </div>
  );
}

function Fikir({ k, d, pw, sor, izle, mesaj }: { k: PortreKonu; d: any; pw: string; sor: (g?: any) => Promise<any>; izle: () => Promise<void>; mesaj: (t: string) => void }) {
  const [acik, setAcik] = useState(false);
  const [ad, setAd] = useState('');
  const [is, setIs] = useState('');
  const [hazir, setHazir] = useState<string[]>([]);
  const [video, setVideo] = useState('');
  const surer = SUREN.includes(d.durum);

  const indir = useCallback(async (ne: string, sira: number) => {
    const r = await istek('/api/portre?id=' + k.id + '&dosya=' + ne + '&sira=' + sira, { headers: { 'x-admin-key': pw } });
    if (!r.ok) throw new Error('Önizleme açılamadı');
    return URL.createObjectURL(await r.blob());
  }, [k.id, pw]);
  useEffect(() => {
    let v = true;
    setHazir([]);
    if (acik && d.resim && !surer) Promise.all(Array.from({ length: d.resim }, (_, i) => indir('resim', i))).then((l) => v && setHazir(l)).catch(() => {});
    return () => { v = false; };
  }, [acik, d.resim, d.surum, surer, indir]);
  useEffect(() => {
    let v = true;
    setVideo('');
    if (acik && d.video && !surer) indir('video', 0).then((x) => v && setVideo(x)).catch(() => {});
    return () => { v = false; };
  }, [acik, d.video, d.surum, surer, indir]);

  async function yukle(l: FileList | null, tur: 'cizim' | 'foto') {
    if (!l?.length) return;
    mesaj('');
    try {
      for (let i = 0; i < l.length; i++) {
        setIs('Yükleniyor ' + (i + 1) + '/' + l.length + '…');
        const r = await istek('/api/portre?id=' + k.id + '&tur=' + tur, { method: 'PUT', headers: { 'x-admin-key': pw, 'Content-Type': 'image/jpeg' }, body: await kucult(l[i]) });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Yüklenemedi');
      }
    } catch (e: any) { mesaj(e.message); }
    await izle(); setIs('');
  }
  async function yap(g: any, t = '') {
    setIs(t || 'Bekle…'); mesaj('');
    try { await sor({ id: k.id, ...g }); } catch (e: any) { mesaj(e.message); }
    await izle(); setIs('');
  }
  const etiket = d.durum === 'taslak' ? 'Taslak açıldı ✓' : d.durum === 'hazir' ? (d.video ? 'Resimler ve video hazır' : 'Resimler hazır, video yok') : surer ? 'Çalışıyor…' : d.cizim ? d.cizim + ' çizim yüklü' : '';
  return (
    <div style={{ ...kart, padding: 0, overflow: 'hidden', borderLeft: '8px solid ' + k.renk }}>
      <button aria-expanded={acik} onClick={() => setAcik(!acik)} style={{ width: '100%', background: 'none', border: 'none', padding: '14px', textAlign: 'left', display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', minHeight: 60, color: '#1c1613' }}>
        <span><b style={{ fontSize: 17, display: 'block' }}>{k.tr}</b><span style={{ fontSize: 14, color: '#666' }}>{k.neden}</span>{etiket && <span style={{ fontSize: 14, color: YESIL, fontWeight: 700, display: 'block' }}>{etiket}</span>}</span>
        <b>{acik ? '▴' : '▾'}</b>
      </button>
      {acik && (
        <div style={{ padding: '0 14px 16px' }}>
          <p style={baslik}>1. Çizimi yap</p>
          <label style={{ fontSize: 14 }} htmlFor={'ad-' + k.id}>Çizimdeki isim (boş kalabilir)</label>
          <input id={'ad-' + k.id} value={ad} onChange={(e) => setAd(e.target.value)} placeholder="Joe" style={{ ...girdi, margin: '4px 0 8px' }} />
          <div style={{ display: 'grid', gap: 8 }}>{k.sahneler.map((s, i) => <Kopya key={i} ad={i + 1 + '. ' + s[0]} yazi={cizimYazisi(k, i, ad)} />)}</div>
          <p style={{ fontSize: 14, color: '#555', lineHeight: 1.45, margin: '8px 0 0' }}>Yazıyı kopyala, fotoğrafla birlikte GPT image’a yapıştır.</p>

          <p style={baslik}>2. İlandaki örnekleri yükle (en çok 4)</p>
          {d.cizim > 0 && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 8 }}>{Array.from({ length: d.cizim }, (_, i) => <Kucuk key={d.cizim + '-' + i} ad={'Çizim ' + (i + 1)} al={() => indir('cizim', i)} sil={surer || is ? undefined : () => yap({ is: 'sil', tur: 'cizim', sira: i })} />)}</div>}
          {d.cizim < 4 && <label style={{ ...dugme('#eee', '#222'), opacity: surer || is ? 0.6 : 1 }}>{is.startsWith('Yük') ? is : 'Çizim seç'}<input type="file" accept="image/*" multiple disabled={surer || !!is} hidden onChange={(e) => { const l = e.target.files; yukle(l, 'cizim').then(() => { e.target.value = ''; }); }} /></label>}
          <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
            {d.foto && <div style={{ width: 72, flexShrink: 0 }}><Kucuk key={d.foto} ad="Fotoğraf" al={() => indir('foto', 0)} sil={surer || is ? undefined : () => yap({ is: 'sil', tur: 'foto' })} /></div>}
            <label style={{ ...dugme('#eee', '#222'), fontWeight: 600, opacity: surer || is ? 0.6 : 1 }}>{d.foto ? 'Fotoğrafı değiştir' : 'Önceki fotoğrafı da göster (isteğe bağlı)'}<input type="file" accept="image/*" disabled={surer || !!is} hidden onChange={(e) => { const l = e.target.files; yukle(l, 'foto').then(() => { e.target.value = ''; }); }} /></label>
          </div>
          <p style={{ fontSize: 14, color: '#8a4b00', lineHeight: 1.45, margin: '8px 0 0' }}>Buraya yalnız ilanda herkesin göreceği örnekleri koy. Müşteri fotoğrafı koyma.</p>

          <p style={baslik}>3. İlanı aç</p>
          {hazir.length > 0 && <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 10, scrollSnapType: 'x mandatory' }}>{hazir.map((u, i) => <img key={i} src={u} alt={'İlan resmi ' + (i + 1)} style={{ width: '82%', flexShrink: 0, borderRadius: 10, scrollSnapAlign: 'center' }} />)}</div>}
          {video && <div style={{ marginBottom: 10 }}><video src={video} controls autoPlay muted loop playsInline aria-label="İlan videosu" style={{ width: '100%', borderRadius: 10, aspectRatio: '1', background: '#f3eee6', display: 'block' }} /><a href={video} download={k.id + '-video.mp4'} style={{ ...dugme('#eee', '#222'), marginTop: 8, fontWeight: 600 }}>⬇ Videoyu indir</a></div>}
          {d.durum === 'hazir' && !d.video && <p style={{ margin: '0 0 8px', fontSize: 14, color: '#8a4b00', lineHeight: 1.45 }}>Bu resimler videodan önce hazırlanmış. Video da girsin istiyorsan aşağıdan yeniden hazırla.</p>}
          {d.durum === 'hazir' && <button style={{ ...dugme(YESIL), marginBottom: 8, opacity: is ? 0.6 : 1 }} disabled={!!is} onClick={() => yap({ is: 'taslak' })}>Beğendim, Etsy taslağı aç</button>}
          {d.devam && <button style={{ ...dugme(YESIL), marginBottom: 8 }} disabled={!!is} onClick={() => yap({ is: 'taslak' })}>Taslağa devam et</button>}
          {d.durum === 'taslak' ? (
            <div style={{ display: 'grid', gap: 8 }}>
              {d.uyari && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#b00', lineHeight: 1.45 }}>{d.uyari}</p>}
              <a href={d.url} target="_blank" rel="noopener noreferrer" style={dugme(YESIL)}>Taslağı Etsy’de aç</a>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#333' }}>Yayınlamadan önce bak: tür <b>Digital files</b>, “When did you make it” <b>Made To Order</b>, fotoğraf kutusu <b>zorunlu</b>, yapay zekâ sorusu varsa <b>evet</b>, hazırlama süresi <b>1 gün</b>.</p>
              <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap({ is: 'yeniden' })}>Yeni örneklerle baştan</button>
            </div>
          ) : (
            <button style={{ ...dugme(d.durum === 'hazir' ? '#eee' : PEMBE, d.durum === 'hazir' ? '#222' : 'white'), opacity: surer || is || !d.cizim ? 0.6 : 1 }} disabled={surer || !!is || !d.cizim} onClick={() => yap({ is: 'hazirla' })}>{d.durum === 'hazirlaniyor' ? (d.asama === 'video' ? 'Video hazırlanıyor, 1 dakika…' : 'Resimler hazırlanıyor, 1 dakika…') : d.durum === 'gidiyor' ? 'Taslak açılıyor…' : d.durum === 'hazir' ? 'Resimleri ve videoyu yeniden hazırla' : d.durum === 'hata' && d.asama === 'video' ? 'Videoya devam et' : 'İlan resimlerini ve videoyu hazırla'}</button>
          )}
          {d.hata && <p role="alert" style={{ fontSize: 14, fontWeight: 600, color: '#b00' }}>{d.hata}</p>}
        </div>
      )}
    </div>
  );
}

/** Siparis geldiginde: baski boyu, hazir mesajlar, silinecekler. */
function Siparis() {
  const [l, setL] = useState<{ ad: string; u: string; t: string }[]>([]);
  const [is, setIs] = useState('');
  async function buyut(f: FileList | null) {
    if (!f?.length) return;
    l.forEach((x) => URL.revokeObjectURL(x.u));
    const o: typeof l = [];
    setL([]);
    try {
      for (let i = 0; i < f.length; i++) {
        setIs('Büyütülüyor ' + (i + 1) + '/' + f.length + '…');
        const r = await baskiBoyu(f[i]);
        o.push({ ad: 'portrait-' + (i + 1) + '.jpg', u: URL.createObjectURL(r.b), t: r.w + ' x ' + r.h + ', ' + (r.b.size / 1e6).toFixed(1) + ' MB' });
        setL([...o]);
      }
      setIs('');
    } catch (e: any) { setIs(e.message); }
  }
  return (
    <div style={{ ...kart, border: '2px solid ' + PEMBE }}>
      <h2 style={{ fontSize: 18, margin: '0 0 6px' }}>Sipariş gelince</h2>
      <p style={baslik}>Çizimleri baskı boyuna getir (4000 x 4000)</p>
      <label style={dugme(PEMBE)}>{is || 'Çizimleri seç'}<input type="file" accept="image/*" multiple hidden onChange={(e) => { const f = e.target.files; buyut(f).then(() => { e.target.value = ''; }); }} /></label>
      <p style={{ fontSize: 14, color: '#555', margin: '6px 0 8px' }}>Her şey telefonunda olur, resim hiçbir yere gitmez.</p>
      <div style={{ display: 'grid', gap: 8 }}>{l.map((x) => <a key={x.u} href={x.u} download={x.ad} style={dugme(YESIL)}>⬇ {x.ad} ({x.t})</a>)}</div>
      <p style={baslik}>Müşteriye hazır mesajlar</p>
      <div style={{ display: 'grid', gap: 8 }}>{MESAJLAR.map(([a, b]) => <Kopya key={a} ad={a} yazi={b} />)}</div>
      <p style={baslik}>Müşteri beğenince sil</p>
      <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}><li>ChatGPT sohbeti</li><li>ChatGPT Kitaplık (Library) içindeki fotoğraf</li><li>Telefondaki fotoğraf ve çöp kutusu</li><li>Drive’a koyduysan oradaki kopya</li></ul>
    </div>
  );
}

export default function PortreSayfasi() {
  const [pw, setPw] = useState('');
  const [girdiPw, setGirdiPw] = useState('');
  const [d, setD] = useState<any[] | null>(null);
  const [mesaj, setMesaj] = useState('');
  const var_ = useRef(true), dongu = useRef(false);

  const sor = useCallback(async (govde?: any) => {
    const r = await istek('/api/portre', { method: govde ? 'POST' : 'GET', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
    const v = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi, sayfayı yenile' }));
    if (!r.ok) throw new Error(v.error || 'Hata');
    return v.ilanlar as any[];
  }, [pw]);
  const izle = useCallback(async () => {
    let v = await sor();
    if (var_.current) setD(v);
    if (dongu.current) return;
    dongu.current = true;
    try { while (var_.current && v.some((x) => SUREN.includes(x.durum))) { await new Promise((o) => setTimeout(o, 4000)); v = await sor(); if (var_.current) setD(v); } } finally { dongu.current = false; }
  }, [sor]);

  useEffect(() => { var_.current = true; try { const p = localStorage.getItem(PW_KEY) || ''; setPw(p); setGirdiPw(p); } catch (e) {} return () => { var_.current = false; }; }, []);
  useEffect(() => { if (pw) izle().catch((e) => { setMesaj(e.message); }); }, [pw, izle]);

  if (!d) return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <div style={kart}>
        <h1 style={{ fontSize: 22, margin: '0 0 12px' }}>Özel portre</h1>
        <label htmlFor="prt-sifre" style={{ fontSize: 14 }}>Admin şifresi (Üret sayfasındakiyle aynı)</label>
        <input id="prt-sifre" type="password" value={girdiPw} onChange={(e) => setGirdiPw(e.target.value)} style={{ ...girdi, margin: '6px 0 8px' }} />
        <button style={dugme()} disabled={!girdiPw} onClick={() => { setMesaj(''); try { localStorage.setItem(PW_KEY, girdiPw); } catch (e) {} if (girdiPw === pw) izle().catch((e) => setMesaj(e.message)); else setPw(girdiPw); }}>Gir</button>
        <p role="status" style={{ color: mesaj ? '#c00' : '#666', marginBottom: 0 }}>{mesaj || (pw ? 'Açılıyor…' : '')}</p>
      </div>
    </div>
  );
  return (
    <div style={{ padding: 12, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif', color: '#1c1613' }}>
      <h1 style={{ fontSize: 24, margin: '6px 4px 4px' }}>Özel portre</h1>
      <p style={{ margin: '0 4px 12px', fontSize: 14, color: '#555', lineHeight: 1.45 }}>Her fikir ayrı bir ilan. Müşteri 1 fotoğraf yükler, sen 4 çizim yaparsın. Burada yalnız taslak açılır, yayınlamak senin.</p>
      {mesaj && <p role="alert" style={{ ...kart, margin: '0 0 12px', fontSize: 14, fontWeight: 600, color: '#b00' }}>{mesaj}</p>}
      {KONULAR.map((k) => <Fikir key={k.id} k={k} d={d.find((x) => x.id === k.id) || { durum: 'bos', cizim: 0, resim: 0 }} pw={pw} sor={sor} izle={izle} mesaj={setMesaj} />)}
      <Siparis />
    </div>
  );
}
