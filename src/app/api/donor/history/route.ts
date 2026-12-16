import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addDonorHistoryEntry, getCurrentSessionUser } from "@/lib/db";

const historySchema = z.object({
  donationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date YYYY-MM-DD required"),
  centreName: z.string().trim().min(2).max(160),
  componentDonated: z.string().trim().min(2).max(80),
  notes: z.string().trim().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("donor")) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = historySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid entry" }, { status: 400 });
  }

  const res = await addDonorHistoryEntry(user.id, parsed.data);
  if (!res.ok) return NextResponse.json(res, { status: 400 });
  return NextResponse.json(res, { status: 201 });
}
