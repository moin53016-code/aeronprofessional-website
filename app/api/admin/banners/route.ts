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
  createBannerSchema,
} from '@/lib/banner-validation';

export const dynamic = 'force-dynamic';

export const revalidate = 0;

// ==========================================
// GET ALL HOMEPAGE BANNERS
// ==========================================

export async function GET(
  request: NextRequest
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

    const banners =
      await prisma.homepageBanner.findMany({
        orderBy: [
          { displayOrder: 'asc' },
          { id: 'asc' },
        ],
      });

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        banners,
      })
    );

  } catch (error) {
    return apiError(error, 'Banner');
  }
}

// ==========================================
// CREATE HOMEPAGE BANNER
// ==========================================

export async function POST(
  request: NextRequest
) {
  try {
    // VERIFY ADMIN PERMISSION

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

    // VALIDATE REQUEST BODY

    const body = await readJsonBody(
      request,
      REQUEST_LIMITS.JSON
    );

    if (!body.ok) {
      return body.response;
    }

    const parsed =
      createBannerSchema.safeParse(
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

    const {
      startsAt,
      endsAt,
      ...data
    } = parsed.data;

    // VALIDATE OPTIONAL EXISTING SCHEDULE

    const startDate = startsAt
      ? new Date(startsAt)
      : null;

    const endDate = endsAt
      ? new Date(endsAt)
      : null;

    if (
      startDate &&
      endDate &&
      endDate < startDate
    ) {
      return badInput(
        'Banner end date cannot be before its start date.'
      );
    }

    // CREATE BANNER WITH FIXED NAVIGATION

    const banner =
      await prisma.$transaction(
        async (tx) => {
          const createdBanner =
            await tx.homepageBanner.create({
              data: {
                ...data,

                // UNUSED LEGACY DATABASE FIELD
                // NOT DISPLAYED ON WEBSITE

                eyebrow: '',

                // SINGLE RESPONSIVE BANNER IMAGE

                mobileImageUrl: null,

                // EDITABLE BUTTON TEXT

                buttonLabel:
                  data.buttonLabel ||
                  'SHOP NOW',

                // FIXED DESTINATION

                buttonTarget: 'Shop All',

                startsAt: startDate,

                endsAt: endDate,
              },
            });

          // RECORD ADMIN ACTION

          await recordAdminAction(
            admin,

            {
              action:
                AUDIT_ACTIONS.BANNER_CREATED,

              entityType:
                AUDIT_ENTITIES.BANNER,

              entityId:
                createdBanner.id,
            },

            tx
          );

          return createdBanner;
        }
      );

    // INVALIDATE STOREFRONT CACHE

    refreshAdmin('/admin/banners');

    return secureAdminResponse(
      NextResponse.json(
        {
          success: true,

          banner,

          message:
            'Homepage banner created successfully.',
        },

        {
          status: 201,
        }
      )
    );

  } catch (error) {
    return apiError(error, 'Banner');
  }
}