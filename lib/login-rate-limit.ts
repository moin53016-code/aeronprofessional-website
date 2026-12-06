import 'server-only';

import { isIP } from 'node:net';
import { prisma } from './db';

// RATE LIMIT CONFIGURATION

const ACCOUNT_MAX_ATTEMPTS = 5;
const ACCOUNT_WINDOW_SECONDS = 15 * 60;

const IP_MAX_ATTEMPTS = 20;
const IP_WINDOW_SECONDS = 15 * 60;

const GLOBAL_MAX_ATTEMPTS = 120;
const GLOBAL_WINDOW_SECONDS = 60;

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}

interface RateLimitRow {
  attempts: number;
  retryAfter: number;
}

// SECURE PRIVATE IDENTIFIERS

async function getPrivateKey(
  namespace: string,
  value: string
): Promise<string> {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      'AUTH_SECRET is not configured securely.'
    );
  }

  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    {
      name: 'HMAC',
      hash: 'SHA-256',
    },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(
      `login-rate-limit:${namespace}:${value}`
    )
  );

  const hash = Array.from(new Uint8Array(signature))
    .map((byte) =>
      byte.toString(16).padStart(2, '0')
    )
    .join('');

  return `${namespace}:${hash}`;
}

// NORMALIZE ACCOUNT EMAIL

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// TRUST VERCEL-PROVIDED IP ONLY

function getClientIp(request: Request): string | null {
  if (process.env.VERCEL !== '1') {
    return null;
  }

  const raw = request.headers.get(
    'x-forwarded-for'
  );

  if (!raw) {
    return null;
  }

  const ip = raw.split(',')[0]?.trim();

  if (!ip || !isIP(ip)) {
    return null;
  }

  return ip;
}

// ATOMIC DATABASE RATE LIMIT

async function consumeRateLimit(
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<RateLimitResult> {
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
      CURRENT_TIMESTAMP
        + (
          ${windowSeconds}::integer
          * INTERVAL '1 second'
        )
    )

    ON CONFLICT ("key")

    DO UPDATE SET

      "attempts" = CASE
        WHEN bucket."expires_at" <= CURRENT_TIMESTAMP
          THEN 1
        ELSE LEAST(
          bucket."attempts" + 1,
          ${maxAttempts + 1}::integer
        )
      END,

      "expires_at" = CASE
        WHEN bucket."expires_at" <= CURRENT_TIMESTAMP
          THEN CURRENT_TIMESTAMP
            + (
              ${windowSeconds}::integer
              * INTERVAL '1 second'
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
      'Unable to verify login rate limit.'
    );
  }

  const allowed = result.attempts <= maxAttempts;

  return {
    allowed,

    remaining: Math.max(
      0,
      maxAttempts - result.attempts
    ),

    retryAfter: allowed
      ? 0
      : result.retryAfter,
  };
}

// CHECK LOGIN RATE LIMIT

export async function checkLoginRateLimit(
  email: string,
  request: Request
): Promise<RateLimitResult> {
  const limits: RateLimitResult[] = [];

  // IP-BASED RATE LIMIT

  const ip = getClientIp(request);

  if (ip) {
    const ipKey = await getPrivateKey(
      'ip',
      ip
    );

    const ipLimit = await consumeRateLimit(
      ipKey,
      IP_MAX_ATTEMPTS,
      IP_WINDOW_SECONDS
    );

    if (!ipLimit.allowed) {
      return ipLimit;
    }

    limits.push(ipLimit);
  }

  // GLOBAL RATE LIMIT

  const globalLimit = await consumeRateLimit(
    'global:admin-login',
    GLOBAL_MAX_ATTEMPTS,
    GLOBAL_WINDOW_SECONDS
  );

  if (!globalLimit.allowed) {
    return globalLimit;
  }

  limits.push(globalLimit);

  // ACCOUNT-BASED RATE LIMIT

  const accountKey = await getPrivateKey(
    'account',
    normalizeEmail(email)
  );

  const accountLimit = await consumeRateLimit(
    accountKey,
    ACCOUNT_MAX_ATTEMPTS,
    ACCOUNT_WINDOW_SECONDS
  );

  if (!accountLimit.allowed) {
    return accountLimit;
  }

  limits.push(accountLimit);

  return {
    allowed: true,

    remaining: Math.min(
      ...limits.map(
        (limit) => limit.remaining
      )
    ),

    retryAfter: 0,
  };
}

// RESET ACCOUNT LIMIT AFTER SUCCESSFUL LOGIN

export async function resetLoginRateLimit(
  email: string
): Promise<void> {
  const accountKey = await getPrivateKey(
    'account',
    normalizeEmail(email)
  );

  await prisma.adminLoginRateLimit.deleteMany({
    where: {
      key: accountKey,
    },
  });
}

// CLEANUP EXPIRED RATE LIMITS

export async function cleanupExpiredLoginLimits():
  Promise<number> {
  return prisma.$executeRaw`
    DELETE FROM "admin_login_rate_limits"
    WHERE "expires_at" < CURRENT_TIMESTAMP
      - INTERVAL '1 day'
  `;
}

// ACCOUNT MANAGEMENT PASSWORD VERIFICATION

export async function checkAccountActionRateLimit(
  userId: string
): Promise<RateLimitResult> {
  const key = await getPrivateKey(
    'account-management',
    userId
  );

  return consumeRateLimit(
    key,
    10,
    10 * 60
  );
}