/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: { SURUM: (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 12) },
  images: {
    // Resimler dogrudan Etsy'nin hazir boylarindan gelir (Vercel kotasi harcanmaz)
    loader: 'custom',
    loaderFile: './lib/image-loader.ts',
    deviceSizes: [794, 1140],
    imageSizes: [300, 570],
  },
  experimental: {
    optimizePackageImports: ['@supabase/supabase-js', 'lucide-react'],
    // Tanitim videosunu ceken arac: pakete gomulmez, yalniz bu adreslere eklenir
    serverComponentsExternalPackages: ['@ffmpeg-installer/ffmpeg'],
    outputFileTracingIncludes: {
      '/api/paket/parca': ['./node_modules/@ffmpeg-installer/ffmpeg/**', './node_modules/@ffmpeg-installer/linux-x64/**'],
      '/api/hareket/yap': ['./node_modules/@ffmpeg-installer/ffmpeg/**', './node_modules/@ffmpeg-installer/linux-x64/**'],
      '/api/bundle': ['./node_modules/@ffmpeg-installer/ffmpeg/**', './node_modules/@ffmpeg-installer/linux-x64/**'],
      '/api/bundle/video': ['./node_modules/@ffmpeg-installer/ffmpeg/**', './node_modules/@ffmpeg-installer/linux-x64/**'],
      '/api/etsy/video': ['./node_modules/@ffmpeg-installer/ffmpeg/**', './node_modules/@ffmpeg-installer/linux-x64/**'],
    },
  },
  poweredByHeader: false,
  compress: true,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/sitemap.xml',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600, s-maxage=3600' },
        ],
      },
      {
        source: '/robots.txt',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, s-maxage=86400' },
        ],
      },
      {
        source: '/_next/static/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/sitemap',
        destination: '/sitemap.xml',
        permanent: true,
      },
      // Bos/cift eski kategoriler
      { source: '/cat-lovers', destination: '/watercolor-cat-clipart', permanent: true },
      { source: '/artistic-art', destination: '/shop', permanent: true },
    ];
  },
};

module.exports = nextConfig;
