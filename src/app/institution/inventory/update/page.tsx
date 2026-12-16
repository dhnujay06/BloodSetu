"use client";

import React, { useCallback, useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { INSTITUTION_NAV_ITEMS } from "@/lib/constants/navigation";
import { Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function UpdateBloodStockPage() {
  const { user, toast } = useApp();
  const [inventory, setInventory] = useState<Array<Record<string, unknown>>>([]);
  const [selectedId, setSelectedId] = useState("");
  const [units, setUnits] = useState(0);
  const [confirmationType, setConfirmationType] = useState<"verified_realtime_update" | "reported">("verified_realtime_update");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/institution/inventory", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const rows = data.inventory || [];
      setInventory(rows);
      if (rows[0]) {
        setSelectedId(String(rows[0].id));
        setUnits(Number(rows[0].available_units));
      }
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    const target = inventory.find((i) => String(i.id) === selectedId);
    if (!target) return;

    const res = await fetch("/api/institution/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inventoryId: selectedId,
        bloodGroup: target.blood_group,
        componentId: target.component_id,
        availableUnits: Number(units),
        confirmationType,
        reason: reason || "Manual stock reconciliation",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Update failed", description: data.error, type: "error" });
      return;
    }
    toast({ title: "Inventory updated & timestamp refreshed", type: "success" });
    await load();
  }

  return (
    <DashboardShell
      title="Update Blood Stock"
      subtitle="Update unit counts with real-time confirmation timestamps."
      roleLabel="Institution Admin"
      user={user}
      navItems={INSTITUTION_NAV_ITEMS}
    >
      <Card>
        <CardHeader><CardTitle className="text-base">Reconcile Inventory Batch</CardTitle></CardHeader>
        <CardContent>
          {inventory.length === 0 ? (
            <p className="text-sm text-slate-500">No active batches to update. Add stock first.</p>
          ) : (
            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">Select Batch</label>
                <Select
                  value={selectedId}
                  onChange={(e) => {
                    setSelectedId(e.target.value);
                    const found = inventory.find((x) => String(x.id) === e.target.value);
                    if (found) setUnits(Number(found.available_units));
                  }}
                >
                  {inventory.map((i) => (
                    <option key={String(i.id)} value={String(i.id)}>
                      {String(i.blood_group)} — {String(i.component_name)} (Current: {String(i.available_units)} units)
                    </option>
                  ))}
                </Select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Updated Available Units</label>
                  <Input type="number" min={0} max={5000} value={units} onChange={(e) => setUnits(Number(e.target.value))} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Confirmation Type</label>
                  <Select value={confirmationType} onChange={(e) => setConfirmationType(e.target.value as "verified_realtime_update" | "reported")}>
                    <option value="verified_realtime_update">Verified Real-Time Update</option>
                    <option value="reported">Reported Stock</option>
                  </Select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Audit Note / Reason</label>
                <Input placeholder="e.g. Issued 2 units against requisition" value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>
              <Button type="submit">Update Stock</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
