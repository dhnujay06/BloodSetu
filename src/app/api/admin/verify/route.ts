import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionUser, verifyOrRejectInstitution } from "@/lib/db";

const verifySchema = z.object({
  institutionType: z.enum(["blood_bank", "hospital"]),
  institutionId: z.string().min(4),
  status: z.enum(["verified", "rejected", "suspended"]),
  reason: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("super_admin")) {
    return NextResponse.json({ ok: false, error: "Forbidden: Super Admin access required." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid verification payload" }, { status: 400 });
  }

  const res = await verifyOrRejectInstitution(user, parsed.data);
  if (!res.ok) return NextResponse.json(res, { status: 403 });
  return NextResponse.json(res);
}
