import { redirect } from "next/navigation";
import { getCurrentSessionUser } from "@/lib/db";
import type { UserRole } from "@/types/database";

export {
  ADMIN_NAV_ITEMS,
  DONOR_NAV_ITEMS,
  INSTITUTION_NAV_ITEMS,
  PATIENT_NAV_ITEMS,
} from "@/lib/constants/navigation";

export async function requireAuthenticatedUser(allowedRoles?: UserRole[]) {
  const user = await getCurrentSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (allowedRoles && !user.roles.some((r) => allowedRoles.includes(r))) {
    if (user.roles.includes("super_admin")) redirect("/admin");
    if (user.roles.includes("blood_bank_admin") || user.roles.includes("hospital_admin")) redirect("/institution");
    if (user.roles.includes("donor")) redirect("/donor");
    redirect("/patient");
  }
  return user;
}
