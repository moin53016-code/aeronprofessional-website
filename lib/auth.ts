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

import {
  createAuditLog,
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
} from './audit-log';

import type { Role } from '@/generated/prisma/enums';

// ==========================================
// VERIFIED LOGIN ACCOUNT
// ==========================================

interface LoginAccount {
  id: string;
  email: string;
  role: Role;
  passwordHash: string;
  mustChangePassword: boolean;
  updatedAt: Date;
}

// ==========================================
// HASH SESSION TOKEN
// ==========================================

async function hashSessionToken(
  token: string
): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token)
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) =>
      byte.toString(16).padStart(2, '0')
    )
    .join('');
}

// ==========================================
// CREATE SECURE SESSION
// ==========================================

export async function createSession(
  account: LoginAccount,
  replacementPasswordHash?: string
): Promise<string | null> {
  const issuedAt = Math.floor(
    Date.now() / 1000
  );

  const token = await new SignJWT({
    userId: account.id,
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

  return prisma.$transaction(async (tx) => {
    // SERIALIZE LOGIN WITH ACCOUNT CHANGES

    await tx.$queryRaw`
      SELECT "id"
      FROM "admin_users"
      WHERE "id" = ${account.id}
      FOR UPDATE
    `;

    const current =
      await tx.adminUser.findUnique({
        where: {
          id: account.id,
        },
      });

    if (
      !current ||
      !current.isActive ||
      current.email !== account.email ||
      current.role !== account.role ||
      current.passwordHash !== account.passwordHash ||
      current.mustChangePassword !==
        account.mustChangePassword ||
      current.updatedAt.getTime() !==
        account.updatedAt.getTime()
    ) {
      return null;
    }

    // FORCE PASSWORD CHANGE BEFORE FIRST SESSION

    if (current.mustChangePassword) {
      if (!replacementPasswordHash) {
        return null;
      }

      await tx.adminUser.update({
        where: {
          id: account.id,
        },

        data: {
          passwordHash: replacementPasswordHash,
          mustChangePassword: false,
        },
      });

      await tx.adminSession.deleteMany({
        where: {
          userId: account.id,
        },
      });

      await createAuditLog(
        {
          adminId: account.id,
          action: AUDIT_ACTIONS.ADMIN_PASSWORD_CHANGED,
          entityType: AUDIT_ENTITIES.ADMIN_USER,
          entityId: account.id,
        },
        tx
      );

    } else if (replacementPasswordHash) {
      return null;
    }

    // STORE HASHED SESSION ONLY

    await tx.adminSession.create({
      data: {
        userId: account.id,
        token: tokenHash,
        expiresAt,
      },
    });

    return token;
  });
}

// ==========================================
// VERIFY ADMIN SESSION
// ==========================================

export async function getSession() {
  const cookieStore = await cookies();

  const token = cookieStore.get(
    COOKIE_NAME
  )?.value;

  if (
    !token ||
    token.length > MAX_TOKEN_LENGTH
  ) {
    return null;
  }

  const claims =
    await verifySessionToken(token);

  if (!claims) {
    return null;
  }

  const tokenHash =
    await hashSessionToken(token);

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
            mustChangePassword: true,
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
    session.user.mustChangePassword ||
    claims.exp * 1000 <= now.getTime()
  ) {
    return null;
  }

  const nextIdleExpiry = Math.min(
    now.getTime() +
      SESSION_IDLE_TIMEOUT * 1000,

    claims.exp * 1000
  );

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
            mustChangePassword: false,
          },
        },

        data: {
          expiresAt: new Date(
            nextIdleExpiry
          ),
        },
      });

    if (refreshed.count !== 1) {
      return null;
    }
  }

  return {
    user: session.user,
    token,
  };
}

// ==========================================
// REVOKE ADMIN SESSION
// ==========================================

export async function deleteSession(
  token: string
): Promise<void> {
  if (
    !token ||
    token.length > MAX_TOKEN_LENGTH
  ) {
    return;
  }

  const tokenHash =
    await hashSessionToken(token);

  await prisma.adminSession.deleteMany({
    where: {
      OR: [
        { token: tokenHash },
        { token },
      ],
    },
  });
}

// ==========================================
// SECURE COOKIE CONFIGURATION
// ==========================================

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