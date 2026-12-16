import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionUser, listBloodComponents, searchBloodInventory } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const user = await getCurrentSessionUser();

  const bloodGroup = searchParams.get("bloodGroup") || undefined;
  const componentCode = searchParams.get("componentCode") || undefined;
  const state = searchParams.get("state") || undefined;
  const district = searchParams.get("district") || undefined;
  const cityOrPincode = searchParams.get("cityOrPincode") || undefined;
  const unitsRaw = searchParams.get("unitsRequired");
  const distRaw = searchParams.get("maxDistanceKm");

  const results = await searchBloodInventory({
    bloodGroup,
    componentCode,
    state,
    district,
    cityOrPincode,
    unitsRequired: unitsRaw ? Number(unitsRaw) : undefined,
    maxDistanceKm: distRaw ? Number(distRaw) : undefined,
    userId: user?.id ?? null,
  });

  return NextResponse.json({
    ok: true,
    results,
    components: await listBloodComponents(),
    disclaimer:
      "Reported stock may differ from real-time clinical availability. Confirm directly with the verified blood centre before travelling.",
  });
}
