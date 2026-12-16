import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionUser, getDonorDashboardData, updateDonorSettings } from "@/lib/db";

const settingsSchema = z.object({
  isAvailable: z.boolean().optional(),
  pausedUntil: z.string().nullable().optional(),
  pauseReason: z.string().max(200).nullable().optional(),
  lastDonationDate: z.string().nullable().optional(),
  nextReminderDate: z.string().nullable().optional(),
  emergencyAlertConsent: z.boolean().optional(),
  directoryListingConsent: z.boolean().optional(),
  rareRegistryConsent: z.boolean().optional(),
  rhSubtype: z.string().max(80).nullable().optional(),
  extendedPhenotype: z.string().max(120).nullable().optional(),
  city: z.string().max(80).optional(),
  district: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  pincode: z.string().max(10).optional(),
  approxAreaLabel: z.string().max(120).optional(),
});

export async function GET() {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("donor")) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ ok: true, ...(await getDonorDashboardData(user.id)) });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("donor")) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const res = await updateDonorSettings(user.id, parsed.data);
  if (!res.ok) return NextResponse.json(res, { status: 400 });
  return NextResponse.json(res);
}
