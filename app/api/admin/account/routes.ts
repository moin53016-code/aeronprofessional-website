import {
  NextRequest,
  NextResponse,
} from 'next/server';

import bcrypt from 'bcryptjs';

import { prisma } from '@/lib/db';

import { createHash } from 'node:crypto';

import {
  COOKIE_NAME,
} from '@/lib/session-config';

import {
  authorizeAdmin,
  apiError,
  badInput,
  forbiddenResponse,
  secureAdminResponse,
  recordAdminAction,
} from '@/lib/admin-api';

import {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
} from '@/lib/audit-log';

import {
  accountActionSchema,
} from '@/lib/account-validation';

import {
  checkAccountActionRateLimit,
} from '@/lib/login-rate-limit';

import {
  clearSessionCookie,
} from '@/lib/auth';

import {
  readJsonBody,
} from '@/lib/request-validation';

export const runtime = 'nodejs';

export const dynamic = 'force-dynamic';

export const revalidate = 0;

// ==========================================
// SAFE API ERROR
// ==========================================

class AccountError extends Error {
  constructor(
    message: string,
    public status: number = 400
  ) {
    super(message);
  }
}

// ==========================================
// ACCOUNT MANAGEMENT
// ==========================================

export async function POST(
  request: NextRequest
) {
  try {
    // VERIFY SESSION AND REQUEST ORIGIN

    const authorization =
      await authorizeAdmin({ request });

    if (!authorization.ok) {
      return authorization.response;
    }

    const admin = authorization.user;

    const sessionToken =
        request.cookies.get(COOKIE_NAME)?.value;

            if (!sessionToken) {
                throw new AccountError(
                 'Your session has expired. Please sign in again.',
                     401
                        );
            }

    const sessionTokenHash = createHash('sha256')
        .update(sessionToken, 'utf8')
        .digest('hex');

    const body = await readJsonBody(
      request,
      8 * 1024
    );

    if (!body.ok) {
      return body.response;
    }

    const parsed =
      accountActionSchema.safeParse(
        body.data
      );

    if (!parsed.success) {
      return badInput(
        'Invalid account information. Check all fields and password requirements.'
      );
    }

    const input = parsed.data;

    // ONLY OWNER CAN MANAGE OTHER ACCOUNTS
    // ALL ROLES CAN CHANGE THEIR OWN PASSWORD

    if (
      input.action !== 'password' &&
      admin.role !== 'OWNER'
    ) {
      return forbiddenResponse();
    }

    // LIMIT PASSWORD VERIFICATION ATTEMPTS

    const limit =
      await checkAccountActionRateLimit(
        admin.id
      );

    if (!limit.allowed) {
      return secureAdminResponse(
        NextResponse.json(
          {
            success: false,
            error:
              'Too many verification attempts. Please try again later.',
          },
          {
            status: 429,
            headers: {
              'Retry-After':
                String(limit.retryAfter),
            },
          }
        )
      );
    }

    // VERIFY CURRENT PASSWORD

    const actor =
      await prisma.adminUser.findUnique({
        where: {
          id: admin.id,
        },
      });

    if (
      !actor ||
      !actor.isActive ||
      actor.mustChangePassword ||
      actor.role !== admin.role
    ) {
      throw new AccountError(
        'Account access has changed. Please sign in again.',
        401
      );
    }

    const passwordValid =
      await bcrypt.compare(
        input.currentPassword,
        actor.passwordHash
      );

    if (!passwordValid) {
      throw new AccountError(
        'Current password is incorrect.',
        403
      );
    }

    // HASH NEW PASSWORD OUTSIDE TRANSACTION

    let newPasswordHash: string | undefined;

    if (
      'password' in input &&
      input.password !== undefined
    ) {
      if (
        input.password ===
        input.currentPassword
      ) {
        throw new AccountError(
          'Choose a password different from your current password.'
        );
      }

      newPasswordHash =
        await bcrypt.hash(
          input.password,
          12
        );
    }

    // ATOMIC ACCOUNT MANAGEMENT

    const result =
      await prisma.$transaction(
        async (tx) => {

          // LOCK ACTING ACCOUNT

          await tx.$queryRaw`
            SELECT "id"
            FROM "admin_users"
            WHERE "id" = ${admin.id}
            FOR UPDATE
          `;

          const verifiedActor =
            await tx.adminUser.findUnique({
              where: {
                id: admin.id,
              },
            });

          if (
            !verifiedActor ||
            !verifiedActor.isActive ||
            verifiedActor.mustChangePassword ||
            verifiedActor.role !== actor.role ||
            verifiedActor.email !== actor.email ||
            verifiedActor.passwordHash !==
              actor.passwordHash ||
            verifiedActor.updatedAt.getTime() !==
              actor.updatedAt.getTime()
          ) {
            throw new AccountError(
              'Account changed. Please sign in again.',
              401
            );
          }

          // ==================================
          // CHANGE OWN PASSWORD
          // ==================================

          if (input.action === 'password') {
            if (!newPasswordHash) {
              throw new AccountError(
                'New password is required.'
              );
            }

            await tx.adminUser.update({
              where: {
                id: admin.id,
              },

              data: {
                passwordHash:
                  newPasswordHash,

                mustChangePassword: false,
              },
            });

            await tx.adminSession.deleteMany({
              where: {
                userId: admin.id,
              },
            });

            await recordAdminAction(
              admin,
              {
                action:
                  AUDIT_ACTIONS.ADMIN_PASSWORD_CHANGED,

                entityType:
                  AUDIT_ENTITIES.ADMIN_USER,

                entityId: admin.id,
              },
              tx
            );

            return {
              message:
                'Password changed. Please sign in again.',

              loginRequired: true,
            };
          }

          // ==================================
          // REQUIRE OWNER FOR REMAINING ACTIONS
          // ==================================

          if (
            verifiedActor.role !== 'OWNER'
          ) {
            throw new AccountError(
              'Owner permission required.',
              403
            );
          }

          // ==================================
          // UPDATE OWNER PROFILE
          // ==================================

          if (input.action === 'profile') {

            const duplicate =
              await tx.adminUser.findFirst({
                where: {
                  email: {
                    equals: input.email,
                    mode: 'insensitive',
                  },

                  id: {
                    not: admin.id,
                  },
                },

                select: {
                  id: true,
                },
              });

            if (duplicate) {
              throw new AccountError(
                'This email address is already registered.',
                409
              );
            }

            await tx.adminUser.update({
              where: {
                id: admin.id,
              },

              data: {
                name: input.name,
                email: input.email,
              },
            });

            await tx.adminSession.deleteMany({
              where: {
                userId: admin.id,
              },
            });

            await recordAdminAction(
              admin,
              {
                action:
                  AUDIT_ACTIONS.ADMIN_UPDATED,

                entityType:
                  AUDIT_ENTITIES.ADMIN_USER,

                entityId: admin.id,
              },
              tx
            );

            return {
              message:
                'Owner profile updated. Please sign in again.',

              loginRequired: true,
            };
          }

          // ==================================
          // CREATE EMPLOYEE ACCOUNT
          // ==================================

          if (input.action === 'create') {
            if (!newPasswordHash) {
              throw new AccountError(
                'Temporary password is required.'
              );
            }

            const duplicate =
              await tx.adminUser.findFirst({
                where: {
                  email: {
                    equals: input.email,
                    mode: 'insensitive',
                  },
                },

                select: {
                  id: true,
                },
              });

            if (duplicate) {
              throw new AccountError(
                'This email address is already registered.',
                409
              );
            }

            const created =
              await tx.adminUser.create({
                data: {
                  name: input.name,

                  email: input.email,

                  role: input.role,

                  passwordHash:
                    newPasswordHash,

                  isActive: true,

                  mustChangePassword: true,
                },

                select: {
                  id: true,
                },
              });

            await recordAdminAction(
              admin,
              {
                action:
                  AUDIT_ACTIONS.ADMIN_CREATED,

                entityType:
                  AUDIT_ENTITIES.ADMIN_USER,

                entityId: created.id,
              },
              tx
            );

            return {
              message:
                'Account created successfully.',

              loginRequired: false,
            };
          }

          // ==================================
          // LOCK AND VERIFY TARGET ACCOUNT
          // ==================================

          await tx.$queryRaw`
            SELECT "id"
            FROM "admin_users"
            WHERE "id" = ${input.id}
            FOR UPDATE
          `;

          const target =
            await tx.adminUser.findUnique({
              where: {
                id: input.id,
              },
            });

          if (!target) {
            throw new AccountError(
              'Account not found.',
              404
            );
          }

          // NEVER MODIFY OWNER THROUGH EMPLOYEE API

          if (
            target.role === 'OWNER' ||
            target.id === admin.id
          ) {
            throw new AccountError(
              'The permanent Owner account is protected.',
              403
            );
          }

          // ==================================
          // REMOVE EMPLOYEE
          // ==================================

          if (input.action === 'remove') {
            await tx.adminSession.deleteMany({
              where: {
                userId: target.id,
              },
            });

            await tx.adminUser.delete({
              where: {
                id: target.id,
              },
            });

            await recordAdminAction(
              admin,
              {
                action:
                  AUDIT_ACTIONS.ADMIN_DELETED,

                entityType:
                  AUDIT_ENTITIES.ADMIN_USER,

                entityId: target.id,
              },
              tx
            );

            return {
              message:
                'Account removed successfully.',

              loginRequired: false,
            };
          }

          // ==================================
          // UPDATE EMPLOYEE
          // ==================================

          const duplicate =
            await tx.adminUser.findFirst({
              where: {
                email: {
                  equals: input.email,
                  mode: 'insensitive',
                },

                id: {
                  not: target.id,
                },
              },

              select: {
                id: true,
              },
            });

          if (duplicate) {
            throw new AccountError(
              'This email address is already registered.',
              409
            );
          }

          await tx.adminUser.update({
            where: {
              id: target.id,
            },

            data: {
              name: input.name,

              email: input.email,

              role: input.role,

              isActive: input.isActive,

              ...(newPasswordHash
                ? {
                    passwordHash:
                      newPasswordHash,

                    mustChangePassword: true,
                  }
                : {}),
            },
          });

          // REVOKE ALL EMPLOYEE SESSIONS

          await tx.adminSession.deleteMany({
            where: {
              userId: target.id,
            },
          });

          // RECORD UPDATE

          await recordAdminAction(
            admin,
            {
              action:
                AUDIT_ACTIONS.ADMIN_UPDATED,

              entityType:
                AUDIT_ENTITIES.ADMIN_USER,

              entityId: target.id,
            },
            tx
          );

          // RECORD ROLE CHANGE

          if (target.role !== input.role) {
            await recordAdminAction(
              admin,
              {
                action:
                  AUDIT_ACTIONS.ADMIN_ROLE_CHANGED,

                entityType:
                  AUDIT_ENTITIES.ADMIN_USER,

                entityId: target.id,
              },
              tx
            );
          }

          // RECORD ACTIVE STATUS CHANGE

          if (
            target.isActive !== input.isActive
          ) {
            await recordAdminAction(
              admin,
              {
                action: input.isActive
                  ? AUDIT_ACTIONS.ADMIN_ACTIVATED
                  : AUDIT_ACTIONS.ADMIN_DEACTIVATED,

                entityType:
                  AUDIT_ENTITIES.ADMIN_USER,

                entityId: target.id,
              },
              tx
            );
          }

          // RECORD PASSWORD RESET

          if (newPasswordHash) {
            await recordAdminAction(
              admin,
              {
                action:
                  AUDIT_ACTIONS.ADMIN_PASSWORD_CHANGED,

                entityType:
                  AUDIT_ENTITIES.ADMIN_USER,

                entityId: target.id,
              },
              tx
            );
          }

          return {
            message:
              'Account updated successfully.',

            loginRequired: false,
          };
        },

        {
          maxWait: 10000,
          timeout: 15000,
        }
      );

    const response =
      NextResponse.json({
        success: true,
        ...result,
      });

    if (result.loginRequired) {
      response.cookies.set(
        clearSessionCookie()
      );
    }

    return secureAdminResponse(response);

  } catch (error) {
    if (error instanceof AccountError) {
      return secureAdminResponse(
        NextResponse.json(
          {
            success: false,
            error: error.message,
          },
          {
            status: error.status,
          }
        )
      );
    }

    return apiError(error, 'Account');
  }
}