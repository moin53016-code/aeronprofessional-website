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
  marketplaceIdSchema,
  updateMarketplaceSchema,
  marketplaceStatusSchema,
  marketplaceAdminSelect,
  getMarketplaceSlug,
  normalizePurchaseUrl,
} from '@/lib/product-marketplace';

export const dynamic = 'force-dynamic';

export const revalidate = 0;

type Context = {
  params: Promise<{ id: string }>;
};

// NOT FOUND RESPONSE

function marketplaceNotFound() {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error: 'Marketplace not found.',
      },
      { status: 404 }
    )
  );
}

// DUPLICATE RESPONSE

function duplicateMarketplace() {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error:
          'This marketplace already exists for the selected product.',
      },
      { status: 409 }
    )
  );
}

// GET SINGLE MARKETPLACE
// URL IS NOT RETURNED TO ADMIN CLIENT

export async function GET(
  request: NextRequest,
  { params }: Context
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

    const { id } = await params;

    if (!marketplaceIdSchema.safeParse(id).success) {
      return badInput(
        'Invalid marketplace identifier.'
      );
    }

    const marketplace =
      await prisma.productPurchaseLink.findUnique({
        where: { id },

        select: marketplaceAdminSelect,
      });

    if (!marketplace) {
      return marketplaceNotFound();
    }

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        marketplace,
      })
    );

  } catch (error) {
    return apiError(error, 'Marketplace');
  }
}

// UPDATE PRODUCT-SPECIFIC MARKETPLACE

export async function PUT(
  request: NextRequest,
  { params }: Context
) {
  try {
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

    const { id } = await params;

    if (!marketplaceIdSchema.safeParse(id).success) {
      return badInput(
        'Invalid marketplace identifier.'
      );
    }

    const body = await readJsonBody(
      request,
      REQUEST_LIMITS.JSON
    );

    if (!body.ok) {
      return body.response;
    }

    const parsed =
      updateMarketplaceSchema.safeParse(
        body.data
      );

    if (!parsed.success) {
      return badInput(
        'Invalid marketplace information.'
      );
    }

    const data = parsed.data;

    const slug =
      getMarketplaceSlug(data.name);

    const result = await prisma.$transaction(
      async (tx) => {

        // VERIFY EXISTING MARKETPLACE

        const existing =
          await tx.productPurchaseLink.findUnique({
            where: { id },
          });

        if (!existing) {
          return {
            kind: 'not-found',
          } as const;
        }

        // VERIFY SELECTED PRODUCT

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

        // KEEP OLD URL WHEN NEW URL IS OMITTED

        const safeUrl = normalizePurchaseUrl(
          data.url ?? existing.url,
          data.name
        );

        if (!safeUrl) {
          return {
            kind: 'invalid-url',
          } as const;
        }

        // PREVENT DUPLICATES FOR SAME PRODUCT

        const duplicate =
          await tx.productPurchaseLink.findFirst({
            where: {
              productId: product.id,
              slug,

              id: {
                not: id,
              },
            },

            select: {
              id: true,
            },
          });

        if (duplicate) {
          return {
            kind: 'duplicate',
          } as const;
        }

        // UPDATE ONLY THIS MARKETPLACE ENTRY

        const marketplace =
          await tx.productPurchaseLink.update({
            where: { id },

            data: {
              productId: product.id,

              name: data.name,

              slug,

              url: safeUrl,

              ...(data.badgeText !== undefined
                ? {
                    badgeText:
                      data.badgeText || null,
                  }
                : {}),

              ...(data.tagline !== undefined
                ? {
                    tagline:
                      data.tagline || null,
                  }
                : {}),
            },

            select: marketplaceAdminSelect,
          });

        await recordAdminAction(
          admin,
          {
            action:
              AUDIT_ACTIONS.MARKETPLACE_UPDATED,

            entityType:
              AUDIT_ENTITIES.MARKETPLACE,

            entityId: id,
          },
          tx
        );

        return {
          kind: 'updated',
          marketplace,
        } as const;
      }
    );

    if (result.kind === 'not-found') {
      return marketplaceNotFound();
    }

    if (result.kind === 'invalid-product') {
      return badInput(
        'Selected product does not exist.'
      );
    }

    if (result.kind === 'invalid-url') {
      return badInput(
        'Enter a valid official HTTPS link for this marketplace.'
      );
    }

    if (result.kind === 'duplicate') {
      return duplicateMarketplace();
    }

    refreshAdmin('/admin/marketplaces');

    return secureAdminResponse(
      NextResponse.json({
        success: true,

        marketplace:
          result.marketplace,

        message:
          'Marketplace updated successfully.',
      })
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

// ACTIVATE OR DEACTIVATE INDIVIDUAL LINK

export async function PATCH(
  request: NextRequest,
  { params }: Context
) {
  try {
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

    const { id } = await params;

    if (!marketplaceIdSchema.safeParse(id).success) {
      return badInput(
        'Invalid marketplace identifier.'
      );
    }

    const body = await readJsonBody(
      request,
      REQUEST_LIMITS.JSON
    );

    if (!body.ok) {
      return body.response;
    }

    const parsed =
      marketplaceStatusSchema.safeParse(
        body.data
      );

    if (!parsed.success) {
      return badInput(
        'Invalid marketplace status.'
      );
    }

    const marketplace =
      await prisma.$transaction(
        async (tx) => {

          const existing =
            await tx.productPurchaseLink.findUnique({
              where: { id },

              select: {
                id: true,
                isActive: true,
              },
            });

          if (!existing) {
            return null;
          }

          const updated =
            await tx.productPurchaseLink.update({
              where: { id },

              data: {
                isActive:
                  parsed.data.isActive,
              },

              select: marketplaceAdminSelect,
            });

          if (
            existing.isActive !==
            updated.isActive
          ) {
            await recordAdminAction(
              admin,
              {
                action:
                  AUDIT_ACTIONS.MARKETPLACE_STATUS_CHANGED,

                entityType:
                  AUDIT_ENTITIES.MARKETPLACE,

                entityId: id,
              },
              tx
            );
          }

          return updated;
        }
      );

    if (!marketplace) {
      return marketplaceNotFound();
    }

    refreshAdmin('/admin/marketplaces');

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        marketplace,
      })
    );

  } catch (error) {
    return apiError(error, 'Marketplace');
  }
}

// DELETE INDIVIDUAL PRODUCT MARKETPLACE

export async function DELETE(
  request: NextRequest,
  { params }: Context
) {
  try {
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

    const { id } = await params;

    if (!marketplaceIdSchema.safeParse(id).success) {
      return badInput(
        'Invalid marketplace identifier.'
      );
    }

    const deleted =
      await prisma.$transaction(
        async (tx) => {

          const result =
            await tx.productPurchaseLink.deleteMany({
              where: { id },
            });

          if (result.count === 0) {
            return false;
          }

          await recordAdminAction(
            admin,
            {
              action:
                AUDIT_ACTIONS.MARKETPLACE_DELETED,

              entityType:
                AUDIT_ENTITIES.MARKETPLACE,

              entityId: id,
            },
            tx
          );

          return true;
        }
      );

    if (!deleted) {
      return marketplaceNotFound();
    }

    refreshAdmin('/admin/marketplaces');

    return secureAdminResponse(
      NextResponse.json({
        success: true,

        message:
          'Marketplace removed from the selected product.',
      })
    );

  } catch (error) {
    return apiError(error, 'Marketplace');
  }
}