import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // /admin kendi icinde 'noindex' tasiyor; Google bunu gorebilsin diye burada kapatilmiyor
        disallow: ['/api/'],
      },
    ],
    sitemap: 'https://www.watercolorclipart.org/sitemap.xml',
  };
}
