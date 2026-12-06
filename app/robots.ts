import type { MetadataRoute } from 'next';

import {
  SITE_URL,
  IS_PREVIEW,
} from '@/lib/seo';

export default function robots():
  MetadataRoute.Robots {

  // BLOCK PREVIEW DEPLOYMENT CRAWLING

  if (IS_PREVIEW) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    };
  }

  return {
    rules: [
      {
        userAgent: '*',

        allow: '/',

        disallow: [
          '/admin',
          '/api/',
        ],
      },
    ],

    sitemap: `${SITE_URL}/sitemap.xml`,

    host: SITE_URL,
  };
}