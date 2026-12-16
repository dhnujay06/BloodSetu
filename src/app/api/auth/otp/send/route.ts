import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createOtpChallenge } from "@/lib/db";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { indianMobileSchema, normalizeIndianMobile } from "@/lib/security/validation";

const sendOtpSchema = z.object({
  mobileNumber: indianMobileSchema,
  purpose: z.enum(["login", "register", "reset_password", "verify_blood_group"]).default("login"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = sendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid mobile number" },
        { status: 400 }
      );
    }

    const mobile = normalizeIndianMobile(parsed.data.mobileNumber);
    const rl = checkRateLimit(`otp:${mobile}`, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: `Too many OTP requests. Retry after ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const result = await createOtpChallenge({
      mobileNumber: mobile,
      purpose: parsed.data.purpose,
    });

    return NextResponse.json({
      ok: true,
      challengeId: result.challengeId,
      expiresAt: result.expiresAt,
      delivery: result.delivery,
      localVerificationOtp: result.localVerificationOtp,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to generate OTP" },
      { status: 500 }
    );
  }
}
