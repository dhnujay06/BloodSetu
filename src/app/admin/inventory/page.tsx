import React from "react";
import { getAdminDashboardData } from "@/lib/db";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { formatIndianDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminInventoryMonitorPage() {
  const data = await getAdminDashboardData();
  const rows = data.inventoryMonitor as Array<Record<string, unknown>>;

  return (
    <Card>
      <CardHeader><CardTitle>Blood Stock Update Monitoring ({rows.length})</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <th className="py-2 pr-3">Blood Bank</th>
              <th className="py-2 pr-3">Group</th>
              <th className="py-2 pr-3">Component</th>
              <th className="py-2 pr-3">Units</th>
              <th className="py-2 pr-3">Confirmation</th>
              <th className="py-2">Last Confirmed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td className="py-3 pr-3 font-semibold">{String(r.centre_name)}</td>
                <td className="py-3 pr-3 font-black text-[#C62828]">{String(r.blood_group)}</td>
                <td className="py-3 pr-3">{String(r.component_name)}</td>
                <td className="py-3 pr-3 font-bold">{String(r.available_units)}</td>
                <td className="py-3 pr-3">
                  <Badge variant={r.confirmation_type === "verified_realtime_update" ? "info" : "neutral"}>
                    {String(r.confirmation_type)}
                  </Badge>
                </td>
                <td className="py-3 text-xs text-slate-500">{formatIndianDateTime(String(r.last_confirmed_at))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
