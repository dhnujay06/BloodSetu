import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/lib/db";
import { getIntegrationConfigSummary } from "@/lib/integrations/notifications";

export async function GET() {
  try {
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
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        platform: "BloodSetu",
        error: err instanceof Error ? err.message : "Database initialization failed",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
