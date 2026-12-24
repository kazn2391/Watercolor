import type { Metadata } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import { organizationJsonLd, websiteJsonLd, jsonLd } from '@/lib/seo';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.watercolorclipart.org';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Watercolor Clipart: PNG & JPG Sets for Instant Download',
    template: '%s | SuzyFlowArt',
  },
  description:
    'Watercolor clipart sets by SuzyFlowArt: cats, women, flowers, peeking animals and whimsical characters. Instant digital downloads for cards, stickers and shirts.',
  authors: [{ name: 'SuzyFlowArt' }],
  creator: 'SuzyFlowArt',
  publisher: 'SuzyFlowArt',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Watercolor Clipart',
    title: 'Watercolor Clipart by SuzyFlowArt',
    description: 'Cats, women, flowers, peeking animals and whimsical characters. Instant digital downloads on Etsy.',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Watercolor Clipart by SuzyFlowArt',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Watercolor Clipart by SuzyFlowArt',
    description: 'Cats, women, flowers, peeking animals and whimsical characters.',
    images: ['/opengraph-image'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon-96.png', type: 'image/png', sizes: '96x96' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
  category: 'shopping',
  applicationName: 'Watercolor Clipart',
  referrer: 'origin-when-cross-origin',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export const viewport = {
  themeColor: '#fef4ec',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fraunces.variable + ' ' + inter.variable}>
      <head>
        <meta name="google-site-verification" content="SRo04_QyIqQjBqZlovlY9AJyIpcRXuVR6rayrlYFhmI" />
        <link rel="preconnect" href="https://i.etsystatic.com" />
        <link rel="dns-prefetch" href="https://i.etsystatic.com" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd(organizationJsonLd())}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd(websiteJsonLd())}
        />
      </head>
      <body className="font-sans paper-bg min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
