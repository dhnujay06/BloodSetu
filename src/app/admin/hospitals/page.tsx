"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function AdminHospitalsPage() {
  const { toast } = useApp();
  const [hospitals, setHospitals] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setHospitals(data.hospitals || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function verifyHospital(institutionId: string, status: "verified" | "rejected" | "suspended") {
    const res = await fetch("/api/admin/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ institutionType: "hospital", institutionId, status }),
    });
    if (res.ok) {
      toast({ title: `Hospital marked ${status}`, type: "success" });
      await load();
    }
  }

  return loading ? (
    <Skeleton className="h-52 w-full" />
  ) : (
    <div className="space-y-4">
      {hospitals.map((h) => (
        <Card key={String(h.id)}>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">{String(h.hospital_name)}</CardTitle>
              <Badge variant={h.verification_status === "verified" ? "success" : "warning"}>
                {String(h.verification_status).toUpperCase()}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              {String(h.hospital_type)} • Reg: {String(h.registration_number)} • {String(h.city)}, {String(h.state)}
            </p>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button size="sm" variant="success" onClick={() => verifyHospital(String(h.id), "verified")}>
              Verify Hospital
            </Button>
            <Button size="sm" variant="outline" onClick={() => verifyHospital(String(h.id), "rejected")}>
              Reject
            </Button>
            <Button size="sm" variant="destructive" onClick={() => verifyHospital(String(h.id), "suspended")}>
              Suspend
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
