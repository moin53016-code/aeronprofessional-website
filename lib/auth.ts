import 'server-only';

import { SignJWT } from 'jose';
import { cookies } from 'next/headers';

import { prisma } from './db';

import {
  COOKIE_NAME,
  SESSION_DURATION,
  SESSION_IDLE_TIMEOUT,
  SESSION_REFRESH_INTERVAL,
  MAX_TOKEN_LENGTH,
  getAuthSecret,
  verifySessionToken,
} from './session-config';

// HASH SESSION TOKEN

async function hashSessionToken(
  token: string
): Promise<string> {
  const encoded = new TextEncoder()
    .encode(token);

  const digest = await crypto.subtle.digest(
    'SHA-256',
    encoded
  );

  return Array.from(
    new Uint8Array(digest)
  )
    .map((byte) =>
      byte.toString(16).padStart(2, '0')
    )
    .join('');
}

// CREATE SECURE ADMIN SESSION

export async function createSession(
  userId: string
): Promise<string> {
  const issuedAt = Math.floor(
    Date.now() / 1000
  );

  const token = await new SignJWT({
    userId,
  })
    .setProtectedHeader({
      alg: 'HS256',
      typ: 'JWT',
    })
    .setJti(crypto.randomUUID())
    .setIssuedAt(issuedAt)
    .setExpirationTime(
      issuedAt + SESSION_DURATION
    )
    .sign(getAuthSecret());

  const tokenHash =
    await hashSessionToken(token);

  const expiresAt = new Date(
    (issuedAt + SESSION_IDLE_TIMEOUT) * 1000
  );

  // STORE ONLY THE HASHED TOKEN

  await prisma.adminSession.create({
    data: {
      userId,
      token: tokenHash,
      expiresAt,
    },
  });

  return token;
}

// VERIFY ADMIN SESSION

export async function getSession() {
  const cookieStore = await cookies();

  const token = cookieStore.get(
    COOKIE_NAME
  )?.value;

  if (!token || token.length > MAX_TOKEN_LENGTH) {
    return null;
  }

  // VERIFY JWT SIGNATURE AND CLAIMS

  const claims = await verifySessionToken(
    token
  );

  if (!claims) {
    return null;
  }

  // HASH TOKEN BEFORE DATABASE LOOKUP

  const tokenHash =
    await hashSessionToken(token);

  // VERIFY DATABASE SESSION

  const session =
    await prisma.adminSession.findUnique({
      where: {
        token: tokenHash,
      },

      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

  const now = new Date();

  if (
    !session ||
    session.userId !== claims.userId ||
    session.expiresAt <= now ||
    !session.user.isActive ||
    claims.exp * 1000 <= now.getTime()
  ) {
    return null;
  }

  // CALCULATE SLIDING SESSION EXPIRY

  const absoluteExpiry =
    claims.exp * 1000;

  const nextIdleExpiry = Math.min(
    now.getTime() +
      SESSION_IDLE_TIMEOUT * 1000,

    absoluteExpiry
  );

  // REFRESH SESSION AT MOST APPROXIMATELY
  // ONCE PER MINUTE TO REDUCE DATABASE WRITES

  if (
    nextIdleExpiry -
      session.expiresAt.getTime() >=
    SESSION_REFRESH_INTERVAL * 1000
  ) {
    const refreshed =
      await prisma.adminSession.updateMany({
        where: {
          id: session.id,

          token: tokenHash,

          expiresAt: {
            gt: now,
          },

          user: {
            isActive: true,
          },
        },

        data: {
          expiresAt: new Date(
            nextIdleExpiry
          ),
        },
      });

    // NEVER RESTORE REVOKED OR EXPIRED SESSIONS

    if (refreshed.count !== 1) {
      return null;
    }
  }

  return {
    user: session.user,
    token,
  };
}

// REVOKE ADMIN SESSION

export async function deleteSession(
  token: string
): Promise<void> {
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    return;
  }

  const tokenHash =
    await hashSessionToken(token);

  await prisma.adminSession.deleteMany({
    where: {
      OR: [
        {
          token: tokenHash,
        },
        {
          // CLEANUP LEGACY RAW TOKENS

          token,
        },
      ],
    },
  });
}

// CREATE SECURE SESSION COOKIE

export function setSessionCookie(
  token: string
) {
  return {
    name: COOKIE_NAME,

    value: token,

    httpOnly: true,

    secure:
      process.env.NODE_ENV === 'production',

    sameSite: 'strict' as const,

    maxAge: SESSION_DURATION,

    path: '/',
  };
}

// CLEAR SESSION COOKIE

export function clearSessionCookie() {
  return {
    name: COOKIE_NAME,

    value: '',

    httpOnly: true,

    secure:
      process.env.NODE_ENV === 'production',

    sameSite: 'strict' as const,

    maxAge: 0,

    path: '/',
  };
}