import React from "react";
import { Download } from "lucide-react";
import { getAdminDashboardData } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const data = await getAdminDashboardData();
  const m = data.metrics;
  const demand = data.bloodGroupDemand as Array<{ blood_group: string; request_count: number; total_units: number }>;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Exportable CSV Reports</CardTitle>
          <CardDescription>Download real-time database snapshots for compliance, NBTC reporting, and operations.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <a href="/api/admin/export?report=requests">
            <Button variant="outline"><Download className="h-4 w-4" /> Export Emergency Requests CSV</Button>
          </a>
          <a href="/api/admin/export?report=blood_banks">
            <Button variant="outline"><Download className="h-4 w-4" /> Export Blood Banks CSV</Button>
          </a>
          <a href="/api/admin/export?report=donors">
            <Button variant="outline"><Download className="h-4 w-4" /> Export Donors CSV</Button>
          </a>
          <a href="/api/admin/export?report=audit">
            <Button variant="outline"><Download className="h-4 w-4" /> Export Audit Logs CSV</Button>
          </a>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Operational Summary</CardTitle></CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
          <p><strong>Verified Centres:</strong> {m.verifiedBloodBanks} / {m.totalBloodBanks}</p>
          <p><strong>Active Voluntary Donors:</strong> {m.activeDonors} / {m.totalDonors}</p>
          <p><strong>Completed / Total Requests:</strong> {m.completedRequests} / {m.totalRequests}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Blood Group Demand Breakdown</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Blood Group</th>
                <th className="py-2 pr-4">Requests Count</th>
                <th className="py-2">Total Units Requested</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {demand.map((row) => (
                <tr key={row.blood_group}>
                  <td className="py-2.5 pr-4 font-bold text-[#C62828]">{row.blood_group}</td>
                  <td className="py-2.5 pr-4">{row.request_count}</td>
                  <td className="py-2.5">{row.total_units}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
