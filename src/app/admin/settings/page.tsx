"use client";

import React, { useEffect, useState } from "react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function AdminSettingsPage() {
  const { toast } = useApp();
  const [radiiCsv, setRadiiCsv] = useState("5, 10, 25, 50");
  const [staleHours, setStaleHours] = useState("24");
  const [districtsCsv, setDistrictsCsv] = useState("New Delhi, Mumbai, Bengaluru Urban, Hyderabad, Chennai");
  const [integrations, setIntegrations] = useState<Record<string, { configured: boolean; provider: string }> | null>(null);

  useEffect(() => {
    fetch("/api/admin/overview", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const settings = (d.settings || []) as Array<{ key: string; value: string }>;
        for (const s of settings) {
          if (s.key === "escalation_radii_km") {
            const arr = JSON.parse(s.value);
            if (Array.isArray(arr)) setRadiiCsv(arr.join(", "));
          }
          if (s.key === "stock_stale_hours") {
            setStaleHours(String(JSON.parse(s.value)));
          }
          if (s.key === "operational_districts") {
            const obj = JSON.parse(s.value);
            if (Array.isArray(obj.priority_districts)) setDistrictsCsv(obj.priority_districts.join(", "));
          }
        }
      });

    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then((h) => setIntegrations(h.integrations || null));
  }, []);

  async function saveSetting(key: string, value: unknown) {
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    if (res.ok) {
      toast({ title: `Saved setting: ${key}`, type: "success" });
    } else {
      toast({ title: "Save failed", type: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Emergency Escalation & Stock Staleness Settings</CardTitle>
          <CardDescription>Configure automatic radius stages and outdated stock flagging threshold.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Escalation Radii Stages (KM, comma-separated)</label>
            <div className="flex gap-2">
              <Input value={radiiCsv} onChange={(e) => setRadiiCsv(e.target.value)} />
              <Button
                onClick={() =>
                  saveSetting(
                    "escalation_radii_km",
                    radiiCsv.split(",").map((x) => Number(x.trim())).filter((n) => n > 0)
                  )
                }
              >
                Save
              </Button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Flag Stock Outdated After (Hours)</label>
            <div className="flex gap-2">
              <Input type="number" value={staleHours} onChange={(e) => setStaleHours(e.target.value)} />
              <Button onClick={() => saveSetting("stock_stale_hours", Number(staleHours))}>Save</Button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Priority Operational Districts (Pan-India Expandable)</label>
            <div className="flex gap-2">
              <Input value={districtsCsv} onChange={(e) => setDistrictsCsv(e.target.value)} />
              <Button
                onClick={() =>
                  saveSetting("operational_districts", {
                    mode: "all_india_with_priority",
                    priority_districts: districtsCsv.split(",").map((x) => x.trim()).filter(Boolean),
                  })
                }
              >
                Save
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">External Integrations & Credential Status</CardTitle>
          <CardDescription>
            Integrations stay safely disabled/flagged until credentials are supplied in environment variables.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {integrations &&
            Object.entries(integrations).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
                <div>
                  <p className="font-bold uppercase">{k}</p>
                  <p className="text-xs text-slate-500">Provider: {v.provider}</p>
                </div>
                <Badge variant={v.configured ? "success" : "warning"}>
                  {v.configured ? "Configured" : "Requires Config"}
                </Badge>
              </div>
            ))}
        </CardContent>
      </Card>
    </div>
  );
}
