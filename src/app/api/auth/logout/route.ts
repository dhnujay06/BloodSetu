import { NextResponse } from "next/server";
import { logoutSession } from "@/lib/db";

export async function POST() {
  await logoutSession();
  return NextResponse.json({ ok: true });
}
