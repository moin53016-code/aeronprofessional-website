import {
  NextRequest,
  NextResponse,
} from 'next/server';

import { prisma } from '@/lib/db';

import { PERMISSIONS } from '@/lib/permissions';

import {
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
  createMarketplaceSchema,
  getMarketplaceSlug,
  normalizePurchaseUrl,
  marketplaceAdminSelect,
} from '@/lib/product-marketplace';

export const dynamic = 'force-dynamic';

export const revalidate = 0;

// DUPLICATE MARKETPLACE RESPONSE

function duplicateMarketplace() {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error:
          'This marketplace is already added for the selected product. Edit the existing entry instead.',
      },
      { status: 409 }
    )
  );
}

// GET PRODUCT-SPECIFIC MARKETPLACES

export async function GET(
  request: NextRequest
) {
  try {
    const authorization =
      await authorizeAdmin({
        request,
        permission:
          PERMISSIONS.MARKETPLACE_VIEW,
      });

    if (!authorization.ok) {
      return authorization.response;
    }

    const marketplaces =
      await prisma.productPurchaseLink.findMany({
        select: marketplaceAdminSelect,

        orderBy: [
          { createdAt: 'desc' },
          { id: 'asc' },
        ],
      });

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        marketplaces,
      })
    );

  } catch (error) {
    return apiError(error, 'Marketplace');
  }
}

// CREATE PRODUCT-SPECIFIC MARKETPLACE

export async function POST(
  request: NextRequest
) {
  try {
    // VERIFY ADMIN AUTHENTICATION AND PERMISSION

    const authorization =
      await authorizeAdmin({
        request,
        permission:
          PERMISSIONS.MARKETPLACE_MANAGE,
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
      createMarketplaceSchema.safeParse(
        body.data
      );

    if (!parsed.success) {
      return badInput(
        'Select a valid product and enter a marketplace name and link.'
      );
    }

    const data = parsed.data;

    // VALIDATE MARKETPLACE URL

    const safeUrl = normalizePurchaseUrl(
      data.url,
      data.name
    );

    if (!safeUrl) {
      return badInput(
        'Please enter a valid official HTTPS marketplace link.'
      );
    }

    const slug =
      getMarketplaceSlug(data.name);

    // CREATE PRODUCT LINK AND AUDIT LOG
    // IN A SINGLE DATABASE TRANSACTION

    const result = await prisma.$transaction(
      async (tx) => {

        // VERIFY SELECTED PRODUCT EXISTS

        const product =
          await tx.product.findUnique({
            where: {
              id: data.productId,
            },

            select: {
              id: true,
            },
          });

        if (!product) {
          return {
            kind: 'invalid-product',
          } as const;
        }

        // CHECK DUPLICATE PRODUCT-MARKETPLACE

        const existing =
          await tx.productPurchaseLink.findUnique({
            where: {
              productId_slug: {
                productId: product.id,
                slug,
              },
            },

            select: {
              id: true,
            },
          });

        if (existing) {
          return {
            kind: 'duplicate',
          } as const;
        }

        // SAVE LINK ONLY FOR SELECTED PRODUCT

        const marketplace =
          await tx.productPurchaseLink.create({
            data: {
              productId: product.id,

              name: data.name,

              slug,

              url: safeUrl,

              badgeText:
                data.badgeText || null,

              tagline:
                data.tagline || null,

              isActive: true,
            },

            select: marketplaceAdminSelect,
          });

        // RECORD ADMIN ACTIVITY
        // WITHOUT LOGGING URL

        await recordAdminAction(
          admin,
          {
            action:
              AUDIT_ACTIONS.MARKETPLACE_CREATED,

            entityType:
              AUDIT_ENTITIES.MARKETPLACE,

            entityId:
              marketplace.id,
          },
          tx
        );

        return {
          kind: 'created',
          marketplace,
        } as const;
      }
    );

    if (result.kind === 'invalid-product') {
      return badInput(
        'Selected product does not exist. Refresh the page and select a valid product.'
      );
    }

    if (result.kind === 'duplicate') {
      return duplicateMarketplace();
    }

    // REFRESH WEBSITE AND ADMIN PANEL

    refreshAdmin('/admin/marketplaces');

    return secureAdminResponse(
      NextResponse.json(
        {
          success: true,

          marketplace: result.marketplace,

          message:
            'Marketplace added successfully for the selected product.',
        },
        { status: 201 }
      )
    );

  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    ) {
      return duplicateMarketplace();
    }

    return apiError(error, 'Marketplace');
  }
}