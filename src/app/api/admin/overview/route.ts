import { NextResponse } from "next/server";
import { getAdminDashboardData, getCurrentSessionUser } from "@/lib/db";

export async function GET() {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("super_admin")) {
    return NextResponse.json({ ok: false, error: "Forbidden: Super Admin access required." }, { status: 403 });
  }
  return NextResponse.json({ ok: true, ...(await getAdminDashboardData()) });
}
