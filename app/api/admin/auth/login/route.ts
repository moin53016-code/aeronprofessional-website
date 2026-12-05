import {
  NextRequest,
  NextResponse,
} from 'next/server';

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
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  AUDIT_REASONS,
  writeAuditLog,
} from '@/lib/audit-log';

import bcrypt from 'bcryptjs';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// DUMMY HASH FOR TIMING ATTACK PROTECTION

const DUMMY_PASSWORD_HASH =
  '$2y$12$sLd/y/iEO5pqFM4MDXXM1OWHf3c2CHXGRj1ofMKWQ9489z2lJOmzi';

// LOGIN VALIDATION

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .max(254)
    .email()
    .transform(
      (email) => email.toLowerCase()
    ),

  password: z
    .string()
    .min(1)
    .max(72)
    .refine(
      (password) =>
        new TextEncoder()
          .encode(password)
          .length <= 72,

      'Invalid password length.'
    ),
}).strict();

// SECURE ERROR RESPONSE

function loginError(
  message: string,
  status: number
) {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error: message,
      },
      {
        status,
      }
    )
  );
}

// ADMIN LOGIN

export async function POST(
  request: NextRequest
) {
  try {
    // CSRF PROTECTION

    const csrfDenied = csrfGuard(request);

    if (csrfDenied) {
      return secureAdminResponse(
        csrfDenied
      );
    }

    // REQUEST BODY VALIDATION

    const body = await readJsonBody(
      request,
      REQUEST_LIMITS.LOGIN
    );

    if (!body.ok) {
      return body.response;
    }

    const result = loginSchema.safeParse(
      body.data
    );

    if (!result.success) {
      return loginError(
        'Invalid email or password.',
        400
      );
    }

    const {
      email,
      password,
    } = result.data;

    // ACCOUNT, IP AND GLOBAL RATE LIMITS

    const rateLimit = await checkLoginRateLimit(
      email,
      request
    );

    if (!rateLimit.allowed) {
      const response = loginError(
        'Too many login attempts. Please try again later.',
        429
      );

      response.headers.set(
        'Retry-After',
        String(rateLimit.retryAfter)
      );

      return response;
    }

    // CASE-INSENSITIVE ACCOUNT LOOKUP

    const users = await prisma.adminUser.findMany({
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
      },
    });

    // REJECT AMBIGUOUS DUPLICATE ACCOUNTS

    const user =
      users.length === 1
        ? users[0]
        : null;

    const isEligibleAccount = Boolean(
      user &&
      user.isActive &&
      isValidRole(user.role)
    );

    // PASSWORD TIMING PROTECTION

    const passwordHash =
      user && isEligibleAccount
        ? user.passwordHash
        : DUMMY_PASSWORD_HASH;

    const isValidPassword =
      await bcrypt.compare(
        password,
        passwordHash
      );

    // HANDLE INVALID CREDENTIALS

    if (
      !user ||
      !isEligibleAccount ||
      !isValidPassword
    ) {
      await writeAuditLog({
        action:
          AUDIT_ACTIONS.LOGIN_FAILED,

        entityType:
          AUDIT_ENTITIES.SECURITY,

        reason:
          AUDIT_REASONS.INVALID_CREDENTIALS,
      });

      return loginError(
        'Invalid email or password.',
        401
      );
    }

    // CREATE NEW SESSION

    const token = await createSession(
      user.id
    );

    // RESET ACCOUNT RATE LIMIT ONLY

    try {
      await resetLoginRateLimit(email);
    } catch {
      console.error(
        '[AUTH] Unable to reset login rate limit.'
      );
    }

    // PREPARE SECURE SESSION COOKIE

    const cookieConfig =
      setSessionCookie(token);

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
      cookieConfig.name,

      cookieConfig.value,

      {
        httpOnly:
          cookieConfig.httpOnly,

        secure:
          cookieConfig.secure,

        sameSite:
          cookieConfig.sameSite,

        maxAge:
          cookieConfig.maxAge,

        path:
          cookieConfig.path,
      }
    );

    // RECORD LOGIN SUCCESS

    await writeAuditLog({
      adminId: user.id,

      action:
        AUDIT_ACTIONS.LOGIN_SUCCESS,

      entityType:
        AUDIT_ENTITIES.ADMIN_USER,

      entityId:
        user.id,
    });

    return secureAdminResponse(
      response
    );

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