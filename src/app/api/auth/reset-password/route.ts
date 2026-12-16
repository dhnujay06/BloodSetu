import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resetPasswordWithOtp } from "@/lib/db";
import { indianMobileSchema } from "@/lib/security/validation";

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

  const res = await resetPasswordWithOtp(parsed.data);
  if (!res.ok) return NextResponse.json(res, { status: 400 });
  return NextResponse.json({ ok: true, message: "Password updated successfully." });
}
