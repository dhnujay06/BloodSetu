import React from "react";
import { getAdminDashboardData } from "@/lib/db";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function AdminDonorsPage() {
  const data = await getAdminDashboardData();
  const donors = data.donors as Array<Record<string, unknown>>;

  return (
    <Card>
      <CardHeader><CardTitle>Registered Voluntary Donors ({donors.length})</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <th className="py-2 pr-3">Donor Name</th>
              <th className="py-2 pr-3">Blood Group</th>
              <th className="py-2 pr-3">Location</th>
              <th className="py-2 pr-3">Availability</th>
              <th className="py-2 pr-3">Alert Consent</th>
              <th className="py-2">Rare Subtype</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {donors.map((d) => (
              <tr key={String(d.id)}>
                <td className="py-3 pr-3 font-semibold">{String(d.full_name)}</td>
                <td className="py-3 pr-3 font-black text-[#C62828]">{String(d.blood_group)}</td>
                <td className="py-3 pr-3 text-xs">{String(d.city)}, {String(d.district)}, {String(d.state)}</td>
                <td className="py-3 pr-3">
                  <Badge variant={d.is_available ? "success" : "neutral"}>
                    {d.is_available ? "Available" : "Unavailable"}
                  </Badge>
                </td>
                <td className="py-3 pr-3">
                  <Badge variant={d.emergency_alert_consent ? "success" : "warning"}>
                    {d.emergency_alert_consent ? "Opted In" : "Opted Out"}
                  </Badge>
                </td>
                <td className="py-3 text-xs text-slate-500">{String(d.rh_subtype || "Standard")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
