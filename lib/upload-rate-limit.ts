import 'server-only';

import { createHmac } from 'node:crypto';

import { prisma } from '@/lib/db';

// UPLOAD RATE LIMIT CONFIGURATION

const MAX_ATTEMPTS = 30;

const WINDOW_SECONDS = 10 * 60;

interface RateLimitRow {
  attempts: number;
  retryAfter: number;
}

// GENERATE PRIVATE ADMIN IDENTIFIER

function getUploadKey(adminId: string): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      'Authentication secret is not configured securely.'
    );
  }

  const hash = createHmac('sha256', secret)
    .update(`media-upload:${adminId}`)
    .digest('hex');

  return `media-upload:${hash}`;
}

// ATOMIC DATABASE UPLOAD RATE LIMIT

export async function checkUploadRateLimit(
  adminId: string
): Promise<{
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}> {
  const key = getUploadKey(adminId);

  const rows = await prisma.$queryRaw<
    RateLimitRow[]
  >`
    INSERT INTO "admin_login_rate_limits" AS bucket
    (
      "key",
      "attempts",
      "expires_at"
    )
    VALUES
    (
      ${key},
      1,
      CURRENT_TIMESTAMP +
      (
        ${WINDOW_SECONDS}::integer *
        INTERVAL '1 second'
      )
    )

    ON CONFLICT ("key")

    DO UPDATE SET

      "attempts" = CASE

        WHEN bucket."expires_at" <= CURRENT_TIMESTAMP
          THEN 1

        ELSE LEAST(
          bucket."attempts" + 1,
          ${MAX_ATTEMPTS + 1}::integer
        )

      END,

      "expires_at" = CASE

        WHEN bucket."expires_at" <= CURRENT_TIMESTAMP
          THEN CURRENT_TIMESTAMP +
          (
            ${WINDOW_SECONDS}::integer *
            INTERVAL '1 second'
          )

        ELSE bucket."expires_at"

      END

    RETURNING

      "attempts",

      GREATEST(
        1,

        CEIL(
          EXTRACT(
            EPOCH FROM (
              "expires_at" - CURRENT_TIMESTAMP
            )
          )
        )

      )::integer AS "retryAfter"
  `;

  const result = rows[0];

  if (!result) {
    throw new Error(
      'Unable to verify upload rate limit.'
    );
  }

  const allowed =
    result.attempts <= MAX_ATTEMPTS;

  return {
    allowed,

    remaining: Math.max(
      0,
      MAX_ATTEMPTS - result.attempts
    ),

    retryAfter:
      allowed ? 0 : result.retryAfter,
  };
}