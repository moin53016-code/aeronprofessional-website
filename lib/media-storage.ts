import 'server-only';

import { put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';

// STORAGE CONFIGURATION ERROR

export class MediaStorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MediaStorageError';
  }
}

// CHECK STORAGE CONFIGURATION

export function isMediaStorageConfigured(): boolean {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN?.trim()
  );
}

// UPLOAD PROCESSED IMAGE

export async function uploadMedia(
  buffer: Buffer
) {
  const token =
    process.env.BLOB_READ_WRITE_TOKEN?.trim();

  if (!token) {
    throw new MediaStorageError(
      'Image storage is not configured.'
    );
  }

  // GENERATE UNIQUE IMAGE IDENTIFIER

  const mediaId = randomUUID();

  const filename = `${mediaId}.webp`;

  const pathname = `aeron-media/${filename}`;

  try {
    // UPLOAD TO PERMANENT CLOUD STORAGE

    const blob = await put(
      pathname,

      buffer,

      {
        access: 'public',

        token,

        contentType: 'image/webp',

        addRandomSuffix: false,

        allowOverwrite: false,

        cacheControlMaxAge:
          60 * 60 * 24 * 30,
      }
    );

    return {
      id: mediaId,

      filename,

      pathname: blob.pathname,

      url: blob.url,
    };

  } catch {
    // NEVER EXPOSE STORAGE TOKENS OR
    // INTERNAL PROVIDER ERRORS

    throw new MediaStorageError(
      'Unable to save image to cloud storage.'
    );
  }
}