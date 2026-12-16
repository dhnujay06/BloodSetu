"use client";

import React, { useCallback, useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { INSTITUTION_NAV_ITEMS } from "@/lib/constants/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";
import { formatIndianDateTime } from "@/lib/utils";

export default function InstitutionRequestsPage() {
  const { user, toast } = useApp();
  const [requests, setRequests] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/institution/inventory", { cache: "no-store" });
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

  async function updateStatus(requestId: string, status: string, note: string, unitsFulfilled?: number) {
    const res = await fetch(`/api/emergency-requests/${requestId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, note, unitsFulfilled }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Failed", description: data.error, type: "error" });
      return;
    }
    toast({ title: `Request marked: ${status}`, type: "success" });
    await load();
  }

  return (
    <DashboardShell
      title="Incoming Emergency Requests"
      subtitle="Confirm blood availability, coordinate cross-matching & collection, or mark completion."
      roleLabel="Institution Admin"
      user={user}
      navItems={INSTITUTION_NAV_ITEMS}
    >
      {loading ? (
        <Skeleton className="h-52 w-full" />
      ) : requests.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">No incoming requests for your region yet.</Card>
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <Card key={String(r.id)}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#C62828]">{String(r.request_code)}</span>
                    <Badge variant="info">{String(r.status)}</Badge>
                    <Badge variant="warning">{String(r.urgency_level).toUpperCase()}</Badge>
                  </div>
                  <span className="text-xs text-slate-500">{formatIndianDateTime(String(r.created_at))}</span>
                </div>
                <CardTitle className="mt-1 text-base">
                  {String(r.blood_group)} • {String(r.component_name)} ({String(r.units_required)} unit(s))
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>
                  <strong>Hospital:</strong> {String(r.hospital_name)} • {String(r.city)}, {String(r.district)}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    onClick={() =>
                      updateStatus(
                        String(r.id),
                        "Blood Availability Confirmed",
                        "Verified blood centre confirmed component availability pending patient sample cross-match."
                      )
                    }
                  >
                    Confirm Availability
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      updateStatus(
                        String(r.id),
                        "Collection Coordinated",
                        "Cross-matching and collection scheduled with attendant."
                      )
                    }
                  >
                    Collection Coordinated
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      updateStatus(
                        String(r.id),
                        "Completed",
                        "Units issued safely by licensed blood centre.",
                        Number(r.units_required)
                      )
                    }
                  >
                    Mark Completed
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
