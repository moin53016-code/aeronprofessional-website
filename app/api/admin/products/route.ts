import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@/generated/prisma/client';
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
  createProductSchema,
  productIdSchema,
  productStatusSchema,
  productInclude,
  validateProductPrices,
  prepareProductImages,
} from '@/lib/product-validation';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// DUPLICATE PRODUCT RESPONSE

function duplicateProduct() {
  return secureAdminResponse(
    NextResponse.json(
      {
        success: false,
        error: 'Product slug or SKU already exists.',
      },
      { status: 409 }
    )
  );
}

// GET PRODUCTS

export async function GET(request: NextRequest) {
  try {
    const denied = await adminDenied({
      request,
      permission: PERMISSIONS.PRODUCT_VIEW,
    });

    if (denied) return denied;

    const { searchParams } = new URL(request.url);

    const where: Prisma.ProductWhereInput = {};

    const status = searchParams.get('status');

    const search = searchParams
      .get('search')
      ?.trim()
      .slice(0, 200);

    const categoryId = searchParams.get('categoryId');

    if (status) {
      const parsed = productStatusSchema.safeParse(status);

      if (!parsed.success) {
        return badInput('Invalid product status.');
      }

      where.status = parsed.data;
    }

    if (search) {
      where.OR = [
        {
          name: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          sku: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    if (categoryId) {
      const parsed = productIdSchema.safeParse(categoryId);

      if (!parsed.success) {
        return badInput('Invalid category identifier.');
      }

      where.categories = {
        some: {
          categoryId: parsed.data,
        },
      };
    }

    const products = await prisma.product.findMany({
      where,
      include: productInclude,

      orderBy: [
        { displayOrder: 'asc' },
        { createdAt: 'desc' },
        { id: 'asc' },
      ],
    });

    return secureAdminResponse(
      NextResponse.json({
        success: true,
        products,
      })
    );
  } catch (error) {
    return apiError(error, 'Product');
  }
}

// CREATE PRODUCT

export async function POST(request: NextRequest) {
  try {
    const authorization = await authorizeAdmin({
      request,
      permission: PERMISSIONS.PRODUCT_CREATE,
    });

    if (!authorization.ok) {
      return authorization.response;
    }

    const body = await readJsonBody(
      request,
      REQUEST_LIMITS.PRODUCT
    );

    if (!body.ok) return body.response;

    const parsed = createProductSchema.safeParse(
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
      categoryIds,
      specifications,
      images,
      primaryImageUrl,
      ...data
    } = parsed.data;

    // VALIDATE PRICE AND MRP

    const priceError = validateProductPrices(
      data.priceInPaise,
      data.originalPriceInPaise ?? null
    );

    if (priceError) {
      return badInput(priceError);
    }

    // NORMALIZE IMAGE COLLECTION

    const imageData = prepareProductImages(
      images ??
        (
          primaryImageUrl
            ? [{
                url: primaryImageUrl,
                altText: data.name,
                displayOrder: 0,
                isPrimary: true,
              }]
            : []
        ),
      primaryImageUrl
    );

    if (!imageData) {
      return badInput(
        'Invalid or duplicate product images.'
      );
    }

    const uniqueCategoryIds = [
      ...new Set(categoryIds ?? []),
    ];

    // TRANSACTIONAL PRODUCT CREATION

    const result = await prisma.$transaction(
      async (tx) => {
        if (uniqueCategoryIds.length > 0) {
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

        const status = data.status ?? 'DRAFT';

        const product = await tx.product.create({
          data: {
            ...data,

            sku: data.sku ?? null,

            currency: 'INR',

            status,

            publishedAt:
              status === 'ACTIVE' ||
              status === 'SOLD_OUT'
                ? new Date()
                : null,

            primaryImageUrl:
              imageData.primaryImageUrl,

            images: {
              create: imageData.images,
            },

            specifications: {
              create: specifications ?? [],
            },

            categories: {
              create: uniqueCategoryIds.map(
                (categoryId) => ({ categoryId })
              ),
            },
          },

          include: productInclude,
        });

        await recordAdminAction(
          authorization.user,
          {
            action: AUDIT_ACTIONS.PRODUCT_CREATED,
            entityType: AUDIT_ENTITIES.PRODUCT,
            entityId: product.id,
          },
          tx
        );

        return {
          kind: 'created',
          product,
        } as const;
      }
    );

    if (result.kind === 'invalid-categories') {
      return badInput(
        'One or more selected categories no longer exist.'
      );
    }

    refreshAdmin('/admin/products');

    return secureAdminResponse(
      NextResponse.json(
        {
          success: true,
          product: result.product,
          message: 'Product created successfully.',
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
      return duplicateProduct();
    }

    return apiError(error, 'Product');
  }
}