'use client';

import { useCallback, useEffect, useState } from 'react';

const PW_KEY = 'suzy_uret_pw'; // Uret sayfasiyla ayni sifre
const PEMBE = '#c2187f';
const YESIL = '#1b7f3b';
const kart: React.CSSProperties = { background: 'white', borderRadius: 14, padding: 16, marginBottom: 14, border: '1px solid #e8e0d5' };
const dugme = (renk = '#0b0b0b', yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700, textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' });
const girdi: React.CSSProperties = { width: '100%', padding: 12, fontSize: 16, border: '1px solid #ddd', borderRadius: 10, boxSizing: 'border-box', background: 'white', color: '#1c1613' };
const DURUM: Record<string, string> = { bekliyor: 'Sırada', yapiliyor: 'Hazırlanıyor…', hazir: 'Hazır, sen karar ver', yukleniyor: 'Etsy’ye gidiyor…', degisti: 'Etsy’de ✓', hata: 'Olmadı' };

function Ilan({ k, pw, mesgul, yap }: { k: any; pw: string; mesgul: string; yap: (ad: string, govde: any) => Promise<boolean> }) {
  const [drive, setDrive] = useState('');
  const [video, setVideo] = useState('');
  const [vMesaj, setVMesaj] = useState('');
  const [kapakDa, setKapakDa] = useState(true);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video); }, [video]);
  const kapali = !!mesgul || ['yapiliyor', 'yukleniyor'].includes(k.status);
  const gun = k.degisti ? Math.floor((Date.now() - k.degisti) / 86400000) : 0;
  async function videoAc() {
    setVMesaj('Video geliyor…');
    try {
      const r = await fetch('/api/hareket', { method: 'POST', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, body: JSON.stringify({ is: 'video', id: k.id }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Video gelmedi');
      setVideo(URL.createObjectURL(await r.blob()));
      setVMesaj('');
    } catch (e: any) { setVMesaj(e.message); }
  }
  const sil = <button style={{ ...dugme('#eee', '#222'), flex: 1 }} disabled={kapali} onClick={() => yap('cikar' + k.id, { is: 'cikar', id: k.id })}>{k.status === 'hazir' ? 'Vazgeç' : 'Listeden çıkar'}</button>;
  return (
    <article style={kart}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13 }}>
        <b style={{ color: k.status === 'hata' ? '#b00' : k.status === 'degisti' ? YESIL : PEMBE }}>{DURUM[k.status]}{['bekliyor', 'yapiliyor'].includes(k.status) && k.durum ? ' · ' + k.durum : ''}</b>
        <a href={'https://www.etsy.com/listing/' + k.listingId} target="_blank" rel="noopener noreferrer" style={{ color: '#555' }}>İlanı aç</a>
      </div>
      <div style={{ display: 'flex', gap: 12, marginTop: 8, alignItems: 'flex-start' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {k.kapak && !video && <img src={k.kapak} alt="" style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 10, flexShrink: 0 }} />}
        <h2 style={{ fontSize: 16, margin: 0, overflowWrap: 'anywhere', minWidth: 0 }}>{k.baslik || 'İlan ' + k.listingId}</h2>
      </div>
      {k.error && <p role="alert" style={{ color: '#b00', fontSize: 14 }}>{k.error}</p>}
      {k.video && (k.status === 'hazir' || k.status === 'degisti') && (
        <div style={{ marginTop: 12 }}>
          {video
            ? <video src={video} controls autoPlay muted loop playsInline style={{ width: '100%', borderRadius: 12, display: 'block', background: '#f3efe9' }} />
            : <button style={{ ...dugme('#eee', '#222'), width: '100%' }} disabled={vMesaj === 'Video geliyor…'} onClick={videoAc}>{vMesaj || 'Yeni videoyu gör'}</button>}
          {k.klasor && <a href={'https://drive.google.com/drive/folders/' + k.klasor} target="_blank" rel="noopener noreferrer" style={{ display: 'block', fontSize: 14, padding: '12px 0 0' }}>{k.adet} hareketliyi Drive’da gör</a>}
        </div>
      )}
      {k.yeniKapak && (k.status === 'hazir' || k.status === 'degisti') && (
        <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
          {([['Eski ana resim', k.eskiKapak], ['Yeni ana resim', k.yeniKapak]] as const).map(([ad, src]) => (
            <figure key={ad} style={{ margin: 0, flex: 1, minWidth: 0 }}>
              <a href={src} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={ad} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 12, display: 'block', background: '#f3efe9' }} />
              </a>
              <figcaption style={{ fontSize: 13, color: '#666', marginTop: 4, textAlign: 'center' }}>{ad}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {k.kapakDurum === 'hata' && k.status === 'hazir' && <p style={{ color: '#a60', fontSize: 14, margin: '10px 0 0' }}>Yeni ana resim olmadı: {k.kapakHata}</p>}
      {k.status === 'hazir' && (
        <>
          {k.kapakDurum === 'hazir' && (
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, marginTop: 8 }}>
              <input type="checkbox" checked={kapakDa} disabled={kapali} onChange={(e) => setKapakDa(e.target.checked)} style={{ width: 22, height: 22, flexShrink: 0 }} />
              <span style={{ fontSize: 14 }}><b>Ana resmi de değiştir</b><br /><span style={{ color: '#666' }}>Yazısını düzeltmek için <a href="/admin/kapak">Kapak Yenile</a></span></span>
            </label>
          )}
          <p style={{ fontSize: 14, color: '#444', margin: '12px 0 0' }}>
            Etsy’de değişecekler: yeni video, <b>1 etiket</b>, açıklamanın sonu{k.yeniBaslik ? <> ve başlığın sonu.<br /><span style={{ color: '#666' }}>{k.yeniBaslik}</span></> : '. Başlıkta yer yok, ona dokunulmaz.'}
          </p>
          {k.goruntulenme !== undefined && <p style={{ fontSize: 13, color: '#555', margin: '8px 0 0' }}>Bu ilan: {k.goruntulenme.toLocaleString('tr-TR')} görüntülenme, {k.favori.toLocaleString('tr-TR')} favori.</p>}
          <button style={{ ...dugme(YESIL), width: '100%', marginTop: 12, opacity: kapali ? 0.6 : 1 }} disabled={kapali} onClick={() => yap('koy' + k.id, { is: 'koy', id: k.id, kapak: kapakDa && k.kapakDurum === 'hazir' })}>{mesgul === 'koy' + k.id ? 'Etsy’ye gidiyor…' : 'Etsy’deki ilana koy'}</button>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>{sil}</div>
        </>
      )}
      {(k.status === 'hata' || k.status === 'hazir') && (
        <details style={{ marginTop: 10 }} open={k.status === 'hata' && /Drive/.test(k.error || '')}>
          <summary style={{ minHeight: 32, fontSize: 15 }}>Başka Drive klasöründen yap</summary>
          <label style={{ fontSize: 13 }}>Setin Drive klasör linki<input style={girdi} value={drive} onChange={(e) => setDrive(e.target.value)} /></label>
          <button style={{ ...dugme(), width: '100%', marginTop: 8 }} disabled={kapali || !drive.trim()} onClick={() => yap('drive' + k.id, { is: 'tekrar', id: k.id, drive })}>{mesgul === 'drive' + k.id ? 'Başlıyor…' : 'Bu klasörden yap'}</button>
        </details>
      )}
      {k.status === 'hata' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button style={{ ...dugme(), flex: 1 }} disabled={kapali} onClick={() => yap('tekrar' + k.id, { is: 'tekrar', id: k.id })}>{mesgul === 'tekrar' + k.id ? 'Başlıyor…' : 'Tekrar dene'}</button>
          {sil}
        </div>
      )}
      {k.status === 'degisti' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 12 }}>
          <span style={{ fontSize: 13, color: '#555' }}>{gun === 0 ? 'Bugün kondu' : gun + ' gün önce kondu'}{k.artis ? '. O günden beri ' + k.artis.g.toLocaleString('tr-TR') + ' görüntülenme' + (k.artis.f > 0 ? ', ' + k.artis.f + ' yeni favori' : '') : ''}</span>
          <button style={{ ...dugme('#eee', '#222'), whiteSpace: 'nowrap' }} disabled={kapali} onClick={() => yap('geri' + k.id, { is: 'geri', id: k.id })}>{mesgul === 'geri' + k.id ? 'Dönüyor…' : 'Eski haline dön'}</button>
        </div>
      )}
    </article>
  );
}

export default function HareketSayfasi() {
  const [pw, setPw] = useState('');
  const [girdiPw, setGirdiPw] = useState('');
  const [l, setL] = useState<any[] | null>(null);
  const [metin, setMetin] = useState('');
  const [mesaj, setMesaj] = useState('');
  const [is, setIs] = useState('');
  const [kapakli, setKapakli] = useState(false);
  const [satan, setSatan] = useState<any>(null);
  const [secili, setSecili] = useState<number[]>([]);

  useEffect(() => { try { setPw(localStorage.getItem(PW_KEY) || ''); } catch (e) {} }, []);
  const oku = useCallback(async (sifre: string) => {
    if (!sifre) return;
    try {
      const r = await fetch('/api/hareket', { headers: { 'x-admin-key': sifre }, cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) { setMesaj(d.error || 'Hata'); if (r.status === 401) setL(null); return; }
      setL(d.ilanlar);
    } catch (e) { setMesaj('Bağlantı yok, tekrar deneniyor'); }
  }, []);
  useEffect(() => { if (pw) oku(pw); }, [pw, oku]);
  const calisan = !!l?.some((k) => ['bekliyor', 'yapiliyor', 'yukleniyor'].includes(k.status));
  useEffect(() => {
    if (!calisan) return;
    const t = setInterval(() => oku(pw), 7000);
    return () => clearInterval(t);
  }, [calisan, pw, oku]);

  async function yap(ad: string, govde: any): Promise<boolean> {
    if (is) return false;
    setIs(ad);
    setMesaj('');
    let ok = true;
    try {
      const r = await fetch('/api/hareket', { method: 'POST', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
      const d = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi, sayfayı yenile' }));
      if (!r.ok) throw new Error(d.error || 'Hata');
      if (d.uyari) { setMesaj(d.uyari); ok = false; }
      if (govde.is === 'satanlar') { setSatan(d); setSecili(d.secili); }
      if (govde.is === 'ekle') {
        setSatan(null); setMetin(''); setMesaj((d.eklenen ? 'Başladı, ilan başına 3-5 dakika. Sayfayı kapatabilirsin.' : '') + (d.atlanan ? ' ' + d.atlanan + ' ilan zaten listede.' : '')); }
    } catch (e: any) { setMesaj(e.message); ok = false; }
    await oku(pw);
    setIs('');
    return ok;
  }

  if (!l) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
        <div style={kart}>
          <h1 style={{ fontSize: 22, margin: '0 0 12px' }}>Eski ilanı hareketli yap</h1>
          <label htmlFor="hrk-sifre" style={{ fontSize: 14 }}>Admin şifresi (Üret sayfasındakiyle aynı)</label>
          <input id="hrk-sifre" type="password" value={girdiPw} onChange={(e) => setGirdiPw(e.target.value)} style={{ ...girdi, margin: '6px 0 8px' }} />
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
  return (
    <div style={{ padding: 12, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif', color: '#1c1613' }}>
      <h1 style={{ fontSize: 24, margin: '6px 4px 12px' }}>Eski ilanı hareketli yap</h1>
      {mesaj && <div role="status" style={{ ...kart, background: '#fff7d6', position: 'sticky', top: 60, zIndex: 5 }}>{mesaj}</div>}
      <section style={kart}>
        <label htmlFor="hrk-link" style={{ fontSize: 16, fontWeight: 700 }}>Etsy ilan linkleri</label>
        <textarea id="hrk-link" rows={4} value={metin} onChange={(e) => setMetin(e.target.value)} style={{ ...girdi, margin: '8px 0', resize: 'vertical' }} />
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 40, marginBottom: 8, fontSize: 15 }}>
          <input type="checkbox" checked={kapakli} onChange={(e) => setKapakli(e.target.checked)} style={{ width: 22, height: 22, flexShrink: 0 }} />
          Yeni ana resim de yap
        </label>
        <button style={{ ...dugme(PEMBE), width: '100%', opacity: !metin.trim() ? 0.6 : 1 }} disabled={!!is || !metin.trim()} onClick={() => yap('ekle', { is: 'ekle', metin, kapak: kapakli })}>{is === 'ekle' ? 'Ekleniyor…' : 'Hareketlileri hazırla'}</button>
        <p style={{ fontSize: 13, color: '#666', margin: '10px 0 0' }}>10 hareketliyi ve yeni videoyu hazırlar. Etsy’deki ilan sen düğmeye basınca değişir. Bir seferde en çok 10 link.</p>
      </section>
      <section style={kart}>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 8px' }}>En çok satanlar</h2>
        {!satan ? (
          <button style={{ ...dugme('#eee', '#222'), width: '100%' }} disabled={!!is} onClick={() => yap('satan', { is: 'satanlar' })}>{is === 'satan' ? 'Satışlara bakılıyor…' : 'Son 12 ayda en çok satanları göster'}</button>
        ) : (
          <>
            {satan.liste.map((x: any) => {
              const var_ = l.some((k) => k.listingId === x.id);
              return (
                <label key={x.id} style={{ display: 'flex', gap: 10, alignItems: 'center', borderTop: '1px solid #eee', padding: '10px 0', opacity: var_ ? 0.55 : 1 }}>
                  <input type="checkbox" checked={secili.includes(x.id) && !var_} disabled={var_ || (!secili.includes(x.id) && secili.length >= 10)} onChange={(e) => setSecili(e.target.checked ? [...secili, x.id] : secili.filter((n) => n !== x.id))} style={{ width: 22, height: 22, flexShrink: 0 }} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {x.resim && <img src={x.resim} alt="" style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />}
                  <span style={{ minWidth: 0, fontSize: 14 }}><b>{x.adet} satış</b> · ${x.fiyat.toFixed(2)}{var_ ? ' · aşağıda' : x.neden ? ' · ' + x.neden : ''}<br /><span style={{ color: '#555', overflowWrap: 'anywhere' }}>{x.baslik.slice(0, 70)}</span></span>
                </label>
              );
            })}
            {(() => { const n = secili.filter((q) => !l.some((k) => k.listingId === q)); return <button style={{ ...dugme(PEMBE), width: '100%', marginTop: 8, opacity: n.length ? 1 : 0.6 }} disabled={!!is || !n.length} onClick={() => yap('ekle', { is: 'ekle', metin: n.join(' '), kapak: true })}>Seçilen {n.length} ilanı hazırla (hareketli + ana resim)</button>; })()}
          </>
        )}
      </section>
      {l.map((k) => <Ilan key={k.id} k={k} pw={pw} mesgul={is} yap={yap} />)}
    </div>
  );
}
