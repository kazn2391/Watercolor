'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ARANANLAR, TARIH } from '@/lib/konu-liste';
import { DENEMELER, OZEL_SETLER, denemeResim } from '@/lib/ozel-liste';
import { KITLER, KIT_PARCA, KIT_SAYFA } from '@/lib/efemera-liste';
import { TAKIMLAR, TAKIM_FIYAT } from '@/lib/takim-liste';

const PW_KEY = 'suzy_uret_pw'; // eski panellerin sifresinden ayri
const DURUM: Record<string, string> = {
  plan: 'Sahneler yazılıyor', ciziliyor: 'Resimler çiziliyor',
  kapak: 'En iyiler seçiliyor, kapak ve Drive hazırlanıyor', hazir: 'Hazır', hazirlik: 'Resimler büyütülüyor, PNG yapılıyor',
  taslak: 'Etsy taslağı açılıyor', bitti: 'Etsy taslağı açıldı', hata: 'Hata',
  tamamla: 'Taslak açıldı, eksikleri yüklenecek', tamamlaniyor: 'Taslağa resimler ve video yükleniyor',
};
const MESGUL = ['plan', 'ciziliyor', 'kapak', 'hazirlik', 'taslak', 'tamamlaniyor'];
const eksikYaz = (t: any) => (t ? (t.hepsi ? '12 resim, video ve indirme dosyası tamam ✓' : [t.resimler ? 'resimler tamam' : t.resim + '/12 resim', t.video ? 'video var' : 'video yok', t.pdf ? 'indirme dosyası var' : 'indirme dosyası yok'].join(', ')) : '');

const kart: React.CSSProperties = { background: 'white', borderRadius: 14, padding: 16, marginBottom: 14, border: '1px solid #e8e0d5' };
const dugme = (renk = '#0b0b0b', yazi = 'white'): React.CSSProperties => ({
  padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700,
});
const girdi: React.CSSProperties = { width: '100%', padding: 12, fontSize: 16, border: '1px solid #ddd', borderRadius: 10, marginBottom: 8, boxSizing: 'border-box' };
const PEMBE = '#ff5fc4';
const YESIL = '#c3ff4d';

const para = (n: number) => '$' + (n > 0 && n < 0.01 ? '<0.01' : n.toFixed(2));
const resimAdres = (r: any) => (r.driveId ? 'https://drive.google.com/thumbnail?id=' + r.driveId + '&sz=w500' : r.url);

export default function UretSayfasi() {
  const [pw, setPw] = useState('');
  const [girdiPw, setGirdiPw] = useState('');
  const [v, setV] = useState<any>(null);
  const [acik, setAcik] = useState('');
  const [mesaj, setMesaj] = useState('');
  const [is, setIs] = useState('');
  const [yeniKonu, setYeniKonu] = useState('');
  const [kelime, setKelime] = useState('');
  const [yeniTarz, setYeniTarz] = useState('suluboya');
  const [yeniModel, setYeniModel] = useState('farkli');
  const [hedefLink, setHedefLink] = useState('');
  const [secili, setSecili] = useState<number | null>(null);
  const [kapakSira, setKapakSira] = useState<number[] | null>(null);
  const [s1, setS1] = useState('');
  const [s2, setS2] = useState('');
  const [kredi, setKredi] = useState<any>(null);
  const [bakiyeGir, setBakiyeGir] = useState<Record<string, string>>({});
  const acikRef = useRef('');
  acikRef.current = acik;

  useEffect(() => {
    try { setPw(localStorage.getItem(PW_KEY) || ''); } catch (e) {}
  }, []);

  const oku = useCallback(async (sifre: string) => {
    if (!sifre) return;
    const istenen = acikRef.current;
    try {
      const r = await fetch('/api/uret' + (istenen ? '?set=' + istenen : ''), { headers: { 'x-admin-key': sifre }, cache: 'no-store' });
      const d = await r.json();
      if (istenen !== acikRef.current) return;
      if (!r.ok) { setMesaj(d.error || 'Hata'); if (r.status === 401) setV(null); return; }
      setV(d);
    } catch (e) { setMesaj('Bağlantı yok, tekrar deneniyor'); }
  }, []);

  const krediOku = useCallback(async (sifre: string) => {
    try {
      const r = await fetch('/api/uret', { method: 'POST', headers: { 'x-admin-key': sifre, 'Content-Type': 'application/json' }, body: JSON.stringify({ is: 'kredi' }) });
      if (r.ok) setKredi((await r.json()).kredi);
    } catch (e) {}
  }, []);

  useEffect(() => { oku(pw); }, [pw, acik, oku]);
  const set = v?.setler.find((x: any) => x.id === acik);
  const mesgul = !!v?.setler.some((x: any) => MESGUL.includes(x.status)) || !!v?.resimler.some((r: any) => r.status === 'bekliyor');
  // Acilista ve her is bittiginde kredi yenilenir
  const hazir_ = !!v;
  useEffect(() => { if (hazir_ && !mesgul) krediOku(pw); }, [hazir_, mesgul, pw, krediOku]);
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
      const r = await fetch('/api/uret', {
        method: 'POST',
        headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' },
        body: JSON.stringify(govde),
      });
      const d = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi' }));
      if (!r.ok) throw new Error(d.error || 'Hata');
      if (sonra) sonra(d);
      await oku(pw);
      if (govde.is === 'konu_sec') krediOku(pw);
    } catch (e: any) { setMesaj(e.message); }
    setIs('');
  }

  function setiAc(id: string) {
    setAcik(id === acik ? '' : id);
    setSecili(null);
    setKapakSira(null);
  }

  async function taslakAc() {
    if (!set || is) return;
    setIs('taslak');
    setMesaj('Taslak açılıyor. Resimleri ve videosu 5-10 dakikada yüklenir, sayfayı kapatabilirsin.');
    const istek = fetch('/api/etsy/create-draft?key=' + encodeURIComponent(pw), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uretSetId: set.id,
        driveUrl: 'https://drive.google.com/drive/folders/' + set.klasorId,
        kapakFileId: set.kapakId,
        generatePng: v.ayar.png,
        upscaleImages: v.ayar.upscale,
        shopKey: 'shop1',
        productType: set.konu.tarz === 'murekkep' ? 'line_art' : 'auto',
        jobId: 'uret_job_' + Date.now(),
      }),
    });
    setTimeout(() => oku(pw), 2500);
    try {
      const r = await istek;
      const d = await r.json();
      setMesaj(r.ok ? 'Taslak açıldı, şimdi resimleri ve videosu yükleniyor. Sette “tamam ✓” yazınca kontrol edip yayınla.' : d.error || 'Hata');
    } catch (e) { setMesaj('Bağlantı koptu, işlem sunucuda sürüyor olabilir.'); }
    setIs('');
    oku(pw);
  }

  if (!v) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
        <div style={kart}>
          <h1 style={{ fontSize: 22, margin: '0 0 12px' }}>Otomatik set üretimi</h1>
          <label htmlFor="uret-sifre" style={{ fontSize: 14 }}>Yeni admin şifresi (Vercel’deki ADMIN_PASSWORD)</label>
          <input id="uret-sifre" type="password" value={girdiPw} onChange={(e) => setGirdiPw(e.target.value)} style={{ ...girdi, marginTop: 6 }} />
          <button
            style={{ ...dugme(), width: '100%' }}
            disabled={!girdiPw}
            onClick={() => {
              setMesaj('');
              try { localStorage.setItem(PW_KEY, girdiPw); } catch (e) {}
              if (girdiPw === pw) oku(girdiPw); else setPw(girdiPw);
            }}
          >Gir</button>
          {mesaj && <p role="status" style={{ color: '#c00', marginBottom: 0 }}>{mesaj}</p>}
        </div>
      </div>
    );
  }

  const a = v.ayar;
  const konular = v.konular.konular.filter((k: any) => k.durum === 'bekliyor' || k.durum === 'onayli');
  const satista = v.resimler.filter((r: any) => !r.yedek);
  const yedekler = v.resimler.filter((r: any) => r.yedek && r.status === 'tamam');
  const seciliResim = v.resimler.find((r: any) => r.no === secili);

  const kare = (r: any) => {
    const kapakta = kapakSira ? kapakSira.indexOf(r.no) : -1;
    const kusurlu = (set?.kusurlu || []).includes(r.no);
    return (
      <button
        key={r.no}
        aria-label={'Resim ' + r.no + ': ' + r.tr}
        onClick={() => {
          if (r.status !== 'tamam') { setSecili(r.no); return; }
          if (kapakSira) {
            if (r.yedek) return;
            setKapakSira(kapakta >= 0 ? kapakSira.filter((x) => x !== r.no) : kapakSira.length < 5 ? [...kapakSira, r.no] : kapakSira);
          } else setSecili(secili === r.no ? null : r.no);
        }}
        style={{
          position: 'relative', aspectRatio: '1', padding: 0, overflow: 'hidden', borderRadius: 10, background: '#fff',
          border: '3px solid ' + (kapakta >= 0 || secili === r.no ? PEMBE : kusurlu ? '#f0a000' : '#e8e0d5'),
        }}
      >
        {r.status === 'tamam'
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={resimAdres(r)} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          : <span style={{ fontSize: 12, color: r.status === 'hata' ? '#c00' : '#888' }}>{r.status === 'hata' ? 'Çizilemedi' : 'Çiziliyor…'}</span>}
        <span style={{ position: 'absolute', left: 4, bottom: 4, background: kapakta >= 0 ? PEMBE : '#0b0b0b', color: 'white', fontSize: 12, borderRadius: 6, padding: '1px 6px' }}>
          {kapakta >= 0 ? 'Kapak ' + (kapakta + 1) : r.no}{kusurlu && !r.yedek ? ' · bak' : ''}
        </span>
      </button>
    );
  };
  const izgara: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8 };

  return (
    <div style={{ padding: 12, maxWidth: 900, margin: '0 auto', fontFamily: 'system-ui, sans-serif', color: '#1c1613' }}>
      <h1 style={{ fontSize: 24, margin: '6px 4px 14px' }}>Otomatik set üretimi</h1>
      {mesaj && <div role="status" style={{ ...kart, background: '#fff7d6' }}>{mesaj}</div>}
      {!v.falVar && <div style={{ ...kart, background: '#ffe4e4' }}><b>FAL_KEY eksik.</b> Vercel ayarlarına ekleyip Redeploy yapınca çizim açılır.</div>}

      <section style={kart}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ fontSize: 18, margin: 0 }}>Kredi</h2>
          <button style={{ ...dugme('#eee', '#222'), padding: '8px 14px' }} onClick={() => { setKredi(null); krediOku(pw); }}>Yenile</button>
        </div>
        {!kredi ? <p style={{ color: '#666', margin: 0 }}>Bakılıyor…</p> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
            {([['fal', 'fal.ai', 'Resim ve PNG', 'https://fal.ai/dashboard/billing'], ['claude', 'Claude', 'Konu, yazı, kontrol', 'https://platform.claude.com/settings/billing']] as const).map(([id, ad, ne, link]) => {
              const k = kredi[id];
              const az = k.kalan !== null && k.kalan < 1;
              return (
                <div key={id} style={{ background: az ? '#ffe4e4' : '#f9f5ef', borderRadius: 10, padding: 14 }}>
                  <div style={{ fontSize: 14, color: '#555' }}><b style={{ color: '#1c1613' }}>{ad}</b> · {ne}</div>
                  <div style={{ fontSize: 26, fontWeight: 700, margin: '4px 0' }}>{k.kalan === null ? '—' : (k.gercek ? '' : '≈ ') + para(k.kalan)}</div>
                  <div style={{ fontSize: 13, color: az ? '#a00' : '#666' }}>
                    {az ? 'Bitmek üzere, yükleme yap' : k.kalan !== null ? 'kaldı' : 'Kalan krediyi aşağıya bir kez yaz'}
                  </div>
                  <div style={{ fontSize: 14, marginTop: 10 }}>Bugün: <b>≈ {para(k.bugun)}</b><br />Son 30 gün: <b>≈ {para(k.ay)}</b></div>
                  {k.isler.length > 0 && (
                    <details style={{ fontSize: 13, marginTop: 8 }}>
                      <summary style={{ cursor: 'pointer', minHeight: 26 }}>Nereye gitti?</summary>
                      {k.isler.map((i: any) => <div key={i.ad} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '3px 0' }}><span>{i.ad} ({i.adet})</span><span>{para(i.usd)}</span></div>)}
                    </details>
                  )}
                  {!k.gercek && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <input id={id + '-bakiye'} aria-label={ad + ' kalan kredi, dolar'} inputMode="decimal" placeholder="Kalan, örnek 9.50" value={bakiyeGir[id] || ''} onChange={(e) => setBakiyeGir({ ...bakiyeGir, [id]: e.target.value })} style={{ ...girdi, marginBottom: 0, minWidth: 0, flex: 1 }} />
                      <button style={dugme()} disabled={!!is || !(bakiyeGir[id] || '').trim()} onClick={() => yap('bakiye', { is: 'bakiye', servis: id, tutar: bakiyeGir[id].replace(',', '.').replace('$', '').trim() }, (d) => { setKredi(d.kredi); setBakiyeGir({ ...bakiyeGir, [id]: '' }); })}>Kaydet</button>
                    </div>
                  )}
                  <a href={link} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', fontSize: 14, padding: '10px 0 2px' }}>Kredi yükle</a>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 6px' }}>Konular</h2>
        <p style={{ fontSize: 14, color: '#666', margin: '0 0 12px' }}>
          Aranan kelimelerden 7 konu önerir: 3 köpek, 2 rakibi az hayvan, 1 Etsy önerisi, 1 yaklaşan gün. Web araması yapmaz, bir basış yaklaşık 3 sent.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <button style={dugme()} disabled={!!is} onClick={() => yap('konu', { is: 'konu_sec' })}>
            {is === 'konu' ? 'Konular seçiliyor…' : 'Yeni konu bul'}
          </button>
          {konular.some((k: any) => k.durum === 'bekliyor') && (
            <button style={dugme(YESIL, '#0b0b0b')} disabled={!!is} onClick={() => yap('onay', { is: 'konu_durum', id: 'hepsi', durum: 'onayli' })}>Hepsini onayla</button>
          )}
        </div>
        <div style={{ background: '#faf7f2', borderRadius: 10, padding: 12, marginBottom: 12 }}>
          <b style={{ fontSize: 15 }}>İnsanlar ne arıyor?</b>
          <p style={{ fontSize: 13, color: '#666', margin: '4px 0 10px' }}>Birine bas, o konudan 3 fikir çıkar. Sayı ayda kaç kez arandığıdır, yaklaşıktır.</p>
          {([['cok', 'Çok aranıyor', '#fff'], ['az', 'Aranıyor, rakibi az', YESIL], ['kutu', 'Etsy arama kutusunun önerdikleri', '#fff']] as const).map(([g, ad, renk]) => (
            <div key={g} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{ad}</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {ARANANLAR.filter((x) => x.grup === g).map((x) => (
                  <button key={x.id} disabled={!!is} onClick={() => yap('k_' + x.id, { is: 'konu_sec', kelime: x.id })} style={{ minHeight: 44, padding: '6px 12px', background: renk, color: '#0b0b0b', border: '1px solid #ddd', borderRadius: 10, fontSize: 15 }}>
                    {is === 'k_' + x.id ? 'Bulunuyor…' : <>{x.tr}{x.ara ? <span style={{ fontSize: 12, color: '#555' }}> {Math.floor(x.ara / 1000)} bin</span> : null}</>}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8 }}>
            <input id="aranan-kelime" aria-label="Kendi kelimen" placeholder="Kendi kelimen, örnek: tilki" value={kelime} onChange={(e) => setKelime(e.target.value)} style={{ ...girdi, marginBottom: 0, minWidth: 0, flex: 1 }} />
            <button style={dugme()} disabled={!!is || !kelime.trim()} onClick={() => yap('k_yazi', { is: 'konu_sec', kelime }, () => setKelime(''))}>{is === 'k_yazi' ? 'Bulunuyor…' : '3 fikir bul'}</button>
          </div>
          <p style={{ fontSize: 12, color: '#777', margin: '8px 0 0' }}>Son bakış: {TARIH.split('-').reverse().join('.')}</p>
        </div>
        <div style={{ background: '#fff0fa', borderRadius: 10, padding: 12, marginBottom: 12 }}>
          <b style={{ fontSize: 15 }}>Takım seti</b>
          <p style={{ fontSize: 13, color: '#666', margin: '4px 0 10px' }}>Giyinik, ayakta duran, aynı renklerde bir aile. Kesip deftere yapıştırmalık. Birine bas, aşağıya eklenir. Kapağı, defter ve masa görselleri kendiliğinden yapılır, taslak fiyatı {String(TAKIM_FIYAT).replace('.', ',')} yazılır.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {TAKIMLAR.map((t) => (
              <button key={t.id} disabled={!!is} onClick={() => yap('t_' + t.id, { is: 'takim_ekle', id: t.id }, () => setMesaj(t.tr + ' takımı aşağıya eklendi. Önce “3’lük deneme” yap.'))} style={{ minHeight: 44, padding: '6px 12px', background: '#fff', color: '#0b0b0b', border: '1px solid #ddd', borderRadius: 10, fontSize: 15 }}>
                {is === 't_' + t.id ? 'Ekleniyor…' : t.tr}{v.konular.konular.some((k: any) => k.takim === t.id && k.durum === 'uretildi') ? ' ✓' : ''}
              </button>
            ))}
          </div>
        </div>
        <div style={{ background: '#eef4fb', borderRadius: 10, padding: 12, marginBottom: 12 }}>
          <b style={{ fontSize: 15 }}>Efemera kiti (bas, kes, yapıştır)</b>
          <p style={{ fontSize: 13, color: '#666', margin: '4px 0 10px' }}>{KIT_SAYFA} basmalık sayfa, sayfada {KIT_PARCA} parça, hepsi aynı renklerde. PNG yok: JPG sayfalar ve tek PDF. Kapağı, tanıtım görselleri ve videosu kendiliğinden yapılır. Kit yaklaşık 45 sent, müşteri 4,99 görür.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {KITLER.map((t) => (
              <button key={t.id} disabled={!!is} onClick={() => yap('f_' + t.id, { is: 'efemera_ekle', id: t.id }, () => setMesaj(t.tr + ' kit aşağıya eklendi. “' + KIT_SAYFA + ' sayfa çiz”e bas.'))} style={{ minHeight: 44, padding: '6px 12px', background: t.zemin[1], color: '#0b0b0b', border: '1px solid #ccc', borderRadius: 10, fontSize: 15 }}>
                {is === 'f_' + t.id ? 'Ekleniyor…' : t.tr}{v.konular.konular.some((k: any) => k.efemera === t.id && k.durum === 'uretildi') ? ' ✓' : ''}
              </button>
            ))}
          </div>
        </div>
        {([
          ['kadin', 'Kadın seti', 'Beğendiğin tarzda 30’luk set. Birine bas, aşağıya eklenir, sonra “35 resim çiz”. En çok fırsat dua eden kadında, ocak en yoğun ay. Altın tanrıça ve Çiçek perisi yeni, sanatsal.', ''],
          ['soyut', 'Soyut sulu boya seti', 'Çiçekli, lekeli, tek gözü parlayan portreler (abstract). Önce denemeyi çiz, beğenirsen bir hayvana bas.', 'deneme_soyut'],
        ] as const).map(([grup, ad, yazi, deneme]) => (
          <div key={grup} style={{ background: '#fff0fa', borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <b style={{ fontSize: 15 }}>{ad}</b>
            <p style={{ fontSize: 13, color: '#666', margin: '4px 0 10px' }}>{yazi}</p>
            {deneme && <button style={{ ...dugme(PEMBE, '#0b0b0b'), width: '100%', marginBottom: 8 }} disabled={!!is || !v.falVar} onClick={() => yap(deneme, { is: 'ozel_deneme', id: deneme }, (d) => setiAc(d.setId))}>{is === deneme ? 'Başlıyor…' : DENEMELER[deneme].ad + ' çiz (' + denemeResim(deneme).length + ' resim, 5 sent)'}</button>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {OZEL_SETLER.filter((t) => t.grup === grup).map((t) => (
                <button key={t.id} disabled={!!is} onClick={() => yap('o_' + t.id, { is: 'ozel_ekle', id: t.id }, () => setMesaj(t.tr + ' seti aşağıya eklendi. “35 resim çiz”e bas.'))} style={{ minHeight: 44, padding: '6px 12px', background: '#fff', color: '#0b0b0b', border: '1px solid #ddd', borderRadius: 10, fontSize: 15 }}>
                  {is === 'o_' + t.id ? 'Ekleniyor…' : t.tr}{v.konular.konular.some((k: any) => k.ozel === t.id && k.durum === 'uretildi') ? ' ✓' : ''}
                </button>
              ))}
            </div>
          </div>
        ))}
        {konular.map((k: any) => (
          <div key={k.id} style={{ borderTop: '1px solid #eee', padding: '12px 0' }}>
            <b>{k.ad}</b> {k.durum === 'onayli' && <span style={{ background: YESIL, borderRadius: 6, padding: '1px 7px', fontSize: 12 }}>onaylı</span>}
            <div style={{ fontSize: 14, color: '#555', margin: '4px 0' }}>{k.neden}</div>
            <div style={{ fontSize: 13, color: '#888', marginBottom: 8 }}>
              {k.tarz === 'murekkep' ? 'Siyah mürekkep' : 'Suluboya'} · {k.efemera ? 'Basmalık kit' : k.takim ? 'Takım seti' : k.ozel ? (k.ozel.startsWith('s_') ? 'Soyut set' : 'Kadın seti') : (k.tek ?? k.model === 'gpt') ? 'Tek karakter' : 'Farklı karakterler'}, Z-Image ({k.efemera ? 'kit yaklaşık 45 sent' : 'set yaklaşık 18 sent'})
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button style={dugme(PEMBE, '#0b0b0b')} disabled={!!is || !v.falVar} onClick={() => yap('basla', { is: 'basla', konuId: k.id }, (d) => setiAc(d.setId))}>{k.efemera ? KIT_SAYFA + ' sayfa çiz' : '35 resim çiz'}</button>
              <button style={dugme('#eee', '#222')} disabled={!!is || !v.falVar} onClick={() => yap('basla', { is: 'basla', konuId: k.id, deneme: true }, (d) => setiAc(d.setId))}>3’lük deneme</button>
              {k.durum === 'bekliyor' && <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap('onay', { is: 'konu_durum', id: k.id, durum: 'onayli' })}>Onayla</button>}
              <button style={dugme('#fff', '#a33')} disabled={!!is} onClick={() => yap('red', { is: 'konu_durum', id: k.id, durum: 'red' })}>Çıkar</button>
            </div>
          </div>
        ))}
        <details style={{ borderTop: '1px solid #eee', paddingTop: 12 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700, minHeight: 30 }}>Kendi konumu ekle</summary>
          <div style={{ marginTop: 10 }}>
            <input id="yeni-konu" aria-label="Konu" placeholder="Örnek: kapı arkasından bakan şaşkın hayvanlar" value={yeniKonu} onChange={(e) => setYeniKonu(e.target.value)} style={girdi} />
            <select id="yeni-tarz" aria-label="Tarz" value={yeniTarz} onChange={(e) => setYeniTarz(e.target.value)} style={girdi}>
              <option value="suluboya">Renkli suluboya</option>
              <option value="murekkep">Siyah mürekkep</option>
            </select>
            <select id="yeni-model" aria-label="Karakter" value={yeniModel} onChange={(e) => setYeniModel(e.target.value)} style={girdi}>
              <option value="farkli">Her resimde farklı karakter</option>
              <option value="tek">30 resimde aynı karakter</option>
            </select>
            <button style={dugme()} disabled={!!is || !yeniKonu.trim()} onClick={() => yap('ekle', { is: 'konu_ekle', ad: yeniKonu, tarz: yeniTarz, tek: yeniModel === 'tek' }, () => setYeniKonu(''))}>Konuyu ekle</button>
          </div>
        </details>
      </section>

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>Setler</h2>
        <div style={{ background: '#faf7f2', borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14 }}>
          <b>{v.sirada > 0 ? v.sirada + ' set taslak sırasında' : 'Taslak sırası boş'}{v.yarim > 0 ? ', ' + v.yarim + ' taslak tamamlanıyor' : ''}</b>
          {v.sonIs && <div style={{ marginTop: 4, color: v.sonIs.hata ? '#b00' : '#555' }}>{new Date(v.sonIs.zaman).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · {v.sonIs.yazi}</div>}
          {v.tara?.cift?.length > 0 && (
            <div style={{ marginTop: 6, color: '#a60' }}>Etsy’de ikişer taslağı olan setler: {v.tara.cift.map((c: any) => c.no).join(', ')}. En dolusunu tamamlıyorum, boş kalanını sen silebilirsin.</div>
          )}
          <button style={{ ...dugme('#eee', '#222'), width: '100%', marginTop: 10 }} disabled={!!is} onClick={() => yap('tara', { is: 'sira' }, () => setMesaj('Başladı. Etsy’deki yarım taslakları bulup eksiklerini yüklüyor, sayfayı kapatabilirsin.'))}>{is === 'tara' ? 'Başlıyor…' : 'Yarım taslakları bul ve tamamla'}</button>
          {v.sirada > 0 && a.otoTaslak && a.denemeOnay && <button style={{ ...dugme(), width: '100%', marginTop: 10 }} disabled={!!is} onClick={() => yap('sira', { is: 'sira' }, () => setMesaj('Başladı. Sıradaki setlerin taslakları tek tek açılıyor, sayfayı kapatabilirsin.'))}>{is === 'sira' ? 'Başlıyor…' : 'Taslakları şimdi açmaya başla'}</button>}
        </div>
        {v.setler.length === 0 && <p style={{ color: '#666', margin: 0 }}>Henüz set yok. Bir konuda “3’lük deneme” ile başla.</p>}
        {v.setler.map((s: any) => (
          <div key={s.id} style={{ borderTop: '1px solid #eee' }}>
            <button onClick={() => setiAc(s.id)} aria-expanded={acik === s.id} style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '14px 0', fontSize: 15, color: 'inherit' }}>
              <b>{s.numara ? s.numara + ' · ' : ''}{s.ad}</b> <span style={{ color: '#888' }}>{s.adet < 10 ? '(deneme)' : ''}</span>
              <div style={{ fontSize: 13, color: s.status === 'hata' ? '#c00' : '#666', marginTop: 3 }}>{s.status === 'hazir' && s.adet >= 10 && !s.error ? (s.iptal ? 'Vazgeçtiğimiz tarz, taslağı kendiliğinden açılmaz' : s.kapakEski ? 'Kapağını yenile, sonra taslağı açılır' : a.otoTaslak ? 'Hazır, Etsy taslağı sırasında' : 'Hazır') : DURUM[s.status] || s.status}{s.error ? ': ' + s.error : ''}{s.tamam && ['tamamla', 'tamamlaniyor', 'bitti'].includes(s.status) ? ' · ' + eksikYaz(s.tamam) : ''}</div>
            </button>
            {acik === s.id && (
              <div style={{ paddingBottom: 16 }}>
                {s.kapakId && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={'https://drive.google.com/thumbnail?id=' + s.kapakId + '&sz=w1000'} alt="Kapak" referrerPolicy="no-referrer" style={{ width: '100%', maxWidth: 420, display: 'block', margin: '0 auto 12px', borderRadius: 10, border: '1px solid #ddd' }} />
                )}
                {s.mockup?.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(' + (s.mockup.length === 4 ? 2 : 3) + ', 1fr)', gap: 8, marginBottom: 12 }}>
                    {s.mockup.map((m: string, i: number) => (
                      <a key={m} href={'https://drive.google.com/file/d/' + m + '/view'} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={'https://drive.google.com/thumbnail?id=' + m + '&sz=w500'} alt={(s.konu.efemera ? ['Ne alıyorsun', 'Defterde', 'Masada', 'Bütün sayfalar'] : ['Defterde', 'Masada', 'Setin tamamı'])[i] || 'Görsel'} loading="lazy" referrerPolicy="no-referrer" style={{ width: '100%', display: 'block', borderRadius: 8, border: '1px solid #ddd' }} />
                      </a>
                    ))}
                  </div>
                )}
                {s.konu.efemera && s.parca > 0 && <p style={{ fontSize: 14, margin: '0 0 12px' }}><b>{s.parca} parça sayıldı</b>, {satista.length} sayfada.{s.yenilendi?.length ? ' ' + s.yenilendi.length + ' bozuk sayfa kendiliğinden yeniden çizildi.' : ''}{s.pdfId ? ' Baskı PDF’i hazır.' : ' Baskı PDF’i taslaktan önce yapılır.'}</p>}
                {s.uyari && <p style={{ color: '#a60', fontSize: 14 }}>Bozuk resim kontrolü yapılamadı, resimlere kendin bak. Kapak ilk 5 resimle yapıldı. ({s.uyari})</p>}
                {s.kapakEski && <p style={{ color: '#a60', fontSize: 14 }}>Bir resmi değiştirdin. Kapağı yenile, yoksa kapakta eski resim kalabilir.</p>}
                <div style={izgara}>{satista.map(kare)}</div>
                {yedekler.length > 0 && (<><h3 style={{ fontSize: 15, margin: '16px 0 8px' }}>{s.yedekIcerde ? 'Müşteriye fazladan giden' : 'Yedekler'} ({yedekler.length})</h3><div style={izgara}>{yedekler.map(kare)}</div></>)}

                {seciliResim && !kapakSira && (
                  <div style={{ background: '#f9f5ef', borderRadius: 10, padding: 12, marginTop: 12 }}>
                    <b>{seciliResim.no}. {seciliResim.tr}</b>
                    {seciliResim.status === 'tamam' && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={resimAdres(seciliResim).replace('w500', 'w1000')} alt={seciliResim.tr} referrerPolicy="no-referrer" style={{ width: '100%', borderRadius: 8, margin: '8px 0' }} />
                    )}
                    {s.status === 'hazir' && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                        <button style={dugme()} disabled={!!is || seciliResim.status === 'bekliyor'} onClick={() => yap('yenile', { is: 'resim_yenile', setId: s.id, no: seciliResim.no })}>Yeniden çiz</button>
                        {!seciliResim.yedek && seciliResim.status === 'tamam' && yedekler.map((y: any) => (
                          <button key={y.no} style={dugme(YESIL, '#0b0b0b')} disabled={!!is} onClick={() => yap('yedek', { is: 'yedek', setId: s.id, no: seciliResim.no, yedekNo: y.no }, () => setSecili(null))}>Yedek {y.no} ile değiştir</button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {(s.status === 'hazir' || (s.status === 'hata' && s.asama === 'kapak') || (s.status === 'kapak' && Date.now() - new Date(s.updatedAt).getTime() > 6 * 60000)) && (
                  <div style={{ marginTop: 14 }}>
                    {!kapakSira ? (
                      <button style={{ ...dugme('#eee', '#222'), width: '100%' }} onClick={() => { setKapakSira(s.kapakSira || []); setS1(s.konu.satir1 || ''); setS2(s.konu.satir2 || ''); setSecili(null); }}>Kapağı değiştir</button>
                    ) : (
                      <div style={{ background: '#fff0fa', borderRadius: 10, padding: 12 }}>
                        <p style={{ margin: '0 0 8px', fontSize: 14 }}>{s.konu.efemera ? <>Yukarıdan en fazla 5 sayfaya dokun. <b>Kapaktaki parçalar o sayfalardan kesilir</b>, birinde boş etiketler olsun.</> : <>Yukarıdan en fazla 5 resme dokun. <b>Son dokunduğun dev surat olur.</b></>}</p>
                        <input id="kapak-1" aria-label="Kapak 1. satır" value={s1} maxLength={18} onChange={(e) => setS1(e.target.value)} placeholder="1. satır" style={girdi} />
                        <input id="kapak-2" aria-label="Kapak 2. satır" value={s2} maxLength={18} onChange={(e) => setS2(e.target.value)} placeholder="2. satır" style={girdi} />
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button style={dugme(PEMBE, '#0b0b0b')} disabled={!!is || mesgul} onClick={() => yap('kapak', { is: 'kapak', setId: s.id, sira: kapakSira, satir1: s1, satir2: s2 }, () => setKapakSira(null))}>Kapağı yap</button>
                          <button style={dugme('#eee', '#222')} onClick={() => setKapakSira(null)}>Vazgeç</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {s.adet >= 10 && !s.konu.efemera && (s.status === 'hazir' || (s.hareket && s.hareket.adet > 0)) && (
                  <div style={{ background: '#f9f5ef', borderRadius: 10, padding: 12, marginTop: 12, fontSize: 14 }}>
                    {s.status === 'hazir' ? (
                      <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 32 }}>
                        <input type="checkbox" checked={!!s.hareketli} disabled={!!is || mesgul} onChange={(e) => yap('hrk', { is: 'hareketli', setId: s.id, acik: e.target.checked })} style={{ width: 22, height: 22, flexShrink: 0 }} />
                        <span><b>Bu sette 10 resim hareketli olsun</b></span>
                      </label>
                    ) : <b>{s.hareket.adet} hareketli var</b>}
                    {s.hareket?.not && <div style={{ color: '#a60', marginTop: 4 }}>{s.hareket.not}</div>}
                    {s.hareket?.adet > 0 && <a href={'https://drive.google.com/drive/folders/' + s.hareket.klasorId} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', padding: '8px 0 0' }}>Hareketlileri Drive’da gör</a>}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  {s.klasorId && <a href={'https://drive.google.com/drive/folders/' + s.klasorId} target="_blank" rel="noopener noreferrer" style={{ ...dugme('#eee', '#222'), textDecoration: 'none' }}>Drive’da aç</a>}
                  {s.status === 'hazir' && s.adet >= 10 && <button style={dugme('#1b7f3b')} disabled={!!is || mesgul || !!s.kapakEski} onClick={taslakAc}>Etsy taslağı aç</button>}
                  {s.status === 'hazir' && s.adet < 10 && !a.denemeOnay && <button style={dugme(YESIL, '#0b0b0b')} disabled={!!is} onClick={() => yap('ayar', { is: 'ayar', denemeOnay: true })}>Denemeyi beğendim</button>}
                  {(s.status === 'taslak' || s.status === 'hazirlik') && Date.now() - new Date(s.updatedAt).getTime() > 8 * 60000 && (
                    <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap('sifir', s.status === 'taslak' ? { is: 'sira' } : { is: 'taslak_sifirla', setId: s.id }, () => setMesaj('Başladı, kaldığı yerden sürüyor.'))}>Takıldı, sürdür</button>
                  )}
                  {s.etsyUrl && s.status === 'bitti' && <a href={s.etsyUrl} target="_blank" rel="noopener noreferrer" style={{ ...dugme('#1b7f3b'), textDecoration: 'none' }}>Etsy’de kontrol et ve yayınla</a>}
                </div>
              </div>
            )}
          </div>
        ))}
      </section>

      <section style={kart}>
        <h2 style={{ fontSize: 18, margin: '0 0 10px' }}>Ayarlar</h2>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}>
          <input type="checkbox" checked={a.otomatik} disabled={!a.denemeOnay || !!is} onChange={(e) => yap('ayar', { is: 'ayar', otomatik: e.target.checked })} style={{ width: 22, height: 22 }} />
          <span><b>Her gün kendiliğinden çalış</b><br /><span style={{ fontSize: 13, color: '#777' }}>{a.denemeOnay ? 'Onayladığın konuları gün boyu çizer, taslaklarını açar. Yayınlamaz.' : 'Önce 3’lük deneme yap ve “Denemeyi beğendim”e bas.'}</span></span>
        </label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, marginTop: 8 }}>
          <input type="checkbox" checked={!!a.otoTaslak} disabled={!a.denemeOnay || !!is} onChange={(e) => yap('ayar', { is: 'ayar', otoTaslak: e.target.checked })} style={{ width: 22, height: 22, flexShrink: 0 }} />
          <span><b>Hazır setlerin taslağını kendin aç</b><br /><span style={{ fontSize: 13, color: '#777' }}>Hazır olan her set sırayla Etsy taslağına gider, sayı sınırı yok. Yayınlamaz.</span></span>
        </label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, marginTop: 8 }}>
          <input type="checkbox" checked={!!a.hareketli} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', hareketli: e.target.checked })} style={{ width: 22, height: 22, flexShrink: 0 }} />
          <span><b>Setler hareketli olsun</b><br /><span style={{ fontSize: 13, color: '#777' }}>İşaretliyken taslağı açılacak her setten 10 resim hareketli de olur (GIF + MP4), video onlarla başlar. Set başına genelde 1-2 sent, en çok 8 sent. Tek seti ayrıca seçmek için sete dokun.</span></span>
        </label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, marginTop: 8 }}>
          <input type="checkbox" checked={!!a.usta} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', usta: e.target.checked })} style={{ width: 22, height: 22, flexShrink: 0 }} />
          <span><b>Sahneleri ve ilan yazısını usta model yazsın</b><br /><span style={{ fontSize: 13, color: '#777' }}>Kapalıyken yeni ucuz model yazar, set başı yaklaşık 1 sent. Fikirler ya da yazılar zayıf gelirse aç, set başı yaklaşık 9 sent.</span></span>
        </label>
        <label htmlFor="gun-sinir" style={{ display: 'block', fontSize: 14, marginTop: 8 }}>Günde en çok kaç set çizsin?</label>
        <select id="gun-sinir" value={a.gunSinir} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', gunSinir: Number(e.target.value) })} style={{ ...girdi, marginTop: 4 }}>
          <option value={0}>Sınır yok, onayladıklarım bitene kadar</option>
          {[1, 2, 4, 6].map((n) => <option key={n} value={n}>{n} set</option>)}
        </select>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}>
          <input type="checkbox" checked={a.png} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', png: e.target.checked })} style={{ width: 22, height: 22 }} />
          Saydam PNG yap (kapakta “30 PNG” yazar)
        </label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}>
          <input type="checkbox" checked={a.upscale} disabled={!!is} onChange={(e) => yap('ayar', { is: 'ayar', upscale: e.target.checked })} style={{ width: 22, height: 22 }} />
          4032 piksele büyüt (1024 çizilir, taslaktan önce büyütülür)
        </label>
        <label htmlFor="klasor-no" style={{ display: 'block', fontSize: 14, marginTop: 8 }}>Sıradaki klasör numarası (dolu numaraları atlar)</label>
        <input id="klasor-no" key={String(a.sonrakiNo)} type="number" inputMode="numeric" defaultValue={a.sonrakiNo ?? 2001} style={{ ...girdi, marginTop: 4 }}
          onBlur={(e) => { const n = e.target.value ? Number(e.target.value) : null; if (n !== (a.sonrakiNo ?? 2001)) yap('ayar', { is: 'ayar', sonrakiNo: n }); }} />
        <div style={{ fontSize: 14, marginTop: 8 }}>
          Drive’da kayıt yeri: <b>{a.hedefAd || 'henüz aranmadı'}</b>
          {a.hedefId && <> · <a href={'https://drive.google.com/drive/folders/' + a.hedefId} target="_blank" rel="noopener noreferrer">aç</a></>}
        </div>
        <input id="hedef-link" aria-label="Drive klasör linki" placeholder="Yanlışsa klasörün linkini yapıştır" value={hedefLink} onChange={(e) => setHedefLink(e.target.value)} style={{ ...girdi, marginTop: 8 }} />
        <button style={dugme('#eee', '#222')} disabled={!!is} onClick={() => yap('hedef', { is: 'hedef', link: hedefLink }, (d) => { setHedefLink(''); setMesaj('Kayıt yeri: ' + d.hedef.ad); })}>
          {is === 'hedef' ? 'Drive’a bakılıyor…' : hedefLink ? 'Bu klasörü kullan' : 'Klasörü kendin bul'}
        </button>
      </section>
    </div>
  );
}
