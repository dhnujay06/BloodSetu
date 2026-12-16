import React from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV_ITEMS, requireAuthenticatedUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAuthenticatedUser(["super_admin"]);

  return (
    <DashboardShell
      title="BloodSetu Central Administration"
      subtitle="Verify blood centres & hospitals, monitor stock & emergency alerts, review complaints, and inspect audit logs."
      roleLabel="Super Admin"
      user={user}
      navItems={ADMIN_NAV_ITEMS}
    >
      {children}
    </DashboardShell>
  );
}
