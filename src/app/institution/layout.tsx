import React from "react";
import { requireAuthenticatedUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function InstitutionLayout({ children }: { children: React.ReactNode }) {
  await requireAuthenticatedUser(["blood_bank_admin", "hospital_admin"]);
  return <>{children}</>;
}
