import { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabase';
import { kategoriOzetleri, temaOzetleri, tumSatirlar } from '@/lib/site-veri';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.watercolorclipart.org';
export const revalidate = 3600;

// Hata olursa firlatilir: Next.js eksik bir harita yerine onceki tam haritayi sunar.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [kategoriler, temalar, urunler, yazilar] = await Promise.all([
    kategoriOzetleri(),
    temaOzetleri(),
    // 1000'er 1000'er TUM aktif urunler
    tumSatirlar((a, b) => supabase.from('listings').select('slug, etsy_updated_at')
      .eq('state', 'active').order('id').range(a, b)),
    tumSatirlar((a, b) => supabase.from('blog_posts').select('slug, published_at')
      .eq('status', 'published').order('published_at', { ascending: false }).range(a, b)),
  ]);

  return [
    { url: BASE },
    { url: BASE + '/shop' },
    { url: BASE + '/categories' },
    { url: BASE + '/blog' },
    ...[...kategoriler, ...temalar].map((k) => ({ url: BASE + '/' + k.slug })),
    ...yazilar.map((y) => ({ url: BASE + '/blog/' + y.slug, lastModified: y.published_at || undefined })),
    ...urunler.map((u) => ({ url: BASE + '/listing/' + u.slug, lastModified: u.etsy_updated_at || undefined })),
  ];
}
