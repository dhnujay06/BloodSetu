import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  addOrUpdateBloodInventory,
  getCurrentSessionUser,
  getInstitutionDashboardData,
  removeExpiredInventory,
} from "@/lib/db";
import { bloodGroupSchema } from "@/lib/security/validation";

const inventorySchema = z.object({
  inventoryId: z.string().optional(),
  bloodGroup: bloodGroupSchema,
  componentId: z.string().min(4),
  availableUnits: z.number().int().min(0).max(5000),
  collectionDate: z.string().optional(),
  expiryDate: z.string().optional(),
  processingStatus: z.enum(["collected", "testing_in_progress", "tested_ready", "quarantined", "expired"]).optional(),
  availabilityStatus: z.enum(["available", "low_stock", "reserved", "unavailable", "expired"]).optional(),
  confirmationType: z.enum(["reported", "verified_realtime_update"]).optional(),
  reason: z.string().max(250).optional(),
});

export async function GET() {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("blood_bank_admin") && !user.roles.includes("hospital_admin")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ ok: true, ...(await getInstitutionDashboardData(user.id)) });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("blood_bank_admin")) {
    return NextResponse.json({ ok: false, error: "Only blood bank admins can manage blood stock." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = inventorySchema.safeParse({
    ...body,
    availableUnits: Number(body?.availableUnits),
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid inventory input" }, { status: 400 });
  }

  const res = await addOrUpdateBloodInventory(user, parsed.data);
  if (!res.ok) return NextResponse.json(res, { status: 403 });
  return NextResponse.json(res, { status: parsed.data.inventoryId ? 200 : 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("blood_bank_admin")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const inventoryId = searchParams.get("inventoryId");
  if (!inventoryId) return NextResponse.json({ ok: false, error: "inventoryId is required" }, { status: 400 });

  const res = await removeExpiredInventory(user, inventoryId);
  if (!res.ok) return NextResponse.json(res, { status: 403 });
  return NextResponse.json(res);
}
