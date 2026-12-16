import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  deactivateOrDeleteOwnAccount,
  getCurrentSessionUser,
  updateUserProfile,
} from "@/lib/db";

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  city: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  pincode: z.string().trim().max(10).optional(),
  preferredLanguage: z.enum(["en", "hi"]).optional(),
});

export async function PATCH(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const body = await req.json();
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  await updateUserProfile(user.id, parsed.data);
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  await deactivateOrDeleteOwnAccount(user.id);
  return NextResponse.json({ ok: true, message: "Account deactivated and consents revoked." });
}
