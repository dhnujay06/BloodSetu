import { NextRequest, NextResponse } from "next/server";
import { escalateEmergencyRequest, getCurrentSessionUser } from "@/lib/db";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const result = await escalateEmergencyRequest(user, id);
  if (!result.ok) return NextResponse.json(result, { status: 400 });
  return NextResponse.json(result);
}
