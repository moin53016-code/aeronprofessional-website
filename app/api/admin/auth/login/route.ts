import {
  NextRequest,
  NextResponse,
} from 'next/server';

import bcrypt from 'bcryptjs';

import { z } from 'zod';

import { prisma } from '@/lib/db';

import {
  createSession,
  setSessionCookie,
} from '@/lib/auth';

import {
  checkLoginRateLimit,
  resetLoginRateLimit,
} from '@/lib/login-rate-limit';

import { csrfGuard } from '@/lib/csrf';

import {
  secureAdminResponse,
} from '@/lib/admin-api';

import {
  isValidRole,
} from '@/lib/permissions';

import {
  readJsonBody,
  REQUEST_LIMITS,
} from '@/lib/request-validation';

import {
  accountEmailSchema,
  currentPasswordSchema,
  newPasswordSchema,
} from '@/lib/account-validation';

import {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  AUDIT_REASONS,
  writeAuditLog,
} from '@/lib/audit-log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

const DUMMY_PASSWORD_HASH =
  '$2y$12$sLd/y/iEO5pqFM4MDXXM1OWHf3c2CHXGRj1ofMKWQ9489z2lJOmzi';

const loginSchema = z.object({
  email: accountEmailSchema,

  password: currentPasswordSchema,

  newPassword: newPasswordSchema.optional(),

}).strict();

function loginError(
  message: string,
  status: number,
  code?: string
) {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error: message,
        ...(code ? { code } : {}),
      },

      { status }
    )
  );
}

export async function POST(
  request: NextRequest
) {
  try {
    // CSRF PROTECTION

    const denied = csrfGuard(request);

    if (denied) {
      return secureAdminResponse(denied);
    }

    // REQUEST VALIDATION

    const body = await readJsonBody(
      request,
      REQUEST_LIMITS.LOGIN
    );

    if (!body.ok) {
      return body.response;
    }

    const parsed =
      loginSchema.safeParse(body.data);

    if (!parsed.success) {
      return loginError(
        'Invalid login information or password requirements.',
        400
      );
    }

    const {
      email,
      password,
      newPassword,
    } = parsed.data;

    // EXISTING LOGIN RATE LIMITS

    const limit =
      await checkLoginRateLimit(
        email,
        request
      );

    if (!limit.allowed) {
      const response = loginError(
        'Too many login attempts. Please try again later.',
        429
      );

      response.headers.set(
        'Retry-After',
        String(limit.retryAfter)
      );

      return response;
    }

    // CASE-INSENSITIVE ACCOUNT LOOKUP

    const users =
      await prisma.adminUser.findMany({
        where: {
          email: {
            equals: email,
            mode: 'insensitive',
          },
        },

        take: 2,

        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          passwordHash: true,
          mustChangePassword: true,
          updatedAt: true,
        },
      });

    const user =
      users.length === 1
        ? users[0]
        : null;

    const eligible = Boolean(
      user &&
      user.isActive &&
      isValidRole(user.role)
    );

    // TIMING ATTACK PROTECTION

    const validPassword =
      await bcrypt.compare(
        password,

        user && eligible
          ? user.passwordHash
          : DUMMY_PASSWORD_HASH
      );

    if (
      !user ||
      !eligible ||
      !validPassword
    ) {
      await writeAuditLog({
        action: AUDIT_ACTIONS.LOGIN_FAILED,

        entityType: AUDIT_ENTITIES.SECURITY,

        reason:
          AUDIT_REASONS.INVALID_CREDENTIALS,
      });

      return loginError(
        'Invalid email or password.',
        401
      );
    }

    // ======================================
    // MANDATORY FIRST-LOGIN PASSWORD CHANGE
    // ======================================

    let replacementHash: string | undefined;

    if (user.mustChangePassword) {

      if (!newPassword) {

        // NO SESSION OR AUTH COOKIE ISSUED

        return loginError(
          'Set a new password before accessing the dashboard.',

          409,

          'PASSWORD_CHANGE_REQUIRED'
        );
      }

      if (newPassword === password) {
        return loginError(
          'New password must be different from your temporary password.',

          400,

          'PASSWORD_CHANGE_REQUIRED'
        );
      }

      replacementHash =
        await bcrypt.hash(
          newPassword,
          12
        );

    } else if (newPassword) {
      return loginError(
        'Password change is not required. Please sign in normally.',

        409,

        'NORMAL_LOGIN_REQUIRED'
      );
    }

    // ======================================
    // CREATE AUTHENTICATED SESSION
    // ======================================

    const token = await createSession(
      user,
      replacementHash
    );

    if (!token) {
      return loginError(
        'Account information changed. Please sign in again.',
        409
      );
    }

    try {
      await resetLoginRateLimit(email);
    } catch {
      console.error(
        '[AUTH] Unable to reset login rate limit.'
      );
    }

    const response = NextResponse.json({
      success: true,

      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });

    response.cookies.set(
      setSessionCookie(token)
    );

    // LOGIN AUDIT

    await writeAuditLog({
      adminId: user.id,

      action:
        AUDIT_ACTIONS.LOGIN_SUCCESS,

      entityType:
        AUDIT_ENTITIES.ADMIN_USER,

      entityId: user.id,
    });

    return secureAdminResponse(response);

  } catch {
    console.error(
      '[AUTH] Admin login request failed.'
    );

    return loginError(
      'Unable to log in. Please try again later.',
      500
    );
  }
}