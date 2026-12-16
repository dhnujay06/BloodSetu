import React from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { PATIENT_NAV_ITEMS, requireAuthenticatedUser } from "@/lib/auth/guards";
import { getPatientDashboardData } from "@/lib/db";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { formatIndianDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PatientRequestsPage() {
  const user = await requireAuthenticatedUser();
  const data = await getPatientDashboardData(user.id);
  const requests = data.requests as Array<{
    id: string;
    request_code: string;
    patient_name: string;
    blood_group: string;
    component_name: string;
    units_required: number;
    urgency_level: string;
    hospital_name: string;
    city: string;
    state: string;
    status: string;
    current_search_radius_km: number;
    accepted_donors_count: number;
    created_at: string;
  }>;

  return (
    <DashboardShell
      title="My Emergency Requests"
      subtitle="View all current and past blood requests, donor responses, and escalation radius."
      roleLabel="Patient / User"
      user={user}
      navItems={PATIENT_NAV_ITEMS}
    >
      <div className="flex justify-end">
        <Link href="/patient/emergency-request">
          <Button>Create New Emergency Request</Button>
        </Link>
      </div>

      <div className="space-y-4">
        {requests.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500">No requests submitted yet.</Card>
        ) : (
          requests.map((r) => (
            <Card key={r.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#C62828]">{r.request_code}</span>
                    <Badge variant={r.status === "Completed" ? "success" : r.status === "Cancelled" ? "danger" : "info"}>
                      {r.status}
                    </Badge>
                    <Badge variant="warning">{r.urgency_level.toUpperCase()}</Badge>
                  </div>
                  <span className="text-xs text-slate-500">{formatIndianDateTime(r.created_at)}</span>
                </div>
                <CardTitle className="mt-1">
                  {r.blood_group} • {r.component_name} ({r.units_required} unit(s)) — {r.patient_name}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <p className="text-slate-600 dark:text-slate-300">
                  {r.hospital_name}, {r.city}, {r.state} • Radius: {r.current_search_radius_km} KM • Accepted Donors: {r.accepted_donors_count}
                </p>
                <Link href={`/patient/requests/${r.id}`}>
                  <Button size="sm" variant="outline">View Timeline & Details</Button>
                </Link>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </DashboardShell>
  );
}
