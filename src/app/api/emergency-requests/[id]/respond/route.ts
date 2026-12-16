import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionUser, respondToEmergencyRequest } from "@/lib/db";

const respondSchema = z.object({
  decision: z.enum(["accepted", "rejected"]),
  donorNote: z.string().trim().max(300).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("donor")) {
    return NextResponse.json({ ok: false, error: "Only registered donors can respond to donor alerts." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = respondSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid response payload" }, { status: 400 });
  }

  const res = await respondToEmergencyRequest(user, {
    requestId: id,
    decision: parsed.data.decision,
    donorNote: parsed.data.donorNote,
  });

  if (!res.ok) return NextResponse.json(res, { status: 400 });
  return NextResponse.json(res);
}
