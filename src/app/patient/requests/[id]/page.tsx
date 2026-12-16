"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Expand, XCircle } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { PATIENT_NAV_ITEMS } from "@/lib/constants/navigation";
import { RequestTimeline, type TimelineEntry } from "@/components/emergency/request-timeline";
import { ChatPanel } from "@/components/chat/chat-panel";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";
import { formatIndianDateTime } from "@/lib/utils";

export default function PatientRequestDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, toast } = useApp();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<Record<string, unknown> | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [responses, setResponses] = useState<Array<Record<string, unknown>>>([]);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/emergency-requests/${id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRequest(data.request);
      setTimeline(data.timeline || []);
      setResponses(data.donorResponses || []);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    if (id) loadDetails();
  }, [id, loadDetails]);

  if (!user) return null;

  async function handleEscalate() {
    const res = await fetch(`/api/emergency-requests/${id}/escalate`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Escalation note", description: data.error, type: "error" });
      return;
    }
    toast({
      title: `Expanded to ${data.newRadiusKm} KM`,
      description: `Newly notified ${data.newlyNotifiedDonors} matching donor(s).`,
      type: "success",
    });
    await loadDetails();
  }

  async function handleCancel() {
    const res = await fetch(`/api/emergency-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Cancelled", note: "Cancelled by requester." }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Could not cancel", description: data.error, type: "error" });
      return;
    }
    toast({ title: "Request Cancelled", type: "info" });
    await loadDetails();
  }

  return (
    <DashboardShell
      title="Emergency Request Details & Tracking"
      subtitle="Live status timeline, radius escalation controls, and donor responses."
      roleLabel="Patient / User"
      user={user}
      navItems={PATIENT_NAV_ITEMS}
    >
      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : !request ? (
        <Card className="p-8 text-center">
          <p>Request not found or unauthorized.</p>
          <Button className="mt-4" onClick={() => router.push("/patient/requests")}>Back to My Requests</Button>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-[#C62828]">{String(request.request_code)}</span>
                  <Badge variant="info">{String(request.status)}</Badge>
                  <Badge variant="neutral">Radius: {String(request.current_search_radius_km)} KM</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!["Completed", "Cancelled", "Unfulfilled"].includes(String(request.status)) && (
                    <>
                      {Number(request.current_search_radius_km) < 50 && (
                        <Button size="sm" variant="outline" onClick={handleEscalate}>
                          <Expand className="h-3.5 w-3.5" /> Expand Search Radius
                        </Button>
                      )}
                      <Button size="sm" variant="destructive" onClick={handleCancel}>
                        <XCircle className="h-3.5 w-3.5" /> Cancel Request
                      </Button>
                    </>
                  )}
                </div>
              </div>
              <CardTitle className="mt-2">
                {String(request.blood_group)} • {String(request.component_name)} ({String(request.units_required)} unit(s))
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <p><strong>Patient:</strong> {String(request.patient_name)}</p>
              <p><strong>Hospital:</strong> {String(request.hospital_name)}</p>
              <p><strong>Location:</strong> {String(request.city)}, {String(request.district)}, {String(request.state)} - {String(request.pincode)}</p>
              <p><strong>Created:</strong> {formatIndianDateTime(String(request.created_at))}</p>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Request Status Timeline</CardTitle></CardHeader>
              <CardContent><RequestTimeline entries={timeline} /></CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Notified Donor Responses ({responses.length})</CardTitle></CardHeader>
              <CardContent>
                {responses.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No donors matched within the current radius yet. Try expanding the search radius.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {responses.map((r) => (
                      <div key={String(r.id)} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
                        <div className="flex items-center justify-between">
                          <span className="font-bold">{String(r.donor_display_name)}</span>
                          <Badge
                            variant={
                              r.response_status === "accepted"
                                ? "success"
                                : r.response_status === "rejected"
                                ? "danger"
                                : "neutral"
                            }
                          >
                            {String(r.response_status).toUpperCase()}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {String(r.blood_group)} • {String(r.approx_area_label || r.city)} ({String(r.notification_radius_km)} KM)
                        </p>
                        {Boolean(r.donor_note) && <p className="mt-1 text-xs italic">&ldquo;{String(r.donor_note)}&rdquo;</p>}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <ChatPanel />
        </>
      )}
    </DashboardShell>
  );
}
