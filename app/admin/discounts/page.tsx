import { prisma } from '@/lib/db';

import { requireAdminPage } from '@/lib/admin-page';

import {
  PERMISSIONS,
  hasPermission,
} from '@/lib/permissions';

import { Eye } from 'lucide-react';

import DiscountList from '@/components/admin/DiscountList';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// DISCOUNT MANAGEMENT PAGE

export default async function DiscountsPage() {
  const session = await requireAdminPage({
    permission: PERMISSIONS.DISCOUNT_VIEW,
  });

  const canManage = hasPermission(
    session.user.role,
    PERMISSIONS.DISCOUNT_MANAGE
  );

  // FETCH CAMPAIGNS AND PRODUCT OPTIONS

  const [campaigns, products] = await Promise.all([
    prisma.discountCampaign.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        discountLabel: true,
        isActive: true,
        startsAt: true,
        endsAt: true,
        createdAt: true,

        discountProducts: {
          select: {
            productId: true,
          },
        },
      },

      orderBy: [
        { createdAt: 'desc' },
        { id: 'asc' },
      ],
    }),

    prisma.product.findMany({
      select: {
        id: true,
        name: true,
        sku: true,
        status: true,
        priceInPaise: true,
        originalPriceInPaise: true,
      },

      orderBy: [
        { name: 'asc' },
        { id: 'asc' },
      ],
    }),
  ]);

  // SERIALIZE CAMPAIGN DATES

  const serializedCampaigns = campaigns.map(
    (campaign) => ({
      id: campaign.id,

      name: campaign.name,

      description: campaign.description,

      discountLabel: campaign.discountLabel,

      isActive: campaign.isActive,

      startsAt:
        campaign.startsAt?.toISOString() ?? null,

      endsAt:
        campaign.endsAt?.toISOString() ?? null,

      createdAt:
        campaign.createdAt.toISOString(),

      productIds:
        campaign.discountProducts.map(
          (item) => item.productId
        ),
    })
  );

  return (
    <div className="w-full min-w-0">

      {/* PAGE HEADING */}

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Discounts & Promotions
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Manage scheduled promotional campaigns
          for individual products.
        </p>
      </div>

      {/* READ-ONLY ACCESS */}

      {!canManage && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4">

          <Eye
            size={20}
            className="mt-0.5 shrink-0 text-blue-600"
          />

          <div>
            <p className="text-sm font-semibold text-blue-800">
              Read-only access
            </p>

            <p className="mt-1 text-xs text-blue-700">
              You can view promotional campaigns.
              Only authorized administrators can
              create, edit or delete campaigns.
            </p>
          </div>

        </div>
      )}

      <DiscountList
        initialCampaigns={serializedCampaigns}
        products={products}
        canManage={canManage}
        serverNow={new Date().toISOString()}
      />

    </div>
  );
}