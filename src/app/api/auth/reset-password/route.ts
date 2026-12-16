import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getSqliteDb, logAuditEvent, verifyOtpChallenge } from "@/lib/db";
import { indianMobileSchema, normalizeIndianMobile } from "@/lib/security/validation";

const resetSchema = z.object({
  mobileNumber: indianMobileSchema,
  otp: z.string().regex(/^\d{6}$/, "6-digit OTP required"),
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const mobile = normalizeIndianMobile(parsed.data.mobileNumber);
  const check = verifyOtpChallenge({ mobileNumber: mobile, otp: parsed.data.otp, purpose: "reset_password" });
  if (!check.ok) return NextResponse.json({ ok: false, error: check.error }, { status: 400 });

  const db = getSqliteDb();
  const user = db.prepare("SELECT id FROM profiles WHERE mobile_number = ? AND deleted_at IS NULL").get(mobile) as
    | { id: string }
    | undefined;
  if (!user) return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });

  const hash = bcrypt.hashSync(parsed.data.newPassword, 8);
  db.prepare("UPDATE profiles SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(hash, user.id);

  logAuditEvent({
    actorUserId: user.id,
    action: "PASSWORD_RESET_VIA_OTP",
    resourceType: "profile",
    resourceId: user.id,
  });

  return NextResponse.json({ ok: true, message: "Password updated successfully." });
}
