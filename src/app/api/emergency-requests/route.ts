import { NextRequest, NextResponse } from "next/server";
import { createEmergencyRequest, getCurrentSessionUser, getPatientDashboardData } from "@/lib/db";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createEmergencyRequestSchema } from "@/lib/security/validation";

export async function GET() {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const data = await getPatientDashboardData(user.id);
  return NextResponse.json({ ok: true, requests: data.requests });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Please login or register to submit an emergency blood request." },
      { status: 401 }
    );
  }

  const rl = checkRateLimit(`emg:${user.id}`, 8, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `Rate limit reached for emergency alerts. Retry after ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = await req.json();
  const parsed = createEmergencyRequestSchema.safeParse({
    ...body,
    unitsRequired: Number(body?.unitsRequired),
    searchRadiusKm: Number(body?.searchRadiusKm || 5),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid emergency request fields" },
      { status: 400 }
    );
  }

  const result = await createEmergencyRequest(user, {
    ...parsed.data,
    preferredBloodBankId: typeof body?.preferredBloodBankId === "string" ? body.preferredBloodBankId : undefined,
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.json(result, { status: 201 });
}
