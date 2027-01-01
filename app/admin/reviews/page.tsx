'use client';

import { useState, useEffect } from 'react';

const PW_KEY = 'suzy_admin_pw';
const DONE_KEY = 'suzy_reviews_done';

type Item = {
  key: string;
  listingId: number;
  rating: number;
  review: string;
  date: string;
  reply: string;
};

export default function ReviewsPage() {
  const [pw, setPw] = useState('');
  const [shopKey, setShopKey] = useState('shop1');
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState('');
  const [onlyPending, setOnlyPending] = useState(true);

  useEffect(() => {
    try {
      const p = localStorage.getItem(PW_KEY);
      if (p) setPw(p);
      const d = localStorage.getItem(DONE_KEY);
      if (d) setDone(JSON.parse(d));
    } catch (e) {}
  }, []);

  function markDone(key: string, value: boolean) {
    const next = { ...done, [key]: value };
    if (!value) delete next[key];
    setDone(next);
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(key);
    setTimeout(() => setCopied(''), 1500);
  }

  async function run() {
    setLoading(true);
    setError('');
    setItems([]);
    setProgress('Reviewlar cekiliyor...');

    const collected: Item[] = [];
    let start = 0;

    try {
      while (start < 100) {
        const res = await fetch('/api/reviews?key=' + encodeURIComponent(pw), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ shopKey, limit: 100, batchStart: start, batchSize: 10 }),
        });
        const data = await res.json();

        if (!res.ok) {
          setError(data.error || 'Hata');
          break;
        }

        collected.push(...(data.items || []));
        setItems([...collected]);
        setProgress(collected.length + ' / ' + data.total + ' hazirlandi');

        if (!data.hasMore) break;
        start = data.nextStart;
      }
      setProgress('');
    } catch (e: any) {
      setError(e.message);
    }

    setLoading(false);
  }

  const shown = onlyPending ? items.filter((i) => !done[i.key]) : items;
  const pendingCount = items.filter((i) => !done[i.key]).length;

  function ratingColor(r: number) {
    if (r >= 5) return '#2a8a4a';
    if (r === 4) return '#9a8a2a';
    if (r === 3) return '#c47a1a';
    return '#c0392b';
  }

  return (
    <div style={{ padding: 16, fontFamily: 'system-ui, sans-serif', maxWidth: 720, margin: '0 auto' }}>
      <h1 style={{ fontSize: 22, marginBottom: 4 }}>Review Cevaplari</h1>
      <p style={{ fontSize: 13, color: '#888', marginBottom: 18 }}>
        Son 100 yorum ve hazır kalıp cevaplar. Yapay zekâ kullanılmaz, yorumlar hiçbir yere gönderilmez. Kopyala, Etsy&apos;de istediğin gibi değiştir.
      </p>

      <input
        type="password"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        placeholder="Admin sifresi"
        style={{
          width: '100%', padding: 12, fontSize: 16, marginBottom: 10,
          border: '1px solid #ddd', borderRadius: 10,
        }}
      />

      <select
        value={shopKey}
        onChange={(e) => setShopKey(e.target.value)}
        style={{
          width: '100%', padding: 12, fontSize: 15, marginBottom: 12,
          border: '1px solid #ddd', borderRadius: 10, background: 'white',
        }}
      >
        <option value="shop1">SuzyFlowArt</option>
        <option value="shop2">SuzyCardPrints</option>
      </select>

      <button
        onClick={run}
        disabled={loading || !pw}
        style={{
          width: '100%', padding: 15, fontSize: 16, fontWeight: 600,
          background: loading ? '#999' : '#b5835a', color: 'white',
          border: 'none', borderRadius: 10, marginBottom: 14,
        }}
      >
        {loading ? 'Getiriliyor...' : 'Yorumları getir'}
      </button>

      {progress && (
        <div style={{ padding: 12, background: '#eef4ff', borderRadius: 10, fontSize: 14, marginBottom: 12 }}>
          {progress}
        </div>
      )}

      {error && (
        <div style={{ padding: 12, background: '#fee', color: '#c00', borderRadius: 10, fontSize: 14, marginBottom: 12 }}>
          {error}
        </div>
      )}

      {items.length > 0 && (
        <>
          <div
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '10px 2px', fontSize: 13, color: '#777',
            }}
          >
            <span>{pendingCount} bekliyor · {items.length} toplam</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={onlyPending}
                onChange={(e) => setOnlyPending(e.target.checked)}
              />
              Sadece bekleyenler
            </label>
          </div>

          <a
            href="https://www.etsy.com/your/shops/me/reviews"
            target="_blank"
            rel="noopener"
            style={{
              display: 'block', textAlign: 'center', padding: 12,
              background: '#333', color: 'white', borderRadius: 10,
              textDecoration: 'none', fontSize: 15, fontWeight: 600, marginBottom: 16,
            }}
          >
            Etsy Review Sayfasini Ac →
          </a>

          <div style={{ display: 'grid', gap: 14 }}>
            {shown.map((it) => (
              <div
                key={it.key}
                style={{
                  background: 'white',
                  border: '1px solid #e8e0d5',
                  borderRadius: 14,
                  padding: 14,
                  opacity: done[it.key] ? 0.5 : 1,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span style={{ color: ratingColor(it.rating), fontWeight: 700, fontSize: 15 }}>
                    {'★'.repeat(it.rating)}{'☆'.repeat(5 - it.rating)}
                  </span>
                  <span style={{ fontSize: 12, color: '#aaa' }}>{it.date}</span>
                </div>

                <p style={{ fontSize: 14, color: '#555', lineHeight: 1.5, margin: '0 0 12px' }}>
                  {it.review ? '"' + it.review + '"' : <em style={{ color: '#bbb' }}>(yorum metni yok)</em>}
                </p>

                <div
                  style={{
                    background: '#f9f5ef',
                    borderRadius: 10,
                    padding: 12,
                    fontSize: 15,
                    lineHeight: 1.55,
                    marginBottom: 10,
                  }}
                >
                  {it.reply}
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => copyText(it.key, it.reply)}
                    style={{
                      flex: 2, padding: 12, fontSize: 15, fontWeight: 600,
                      background: copied === it.key ? '#2a8a4a' : '#b5835a',
                      color: 'white', border: 'none', borderRadius: 10,
                    }}
                  >
                    {copied === it.key ? 'Kopyalandi ✓' : 'Kopyala'}
                  </button>

                  <a
                    href={'https://www.etsy.com/listing/' + it.listingId}
                    target="_blank"
                    rel="noopener"
                    style={{
                      flex: 1, padding: 12, fontSize: 14, textAlign: 'center',
                      background: '#f0ece6', color: '#555', borderRadius: 10,
                      textDecoration: 'none',
                    }}
                  >
                    Listing
                  </a>

                  <button
                    onClick={() => markDone(it.key, !done[it.key])}
                    style={{
                      flex: 1, padding: 12, fontSize: 14,
                      background: done[it.key] ? '#2a8a4a' : '#f0ece6',
                      color: done[it.key] ? 'white' : '#555',
                      border: 'none', borderRadius: 10,
                    }}
                  >
                    {done[it.key] ? '✓' : 'Bitti'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
