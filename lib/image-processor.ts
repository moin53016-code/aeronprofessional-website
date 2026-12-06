import 'server-only';

import sharp from 'sharp';

import {
  MAX_IMAGE_SIZE,
  MAX_IMAGE_DIMENSION,
  MAX_IMAGE_PIXELS,
  OUTPUT_IMAGE_DIMENSION,
  IMAGE_QUALITY,
  isAllowedImageType,
} from './media-config';

// IMAGE VALIDATION ERROR

export class ImageValidationError
  extends Error {

  constructor(message: string) {
    super(message);

    this.name =
      'ImageValidationError';
  }
}

// EXPECTED IMAGE FORMATS

const expectedFormats =
  new Map<string, string>([
    ['image/jpeg', 'jpeg'],
    ['image/png', 'png'],
    ['image/webp', 'webp'],
    ['image/gif', 'gif'],
  ]);

// VERIFY ACTUAL FILE SIGNATURE

function matchesImageSignature(
  buffer: Buffer,
  type: string
): boolean {

  switch (type) {

    case 'image/jpeg':

      return (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
      );

    case 'image/png':

      return (
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(
          Buffer.from([
            137, 80, 78, 71,
            13, 10, 26, 10,
          ])
        )
      );

    case 'image/webp':

      return (
        buffer.length >= 12 &&
        buffer.toString(
          'ascii', 0, 4
        ) === 'RIFF' &&
        buffer.toString(
          'ascii', 8, 12
        ) === 'WEBP'
      );

    case 'image/gif':

      return (
        buffer.length >= 6 &&
        (
          buffer.toString(
            'ascii', 0, 6
          ) === 'GIF87a' ||

          buffer.toString(
            'ascii', 0, 6
          ) === 'GIF89a'
        )
      );

    default:

      return false;
  }
}

// PROCESSED IMAGE RESULT

interface ProcessedImage {
  buffer: Buffer;
  width: number;
  height: number;
  size: number;
  contentType: 'image/webp';
  extension: 'webp';
}

// VALIDATE AND PROCESS IMAGE

export async function processImage(
  buffer: Buffer,
  mimeType: string
): Promise<ProcessedImage> {

  // VALIDATE FILE SIZE

  if (buffer.length === 0) {
    throw new ImageValidationError(
      'Image file cannot be empty.'
    );
  }

  if (buffer.length > MAX_IMAGE_SIZE) {
    throw new ImageValidationError(
      'Maximum image size is 4 MB.'
    );
  }

  // VALIDATE MIME TYPE

  if (!isAllowedImageType(mimeType)) {
    throw new ImageValidationError(
      'Only JPG, PNG, WebP and static GIF images are supported.'
    );
  }

  // VERIFY MAGIC BYTES

  if (
    !matchesImageSignature(
      buffer,
      mimeType
    )
  ) {
    throw new ImageValidationError(
      'Invalid image file contents.'
    );
  }

  try {

    // INITIALIZE SECURE IMAGE DECODER

    const image = sharp(buffer, {
      failOn: 'warning',

      limitInputPixels:
        MAX_IMAGE_PIXELS,

      sequentialRead: true,

      animated: false,
    });

    // READ AND VERIFY IMAGE METADATA

    const metadata =
      await image.metadata();

    const expectedFormat =
      expectedFormats.get(mimeType);

    if (
      !metadata.format ||
      metadata.format !== expectedFormat
    ) {
      throw new ImageValidationError(
        'Image format does not match the selected file type.'
      );
    }

    // VALIDATE IMAGE DIMENSIONS

    const width = metadata.width;
    const height = metadata.height;

    if (
      !width ||
      !height ||
      width <= 0 ||
      height <= 0
    ) {
      throw new ImageValidationError(
        'Invalid image dimensions.'
      );
    }

    if (
      width > MAX_IMAGE_DIMENSION ||
      height > MAX_IMAGE_DIMENSION
    ) {
      throw new ImageValidationError(
        'Image dimensions must not exceed 8000 pixels.'
      );
    }

    if (
      width * height >
      MAX_IMAGE_PIXELS
    ) {
      throw new ImageValidationError(
        'Image resolution is too large.'
      );
    }

    // REJECT ANIMATED IMAGES

    if (
      metadata.pages &&
      metadata.pages > 1
    ) {
      throw new ImageValidationError(
        'Animated images are not supported. Please upload a static image.'
      );
    }

    // DECODE, RESIZE AND RE-ENCODE

    const result = await image

      // CORRECT EXIF ORIENTATION

      .rotate()

      // PRESERVE ASPECT RATIO

      .resize({
        width:
          OUTPUT_IMAGE_DIMENSION,

        height:
          OUTPUT_IMAGE_DIMENSION,

        fit: 'inside',

        withoutEnlargement: true,
      })

      // CONVERT TO OPTIMIZED WEBP

      .webp({
        quality: IMAGE_QUALITY,

        effort: 4,
      })

      // REMOVE ORIGINAL METADATA BY DEFAULT

      .toBuffer({
        resolveWithObject: true,
      });

    if (
      !result.data.length ||
      result.data.length >
        MAX_IMAGE_SIZE
    ) {
      throw new ImageValidationError(
        'Processed image exceeds the allowed size.'
      );
    }

    return {
      buffer: result.data,

      width: result.info.width,

      height: result.info.height,

      size: result.data.length,

      contentType: 'image/webp',

      extension: 'webp',
    };

  } catch (error) {

    if (
      error instanceof
      ImageValidationError
    ) {
      throw error;
    }

    throw new ImageValidationError(
      'Unable to process this image. The file may be corrupted or unsupported.'
    );
  }
}