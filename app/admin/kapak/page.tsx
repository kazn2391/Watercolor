'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const PW_KEY = 'suzy_uret_pw'; // Uret sayfasiyla ayni sifre
const PEMBE = '#c2187f';
const YESIL = '#1b7f3b';
const kart: React.CSSProperties = { background: 'white', borderRadius: 14, padding: 16, marginBottom: 14, border: '1px solid #e8e0d5' };
const dugme = (renk = '#0b0b0b', yazi = 'white'): React.CSSProperties => ({ padding: '12px 16px', minHeight: 46, background: renk, color: yazi, border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 700 });
const girdi: React.CSSProperties = { width: '100%', padding: 12, fontSize: 16, border: '1px solid #ddd', borderRadius: 10, boxSizing: 'border-box', background: 'white', color: '#1c1613' };

function Resim({ src, ad, soluk }: { src: string; ad: string; soluk?: boolean }) {
  return (
    <figure style={{ margin: 0, flex: 1, minWidth: 0 }}>
      {src ? (
        <a href={src} target="_blank" rel="noopener noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={ad} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 12, display: 'block', background: '#f3efe9', opacity: soluk ? 0.65 : 1 }} />
        </a>
      ) : <div style={{ aspectRatio: '1', borderRadius: 12, background: '#f3efe9' }} />}
      <figcaption style={{ fontSize: 13, color: '#666', marginTop: 4, textAlign: 'center' }}>{ad}</figcaption>
    </figure>
  );
}

function Kart({ k, mesgul, yap }: { k: any; mesgul: string; yap: (ad: string, govde: any) => Promise<boolean> }) {
  const [f, setF] = useState({ satir1: k.satir1, satir2: k.satir2, adet: String(k.adet), tur: k.tur });
  const [drive, setDrive] = useState('');
  useEffect(() => { setF({ satir1: k.satir1, satir2: k.satir2, adet: String(k.adet), tur: k.tur }); }, [k.satir1, k.satir2, k.adet, k.tur]);
  const calisan = ['bekliyor', 'yapiliyor', 'yukleniyor'].includes(k.status) || mesgul.endsWith(k.id);
  const durum: Record<string, string> = { bekliyor: 'Sırada', yapiliyor: 'Kapak yapılıyor…', hazir: 'Hazır, sen karar ver', yukleniyor: 'Etsy’ye gidiyor…', degisti: 'Etsy’de değişti ✓', hata: 'Olmadı' };
  const kapali = !!mesgul || calisan;
  const gun = k.degisti ? Math.floor((Date.now() - k.degisti) / 86400000) : 0;
  return (
    <article style={kart}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13 }}>
        <b style={{ color: k.status === 'hata' ? '#b00' : k.status === 'degisti' ? YESIL : PEMBE }}>{durum[k.status]}</b>
        <a href={'https://www.etsy.com/listing/' + k.listingId} target="_blank" rel="noopener noreferrer" style={{ color: '#555' }}>İlanı aç</a>
      </div>
      <h2 style={{ fontSize: 16, margin: '6px 0 10px', overflowWrap: 'anywhere' }}>{k.baslik || 'İlan ' + k.listingId}</h2>
      {(k.eski || k.yeni) && (
        <div style={{ display: 'flex', gap: 10 }}>
          <Resim src={k.eski} ad="Eski kapak" soluk={k.status === 'degisti'} />
          <Resim src={k.yeni} ad="Yeni kapak" />
        </div>
      )}
      {k.goruntulenme !== undefined && k.status === 'hazir' && <p style={{ fontSize: 13, color: '#555', margin: '10px 0 0' }}>Bu ilan: {k.goruntulenme.toLocaleString('tr-TR')} görüntülenme, {k.favori.toLocaleString('tr-TR')} favori. Çok satıyorsa eski kapağı bırak.</p>}
      {k.error && <p role="alert" style={{ color: '#b00', fontSize: 14 }}>{k.error}</p>}
      {k.status === 'hazir' && (
        <>
          <button style={{ ...dugme(YESIL), width: '100%', marginTop: 12, opacity: kapali ? 0.6 : 1 }} disabled={kapali} onClick={() => yap('koy' + k.id, { is: 'koy', id: k.id })}>{mesgul === 'koy' + k.id ? 'Değiştiriliyor…' : 'Etsy’de kapağı değiştir'}</button>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button style={{ ...dugme('#eee', '#222'), flex: 1 }} disabled={kapali} onClick={() => yap('baska' + k.id, { is: 'duzelt', id: k.id, baska: true })}>{mesgul === 'baska' + k.id ? 'Seçiliyor…' : 'Başka resimler'}</button>
            <button style={{ ...dugme('#eee', '#222'), flex: 1 }} disabled={kapali} onClick={() => yap('cikar' + k.id, { is: 'cikar', id: k.id })}>Vazgeç</button>
          </div>
          <details style={{ marginTop: 10 }}>
            <summary style={{ minHeight: 32, fontSize: 15 }}>Yazıyı düzelt</summary>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
              <label style={{ fontSize: 13 }}>Üst yazı<input style={girdi} maxLength={18} value={f.satir1} onChange={(e) => setF({ ...f, satir1: e.target.value })} /></label>
              <label style={{ fontSize: 13 }}>Alt yazı<input style={girdi} maxLength={18} value={f.satir2} onChange={(e) => setF({ ...f, satir2: e.target.value })} /></label>
              <label style={{ fontSize: 13 }}>Kaç resim<input style={girdi} maxLength={6} inputMode="tel" value={f.adet} onChange={(e) => setF({ ...f, adet: e.target.value.replace(/[^\d+]/g, '') })} /></label>
              <label style={{ fontSize: 13 }}>Tür<select style={girdi} value={f.tur} onChange={(e) => setF({ ...f, tur: e.target.value })}><option>PNG</option><option>JPG</option><option>IMAGES</option></select></label>
            </div>
            <button style={{ ...dugme(), width: '100%', marginTop: 8 }} disabled={kapali || !f.satir1.trim()} onClick={() => yap('yazi' + k.id, { is: 'duzelt', id: k.id, ...f })}>{mesgul === 'yazi' + k.id ? 'Yenileniyor…' : 'Bu yazıyla yenile'}</button>
          </details>
        </>
      )}
      {(k.status === 'hazir' || k.status === 'hata') && (
        <details style={{ marginTop: 6 }} open={k.status === 'hata' && /Drive/.test(k.error || '')}>
          <summary style={{ minHeight: 32, fontSize: 15 }}>Resimleri Drive’dan al</summary>
          <label style={{ fontSize: 13 }}>Setin Drive klasör linki<input style={girdi} value={drive} onChange={(e) => setDrive(e.target.value)} /></label>
          <button style={{ ...dugme(), width: '100%', marginTop: 8 }} disabled={kapali || !drive.trim()} onClick={() => yap('drive' + k.id, { is: 'duzelt', id: k.id, drive: drive.trim() })}>{mesgul === 'drive' + k.id ? 'Yapılıyor…' : 'Drive’dan yap'}</button>
        </details>
      )}
      {k.status === 'hata' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button style={{ ...dugme(), flex: 1 }} disabled={kapali} onClick={() => yap('baska' + k.id, { is: 'duzelt', id: k.id, baska: true })}>{mesgul === 'baska' + k.id ? 'Yapılıyor…' : 'Tekrar dene'}</button>
          <button style={{ ...dugme('#eee', '#222'), flex: 1 }} disabled={kapali} onClick={() => yap('cikar' + k.id, { is: 'cikar', id: k.id })}>Listeden çıkar</button>
        </div>
      )}
      {k.status === 'degisti' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 12 }}>
          <span style={{ fontSize: 13, color: '#555' }}>{gun === 0 ? 'Bugün değişti' : gun + ' gün önce değişti'}{k.artis ? '. O günden beri ' + k.artis.g.toLocaleString('tr-TR') + ' görüntülenme' + (k.artis.f > 0 ? ', ' + k.artis.f + ' yeni favori' : '') : ''}</span>
          <button style={dugme('#eee', '#222')} disabled={kapali} onClick={() => yap('geri' + k.id, { is: 'geri', id: k.id })}>{mesgul === 'geri' + k.id ? 'Dönüyor…' : 'Eski kapağa dön'}</button>
        </div>
      )}
    </article>
  );
}

export default function KapakSayfasi() {
  const [pw, setPw] = useState('');
  const [girdiPw, setGirdiPw] = useState('');
  const [l, setL] = useState<any[] | null>(null);
  const [metin, setMetin] = useState('');
  const [mesaj, setMesaj] = useState('');
  const [is, setIs] = useState('');
  const kosuyor = useRef(false);

  useEffect(() => { try { setPw(localStorage.getItem(PW_KEY) || ''); } catch (e) {} }, []);
  const oku = useCallback(async (sifre: string): Promise<any[]> => {
    if (!sifre) return [];
    try {
      const r = await fetch('/api/kapak/yenile', { headers: { 'x-admin-key': sifre }, cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) { setMesaj(d.error || 'Hata'); if (r.status === 401) setL(null); return []; }
      setL(d.kapaklar);
      return d.kapaklar;
    } catch (e) { setMesaj('Bağlantı yok, sayfayı yenile'); return []; }
  }, []);
  const gonder = useCallback(async (govde: any) => {
    const r = await fetch('/api/kapak/yenile', { method: 'POST', headers: { 'x-admin-key': pw, 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
    const d = await r.json().catch(() => ({ error: 'Sunucu cevap vermedi, sayfayı yenile' }));
    if (!r.ok) throw new Error(d.error || 'Hata');
    return d;
  }, [pw]);
  // Siradakileri tek tek yapar. Sayfa kapanirsa kalanlar acilinca surer.
  const siraYurut = useCallback(async (ilk: any[]) => {
    if (kosuyor.current) return;
    kosuyor.current = true;
    try {
      let liste = ilk;
      const denenen = new Set<string>();
      for (;;) {
        const s = liste.filter((k) => k.status === 'bekliyor' && !denenen.has(k.id)).pop();
        if (!s) break;
        denenen.add(s.id);
        setL((x) => (x || []).map((k) => (k.id === s.id ? { ...k, status: 'yapiliyor' } : k)));
        try { await gonder({ is: 'hazirla', id: s.id }); } catch (e: any) { setMesaj(e.message); }
        liste = await oku(pw);
      }
    } finally { kosuyor.current = false; }
  }, [gonder, oku, pw]);
  useEffect(() => { if (pw) oku(pw).then(siraYurut); }, [pw, oku, siraYurut]);

  async function yap(ad: string, govde: any): Promise<boolean> {
    if (is) return false;
    setIs(ad);
    setMesaj('');
    let ok = true;
    try { await gonder(govde); } catch (e: any) { setMesaj(e.message); ok = false; }
    await oku(pw);
    setIs('');
    return ok;
  }
  async function ekle() {
    if (is) return;
    setIs('ekle');
    setMesaj('');
    try {
      const d = await gonder({ is: 'ekle', metin });
      setMetin('');
      if (d.atlanan.length) setMesaj(d.atlanan.length + ' ilan zaten listede, onları atladım');
      siraYurut(await oku(pw));
    } catch (e: any) { setMesaj(e.message); }
    setIs('');
  }

  if (!l) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
        <div style={kart}>
          <h1 style={{ fontSize: 22, margin: '0 0 12px' }}>Kapak Yenile</h1>
          <label htmlFor="kpk-sifre" style={{ fontSize: 14 }}>Admin şifresi (Üret sayfasındakiyle aynı)</label>
          <input id="kpk-sifre" type="password" value={girdiPw} onChange={(e) => setGirdiPw(e.target.value)} style={{ ...girdi, margin: '6px 0 8px' }} />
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
      <h1 style={{ fontSize: 24, margin: '6px 4px 12px' }}>Kapak Yenile</h1>
      {mesaj && <div role="status" style={{ ...kart, background: '#fff7d6', position: 'sticky', top: 60, zIndex: 5 }}>{mesaj}</div>}
      <section style={kart}>
        <label htmlFor="kpk-link" style={{ fontSize: 16, fontWeight: 700 }}>Etsy ilan linkleri</label>
        <textarea id="kpk-link" rows={4} value={metin} onChange={(e) => setMetin(e.target.value)} style={{ ...girdi, margin: '8px 0', resize: 'vertical' }} />
        <button style={{ ...dugme(PEMBE), width: '100%', opacity: !metin.trim() ? 0.6 : 1 }} disabled={!!is || !metin.trim()} onClick={ekle}>{is === 'ekle' ? 'Ekleniyor…' : 'Yeni kapakları hazırla'}</button>
        <p style={{ fontSize: 13, color: '#666', margin: '10px 0 0' }}>Bir seferde en çok 10 link. Sen düğmeye basmadan Etsy’de bir şey değişmez.</p>
      </section>
      {l.map((k) => <Kart key={k.id} k={k} mesgul={is} yap={yap} />)}
    </div>
  );
}
