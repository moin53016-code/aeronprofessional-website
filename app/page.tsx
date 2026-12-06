import type {
  Product,
  Category,
  PromoSlide,
  SiteSettings,
  MarketplaceLink,
} from '@/types';

import {
  normalizeMarketplaceUrl,
} from '@/lib/marketplace-url';

import StorefrontClient from './storefront-client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// MARKETPLACE CONFIGURATION

const PRODUCT_LINKS_ENABLED =
  process.env.MARKETPLACE_PRODUCT_LINKS_ENABLED === 'true';

// PUBLIC WEBSITE DATA

interface PublicData {
  products: Product[];
  categories: Category[];
  promoSlides: PromoSlide[];
  settings: SiteSettings;

  faqs: Array<{
    question: string;
    answer: string;
  }>;
}

// DEFAULT WEBSITE SETTINGS

const defaultSettings: SiteSettings = {
  brandName: 'AERON PROFESSIONAL',

  instagramUrl:
    'https://instagram.com/aeronproffessional',

  instagramHandle:
    '@aeronproffessional',

  whatsappNumber:
    '919819628073',

  whatsappMessage:
    'Hi AERON Professional, I have an inquiry.',

  whatsappUrl: '',

  contactEmail:
    'tkgroupsofindia@yahoo.co.in',

  supportEmail:
    'tkgroupsofindia@yahoo.co.in',

  warrantySupportUrl: '',

  businessPhone:
    '+91 98196 28073',

  copyrightText:
    'AERON PROFESSIONAL. All rights reserved.',

  announcementBarText:
    'WELCOME TO AERON PROFESSIONAL ✦ ELEVATE YOUR EVERYDAY STYLE',

  announcementBarVisible: true,

  seoTitle:
    'AERON PROFESSIONAL | Salon-Grade Styling Tools',

  seoDescription:
    'Discover premium professional hair dryers, straighteners, curling tools and salon essentials.',

  priceDisclaimer:
    'Prices and availability may vary by retailer.',

  logoUrl: null,

  footerText: '',
};

// PUBLIC SETTINGS KEYS

const PUBLIC_SETTING_KEYS =
  Object.keys(defaultSettings);

// HTTPS URL VALIDATION

function isValidHttpsUrl(
  value: string | null | undefined
): value is string {
  if (!value) {
    return false;
  }

  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );

  } catch {
    return false;
  }
}

// NORMALIZE SUPPORT URL

function getSafeSupportUrl(
  value: string | undefined
): string {
  const cleaned =
    value?.trim() ?? '';

  return isValidHttpsUrl(cleaned)
    ? cleaned
    : '';
}

// LOAD PUBLIC DATABASE DATA

async function getPublicData():
  Promise<PublicData> {

  const { prisma } =
    await import('@/lib/db');

  const now = new Date();

  const [
    dbProducts,
    dbCategories,
    dbBanners,
    dbSettings,
    dbFaqs,
    dbMarketplaces,
  ] = await Promise.all([

    // PUBLIC PRODUCTS

    prisma.product.findMany({
      where: {
        status: {
          in: ['ACTIVE', 'SOLD_OUT'],
        },

        // CATEGORY VISIBILITY PROTECTION

        OR: [
          {
            // ALLOW UNCATEGORIZED PRODUCTS

            categories: {
              none: {},
            },
          },

          {
            // REQUIRE AT LEAST ONE
            // VISIBLE ASSIGNED CATEGORY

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
            {
              displayOrder: 'asc',
            },
            {
              id: 'asc',
            },
          ],
        },

        // PRODUCT SPECIFICATIONS

        specifications: {
          select: {
            label: true,

            value: true,
          },

          orderBy: [
            {
              displayOrder: 'asc',
            },
            {
              id: 'asc',
            },
          ],
        },

        // PRODUCT CATEGORIES

        categories: {
          select: {
            categoryId: true,
          },
        },

        // PRODUCT-SPECIFIC MARKETPLACE LINKS

        marketplaceLinks: {
          select: {
            marketplaceId: true,

            url: true,

            isActive: true,
          },
        },
      },

      orderBy: [
        {
          displayOrder: 'asc',
        },
        {
          id: 'asc',
        },
      ],
    }),

    // PUBLISHED AND VISIBLE CATEGORIES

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
        {
          displayOrder: 'asc',
        },
        {
          id: 'asc',
        },
      ],
    }),

    // ACTIVE HOMEPAGE BANNERS

    prisma.homepageBanner.findMany({
      where: {
        isActive: true,

        AND: [
          {
            OR: [
              {
                startsAt: null,
              },
              {
                startsAt: {
                  lte: now,
                },
              },
            ],
          },

          {
            OR: [
              {
                endsAt: null,
              },
              {
                endsAt: {
                  gte: now,
                },
              },
            ],
          },
        ],
      },

      select: {
        id: true,

        eyebrow: true,

        title: true,

        description: true,

        imageUrl: true,

        buttonLabel: true,

        buttonTarget: true,
      },

      orderBy: [
        {
          displayOrder: 'asc',
        },
        {
          id: 'asc',
        },
      ],
    }),

    // PUBLIC WEBSITE SETTINGS

    prisma.siteSetting.findMany({
      where: {
        key: {
          in: PUBLIC_SETTING_KEYS,
        },
      },

      select: {
        key: true,

        value: true,
      },
    }),

    // ACTIVE FAQS

    prisma.fAQ.findMany({
      where: {
        isActive: true,
      },

      select: {
        question: true,

        answer: true,
      },

      orderBy: [
        {
          displayOrder: 'asc',
        },
        {
          id: 'asc',
        },
      ],
    }),

    // ACTIVE MARKETPLACES

    prisma.marketplace.findMany({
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

        badgeColor: true,

        buttonText: true,
      },

      orderBy: [
        {
          createdAt: 'asc',
        },
        {
          id: 'asc',
        },
      ],
    }),
  ]);

  // PUBLIC CATEGORY LOOKUP

  const categoryLookup = new Map(
    dbCategories.map((category) => [
      category.id,

      category,
    ])
  );

  // MAP PUBLIC PRODUCTS

  const products: Product[] =
    dbProducts.map((product) => {

      // RESOLVE VISIBLE CATEGORIES

      const assignedCategories =
        product.categories
          .map((item) =>
            categoryLookup.get(
              item.categoryId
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
              a.displayOrder -
                b.displayOrder ||

              a.id.localeCompare(b.id)
          );

      // REMOVE DUPLICATE CATEGORY IDS

      const categoryIds = [
        ...new Set(
          assignedCategories.map(
            (category) =>
              category.id
          )
        ),
      ];

      const categoryNames = [
        ...new Set(
          assignedCategories.map(
            (category) =>
              category.name
          )
        ),
      ];

      const primaryCategory =
        assignedCategories[0];

      // PRIMARY PRODUCT IMAGE

      const primaryImage =
        product.images.find(
          (image) =>
            image.isPrimary
        ) ?? product.images[0];

      // PRODUCT MARKETPLACE LOOKUP

      const productLinkLookup =
        new Map(
          product.marketplaceLinks.map(
            (link) => [
              link.marketplaceId,

              link,
            ]
          )
        );

      // RESOLVE SAFE MARKETPLACE LINKS

      const marketplaceLinks:
        MarketplaceLink[] =
          dbMarketplaces.flatMap<MarketplaceLink>(
            (marketplace, index) => {

              // GLOBAL LINK VALIDATION

              const globalUrl =
                normalizeMarketplaceUrl(
                  marketplace.url,

                  marketplace
                );

              // OPTIONAL PRODUCT-SPECIFIC LINK

              const specificLink =
                PRODUCT_LINKS_ENABLED

                  ? productLinkLookup.get(
                      marketplace.id
                    )

                  : undefined;

              // RESPECT EXPLICITLY DISABLED
              // PRODUCT MARKETPLACE LINKS

              if (
                specificLink &&
                !specificLink.isActive
              ) {
                return [];
              }

              const specificUrl =
                specificLink

                  ? normalizeMarketplaceUrl(
                      specificLink.url,

                      marketplace
                    )

                  : null;

              // PRIORITIZE VALID SPECIFIC URL
              // FALLBACK TO GLOBAL URL

              const finalUrl =
                specificUrl ??
                globalUrl;

              // DO NOT DISPLAY INVALID LINKS

              if (!finalUrl) {
                return [];
              }

              return [
                {
                  marketplaceId:
                    marketplace.id,

                  marketplaceName:
                    marketplace.name,

                  marketplaceSlug:
                    marketplace.slug,

                  url: finalUrl,

                  tagline:
                    marketplace.tagline ??
                    undefined,

                  badgeText:
                    marketplace.badgeText ??
                    undefined,

                  badgeColor:
                    marketplace.badgeColor ??
                    undefined,

                  buttonText:
                    marketplace.buttonText ??
                    undefined,

                  displayOrder:
                    index,
                },
              ];
            }
          );

      // PREVENT INVALID DISCOUNT DISPLAY

      const originalPrice =
        product.originalPriceInPaise !== null &&
        product.originalPriceInPaise >
          product.priceInPaise

          ? product.originalPriceInPaise / 100

          : undefined;

      // RETURN PUBLIC PRODUCT DATA

      return {
        id:
          product.id,

        name:
          product.name,

        slug:
          product.slug,

        category:
          primaryCategory?.name ?? '',

        categoryId:
          primaryCategory?.id,

        categoryIds,

        categoryNames,

        price:
          product.priceInPaise / 100,

        originalPrice,

        status:
          product.status as Product['status'],

        isFeatured:
          product.isFeatured,

        isNew:
          product.isNew,

        displayOrder:
          product.displayOrder,

        badge:
          product.badgeText ?? undefined,

        image:
          primaryImage?.url ??
          product.primaryImageUrl ??
          '',

        images:
          product.images.map(
            (image) =>
              image.url
          ),

        description:
          product.description,

        shortDescription:
          product.shortDescription ??
          undefined,

        specs:
          product.specifications.map(
            (specification) =>
              specification.value

                ? `${specification.label}: ${specification.value}`

                : specification.label
          ),

        marketplaceLinks,

        publishedAt:
          product.publishedAt?.toISOString(),
      };
    });

  // MAP PUBLIC CATEGORIES

  const categories: Category[] =
    dbCategories.map((category) => ({
      id:
        category.id,

      name:
        category.name,

      slug:
        category.slug,

      label:
        category.label,

      img:
        category.imageUrl ?? '',

      description:
        category.description ?? undefined,

      displayOrder:
        category.displayOrder,
    }));

  // MAP PUBLIC HOMEPAGE BANNERS

  const promoSlides: PromoSlide[] =
    dbBanners.map((banner) => ({
      id:
        banner.id,

      eyebrow:
        banner.eyebrow,

      title:
        banner.title,

      copy:
        banner.description,

      img:
        banner.imageUrl,

      buttonLabel:
        banner.buttonLabel ?? undefined,

      buttonTarget:
        banner.buttonTarget ?? undefined,
    }));

  // MAP DATABASE SETTINGS

  const settingsMap:
    Record<string, string> =
      Object.fromEntries(
        dbSettings.map((setting) => [
          setting.key,

          setting.value ?? '',
        ])
      );

  // DYNAMIC WEBSITE SETTINGS

  const settings: SiteSettings = {
    brandName:
      settingsMap.brandName ??
      defaultSettings.brandName,

    logoUrl:
      settingsMap.logoUrl || null,

    instagramUrl:
      settingsMap.instagramUrl ??
      defaultSettings.instagramUrl,

    instagramHandle:
      settingsMap.instagramHandle ??
      defaultSettings.instagramHandle,

    whatsappNumber:
      settingsMap.whatsappNumber ??
      defaultSettings.whatsappNumber,

    whatsappMessage:
      settingsMap.whatsappMessage ??
      defaultSettings.whatsappMessage,

    whatsappUrl:
      getSafeSupportUrl(
        settingsMap.whatsappUrl
      ),

    contactEmail:
      settingsMap.contactEmail ??
      defaultSettings.contactEmail,

    supportEmail:
      settingsMap.supportEmail ??
      defaultSettings.supportEmail,

    warrantySupportUrl:
      getSafeSupportUrl(
        settingsMap.warrantySupportUrl
      ),

    businessPhone:
      settingsMap.businessPhone ??
      defaultSettings.businessPhone,

    copyrightText:
      settingsMap.copyrightText ??
      defaultSettings.copyrightText,

    footerText:
      settingsMap.footerText ?? '',

    announcementBarText:
      settingsMap.announcementBarText ??
      defaultSettings.announcementBarText,

    announcementBarVisible:
      settingsMap.announcementBarVisible === undefined

        ? defaultSettings.announcementBarVisible

        : settingsMap.announcementBarVisible ===
          'true',

    seoTitle:
      settingsMap.seoTitle ??
      defaultSettings.seoTitle,

    seoDescription:
      settingsMap.seoDescription ??
      defaultSettings.seoDescription,

    priceDisclaimer:
      settingsMap.priceDisclaimer ??
      defaultSettings.priceDisclaimer,
  };

  return {
    products,

    categories,

    promoSlides,

    settings,

    faqs: dbFaqs,
  };
}

// WEBSITE DATABASE ERROR SCREEN

function WebsiteUnavailable() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-5 py-12">

      <div className="w-full max-w-lg text-center">

        <div className="mb-10">

          <p className="text-3xl font-bold tracking-[0.22em] text-gray-900 sm:text-5xl">
            AERON
          </p>

          <p className="mt-2 text-[10px] font-semibold tracking-[0.4em] text-[#977447] sm:text-xs">
            PROFESSIONAL
          </p>

        </div>

        <div className="mx-auto mb-8 h-px w-16 bg-[#977447]" />

        <h1 className="text-2xl font-semibold text-gray-900 sm:text-3xl">
          Temporarily Unavailable
        </h1>

        <p className="mx-auto mt-4 max-w-sm text-sm leading-7 text-gray-500">
          Our website is experiencing a temporary
          technical issue. Please try again shortly.
        </p>

        <form
          action="/"
          method="GET"
          className="mt-8"
        >

          <button
            type="submit"
            className="inline-flex min-h-12 items-center justify-center bg-black px-10 py-4 text-xs font-semibold tracking-[0.18em] text-white transition-colors hover:bg-gray-800"
          >
            TRY AGAIN
          </button>

        </form>

        <p className="mt-12 text-[10px] uppercase tracking-widest text-gray-400">
          AERON PROFESSIONAL
        </p>

      </div>

    </main>
  );
}

// MAIN PUBLIC WEBSITE

export default async function Home() {
  let data: PublicData;

  try {

    data = await getPublicData();

  } catch {

    console.error(
      '[STOREFRONT] Unable to load public website data.'
    );

    return <WebsiteUnavailable />;
  }

  return (
    <StorefrontClient
      products={data.products}
      categories={data.categories}
      promoSlides={data.promoSlides}
      settings={data.settings}
      faqs={data.faqs}
    />
  );
}