import 'server-only';

import { unstable_cache } from 'next/cache';

import { prisma } from '@/lib/db';

import { getSiteSettings } from '@/lib/site-settings';

import {
  normalizePurchaseUrl,
} from '@/lib/product-marketplace';

import type {
  Product,
  Category,
  PromoSlide,
  SiteSettings,
  MarketplaceLink,
} from '@/types';

// ==========================================
// CACHE CONFIGURATION
// ==========================================

const CACHE_TAG = 'aeron-storefront-v1';

const CACHE_DURATION = 120;

// ==========================================
// PUBLIC DATA TYPES
// ==========================================

interface PublicFAQ {
  question: string;
  answer: string;
}

interface Campaign {
  id: string;
  label: string;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
}

interface CachedProduct {
  product: Product;
  campaigns: Campaign[];
}

interface CachedBanner {
  slide: PromoSlide;
  startsAt: string | null;
  endsAt: string | null;
}

interface CachedCatalog {
  products: CachedProduct[];
  categories: Category[];
}

interface PublicData {
  products: Product[];
  categories: Category[];
  promoSlides: PromoSlide[];
  settings: SiteSettings;
  faqs: PublicFAQ[];
}

// ==========================================
// CHECK CAMPAIGN AND BANNER SCHEDULE
// ==========================================

function isWithinSchedule(
  startsAt: string | null,
  endsAt: string | null,
  now: number
): boolean {
  if (startsAt) {
    const start = Date.parse(startsAt);

    if (
      !Number.isFinite(start) ||
      start > now
    ) {
      return false;
    }
  }

  if (endsAt) {
    const end = Date.parse(endsAt);

    if (
      !Number.isFinite(end) ||
      end < now
    ) {
      return false;
    }
  }

  return true;
}

// ==========================================
// LOAD AND CACHE PRODUCT CATALOG
// ==========================================

const getCachedCatalog = unstable_cache(
  async (): Promise<CachedCatalog> => {
    console.info(
      '[STOREFRONT CACHE] Loading catalog from database.'
    );

    const [dbProducts, dbCategories] =
      await Promise.all([

        // PUBLIC PRODUCTS

        prisma.product.findMany({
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
                      isVisible: true,
                      isPublished: true,
                    },
                  },
                },
              },
            ],
          },

          select: {
            id: true,
            name: true,
            slug: true,
            priceInPaise: true,
            originalPriceInPaise: true,
            status: true,
            isFeatured: true,
            isNew: true,
            displayOrder: true,
            badgeText: true,
            primaryImageUrl: true,
            description: true,
            shortDescription: true,
            publishedAt: true,

            // PRODUCT IMAGES

            images: {
              select: {
                url: true,
                isPrimary: true,
              },

              orderBy: [
                { displayOrder: 'asc' },
                { id: 'asc' },
              ],
            },

            // PRODUCT SPECIFICATIONS

            specifications: {
              select: {
                label: true,
                value: true,
              },

              orderBy: [
                { displayOrder: 'asc' },
                { id: 'asc' },
              ],
            },

            // CATEGORY ASSIGNMENTS

            categories: {
              select: {
                categoryId: true,
              },
            },

            // PRODUCT-SPECIFIC MARKETPLACES

            purchaseLinks: {
              where: {
                isActive: true,
              },

              select: {
                id: true,
                name: true,
                slug: true,
                url: true,
                tagline: true,
                badgeText: true,
                displayOrder: true,
              },

              orderBy: [
                { displayOrder: 'asc' },
                { createdAt: 'asc' },
                { id: 'asc' },
              ],
            },

            // ENABLED PROMOTIONAL CAMPAIGNS
            // SCHEDULE IS CHECKED OUTSIDE CACHE

            discountProducts: {
              where: {
                campaign: {
                  isActive: true,

                  discountLabel: {
                    not: null,
                  },
                },
              },

              select: {
                campaign: {
                  select: {
                    id: true,
                    discountLabel: true,
                    startsAt: true,
                    endsAt: true,
                    createdAt: true,
                  },
                },
              },
            },
          },

          orderBy: [
            { displayOrder: 'asc' },
            { id: 'asc' },
          ],
        }),

        // PUBLIC CATEGORIES

        prisma.category.findMany({
          where: {
            isPublished: true,
            isVisible: true,
          },

          select: {
            id: true,
            name: true,
            slug: true,
            label: true,
            imageUrl: true,
            description: true,
            displayOrder: true,
          },

          orderBy: [
            { displayOrder: 'asc' },
            { id: 'asc' },
          ],
        }),
      ]);

    // CATEGORY LOOKUP

    const categoryLookup = new Map(
      dbCategories.map((category) => [
        category.id,
        category,
      ])
    );

    // MAP PUBLIC PRODUCT DATA

    const products: CachedProduct[] =
      dbProducts.map((item) => {

        // RESOLVE VISIBLE CATEGORIES

        const assignedCategories =
          item.categories
            .map((category) =>
              categoryLookup.get(
                category.categoryId
              )
            )
            .filter(
              (
                category
              ): category is
                (typeof dbCategories)[number] =>
                  category !== undefined
            )
            .sort(
              (a, b) =>
                a.displayOrder - b.displayOrder ||
                a.id.localeCompare(b.id)
            );

        const categoryIds = [
          ...new Set(
            assignedCategories.map(
              (category) => category.id
            )
          ),
        ];

        const categoryNames = [
          ...new Set(
            assignedCategories.map(
              (category) => category.name
            )
          ),
        ];

        const primaryCategory =
          assignedCategories[0];

        // PRIMARY PRODUCT IMAGE

        const primaryImage =
          item.images.find(
            (image) => image.isPrimary
          ) ?? item.images[0];

        // VALIDATE PRODUCT PURCHASE LINKS

        const marketplaceLinks: MarketplaceLink[] =
          item.purchaseLinks.flatMap<MarketplaceLink>(
            (link) => {
              const safeUrl =
                normalizePurchaseUrl(
                  link.url,
                  link.name
                );

              if (!safeUrl) {
                return [];
              }

              return [{
                marketplaceId: link.id,

                marketplaceName: link.name,

                marketplaceSlug: link.slug,

                url: safeUrl,

                tagline:
                  link.tagline ?? undefined,

                badgeText:
                  link.badgeText ?? undefined,

                buttonText: 'BUY NOW',

                displayOrder: link.displayOrder,
              }];
            }
          );

        // PRESERVE VALID PRODUCT PRICING

        const originalPrice =
          item.originalPriceInPaise !== null &&
          item.originalPriceInPaise >
            item.priceInPaise
            ? item.originalPriceInPaise / 100
            : undefined;

        // SERIALIZE CAMPAIGN TIMESTAMPS
        // CACHE MUST CONTAIN JSON-SAFE DATA

        const campaigns: Campaign[] =
          item.discountProducts
            .map(({ campaign }) => ({
              id: campaign.id,

              label:
                campaign.discountLabel?.trim() ?? '',

              startsAt:
                campaign.startsAt?.toISOString() ??
                null,

              endsAt:
                campaign.endsAt?.toISOString() ??
                null,

              createdAt:
                campaign.createdAt.toISOString(),
            }))
            .filter(
              (campaign) =>
                Boolean(campaign.label)
            )
            .sort(
              (a, b) =>
                Date.parse(b.createdAt) -
                  Date.parse(a.createdAt) ||
                a.id.localeCompare(b.id)
            );

        const product: Product = {
          id: item.id,

          name: item.name,

          slug: item.slug,

          category:
            primaryCategory?.name ?? '',

          categoryId:
            primaryCategory?.id,

          categoryIds,
          categoryNames,

          price:
            item.priceInPaise / 100,

          originalPrice,

          status:
            item.status as Product['status'],

          isFeatured: item.isFeatured,

          isNew: item.isNew,

          displayOrder: item.displayOrder,

          badge:
            item.badgeText?.trim() || undefined,

          image:
            primaryImage?.url ??
            item.primaryImageUrl ??
            '',

          images:
            item.images.map(
              (image) => image.url
            ),

          description: item.description,

          shortDescription:
            item.shortDescription ?? undefined,

          specs:
            item.specifications.map(
              (specification) =>
                specification.value
                  ? `${specification.label}: ${specification.value}`
                  : specification.label
            ),

          marketplaceLinks,

          publishedAt:
            item.publishedAt?.toISOString(),
        };

        return {
          product,
          campaigns,
        };
      });

    const categories: Category[] =
      dbCategories.map((category) => ({
        id: category.id,

        name: category.name,

        slug: category.slug,

        label: category.label,

        img: category.imageUrl ?? '',

        description:
          category.description ?? undefined,

        displayOrder:
          category.displayOrder,
      }));

    return {
      products,
      categories,
    };
  },

  ['aeron-public-catalog-v1'],

  {
    tags: [CACHE_TAG],
    revalidate: CACHE_DURATION,
  }
);

// ==========================================
// LOAD AND CACHE HOMEPAGE BANNERS
// ==========================================

const getCachedBanners = unstable_cache(
  async (): Promise<CachedBanner[]> => {
    console.info(
      '[STOREFRONT CACHE] Loading banners from database.'
    );

    const banners =
      await prisma.homepageBanner.findMany({
        where: {
          isActive: true,
        },

        select: {
          id: true,
          eyebrow: true,
          title: true,
          description: true,
          imageUrl: true,
          buttonLabel: true,
          buttonTarget: true,
          startsAt: true,
          endsAt: true,
        },

        orderBy: [
          { displayOrder: 'asc' },
          { id: 'asc' },
        ],
      });

    return banners.map((banner) => ({
      slide: {
        id: banner.id,

        eyebrow: banner.eyebrow,

        title: banner.title,

        copy: banner.description,

        img: banner.imageUrl,

        buttonLabel:
          banner.buttonLabel ?? undefined,

        buttonTarget:
          banner.buttonTarget ?? undefined,
      },

      startsAt:
        banner.startsAt?.toISOString() ?? null,

      endsAt:
        banner.endsAt?.toISOString() ?? null,
    }));
  },

  ['aeron-public-banners-v1'],

  {
    tags: [CACHE_TAG],
    revalidate: CACHE_DURATION,
  }
);

// ==========================================
// LOAD AND CACHE ACTIVE FAQS
// ==========================================

const getCachedFAQs = unstable_cache(
  async (): Promise<PublicFAQ[]> => {
    console.info(
      '[STOREFRONT CACHE] Loading FAQs from database.'
    );

    return prisma.fAQ.findMany({
      where: {
        isActive: true,
      },

      select: {
        question: true,
        answer: true,
      },

      orderBy: [
        { displayOrder: 'asc' },
        { id: 'asc' },
      ],
    });
  },

  ['aeron-public-faqs-v1'],

  {
    tags: [CACHE_TAG],
    revalidate: CACHE_DURATION,
  }
);

// ==========================================
// LOAD COMPLETE PUBLIC WEBSITE
// ==========================================

export async function getPublicData():
  Promise<PublicData> {

  const [
    catalog,
    banners,
    faqs,
    settings,
  ] = await Promise.all([
    getCachedCatalog(),
    getCachedBanners(),
    getCachedFAQs(),
    getSiteSettings(),
  ]);

  // ALWAYS USE CURRENT SERVER TIME
  // NEVER CACHE THE FINAL CAMPAIGN STATUS

  const now = Date.now();

  // RESOLVE CURRENT PRODUCT PROMOTIONS

  const products: Product[] =
    catalog.products.map(
      ({ product, campaigns }) => {

        const activeCampaign =
          campaigns.find((campaign) =>
            isWithinSchedule(
              campaign.startsAt,
              campaign.endsAt,
              now
            )
          );

        return {
          ...product,

          badge:
            activeCampaign?.label ||
            product.badge,
        };
      }
    );

  // DISPLAY ONLY CURRENTLY VALID BANNERS

  const promoSlides: PromoSlide[] =
    banners
      .filter((banner) =>
        isWithinSchedule(
          banner.startsAt,
          banner.endsAt,
          now
        )
      )
      .map((banner) => banner.slide);

  return {
    products,

    categories:
      catalog.categories,

    promoSlides,

    settings,

    faqs,
  };
}