import { NextRequest, NextResponse } from 'next/server';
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
  updateProductSchema,
  productIdSchema,
  productActionSchema,
  productInclude,
  validateProductPrices,
  prepareProductImages,
  nextProductTimestamp,
} from '@/lib/product-validation';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type Context = {
  params: Promise<{ id: string }>;
};

// ERROR RESPONSES

function notFound() {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error: 'Product not found.',
      },
      { status: 404 }
    )
  );
}

function conflict(message: string) {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 409 }
    )
  );
}

function staleProduct() {
  return conflict(
    'This product was modified after you opened it. Reload the page before saving again.'
  );
}

function handleProductError(error: unknown) {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error
  ) {
    if (error.code === 'P2002') {
      return conflict(
        'Product slug or SKU already exists.'
      );
    }

    if (error.code === 'P2025') {
      return notFound();
    }

    if (error.code === 'P2034') {
      return staleProduct();
    }
  }

  return apiError(error, 'Product');
}

// GET INDIVIDUAL PRODUCT

export async function GET(
  request: NextRequest,
  { params }: Context
) {
  try {
    const denied = await adminDenied({
      request,
      permission: PERMISSIONS.PRODUCT_VIEW,
    });

    if (denied) return denied;

    const { id } = await params;

    if (!productIdSchema.safeParse(id).success) {
      return badInput('Invalid product identifier.');
    }

    const product = await prisma.product.findUnique({
      where: { id },

      include: {
        ...productInclude,

        discountProducts: {
          include: {
            campaign: true,
          },
        },
      },
    });

    if (!product) return notFound();

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        product,
      })
    );
  } catch (error) {
    return handleProductError(error);
  }
}

// UPDATE PRODUCT

export async function PUT(
  request: NextRequest,
  { params }: Context
) {
  try {
    const authorization = await authorizeAdmin({
      request,
      permission: PERMISSIONS.PRODUCT_UPDATE,
    });

    if (!authorization.ok) {
      return authorization.response;
    }

    const { id } = await params;

    if (!productIdSchema.safeParse(id).success) {
      return badInput('Invalid product identifier.');
    }

    const body = await readJsonBody(
      request,
      REQUEST_LIMITS.PRODUCT
    );

    if (!body.ok) return body.response;

    const parsed = updateProductSchema.safeParse(
      body.data
    );

    if (!parsed.success) {
      const details = z.flattenError(parsed.error);

      return badInput(
        Object.values(details.fieldErrors).flat()[0] ||
          'Invalid product information.',
        details
      );
    }

    const {
      expectedUpdatedAt,
      categoryIds,
      specifications,
      images,
      primaryImageUrl,
      ...data
    } = parsed.data;

    // REJECT EMPTY UPDATES

    if (
      Object.keys(data).length === 0 &&
      categoryIds === undefined &&
      specifications === undefined &&
      images === undefined &&
      primaryImageUrl === undefined
    ) {
      return badInput('No product changes provided.');
    }

    // IMAGE CHANGES MUST PROVIDE THE IMAGE COLLECTION

    if (
      primaryImageUrl !== undefined &&
      images === undefined
    ) {
      return badInput(
        'Image updates must include the product image collection.'
      );
    }

    const imageData =
      images === undefined
        ? undefined
        : prepareProductImages(
            images,
            primaryImageUrl
          );

    if (imageData === null) {
      return badInput(
        'Invalid or duplicate product images.'
      );
    }

    const uniqueCategoryIds =
      categoryIds === undefined
        ? undefined
        : [...new Set(categoryIds)];

    // TRANSACTIONAL PRODUCT UPDATE

    const result = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.product.findUnique({
          where: { id },

          select: {
            id: true,
            updatedAt: true,
            publishedAt: true,
            status: true,
            priceInPaise: true,
            originalPriceInPaise: true,
          },
        });

        if (!existing) {
          return {
            kind: 'not-found',
          } as const;
        }

        // REJECT STALE EDIT FORMS

        if (
          existing.updatedAt.getTime() !==
          Date.parse(expectedUpdatedAt)
        ) {
          return {
            kind: 'conflict',
          } as const;
        }

        // VALIDATE EFFECTIVE PRICES

        const sellingPrice =
          data.priceInPaise ??
          existing.priceInPaise;

        const originalPrice =
          data.originalPriceInPaise === undefined
            ? existing.originalPriceInPaise
            : data.originalPriceInPaise;

        const priceError = validateProductPrices(
          sellingPrice,
          originalPrice
        );

        if (priceError) {
          return {
            kind: 'invalid-price',
            message: priceError,
          } as const;
        }

        // VERIFY SELECTED CATEGORIES

        if (
          uniqueCategoryIds &&
          uniqueCategoryIds.length > 0
        ) {
          const count = await tx.category.count({
            where: {
              id: {
                in: uniqueCategoryIds,
              },
            },
          });

          if (count !== uniqueCategoryIds.length) {
            return {
              kind: 'invalid-categories',
            } as const;
          }
        }

        const status =
          data.status ?? existing.status;

        // PRESERVE FIRST PUBLICATION DATE

        const publishedAt =
          existing.publishedAt ??
          (
            status === 'ACTIVE' ||
            status === 'SOLD_OUT'
              ? new Date()
              : null
          );

        // ATOMIC COMPARE-AND-UPDATE
        // PROTECT AGAINST SIMULTANEOUS WRITES

        const updated = await tx.product.updateMany({
          where: {
            id,
            updatedAt: existing.updatedAt,
          },

          data: {
            ...data,

            publishedAt,

            updatedAt: nextProductTimestamp(
              existing.updatedAt
            ),

            ...(imageData
              ? {
                  primaryImageUrl:
                    imageData.primaryImageUrl,
                }
              : {}),
          },
        });

        if (updated.count !== 1) {
          return {
            kind: 'conflict',
          } as const;
        }

        // UPDATE CATEGORY ASSIGNMENTS

        if (uniqueCategoryIds !== undefined) {
          await tx.productCategory.deleteMany({
            where: { productId: id },
          });

          if (uniqueCategoryIds.length > 0) {
            await tx.productCategory.createMany({
              data: uniqueCategoryIds.map(
                (categoryId) => ({
                  productId: id,
                  categoryId,
                })
              ),
            });
          }
        }

        // UPDATE SPECIFICATIONS

        if (specifications !== undefined) {
          await tx.productSpecification.deleteMany({
            where: { productId: id },
          });

          if (specifications.length > 0) {
            await tx.productSpecification.createMany({
              data: specifications.map((spec) => ({
                ...spec,
                productId: id,
              })),
            });
          }
        }

        // UPDATE PRODUCT IMAGES ONLY WHEN PROVIDED

        if (imageData) {
          await tx.productImage.deleteMany({
            where: { productId: id },
          });

          if (imageData.images.length > 0) {
            await tx.productImage.createMany({
              data: imageData.images.map((image) => ({
                ...image,
                productId: id,
              })),
            });
          }
        }

        // MARKETPLACE LINKS AND DISCOUNT ASSIGNMENTS
        // ARE INTENTIONALLY NOT MODIFIED

        await recordAdminAction(
          authorization.user,
          {
            action: AUDIT_ACTIONS.PRODUCT_UPDATED,
            entityType: AUDIT_ENTITIES.PRODUCT,
            entityId: id,
          },
          tx
        );

        if (status !== existing.status) {
          await recordAdminAction(
            authorization.user,
            {
              action:
                AUDIT_ACTIONS.PRODUCT_STATUS_CHANGED,

              entityType: AUDIT_ENTITIES.PRODUCT,

              entityId: id,
            },
            tx
          );
        }

        const product =
          await tx.product.findUniqueOrThrow({
            where: { id },
            include: productInclude,
          });

        return {
          kind: 'updated',
          product,
        } as const;
      }
    );

    if (result.kind === 'not-found') {
      return notFound();
    }

    if (result.kind === 'conflict') {
      return staleProduct();
    }

    if (result.kind === 'invalid-price') {
      return badInput(result.message);
    }

    if (result.kind === 'invalid-categories') {
      return badInput(
        'One or more selected categories no longer exist.'
      );
    }

    refreshAdmin('/admin/products');

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        product: result.product,
        message: 'Product updated successfully.',
      })
    );
  } catch (error) {
    return handleProductError(error);
  }
}

// PRODUCT STATUS UPDATE

export async function PATCH(
  request: NextRequest,
  { params }: Context
) {
  try {
    const authorization = await authorizeAdmin({
      request,
      permission: PERMISSIONS.PRODUCT_UPDATE,
    });

    if (!authorization.ok) {
      return authorization.response;
    }

    const { id } = await params;

    if (!productIdSchema.safeParse(id).success) {
      return badInput('Invalid product identifier.');
    }

    const body = await readJsonBody(
      request,
      4 * 1024
    );

    if (!body.ok) return body.response;

    const parsed = productActionSchema.safeParse(
      body.data
    );

    if (!parsed.success) {
      return badInput('Invalid product action.');
    }

    const statusMap = {
      publish: 'ACTIVE',
      unpublish: 'DRAFT',
      sold_out: 'SOLD_OUT',
      archive: 'ARCHIVED',
      restore: 'ACTIVE',
    } as const;

    const status = statusMap[parsed.data.action];

    const result = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.product.findUnique({
          where: { id },
        });

        if (!existing) {
          return {
            kind: 'not-found',
          } as const;
        }

        if (
          status === 'ACTIVE' ||
          status === 'SOLD_OUT'
        ) {
          const priceError = validateProductPrices(
            existing.priceInPaise,
            existing.originalPriceInPaise
          );

          if (priceError) {
            return {
              kind: 'invalid-price',
              message: priceError,
            } as const;
          }
        }

        const updated = await tx.product.updateMany({
          where: {
            id,
            updatedAt: existing.updatedAt,
          },

          data: {
            status,

            publishedAt:
              existing.publishedAt ??
              (
                status === 'ACTIVE' ||
                status === 'SOLD_OUT'
                  ? new Date()
                  : null
              ),

            updatedAt: nextProductTimestamp(
              existing.updatedAt
            ),
          },
        });

        if (updated.count !== 1) {
          return {
            kind: 'conflict',
          } as const;
        }

        if (status !== existing.status) {
          await recordAdminAction(
            authorization.user,
            {
              action:
                AUDIT_ACTIONS.PRODUCT_STATUS_CHANGED,

              entityType: AUDIT_ENTITIES.PRODUCT,

              entityId: id,
            },
            tx
          );
        }

        const product =
          await tx.product.findUniqueOrThrow({
            where: { id },
          });

        return {
          kind: 'updated',
          product,
        } as const;
      }
    );

    if (result.kind === 'not-found') {
      return notFound();
    }

    if (result.kind === 'conflict') {
      return staleProduct();
    }

    if (result.kind === 'invalid-price') {
      return badInput(result.message);
    }

    refreshAdmin('/admin/products');

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        product: result.product,
      })
    );
  } catch (error) {
    return handleProductError(error);
  }
}

// PERMANENT DELETE
// OWNER AND ADMIN ONLY

export async function DELETE(
  request: NextRequest,
  { params }: Context
) {
  try {
    const authorization = await authorizeAdmin({
      request,
      permission: PERMISSIONS.PRODUCT_DELETE,
    });

    if (!authorization.ok) {
      return authorization.response;
    }

    const { id } = await params;

    if (!productIdSchema.safeParse(id).success) {
      return badInput('Invalid product identifier.');
    }

    const deleted = await prisma.$transaction(
      async (tx) => {
        const result = await tx.product.deleteMany({
          where: { id },
        });

        if (result.count !== 1) {
          return false;
        }

        await recordAdminAction(
          authorization.user,
          {
            action: AUDIT_ACTIONS.PRODUCT_DELETED,
            entityType: AUDIT_ENTITIES.PRODUCT,
            entityId: id,
          },
          tx
        );

        return true;
      }
    );

    if (!deleted) return notFound();

    refreshAdmin('/admin/products');

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        deleted: true,
        deletedProductCount: 1,
        message: 'Product permanently deleted.',
      })
    );
  } catch (error) {
    return handleProductError(error);
  }
}