import { jwtVerify } from 'jose/jwt/verify';

// SESSION CONFIGURATION

export const COOKIE_NAME = 'aeron_admin_session';

// MAXIMUM SESSION: 8 HOURS

export const SESSION_DURATION = 8 * 60 * 60;

// INACTIVITY TIMEOUT: 30 MINUTES

export const SESSION_IDLE_TIMEOUT = 30 * 60;

// SESSION REFRESH INTERVAL: 1 MINUTE

export const SESSION_REFRESH_INTERVAL = 60;

// MAXIMUM JWT TOKEN LENGTH

export const MAX_TOKEN_LENGTH = 4096;

// VALIDATE AUTH SECRET

export function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      'AUTH_SECRET must contain at least 32 characters.'
    );
  }

  return new TextEncoder().encode(secret);
}

// VERIFIED SESSION CLAIMS

export interface SessionClaims {
  userId: string;
  jti: string;
  iat: number;
  exp: number;
}

// CENTRALIZED JWT VERIFICATION

export async function verifySessionToken(
  token: string
): Promise<SessionClaims | null> {
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    return null;
  }

  const secret = getAuthSecret();

  try {
    const { payload } = await jwtVerify(
      token,
      secret,
      {
        algorithms: ['HS256'],

        requiredClaims: [
          'userId',
          'jti',
          'iat',
          'exp',
        ],
      }
    );

    const {
      userId,
      jti,
      iat,
      exp,
    } = payload;

    if (
      typeof userId !== 'string' ||
      !userId ||
      typeof jti !== 'string' ||
      !jti ||
      typeof iat !== 'number' ||
      typeof exp !== 'number' ||
      !Number.isInteger(iat) ||
      !Number.isInteger(exp)
    ) {
      return null;
    }

    const now = Math.floor(
      Date.now() / 1000
    );

    if (
      iat > now ||
      exp <= now ||
      exp <= iat ||
      exp - iat > SESSION_DURATION
    ) {
      return null;
    }

    return {
      userId,
      jti,
      iat,
      exp,
    };

  } catch {
    return null;
  }
}