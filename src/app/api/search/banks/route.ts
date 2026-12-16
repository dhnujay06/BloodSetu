import { NextRequest, NextResponse } from "next/server";
import { listVerifiedBloodBanks } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const banks = await listVerifiedBloodBanks({
    state: searchParams.get("state") || undefined,
    district: searchParams.get("district") || undefined,
    search: searchParams.get("q") || undefined,
  });

  return NextResponse.json({ ok: true, bloodBanks: banks });
}
