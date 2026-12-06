import { prisma } from '@/lib/db';

import {
  requireAdminPage,
} from '@/lib/admin-page';

import {
  PERMISSIONS,
  hasPermission,
} from '@/lib/permissions';

import { Eye } from 'lucide-react';

import MarketplaceList from '@/components/admin/MarketplaceList';

import {
  marketplaceAdminSelect,
} from '@/lib/product-marketplace';

// ROUTE CONFIGURATION

export const dynamic = 'force-dynamic';

export const revalidate = 0;

// ADMIN MARKETPLACES PAGE

export default async function MarketplacesPage() {
  // VERIFY ADMIN PERMISSION

  const session = await requireAdminPage({
    permission: PERMISSIONS.MARKETPLACE_VIEW,
  });

  // CHECK MANAGEMENT PERMISSION

  const canManageMarketplaces = hasPermission(
    session.user.role,
    PERMISSIONS.MARKETPLACE_MANAGE
  );

  // FETCH PRODUCTS AND MARKETPLACE ASSIGNMENTS
  // WITHOUT EXPOSING SAVED MARKETPLACE URLs

  const [products, marketplaces] =
    await Promise.all([
      prisma.product.findMany({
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
      }),

      prisma.productPurchaseLink.findMany({
        select: marketplaceAdminSelect,

        orderBy: [
          { displayOrder: 'asc' },
          { createdAt: 'asc' },
          { id: 'asc' },
        ],
      }),
    ]);

  return (
    <div className="w-full min-w-0">

      {/* PAGE HEADING */}

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Marketplaces
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Manage marketplace links for individual
          products in one place.
        </p>
      </div>

      {/* READ-ONLY ACCESS INFORMATION */}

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

            <p className="mt-1 text-xs leading-relaxed text-blue-700">
              You can view product marketplace
              assignments. Only authorized administrators
              can add, edit, activate or delete links.
            </p>
          </div>

        </div>
      )}

      {/* PRODUCT-WISE MARKETPLACE MANAGEMENT */}

      <MarketplaceList
        products={products}
        initialMarketplaces={marketplaces}
        canManage={canManageMarketplaces}
      />

    </div>
  );
}