import React from "react";
import { requireAuthenticatedUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function DonorLayout({ children }: { children: React.ReactNode }) {
  await requireAuthenticatedUser(["donor"]);
  return <>{children}</>;
}
