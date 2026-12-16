import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { EMERGENCY_STATUS_FLOW } from "@/lib/constants/blood";
import {
  getCurrentSessionUser,
  getEmergencyRequestDetails,
  updateEmergencyRequestStatus,
} from "@/lib/db";

const statusUpdateSchema = z.object({
  status: z.enum(EMERGENCY_STATUS_FLOW),
  note: z.string().trim().max(400).optional(),
  unitsFulfilled: z.number().int().min(0).max(20).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const details = await getEmergencyRequestDetails(user, id);
  if (!details) return NextResponse.json({ ok: false, error: "Request not found or unauthorized" }, { status: 404 });

  return NextResponse.json({ ok: true, ...details });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json();
  const parsed = statusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid status" }, { status: 400 });
  }

  const res = await updateEmergencyRequestStatus(user, {
    requestId: id,
    status: parsed.data.status,
    note: parsed.data.note,
    unitsFulfilled: parsed.data.unitsFulfilled,
  });

  if (!res.ok) return NextResponse.json(res, { status: 403 });
  return NextResponse.json(res);
}
