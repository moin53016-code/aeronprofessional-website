import 'server-only';

import { z } from 'zod';

import {
  normalizeImageUrl,
} from '@/lib/image-url';

// BANNER ID VALIDATION

export const bannerIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

// DISPLAY ORDER VALIDATION

const displayOrderSchema = z
  .number()
  .int()
  .min(-2147483648)
  .max(2147483647);

// IMAGE URL VALIDATION

const imageUrlSchema = z
  .string()
  .trim()
  .min(1, 'Banner image is required.')
  .max(2048)
  .transform((value, ctx) => {
    const normalized =
      normalizeImageUrl(value);

    if (
      !normalized ||
      normalized.length > 2048
    ) {
      ctx.addIssue({
        code: 'custom',

        message:
          'Upload an image or enter a valid HTTPS image URL.',
      });

      return z.NEVER;
    }

    if (normalized.startsWith('https://')) {
      const url = new URL(normalized);

      if (
        url.hostname === 'ibb.co' ||
        url.hostname === 'www.ibb.co' ||
        url.hostname === 'imgbb.com' ||
        url.hostname === 'www.imgbb.com'
      ) {
        ctx.addIssue({
          code: 'custom',

          message:
            'Please use a direct image URL instead of an ImgBB sharing page.',
        });

        return z.NEVER;
      }
    }

    return normalized;
  });

// DATE VALIDATION
// Preserve compatibility with existing schedules.

const dateSchema = z
  .string()
  .max(64)
  .datetime({ offset: true })
  .refine(
    (value) =>
      Number.isFinite(Date.parse(value)),

    'Invalid banner date.'
  );

// EDITABLE BANNER FIELDS

const bannerFields = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Banner title is required.')
    .max(500),

  description: z
    .string()
    .trim()
    .min(1, 'Banner description is required.')
    .max(5000),

  imageUrl: imageUrlSchema,

  buttonLabel: z
    .string()
    .trim()
    .max(100),

  displayOrder: displayOrderSchema,

  isActive: z.boolean(),

  startsAt: dateSchema
    .nullable()
    .optional(),

  endsAt: dateSchema
    .nullable()
    .optional(),
});

// CREATE BANNER VALIDATION

export const createBannerSchema =
  bannerFields.extend({
    buttonLabel: z
      .string()
      .trim()
      .max(100)
      .default('SHOP NOW'),

    displayOrder:
      displayOrderSchema.default(0),

    isActive:
      z.boolean().default(true),
  });

// UPDATE BANNER VALIDATION

export const updateBannerSchema =
  bannerFields.partial().extend({
    buttonLabel: z
      .string()
      .trim()
      .max(100)
      .nullable()
      .optional(),
  });

// STATUS / DISPLAY ORDER VALIDATION

export const patchBannerSchema = z.object({
  isActive:
    z.boolean().optional(),

  displayOrder:
    displayOrderSchema.optional(),
});