import type { MetadataRoute } from 'next';

import { prisma } from '@/lib/db';

import {
  SITE_URL,
  IS_PREVIEW,
  getAbsoluteUrl,
} from '@/lib/seo';

import { getProductPath } from '@/lib/product-path';

// GENERATE SITEMAP USING CURRENT DATABASE DATA

export const dynamic = 'force-dynamic';

export default async function sitemap():
  Promise<MetadataRoute.Sitemap> {

  if (IS_PREVIEW) {
    return [];
  }

  const products = await prisma.product.findMany({
    where: {
      status: {
        in: ['ACTIVE', 'SOLD_OUT'],
      },

      OR: [
        {
          categories: {
            none: {},
          },
        },

        {
          categories: {
            some: {
              category: {
                isPublished: true,
                isVisible: true,
              },
            },
          },
        },
      ],
    },

    select: {
      slug: true,
    },

    orderBy: {
      slug: 'asc',
    },
  });

  return [
    {
      url: SITE_URL,
    },

    ...products.map((product) => ({
      url: getAbsoluteUrl(
        getProductPath(product.slug)
      ),
    })),
  ];
}