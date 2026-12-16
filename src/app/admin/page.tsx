import React from "react";
import Link from "next/link";
import { AlertCircle, Building2, CheckCircle2, Droplet, Hospital, Users } from "lucide-react";
import { getAdminDashboardData } from "@/lib/db";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const data = await getAdminDashboardData();
  const m = data.metrics;
  const demand = data.bloodGroupDemand as Array<{ blood_group: string; request_count: number; total_units: number }>;
  const districts = data.districtDemand as Array<{ district: string; state: string; request_count: number }>;
  const pendingBanks = (data.bloodBanks as Array<Record<string, unknown>>).filter(
    (b) => b.verification_status === "pending"
  );

  const maxDemand = Math.max(1, ...demand.map((d) => Number(d.request_count || 0)));

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        <strong>Live Database Metrics:</strong> All numbers below are queried directly from the BloodSetu database. Seeded sample records are clearly marked <code>is_demo_data</code> in each management table.
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
              <Users className="h-4 w-4 text-[#C62828]" /> Donors (Active / Total)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-black">{m.activeDonors} / {m.totalDonors}</p>
            <p className="text-xs text-slate-500">Total Users: {m.totalUsers}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
              <Building2 className="h-4 w-4 text-[#C62828]" /> Verified Blood Banks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-black">{m.verifiedBloodBanks} / {m.totalBloodBanks}</p>
            <p className="text-xs text-slate-500">Pending Review: {pendingBanks.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
              <Hospital className="h-4 w-4 text-[#C62828]" /> Registered Hospitals
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-black">{m.totalHospitals}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
              <AlertCircle className="h-4 w-4 text-[#C62828]" /> Emergency Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-black">{m.totalRequests}</p>
            <p className="text-xs text-slate-500">
              Pending: {m.pendingRequests} • Completed: {m.completedRequests}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Droplet className="h-4 w-4 text-[#C62828]" /> Blood Group Demand (From Database)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {demand.length === 0 ? (
              <p className="text-sm text-slate-500">No emergency requests logged yet.</p>
            ) : (
              demand.map((d) => (
                <div key={d.blood_group} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{d.blood_group}</span>
                    <span>{d.request_count} request(s) • {d.total_units} unit(s)</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#C62828]"
                      style={{ width: `${Math.round((Number(d.request_count) / maxDemand) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">District-Wise Blood Demand</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {districts.length === 0 ? (
              <p className="text-slate-500">No district demand data yet.</p>
            ) : (
              districts.map((dist) => (
                <div key={`${dist.district}-${dist.state}`} className="flex items-center justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                  <span>{dist.district}, {dist.state}</span>
                  <Badge variant="info">{dist.request_count} request(s)</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {pendingBanks.length > 0 && (
        <Card className="border-amber-200">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Pending Blood Bank Verifications ({pendingBanks.length})</CardTitle>
            <Link href="/admin/blood-banks">
              <Button size="sm">Review Registrations</Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {pendingBanks.map((b) => (
              <div key={String(b.id)} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div>
                  <p className="font-bold">{String(b.centre_name)}</p>
                  <p className="text-xs text-slate-500">Licence: {String(b.licence_number)} • {String(b.city)}, {String(b.state)}</p>
                </div>
                <Badge variant="warning">Pending Review</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
