import 'server-only';

import { z } from 'zod';

// TRUSTED MARKETPLACE DOMAINS

const trustedDomains: Record<
  string,
  readonly string[]
> = {
  amazon: ['amazon.in', 'amazon.com'],
  flipkart: ['flipkart.com'],
  nykaa: ['nykaa.com'],
  myntra: ['myntra.com'],
  meesho: ['meesho.com'],
  ajio: ['ajio.com'],
  snapdeal: ['snapdeal.com'],
  tatacliq: ['tatacliq.com'],
};

// GENERATE MARKETPLACE SLUG

export function getMarketplaceSlug(
  name: string
): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  for (const brand of Object.keys(trustedDomains)) {
    if (
      slug === brand ||
      slug.startsWith(`${brand}-`)
    ) {
      return brand;
    }
  }

  return slug;
}

// VALIDATE AND NORMALIZE MARKETPLACE URL

export function normalizePurchaseUrl(
  input: string,
  marketplaceName: string
): string | null {
  const value = input.trim();

  if (
    !value ||
    value.length > 2048 ||
    /[\x00-\x20\x7F\\]/.test(value)
  ) {
    return null;
  }

  try {
    const url = new URL(value);

    if (
      url.protocol !== 'https:' ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }

    const slug =
      getMarketplaceSlug(marketplaceName);

    const domains = Object.hasOwn(
      trustedDomains,
      slug
    )
      ? trustedDomains[slug]
      : undefined;

    if (domains) {
      const hostname =
        url.hostname.toLowerCase();

      const trusted = domains.some(
        (domain) =>
          hostname === domain ||
          hostname === `www.${domain}`
      );

      if (!trusted) {
        return null;
      }
    }

    const normalized = url.toString();

    return normalized.length <= 2048
      ? normalized
      : null;

  } catch {
    return null;
  }
}

// PRODUCT ID VALIDATION

export const marketplaceIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

// SHARED MARKETPLACE FIELDS

const baseMarketplaceSchema = z.object({
  productId: marketplaceIdSchema,

  name: z
    .string()
    .trim()
    .min(1, 'Marketplace name is required.')
    .max(150)
    .refine(
      (name) =>
        Boolean(getMarketplaceSlug(name)),
      'Invalid marketplace name.'
    ),

  badgeText: z
    .string()
    .trim()
    .max(100)
    .nullable()
    .optional(),

  tagline: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional(),
});

// CREATE MARKETPLACE VALIDATION

export const createMarketplaceSchema =
  baseMarketplaceSchema
    .extend({
      url: z
        .string()
        .trim()
        .min(1, 'Marketplace link is required.')
        .max(2048),
    })
    .strict();

// UPDATE MARKETPLACE VALIDATION
// OMIT URL TO KEEP EXISTING LINK

export const updateMarketplaceSchema =
  baseMarketplaceSchema
    .extend({
      url: z
        .string()
        .trim()
        .min(1)
        .max(2048)
        .optional(),
    })
    .strict();

// MARKETPLACE STATUS VALIDATION

export const marketplaceStatusSchema =
  z.object({
    isActive: z.boolean(),
  }).strict();

// ADMIN LIST SELECT
// NEVER RETURN THE SAVED URL

export const marketplaceAdminSelect = {
  id: true,
  productId: true,
  name: true,
  slug: true,
  badgeText: true,
  tagline: true,
  isActive: true,
  displayOrder: true,

  product: {
    select: {
      id: true,
      name: true,
      status: true,
    },
  },
} as const;