'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

const PW_KEY = 'suzy_admin_pw';

export default function AdminHome() {
  const [pw, setPw] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const v = localStorage.getItem(PW_KEY);
      if (v) {
        setPw(v);
        setSaved(true);
      }
    } catch (e) {}
  }, []);

  function savePw() {
    try {
      localStorage.setItem(PW_KEY, pw);
      setSaved(true);
    } catch (e) {}
  }

  const cards = [
    {
      href: '/admin/uret',
      icon: '✨',
      title: 'Otomatik Set Uretimi',
      desc: 'Konu sec > 35 resim ciz > neon kapak > Drive > Etsy taslagi.',
    },
    {
      href: '/admin/etsy',
      icon: '📦',
      title: 'Etsy Draft Olustur',
      desc: 'Drive klasoru > listing. Neon kapak, PNG ve upscale secenekleriyle.',
    },
    {
      href: '/admin/bundle',
      icon: '🧺',
      title: 'Bundle Yap',
      desc: 'Drive daki setlerden buyuk paketler. Kisayollari dizer, Etsy taslagi acar.',
    },
    {
      href: '/admin/portre',
      icon: '🖌️',
      title: 'Ozel Portre',
      desc: 'Fotodan komik portre ilanlari. Cizim yazilari, 24 saat kapagi, taslak, baski boyu.',
    },
    {
      href: '/admin/bolum',
      icon: '🗂️',
      title: 'Dukkan Bolumleri',
      desc: 'SuzyFlowArt bolumlerini denetle > onizle > tek dugmeyle duzenle. Geri alinabilir.',
    },
    {
      href: '/admin/kapak',
      icon: '🖼️',
      title: 'Kapak Yenile',
      desc: 'Etsy linklerini yapistir > yeni neon kapak > begenirsen Etsy de degissin.',
    },
    {
      href: '/admin/hareket',
      icon: '🐾',
      title: 'Eski Ilani Hareketli Yap',
      desc: 'Etsy linklerini yapistir > 10 hareketli + yeni video > begenirsen Etsy de degissin.',
    },
    {
      href: '/admin/doctor',
      icon: '🩺',
      title: 'Listing Doctor',
      desc: 'Uyuyan listingleri tanila ve SEO sunu yenile.',
    },
    {
      href: '/admin/reviews',
      icon: '💬',
      title: 'Review Cevaplari',
      desc: 'Son 100 review icin hazir cevap uret, kopyala.',
    },
    {
      href: '/admin/prompts',
      icon: '🎨',
      title: 'Prompt Uretici',
      desc: 'Midjourney prompt serileri olustur.',
    },
    {
      href: '/admin/sync',
      icon: '🔄',
      title: 'Site Senkron',
      desc: 'watercolorclipart.org listinglerini tazele.',
    },
  ];

  return (
    <div style={{ padding: 16, fontFamily: 'system-ui, sans-serif' }}>
      {/* Sifre kutusu */}
      <div
        style={{
          background: 'white',
          borderRadius: 14,
          padding: 16,
          marginBottom: 18,
          border: '1px solid #e8e0d5',
        }}
      >
        <div style={{ fontSize: 13, color: '#777', marginBottom: 8 }}>
          Admin sifresi {saved && <span style={{ color: '#2a8' }}>· kayitli</span>}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="password"
            value={pw}
            onChange={(e) => {
              setPw(e.target.value);
              setSaved(false);
            }}
            placeholder="Sifre"
            style={{
              flex: 1,
              padding: 12,
              fontSize: 16,
              border: '1px solid #ddd',
              borderRadius: 10,
            }}
          />
          <button
            onClick={savePw}
            disabled={!pw || saved}
            style={{
              padding: '12px 18px',
              background: saved ? '#ccc' : '#b5835a',
              color: 'white',
              border: 'none',
              borderRadius: 10,
              fontSize: 15,
              fontWeight: 600,
            }}
          >
            {saved ? 'OK' : 'Kaydet'}
          </button>
        </div>
      </div>

      {/* Kisayollar */}
      <div style={{ display: 'grid', gap: 12 }}>
        {cards.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            style={{
              display: 'flex',
              gap: 14,
              alignItems: 'flex-start',
              background: 'white',
              borderRadius: 14,
              padding: 16,
              textDecoration: 'none',
              color: 'inherit',
              border: '1px solid #e8e0d5',
            }}
          >
            <span style={{ fontSize: 28, lineHeight: 1 }}>{c.icon}</span>
            <span>
              <span
                style={{
                  display: 'block',
                  fontSize: 16,
                  fontWeight: 700,
                  marginBottom: 3,
                }}
              >
                {c.title}
              </span>
              <span style={{ display: 'block', fontSize: 13, color: '#888', lineHeight: 1.45 }}>
                {c.desc}
              </span>
            </span>
          </Link>
        ))}
      </div>

      <p style={{ marginTop: 22, fontSize: 12, color: '#aaa', textAlign: 'center' }}>
        Telefona kurmak icin: tarayici menusu → Ana ekrana ekle
      </p>
    </div>
  );
}
