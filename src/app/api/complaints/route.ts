import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionUser, submitComplaint } from "@/lib/db";

const complaintSchema = z.object({
  targetType: z.enum(["donor", "blood_bank", "hospital", "patient", "platform", "other"]),
  targetId: z.string().optional(),
  category: z.enum([
    "harassment_or_spam",
    "inaccurate_stock",
    "unauthorized_charges",
    "suspected_commercial_activity",
    "privacy_violation",
    "technical_issue",
    "other",
  ]),
  subject: z.string().trim().min(3).max(140),
  description: z.string().trim().min(10).max(1500),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const body = await req.json();
  const parsed = complaintSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid report" }, { status: 400 });
  }

  const res = await submitComplaint(user, parsed.data);
  return NextResponse.json(res, { status: 201 });
}
