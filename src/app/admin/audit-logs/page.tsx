import React from "react";
import { getAdminDashboardData } from "@/lib/db";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { formatIndianDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  const data = await getAdminDashboardData();
  const logs = data.auditLogs as Array<Record<string, unknown>>;

  return (
    <Card>
      <CardHeader><CardTitle>Security & Compliance Audit Logs ({logs.length})</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 uppercase text-slate-500">
              <th className="py-2 pr-3">Timestamp</th>
              <th className="py-2 pr-3">Actor</th>
              <th className="py-2 pr-3">Action</th>
              <th className="py-2 pr-3">Resource</th>
              <th className="py-2">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {logs.map((l) => (
              <tr key={String(l.id)}>
                <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{formatIndianDateTime(String(l.created_at))}</td>
                <td className="py-2.5 pr-3 font-medium">{String(l.actor_name || "System")}</td>
                <td className="py-2.5 pr-3"><Badge variant="neutral">{String(l.action)}</Badge></td>
                <td className="py-2.5 pr-3">{String(l.resource_type)}</td>
                <td className="py-2.5 font-mono text-[11px] text-slate-500">{String(l.metadata)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
