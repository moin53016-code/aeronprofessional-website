import 'server-only';

import type { Prisma } from '@/generated/prisma/client';

import { z } from 'zod';
import { normalizeImageUrl } from '@/lib/image-url';

export const MAX_PRODUCT_INTEGER = 2147483647;

export const productIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

export const productStatusSchema = z.enum([
  'DRAFT',
  'ACTIVE',
  'SOLD_OUT',
  'ARCHIVED',
]);

const priceSchema = z
  .number()
  .int()
  .min(0)
  .max(MAX_PRODUCT_INTEGER);

const mrpSchema = z
  .number()
  .int()
  .min(1)
  .max(MAX_PRODUCT_INTEGER);

const displayOrderSchema = z
  .number()
  .int()
  .min(0)
  .max(MAX_PRODUCT_INTEGER);

// IMAGE URL VALIDATION

const imageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .transform((value, ctx) => {
    const normalized = normalizeImageUrl(value);

    if (!normalized || normalized.length > 2048) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enter a valid image URL or upload an image.',
      });

      return z.NEVER;
    }

    if (normalized.startsWith('https://')) {
      const url = new URL(normalized);

      const blockedHosts = [
        'ibb.co',
        'www.ibb.co',
        'imgbb.com',
        'www.imgbb.com',
      ];

      if (blockedHosts.includes(url.hostname)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Use the direct image URL instead of the sharing page.',
        });

        return z.NEVER;
      }
    }

    return normalized;
  });

// NORMALIZE OPTIONAL SKU

const skuSchema = z
  .string()
  .trim()
  .max(100)
  .transform((value) => value || null)
  .nullable()
  .optional();

// IMAGE DATA

const imageSchema = z.object({
  url: imageUrlSchema,

  altText: z
    .string()
    .max(500)
    .nullable()
    .optional(),

  displayOrder: displayOrderSchema.default(0),

  isPrimary: z.boolean().default(false),
}).strict();

// SPECIFICATION DATA

const specificationSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1)
    .max(200),

  value: z
    .string()
    .max(2000)
    .nullable()
    .optional(),

  displayOrder: displayOrderSchema.default(0),
}).strict();

// PRODUCT DATA
// MARKETPLACE LINKS ARE MANAGED SEPARATELY

const baseProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Product name is required.')
    .max(300),

  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(200)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Invalid product slug.'
    ),

  sku: skuSchema,

  shortDescription: z
    .string()
    .max(5000)
    .nullable()
    .optional(),

  description: z
    .string()
    .max(50000)
    .optional(),

  priceInPaise: priceSchema,

  originalPriceInPaise:
    mrpSchema.nullable().optional(),

  currency: z
    .literal('INR')
    .optional(),

  status: productStatusSchema.optional(),

  isFeatured: z.boolean().optional(),

  isNew: z.boolean().optional(),

  displayOrder:
    displayOrderSchema.optional(),

  badgeText: z
    .string()
    .trim()
    .max(100)
    .nullable()
    .optional(),

  primaryImageUrl:
    imageUrlSchema.nullable().optional(),

  categoryIds: z
    .array(productIdSchema)
    .max(100)
    .optional(),

  specifications: z
    .array(specificationSchema)
    .max(100)
    .optional(),

  images: z
    .array(imageSchema)
    .max(50)
    .optional(),
}).strict();

// CREATE PRODUCT

export const createProductSchema =
  baseProductSchema;

// UPDATE PRODUCT
// REQUIRE ORIGINAL UPDATED TIMESTAMP

export const updateProductSchema =
  baseProductSchema
    .partial()
    .extend({
      expectedUpdatedAt: z
        .string()
        .datetime()
        .refine(
          (value) =>
            Number.isFinite(Date.parse(value)),
          'Invalid product revision.'
        ),
    })
    .strict();

// PRODUCT STATUS ACTIONS

export const productActionSchema = z.object({
  action: z.enum([
    'publish',
    'unpublish',
    'sold_out',
    'archive',
    'restore',
  ]),
}).strict();

// VALIDATE SELLING PRICE AND MRP

export function validateProductPrices(
  sellingPrice: number,
  originalPrice: number | null
): string | null {
  if (
    !Number.isInteger(sellingPrice) ||
    sellingPrice < 0 ||
    sellingPrice > MAX_PRODUCT_INTEGER
  ) {
    return 'Invalid selling price.';
  }

  if (originalPrice !== null) {
    if (
      !Number.isInteger(originalPrice) ||
      originalPrice <= 0 ||
      originalPrice > MAX_PRODUCT_INTEGER
    ) {
      return 'Invalid original price.';
    }

    if (originalPrice < sellingPrice) {
      return 'Selling price cannot exceed MRP.';
    }
  }

  return null;
}

// IMAGE CONSISTENCY

type ProductImageData = z.infer<typeof imageSchema>;

export function prepareProductImages(
  images: ProductImageData[],
  requestedPrimary?: string | null
): {
  images: ProductImageData[];
  primaryImageUrl: string | null;
} | null {
  const urls = images.map((image) => image.url);

  // REJECT DUPLICATE IMAGE URLS

  if (new Set(urls).size !== urls.length) {
    return null;
  }

  const markedPrimary = images.filter(
    (image) => image.isPrimary
  );

  if (markedPrimary.length > 1) {
    return null;
  }

  // SELECT A SINGLE PRIMARY IMAGE

  const primary =
    requestedPrimary ??
    markedPrimary[0]?.url ??
    images[0]?.url ??
    null;

  if (primary && !urls.includes(primary)) {
    return null;
  }

  if (
    markedPrimary.length === 1 &&
    markedPrimary[0].url !== primary
  ) {
    return null;
  }

  return {
    primaryImageUrl: primary,

    images: images.map((image, index) => ({
      ...image,

      displayOrder: index,

      isPrimary: image.url === primary,
    })),
  };
}

// GUARANTEE UPDATED TIMESTAMP ADVANCES

export function nextProductTimestamp(
  previous: Date
): Date {
  return new Date(
    Math.max(
      Date.now(),
      previous.getTime() + 1
    )
  );
}

// PRODUCT RELATIONS
// EXCLUDE OBSOLETE GLOBAL MARKETPLACE DATA

export const productInclude = {
  images: {
    orderBy: [
      { displayOrder: 'asc' },
      { id: 'asc' },
    ],
  },

  specifications: {
    orderBy: [
      { displayOrder: 'asc' },
      { id: 'asc' },
    ],
  },

  categories: {
    include: {
      category: true,
    },
  },
} satisfies Prisma.ProductInclude;