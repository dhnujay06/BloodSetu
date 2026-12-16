"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Hospital, MapPin, XCircle } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DONOR_NAV_ITEMS } from "@/lib/constants/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";
import { formatIndianDateTime } from "@/lib/utils";

export default function DonorRequestsPage() {
  const { user, toast } = useApp();
  const [requests, setRequests] = useState<Array<Record<string, unknown>>>([]);
  const [notesByReq, setNotesByReq] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/donor/settings", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRequests(data.incomingRequests || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  async function respond(requestId: string, decision: "accepted" | "rejected") {
    const res = await fetch(`/api/emergency-requests/${requestId}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        donorNote: notesByReq[requestId] || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Could not submit response", description: data.error, type: "error" });
      return;
    }
    toast({
      title: decision === "accepted" ? "Request Accepted with Consent" : "Request Declined",
      description:
        decision === "accepted"
          ? "The patient has been notified and consent-based messaging is now open. Final medical screening happens at the blood centre."
          : "Thank you for updating your response.",
      type: decision === "accepted" ? "success" : "info",
    });
    await load();
  }

  return (
    <DashboardShell
      title="Emergency Requests Received"
      subtitle="Review matched emergency requests and Accept or Reject with explicit communication consent."
      roleLabel="Blood Donor"
      user={user}
      navItems={DONOR_NAV_ITEMS}
    >
      {loading ? (
        <Skeleton className="h-52 w-full" />
      ) : requests.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          No emergency alerts received yet. Ensure your availability is ON and emergency alert consent is enabled.
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {requests.map((r) => {
            const reqId = String(r.request_id);
            const status = String(r.response_status);
            return (
              <Card key={String(r.response_id)}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-red-50 px-2.5 py-1 text-lg font-black text-[#C62828]">
                        {String(r.blood_group)}
                      </span>
                      <Badge variant={r.urgency_level === "critical" ? "danger" : "warning"}>
                        {String(r.urgency_level).toUpperCase()}
                      </Badge>
                    </div>
                    <Badge
                      variant={
                        status === "accepted" ? "success" : status === "rejected" ? "danger" : "info"
                      }
                    >
                      {status.toUpperCase()}
                    </Badge>
                  </div>
                  <CardTitle className="mt-2 text-base">
                    {String(r.component_name)} • {String(r.units_required)} unit(s) needed
                  </CardTitle>
                  <p className="font-mono text-xs text-slate-500">{String(r.request_code)}</p>
                </CardHeader>
                <CardContent className="space-y-2.5 text-sm">
                  <p className="flex items-center gap-1.5">
                    <Hospital className="h-4 w-4 text-[#C62828]" />
                    <strong>Hospital:</strong> {String(r.hospital_name)}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#C62828]" />
                    <strong>Approximate Location:</strong> {String(r.city)}, {String(r.district)}, {String(r.state)} ({String(r.notification_radius_km)} KM match)
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    Requested: {formatIndianDateTime(String(r.requested_at))} • Request Status: {String(r.request_status)}
                  </p>

                  {status === "pending" && (
                    <div className="space-y-2 pt-2">
                      <Input
                        placeholder="Optional coordination note (e.g. Available after 6 PM)"
                        value={notesByReq[reqId] || ""}
                        onChange={(e) => setNotesByReq({ ...notesByReq, [reqId]: e.target.value })}
                      />
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" className="flex-1" onClick={() => respond(reqId, "accepted")}>
                          <CheckCircle2 className="h-4 w-4" /> Accept Request
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1" onClick={() => respond(reqId, "rejected")}>
                          <XCircle className="h-4 w-4" /> Reject Request
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
