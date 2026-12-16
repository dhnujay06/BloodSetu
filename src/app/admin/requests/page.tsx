"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";
import { formatIndianDateTime } from "@/lib/utils";

export default function AdminRequestsMonitorPage() {
  const { toast } = useApp();
  const [requests, setRequests] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRequests(data.requestsMonitor || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function escalate(id: string) {
    const res = await fetch(`/api/emergency-requests/${id}/escalate`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Escalation note", description: data.error, type: "error" });
      return;
    }
    toast({ title: `Escalated to ${data.newRadiusKm} KM`, type: "success" });
    await load();
  }

  async function markUnfulfilled(id: string) {
    const res = await fetch(`/api/emergency-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Unfulfilled", note: "Closed as unfulfilled by Super Admin monitor." }),
    });
    if (res.ok) {
      toast({ title: "Marked Unfulfilled", type: "info" });
      await load();
    }
  }

  return loading ? (
    <Skeleton className="h-60 w-full" />
  ) : (
    <div className="space-y-4">
      {requests.map((r) => (
        <Card key={String(r.id)}>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#C62828]">{String(r.request_code)}</span>
                <Badge variant="info">{String(r.status)}</Badge>
                <Badge variant="neutral">{String(r.current_search_radius_km)} KM</Badge>
              </div>
              <span className="text-xs text-slate-500">{formatIndianDateTime(String(r.created_at))}</span>
            </div>
            <CardTitle className="mt-1 text-base">
              {String(r.blood_group)} • {String(r.component_name)} ({String(r.units_required)} unit(s)) — {String(r.hospital_name)}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>{String(r.city)}, {String(r.district)}, {String(r.state)}</span>
            {!["Completed", "Cancelled", "Unfulfilled"].includes(String(r.status)) && (
              <div className="flex gap-2">
                {Number(r.current_search_radius_km) < 50 && (
                  <Button size="sm" variant="outline" onClick={() => escalate(String(r.id))}>
                    Escalate Radius
                  </Button>
                )}
                <Button size="sm" variant="destructive" onClick={() => markUnfulfilled(String(r.id))}>
                  Mark Unfulfilled
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
