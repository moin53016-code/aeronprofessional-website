import {
  NextRequest,
  NextResponse,
} from 'next/server';

import {
  PERMISSIONS,
} from '@/lib/permissions';

import {
  authorizeAdmin,
  recordAdminActionSafely,
  badInput,
  apiError,
  secureAdminResponse,
} from '@/lib/admin-api';

import {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
} from '@/lib/audit-log';

import {
  readMultipartBody,
} from '@/lib/request-validation';

import {
  MAX_IMAGE_SIZE,
  MAX_UPLOAD_REQUEST_SIZE,
  isAllowedImageType,
} from '@/lib/media-config';

import {
  processImage,
  ImageValidationError,
} from '@/lib/image-processor';

import {
  uploadMedia,
  isMediaStorageConfigured,
  MediaStorageError,
} from '@/lib/media-storage';

import {
  checkUploadRateLimit,
} from '@/lib/upload-rate-limit';

// ROUTE CONFIGURATION

export const runtime = 'nodejs';

export const dynamic = 'force-dynamic';

export const revalidate = 0;

// SECURE ERROR RESPONSE

function uploadError(
  message: string,
  status: number,
  headers?: Record<string, string>
) {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error: message,
      },
      {
        status,
        headers,
      }
    )
  );
}

// SECURE IMAGE UPLOAD

export async function POST(
  request: NextRequest
) {
  try {
    // AUTHENTICATION, CSRF AND PERMISSIONS

    const authorization =
      await authorizeAdmin({
        request,

        permission:
          PERMISSIONS.MEDIA_UPLOAD,
      });

    if (!authorization.ok) {
      return authorization.response;
    }

    const admin = authorization.user;

    // CHECK STORAGE CONFIGURATION

    if (!isMediaStorageConfigured()) {
      return uploadError(
        'Image storage is not configured. Contact the website administrator.',
        503
      );
    }

    // RATE LIMIT BEFORE READING OR
    // PROCESSING THE UPLOADED IMAGE

    let rateLimit: Awaited<
      ReturnType<typeof checkUploadRateLimit>
    >;

    try {
      rateLimit =
        await checkUploadRateLimit(admin.id);

    } catch {
      console.error(
        '[MEDIA] Unable to verify upload rate limit.'
      );

      return uploadError(
        'Image upload is temporarily unavailable. Please try again later.',
        503
      );
    }

    if (!rateLimit.allowed) {
      return uploadError(
        `Too many upload attempts. Please try again in ${Math.ceil(
          rateLimit.retryAfter / 60
        )} minute(s).`,

        429,

        {
          'Retry-After':
            String(rateLimit.retryAfter),
        }
      );
    }

    // READ SIZE-LIMITED MULTIPART BODY

    const body = await readMultipartBody(
      request,
      MAX_UPLOAD_REQUEST_SIZE
    );

    if (!body.ok) {
      return body.response;
    }

    const formData = body.data;

    // REQUIRE EXACTLY ONE IMAGE

    const files = formData.getAll('file');

    if (files.length !== 1) {
      return badInput(
        'Please select exactly one image.'
      );
    }

    // REJECT UNEXPECTED FORM FIELDS

    for (const key of formData.keys()) {
      if (key !== 'file') {
        return badInput(
          'Unexpected upload form field.'
        );
      }
    }

    const file = files[0];

    // VALIDATE FILE OBJECT

    if (
      !file ||
      typeof file === 'string'
    ) {
      return badInput(
        'Please select a valid image file.'
      );
    }

    // VERIFY MIME TYPE

    if (!isAllowedImageType(file.type)) {
      return uploadError(
        'Only JPG, PNG, WebP and static GIF images are supported.',
        415
      );
    }

    // REJECT EMPTY IMAGES

    if (file.size <= 0) {
      return badInput(
        'Image file cannot be empty.'
      );
    }

    // VERIFY FILE SIZE

    if (file.size > MAX_IMAGE_SIZE) {
      return uploadError(
        'Maximum image size is 4 MB.',
        413
      );
    }

    // READ ACTUAL FILE CONTENTS

    const buffer = Buffer.from(
      await file.arrayBuffer()
    );

    if (buffer.length !== file.size) {
      return badInput(
        'Invalid image file size.'
      );
    }

    // VALIDATE AND OPTIMIZE IMAGE

    const processed = await processImage(
      buffer,
      file.type
    );

    // UPLOAD OPTIMIZED IMAGE TO VERCEL BLOB

    const uploaded = await uploadMedia(
      processed.buffer
    );

    // RECORD ADMIN ACTIVITY

    await recordAdminActionSafely(
      admin,

      {
        action:
          AUDIT_ACTIONS.MEDIA_UPLOADED,

        entityType:
          AUDIT_ENTITIES.MEDIA,

        entityId:
          uploaded.id,
      }
    );

    // SECURE SUCCESS RESPONSE

    return secureAdminResponse(
      NextResponse.json(
        {
          success: true,

          storage: 'vercel-blob',

          id: uploaded.id,

          url: uploaded.url,

          filename: uploaded.filename,

          type: processed.contentType,

          size: processed.size,

          originalSize: file.size,

          width: processed.width,

          height: processed.height,
        },

        {
          status: 201,
        }
      )
    );

  } catch (error) {
    // IMAGE VALIDATION ERROR

    if (error instanceof ImageValidationError) {
      return uploadError(
        error.message,
        400
      );
    }

    // CLOUD STORAGE ERROR

    if (error instanceof MediaStorageError) {
      console.error(
        '[MEDIA] Cloud image upload failed.'
      );

      return uploadError(
        error.message,
        503
      );
    }

    // UNEXPECTED SERVER ERROR

    return apiError(
      error,
      'Image upload'
    );
  }
}