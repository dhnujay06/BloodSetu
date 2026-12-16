import { NextResponse } from "next/server";
import { getSqliteDb } from "@/lib/db";
import { isSupabaseConfigured } from "@/lib/supabase/clients";
import { getIntegrationConfigSummary } from "@/lib/integrations/notifications";

export async function GET() {
  const db = getSqliteDb();
  const row = db.prepare("SELECT COUNT(*) as cnt FROM blood_components").get() as { cnt: number };
  return NextResponse.json({
    ok: true,
    platform: "BloodSetu",
    databaseMode: isSupabaseConfigured() ? "supabase_postgres" : "local_sqlite",
    bloodComponentsCount: row.cnt,
    integrations: getIntegrationConfigSummary(),
    timestamp: new Date().toISOString(),
  });
}
