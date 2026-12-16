import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { loginWithVerifiedOtp, verifyOtpChallenge } from "@/lib/db";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { indianMobileSchema, normalizeIndianMobile } from "@/lib/security/validation";

const verifySchema = z.object({
  mobileNumber: indianMobileSchema,
  otp: z.string().trim().regex(/^\d{6}$/, "OTP must be 6 digits"),
  purpose: z.enum(["login", "register", "reset_password", "verify_blood_group"]).default("login"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid OTP payload" },
        { status: 400 }
      );
    }

    const mobile = normalizeIndianMobile(parsed.data.mobileNumber);
    const rl = checkRateLimit(`otp-verify:${mobile}`, 10, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ ok: false, error: "Too many verification attempts." }, { status: 429 });
    }

    if (parsed.data.purpose === "login") {
      const result = await loginWithVerifiedOtp(mobile, parsed.data.otp);
      if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 401 });
      return NextResponse.json({ ok: true, user: result.user });
    }

    const check = await verifyOtpChallenge({
      mobileNumber: mobile,
      otp: parsed.data.otp,
      purpose: parsed.data.purpose,
    });
    if (!check.ok) return NextResponse.json({ ok: false, error: check.error }, { status: 400 });

    return NextResponse.json({ ok: true, verified: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Verification failed" },
      { status: 500 }
    );
  }
}
