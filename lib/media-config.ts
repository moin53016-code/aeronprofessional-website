// MAXIMUM IMAGE FILE SIZE: 4 MiB

export const MAX_IMAGE_SIZE =
  4 * 1024 * 1024;

// MULTIPART REQUEST LIMIT

export const MAX_UPLOAD_REQUEST_SIZE =
  MAX_IMAGE_SIZE + 256 * 1024;

// MAXIMUM INPUT IMAGE DIMENSIONS

export const MAX_IMAGE_DIMENSION = 8000;

// MAXIMUM INPUT PIXELS: 24 MEGAPIXELS

export const MAX_IMAGE_PIXELS =
  24_000_000;

// MAXIMUM OUTPUT IMAGE DIMENSIONS

export const OUTPUT_IMAGE_DIMENSION =
  2400;

// WEBP COMPRESSION QUALITY

export const IMAGE_QUALITY = 85;

// ALLOWED IMAGE TYPES

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

// ALLOWED IMAGE TYPE VALIDATION

export function isAllowedImageType(
  type: string
): boolean {
  return ALLOWED_IMAGE_TYPES.some(
    (allowedType) =>
      allowedType === type
  );
}