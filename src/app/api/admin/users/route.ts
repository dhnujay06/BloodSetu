import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionUser, suspendOrUnsuspendUser } from "@/lib/db";

const userActionSchema = z.object({
  targetUserId: z.string().min(4),
  suspend: z.boolean(),
  reason: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("super_admin")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = userActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
  }

  const res = await suspendOrUnsuspendUser(user, parsed.data);
  if (!res.ok) return NextResponse.json(res, { status: 400 });
  return NextResponse.json(res);
}
