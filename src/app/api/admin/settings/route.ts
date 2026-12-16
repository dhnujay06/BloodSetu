import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionUser, updatePlatformSetting } from "@/lib/db";

const settingSchema = z.object({
  key: z.string().min(2).max(80),
  value: z.unknown(),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("super_admin")) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = settingSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid setting" }, { status: 400 });

  const res = await updatePlatformSetting(user, parsed.data.key, parsed.data.value);
  return NextResponse.json(res);
}
