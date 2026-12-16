import { NextRequest, NextResponse } from "next/server";
import { getAdminDashboardData, getCurrentSessionUser } from "@/lib/db";

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(
      headers
        .map((h) => {
          const val = row[h] == null ? "" : String(row[h]);
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(",")
    );
  }
  return lines.join("\n");
}

export async function GET(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("super_admin")) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const report = searchParams.get("report") || "requests";
  const data = await getAdminDashboardData();

  const dataset =
    report === "blood_banks"
      ? (data.bloodBanks as Record<string, unknown>[])
      : report === "donors"
      ? (data.donors as Record<string, unknown>[])
      : report === "audit"
      ? (data.auditLogs as Record<string, unknown>[])
      : (data.requestsMonitor as Record<string, unknown>[]);

  const csv = toCsv(dataset);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bloodsetu-${report}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
