import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionUser, resolveComplaint } from "@/lib/db";

const resolveSchema = z.object({
  complaintId: z.string().min(4),
  status: z.enum(["open", "investigating", "resolved", "dismissed"]),
  resolutionNotes: z.string().trim().min(2).max(400),
});

export async function PATCH(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("super_admin")) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });

  return NextResponse.json(
    await resolveComplaint(user, parsed.data.complaintId, parsed.data.status, parsed.data.resolutionNotes)
  );
}
