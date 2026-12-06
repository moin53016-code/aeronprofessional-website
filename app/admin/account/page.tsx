import { prisma } from '@/lib/db';

import {
  requireAdminPage,
} from '@/lib/admin-page';

import {
  PERMISSIONS,
} from '@/lib/permissions';

import AccountManagement from
  '@/components/admin/AccountManagement';

export const dynamic = 'force-dynamic';

export const revalidate = 0;

export default async function AccountsPage() {
  const session = await requireAdminPage({
    permission:
      PERMISSIONS.DASHBOARD_VIEW,
  });

  const isOwner =
    session.user.role === 'OWNER';

  // ONLY OWNER CAN READ OTHER ACCOUNTS

  const accounts = isOwner
    ? await prisma.adminUser.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          mustChangePassword: true,
        },

        orderBy: [
          { createdAt: 'asc' },
          { id: 'asc' },
        ],
      })
    : [];

  return (
    <AccountManagement
      viewer={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }}

      initialAccounts={accounts}
    />
  );
}