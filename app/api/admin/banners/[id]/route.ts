import {
  NextRequest,
  NextResponse,
} from 'next/server';

import { z } from 'zod';

import { prisma } from '@/lib/db';

import { PERMISSIONS } from '@/lib/permissions';

import {
  adminDenied,
  authorizeAdmin,
  recordAdminAction,
  apiError,
  badInput,
  refreshAdmin,
  secureAdminResponse,
} from '@/lib/admin-api';

import {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
} from '@/lib/audit-log';

import {
  readJsonBody,
  REQUEST_LIMITS,
} from '@/lib/request-validation';

import {
  bannerIdSchema,
  updateBannerSchema,
  patchBannerSchema,
} from '@/lib/banner-validation';

export const dynamic = 'force-dynamic';

export const revalidate = 0;

type Context = {
  params: Promise<{
    id: string;
  }>;
};

// BANNER NOT FOUND RESPONSE

function bannerNotFound() {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error: 'Banner not found.',
      },

      {
        status: 404,
      }
    )
  );
}

// ==========================================
// GET INDIVIDUAL BANNER
// ==========================================

export async function GET(
  request: NextRequest,
  { params }: Context
) {
  try {
    const denied = await adminDenied({
      request,

      permission:
        PERMISSIONS.BANNER_VIEW,
    });

    if (denied) {
      return denied;
    }

    const { id } = await params;

    if (
      !bannerIdSchema.safeParse(id).success
    ) {
      return badInput(
        'Invalid banner identifier.'
      );
    }

    const banner =
      await prisma.homepageBanner.findUnique({
        where: { id },
      });

    if (!banner) {
      return bannerNotFound();
    }

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        banner,
      })
    );

  } catch (error) {
    return apiError(error, 'Banner');
  }
}

// ==========================================
// EDIT EXISTING BANNER
// ==========================================

export async function PUT(
  request: NextRequest,
  { params }: Context
) {
  try {
    // VERIFY PERMISSIONS

    const authorization =
      await authorizeAdmin({
        request,

        permission:
          PERMISSIONS.BANNER_MANAGE,
      });

    if (!authorization.ok) {
      return authorization.response;
    }

    const admin = authorization.user;

    const { id } = await params;

    if (
      !bannerIdSchema.safeParse(id).success
    ) {
      return badInput(
        'Invalid banner identifier.'
      );
    }

    // VALIDATE REQUEST BODY

    const body = await readJsonBody(
      request,
      REQUEST_LIMITS.JSON
    );

    if (!body.ok) {
      return body.response;
    }

    const parsed =
      updateBannerSchema.safeParse(
        body.data
      );

    if (!parsed.success) {
      const details =
        z.flattenError(parsed.error);

      const fieldErrors =
        Object.values(
          details.fieldErrors
        ).flat();

      return badInput(
        fieldErrors[0] ||
          'Invalid banner data.',

        details
      );
    }

    if (
      Object.keys(parsed.data).length === 0
    ) {
      return badInput(
        'No banner changes provided.'
      );
    }

    const {
      startsAt,
      endsAt,
      buttonLabel,
      ...data
    } = parsed.data;

    // UPDATE BANNER ATOMICALLY

    const result =
      await prisma.$transaction(
        async (tx) => {
          const existingBanner =
            await tx.homepageBanner.findUnique({
              where: { id },
            });

          if (!existingBanner) {
            return {
              outcome: 'NOT_FOUND' as const,
            };
          }

          // PRESERVE EXISTING SCHEDULE
          // WHEN ADMIN DOES NOT CHANGE IT

          const startDate =
            startsAt === undefined
              ? existingBanner.startsAt
              : startsAt
                ? new Date(startsAt)
                : null;

          const endDate =
            endsAt === undefined
              ? existingBanner.endsAt
              : endsAt
                ? new Date(endsAt)
                : null;

          if (
            startDate &&
            endDate &&
            endDate < startDate
          ) {
            return {
              outcome:
                'INVALID_SCHEDULE' as const,
            };
          }

          // UPDATE ONLY SUPPORTED FIELDS

          const banner =
            await tx.homepageBanner.update({
              where: { id },

              data: {
                ...data,

                // DESTINATION IS ALWAYS SHOP ALL

                buttonTarget: 'Shop All',

                ...(buttonLabel !== undefined
                  ? {
                      buttonLabel:
                        buttonLabel ||
                        'SHOP NOW',
                    }
                  : {}),

                ...(startsAt !== undefined
                  ? {
                      startsAt: startDate,
                    }
                  : {}),

                ...(endsAt !== undefined
                  ? {
                      endsAt: endDate,
                    }
                  : {}),
              },
            });

          // RECORD UPDATE AUDIT

          await recordAdminAction(
            admin,

            {
              action:
                AUDIT_ACTIONS.BANNER_UPDATED,

              entityType:
                AUDIT_ENTITIES.BANNER,

              entityId: id,
            },

            tx
          );

          // RECORD STATUS CHANGE

          if (
            existingBanner.isActive !==
            banner.isActive
          ) {
            await recordAdminAction(
              admin,

              {
                action:
                  AUDIT_ACTIONS.BANNER_STATUS_CHANGED,

                entityType:
                  AUDIT_ENTITIES.BANNER,

                entityId: id,
              },

              tx
            );
          }

          return {
            outcome: 'UPDATED' as const,
            banner,
          };
        }
      );

    if (result.outcome === 'NOT_FOUND') {
      return bannerNotFound();
    }

    if (
      result.outcome === 'INVALID_SCHEDULE'
    ) {
      return badInput(
        'Banner end date cannot be before its start date.'
      );
    }

    refreshAdmin('/admin/banners');

    return secureAdminResponse(
      NextResponse.json({
        success: true,

        banner: result.banner,

        message:
          'Banner updated successfully.',
      })
    );

  } catch (error) {
    return apiError(error, 'Banner');
  }
}

// ==========================================
// ACTIVATE / DEACTIVATE / REORDER BANNER
// ==========================================

export async function PATCH(
  request: NextRequest,
  { params }: Context
) {
  try {
    const authorization =
      await authorizeAdmin({
        request,

        permission:
          PERMISSIONS.BANNER_MANAGE,
      });

    if (!authorization.ok) {
      return authorization.response;
    }

    const admin = authorization.user;

    const { id } = await params;

    if (
      !bannerIdSchema.safeParse(id).success
    ) {
      return badInput(
        'Invalid banner identifier.'
      );
    }

    const body = await readJsonBody(
      request,
      4 * 1024
    );

    if (!body.ok) {
      return body.response;
    }

    const parsed =
      patchBannerSchema.safeParse(
        body.data
      );

    if (!parsed.success) {
      return badInput(
        'Invalid banner status or display order.',

        z.flattenError(parsed.error)
      );
    }

    if (
      Object.keys(parsed.data).length === 0
    ) {
      return badInput(
        'Provide banner status or display order.'
      );
    }

    const banner =
      await prisma.$transaction(
        async (tx) => {
          const existing =
            await tx.homepageBanner.findUnique({
              where: { id },

              select: {
                isActive: true,
                displayOrder: true,
              },
            });

          if (!existing) {
            return null;
          }

          const updatedBanner =
            await tx.homepageBanner.update({
              where: { id },

              data: parsed.data,
            });

          if (
            existing.isActive !==
            updatedBanner.isActive
          ) {
            await recordAdminAction(
              admin,

              {
                action:
                  AUDIT_ACTIONS.BANNER_STATUS_CHANGED,

                entityType:
                  AUDIT_ENTITIES.BANNER,

                entityId: id,
              },

              tx
            );
          }

          if (
            existing.displayOrder !==
            updatedBanner.displayOrder
          ) {
            await recordAdminAction(
              admin,

              {
                action:
                  AUDIT_ACTIONS.BANNER_UPDATED,

                entityType:
                  AUDIT_ENTITIES.BANNER,

                entityId: id,
              },

              tx
            );
          }

          return updatedBanner;
        }
      );

    if (!banner) {
      return bannerNotFound();
    }

    refreshAdmin('/admin/banners');

    return secureAdminResponse(
      NextResponse.json({
        success: true,

        banner,

        message:
          'Banner status updated successfully.',
      })
    );

  } catch (error) {
    return apiError(error, 'Banner');
  }
}

// ==========================================
// DELETE BANNER
// ==========================================

export async function DELETE(
  request: NextRequest,
  { params }: Context
) {
  try {
    const authorization =
      await authorizeAdmin({
        request,

        permission:
          PERMISSIONS.BANNER_MANAGE,
      });

    if (!authorization.ok) {
      return authorization.response;
    }

    const admin = authorization.user;

    const { id } = await params;

    if (
      !bannerIdSchema.safeParse(id).success
    ) {
      return badInput(
        'Invalid banner identifier.'
      );
    }

    await prisma.$transaction(
      async (tx) => {
        await tx.homepageBanner.delete({
          where: { id },
        });

        await recordAdminAction(
          admin,

          {
            action:
              AUDIT_ACTIONS.BANNER_DELETED,

            entityType:
              AUDIT_ENTITIES.BANNER,

            entityId: id,
          },

          tx
        );
      }
    );

    refreshAdmin('/admin/banners');

    return secureAdminResponse(
      NextResponse.json({
        success: true,

        deleted: true,

        message:
          'Banner deleted successfully.',
      })
    );

  } catch (error) {
    return apiError(error, 'Banner');
  }
}