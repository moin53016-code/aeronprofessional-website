import { prisma } from '@/lib/db';

import {
  requireAdminPage,
} from '@/lib/admin-page';

import {
  PERMISSIONS,
  hasPermission,
} from '@/lib/permissions';

import {
  Eye,
  Store,
  CheckCircle2,
  CircleOff,
} from 'lucide-react';

import MarketplaceList from '@/components/admin/MarketplaceList';

import {
  marketplaceAdminSelect,
} from '@/lib/product-marketplace';

export const dynamic = 'force-dynamic';

export const revalidate = 0;

// ADMIN MARKETPLACES PAGE

export default async function MarketplacesPage() {
  // VERIFY ADMIN PERMISSION

  const session = await requireAdminPage({
    permission:
      PERMISSIONS.MARKETPLACE_VIEW,
  });

  const canManageMarketplaces =
    hasPermission(
      session.user.role,

      PERMISSIONS.MARKETPLACE_MANAGE
    );

  // FETCH MARKETPLACES AND PRODUCTS
  // DIRECTLY FROM DATABASE

  const [marketplaces, products] =
    await Promise.all([

      // FETCH PRODUCT-SPECIFIC MARKETPLACES
      // WITHOUT SENDING SAVED URLs

      prisma.productPurchaseLink.findMany({
        select: marketplaceAdminSelect,

        orderBy: [
          { createdAt: 'desc' },
          { id: 'asc' },
        ],
      }),

      // FETCH EXISTING ADMIN PRODUCTS

      canManageMarketplaces
        ? prisma.product.findMany({
            select: {
              id: true,

              name: true,

              sku: true,

              status: true,
            },

            orderBy: [
              { name: 'asc' },
              { id: 'asc' },
            ],
          })
        : Promise.resolve([]),
    ]);

  // MARKETPLACE STATISTICS

  const totalMarketplaces =
    marketplaces.length;

  const activeMarketplaces =
    marketplaces.filter(
      (marketplace) => marketplace.isActive
    ).length;

  const inactiveMarketplaces =
    totalMarketplaces - activeMarketplaces;

  return (
    <div className="w-full min-w-0">

      {/* PAGE HEADING */}

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Marketplaces
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Manage purchase links for individual
          products.
        </p>
      </div>

      {/* READ-ONLY ACCESS */}

      {!canManageMarketplaces && (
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
              You can view marketplace assignments.
              Only authorized administrators can
              add, edit or delete purchase links.
            </p>
          </div>

        </div>
      )}

      {/* STATISTICS */}

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">

        <div className="rounded-lg border border-gray-200 bg-white p-4">

          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Total Marketplace Links
            </p>

            <Store
              size={20}
              className="text-gray-400"
            />
          </div>

          <p className="mt-2 text-2xl font-bold text-gray-900">
            {totalMarketplaces}
          </p>

        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-4">

          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Active Links
            </p>

            <CheckCircle2
              size={20}
              className="text-green-600"
            />
          </div>

          <p className="mt-2 text-2xl font-bold text-green-700">
            {activeMarketplaces}
          </p>

        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-4">

          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Inactive Links
            </p>

            <CircleOff
              size={20}
              className="text-gray-400"
            />
          </div>

          <p className="mt-2 text-2xl font-bold text-gray-500">
            {inactiveMarketplaces}
          </p>

        </div>

      </div>

      {/* PRODUCT-SPECIFIC MARKETPLACE MANAGEMENT */}

      <MarketplaceList
        initialMarketplaces={marketplaces}
        products={products}
        canManage={canManageMarketplaces}
      />

    </div>
  );
}