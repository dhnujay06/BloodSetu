import { NextResponse } from "next/server";
import { getCurrentSessionUser, logoutSession } from "@/lib/db";

export async function GET() {
  const user = await getCurrentSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, user: null }, { status: 401 });
  }
  return NextResponse.json({ ok: true, user });
}

export async function POST() {
  await logoutSession();
  return NextResponse.json({ ok: true });
}
