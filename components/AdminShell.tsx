'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/admin', label: 'Ana', icon: '🏠' },
  { href: '/admin/uret', label: 'Uret', icon: '✨' },
  { href: '/admin/paket', label: 'Ajanda', icon: '📒' },
  { href: '/admin/pinterest', label: 'Pin', icon: '📌' },
  { href: '/admin/etsy', label: 'Draft', icon: '📦' },
  { href: '/admin/doctor', label: 'Doctor', icon: '🩺' },
  { href: '/admin/reviews', label: 'Review', icon: '💬' },
  { href: '/admin/prompt', label: 'Prompt', icon: '🎨' },
  { href: '/admin/sync', label: 'Senkron', icon: '🔄' },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#faf7f2',
        paddingBottom: 'calc(72px + env(safe-area-inset-bottom))',
      }}
    >
      <style>{'.site-ust,.site-alt{display:none!important}'}</style>
      {/* Ust bar */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: '#b5835a',
          color: 'white',
          padding: 'calc(12px + env(safe-area-inset-top)) 16px 12px',
          fontSize: 17,
          fontWeight: 600,
          letterSpacing: 0.3,
        }}
      >
        SuzyFlowArt Admin
      </div>

      {/* Icerik */}
      <div style={{ padding: '0 4px' }}>{children}</div>
      <p style={{ margin: '16px auto', padding: '0 16px', maxWidth: 720, fontSize: 12, lineHeight: 1.45, color: '#6b625a' }}>The term &lsquo;Etsy&rsquo; is a trademark of Etsy, Inc. This Application uses Etsy&rsquo;s API, but is not endorsed or certified by Etsy.</p>

      {/* Alt menu */}
      <nav
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          display: 'flex',
          background: 'white',
          borderTop: '1px solid #e8e0d5',
          paddingBottom: 'env(safe-area-inset-bottom)',
          boxShadow: '0 -2px 12px rgba(0,0,0,0.06)',
        }}
      >
        {TABS.map((tab) => {
          const active =
            tab.href === '/admin'
              ? pathname === '/admin'
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 3,
                padding: '10px 2px 12px',
                textDecoration: 'none',
                color: active ? '#b5835a' : '#999',
                fontSize: 10.5,
                fontWeight: active ? 700 : 500,
                background: active ? '#f9f5ef' : 'transparent',
              }}
            >
              <span style={{ fontSize: 20 }}>{tab.icon}</span>
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
