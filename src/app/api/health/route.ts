import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/lib/db";
import { getIntegrationConfigSummary } from "@/lib/integrations/notifications";

export async function GET() {
  const health = await checkDatabaseHealth();
  return NextResponse.json({
    ok: health.ok,
    platform: "BloodSetu",
    databaseMode: health.databaseMode,
    bloodComponentsCount: health.bloodComponentsCount,
    error: health.error,
    integrations: getIntegrationConfigSummary(),
    timestamp: new Date().toISOString(),
  });
}
