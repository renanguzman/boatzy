import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';
import { ROTAS_PRIVADAS } from '@/lib/seo-rotas';

/** robots.txt (SPEC §123.1): site público liberado; área logada, APIs e chats bloqueados. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [...ROTAS_PRIVADAS, '/*/chat', '/*?hero='],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
