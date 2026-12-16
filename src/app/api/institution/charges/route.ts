import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionUser, upsertProcessingCharge } from "@/lib/db";

const chargeSchema = z.object({
  componentId: z.string().min(4),
  applicableChargeInr: z.number().min(0).max(20000),
  regulatoryNote: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("blood_bank_admin")) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = chargeSchema.safeParse({
    ...body,
    applicableChargeInr: Number(body?.applicableChargeInr),
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid charge input" }, { status: 400 });
  }

  const res = await upsertProcessingCharge(user, parsed.data);
  if (!res.ok) return NextResponse.json(res, { status: 400 });
  return NextResponse.json(res);
}
