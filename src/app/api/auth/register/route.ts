import { NextRequest, NextResponse } from "next/server";
import {
  registerDonorAccount,
  registerInstitutionAccount,
  registerPatientAccount,
} from "@/lib/db";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  registerDonorSchema,
  registerInstitutionSchema,
  registerPatientSchema,
} from "@/lib/security/validation";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`register:${ip}`, 15, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ ok: false, error: "Too many registration attempts." }, { status: 429 });
    }

    const body = await req.json();
    const accountType = body?.accountType as string;

    if (accountType === "patient") {
      const parsed = registerPatientSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Validation failed" }, { status: 400 });
      }
      const res = await registerPatientAccount(parsed.data);
      if (!res.ok) return NextResponse.json(res, { status: 409 });
      return NextResponse.json(res, { status: 201 });
    }

    if (accountType === "donor") {
      const parsed = registerDonorSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Validation failed" }, { status: 400 });
      }
      const res = await registerDonorAccount(parsed.data);
      if (!res.ok) return NextResponse.json(res, { status: 409 });
      return NextResponse.json(res, { status: 201 });
    }

    if (accountType === "institution") {
      const parsed = registerInstitutionSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Validation failed" }, { status: 400 });
      }
      const res = await registerInstitutionAccount(parsed.data);
      if (!res.ok) return NextResponse.json(res, { status: 409 });
      return NextResponse.json(res, { status: 201 });
    }

    return NextResponse.json(
      { ok: false, error: "Unsupported accountType. Must be patient, donor, or institution." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
