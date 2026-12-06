import 'server-only';

import { cache } from 'react';
import { getPublicData } from '@/lib/storefront-data';

// CANONICAL WEBSITE DOMAIN

export const SITE_URL =
  'https://aeronprofessional.com';

export const DEFAULT_BRAND =
  'AERON PROFESSIONAL';

export const DEFAULT_DESCRIPTION =
  'Discover professional-inspired hair dryers, straighteners, trimming tools and salon styling essentials from AERON PROFESSIONAL.';

export const DEFAULT_SOCIAL_IMAGE =
  `${SITE_URL}/aeron-icon.png`;

// PREVENT INDEXING OF PREVIEW DEPLOYMENTS

export const IS_PREVIEW =
  process.env.VERCEL_ENV === 'preview';

// REUSE DATA WITHIN THE SAME SERVER RENDER

export const getSeoPublicData =
  cache(getPublicData);

// NORMALIZE SEO TEXT

export function cleanSeoText(
  value: string | null | undefined,
  maxLength = 160
): string {
  const text = (value ?? '')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length <= maxLength) {
    return text;
  }

  const shortened = text
    .slice(0, maxLength - 1)
    .trimEnd();

  return `${shortened}…`;
}

// GENERATE ABSOLUTE PUBLIC URL

export function getAbsoluteUrl(
  path: string
): string {
  return new URL(path, SITE_URL).toString();
}

// VALIDATE SOCIAL SHARING IMAGE

export function getSocialImage(
  value?: string | null
): string {
  const input = value?.trim() ?? '';

  if (
    !input ||
    input.length > 2048 ||
    /[\x00-\x20\x7F\\]/.test(input)
  ) {
    return DEFAULT_SOCIAL_IMAGE;
  }

  try {
    const url =
      input.startsWith('/') &&
      !input.startsWith('//')
        ? new URL(input, SITE_URL)
        : new URL(input);

    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port
    ) {
      return DEFAULT_SOCIAL_IMAGE;
    }

    return url.toString();

  } catch {
    return DEFAULT_SOCIAL_IMAGE;
  }
}
