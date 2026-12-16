import { NextRequest, NextResponse } from "next/server";
import { searchPublicDonors } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const donors = await searchPublicDonors({
    bloodGroup: searchParams.get("bloodGroup") || undefined,
    state: searchParams.get("state") || undefined,
    district: searchParams.get("district") || undefined,
    availableOnly: searchParams.get("availableOnly") === "true",
    rareOnly: searchParams.get("rareOnly") === "true",
    maxDistanceKm: searchParams.get("maxDistanceKm") ? Number(searchParams.get("maxDistanceKm")) : undefined,
  });

  return NextResponse.json({
    ok: true,
    donors,
    privacyNotice:
      "Donor mobile numbers and exact home addresses are hidden by default. Contact occurs only after explicit donor consent on an emergency request.",
  });
}
