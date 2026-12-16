import React from "react";
import Link from "next/link";
import { AlertCircle, Bell, FileText, Search } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ChatPanel } from "@/components/chat/chat-panel";
import { PATIENT_NAV_ITEMS, requireAuthenticatedUser } from "@/lib/auth/guards";
import { getPatientDashboardData } from "@/lib/db";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { formatIndianDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PatientDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ conversationId?: string }>;
}) {
  const user = await requireAuthenticatedUser();
  const data = await getPatientDashboardData(user.id);
  const sp = await searchParams;

  const requests = data.requests as Array<{
    id: string;
    request_code: string;
    blood_group: string;
    component_name: string;
    units_required: number;
    hospital_name: string;
    status: string;
    current_search_radius_km: number;
    accepted_donors_count: number;
    created_at: string;
  }>;

  const notifications = data.notifications as Array<{ id: string; is_read: number; title: string; created_at: string }>;
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <DashboardShell
      title="Patient & Requester Dashboard"
      subtitle="Track your emergency blood requests, receive donor responses, and coordinate with verified centres."
      roleLabel="Patient / User"
      user={user}
      navItems={PATIENT_NAV_ITEMS}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm text-slate-500">
              <FileText className="h-4 w-4 text-[#C62828]" /> Total Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-black">{requests.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm text-slate-500">
              <Bell className="h-4 w-4 text-[#C62828]" /> Unread Notifications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-black">{unreadCount}</p>
          </CardContent>
        </Card>
        <Card className="flex flex-col justify-between p-5">
          <p className="text-sm font-semibold">Need blood urgently?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/patient/emergency-request">
              <Button size="sm">
                <AlertCircle className="h-4 w-4" /> Create Request
              </Button>
            </Link>
            <Link href="/find-blood">
              <Button size="sm" variant="outline">
                <Search className="h-4 w-4" /> Find Blood
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Emergency Requests</CardTitle>
          <Link href="/patient/requests" className="text-xs font-semibold text-[#C62828] hover:underline">
            View All →
          </Link>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="text-sm text-slate-500">No emergency requests created yet.</p>
          ) : (
            <div className="space-y-3">
              {requests.slice(0, 5).map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#C62828]">{r.request_code}</span>
                      <Badge variant="info">{r.status}</Badge>
                      <Badge variant="neutral">{r.current_search_radius_km} KM Radius</Badge>
                    </div>
                    <p className="mt-1 font-bold">
                      {r.blood_group} • {r.component_name} ({r.units_required} unit(s))
                    </p>
                    <p className="text-xs text-slate-500">
                      {r.hospital_name} • {formatIndianDateTime(r.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.accepted_donors_count > 0 && (
                      <Badge variant="success">{r.accepted_donors_count} Donor(s) Responded</Badge>
                    )}
                    <Link href={`/patient/requests/${r.id}`}>
                      <Button size="sm" variant="outline">Track Request</Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ChatPanel initialConversationId={sp.conversationId} />
    </DashboardShell>
  );
}
