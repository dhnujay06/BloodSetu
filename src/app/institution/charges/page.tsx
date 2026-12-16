"use client";

import React, { useCallback, useEffect, useState } from "react";
import { STANDARD_BLOOD_COMPONENTS } from "@/lib/constants/blood";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { INSTITUTION_NAV_ITEMS } from "@/lib/constants/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function InstitutionChargesPage() {
  const { user, toast } = useApp();
  const [charges, setCharges] = useState<Array<Record<string, unknown>>>([]);
  const [componentId, setComponentId] = useState(STANDARD_BLOOD_COMPONENTS[0].id);
  const [chargeInr, setChargeInr] = useState(1100);
  const [note, setNote] = useState("Testing & processing service charge as per NBTC / SBTC guidelines.");

  const load = useCallback(async () => {
    const res = await fetch("/api/institution/inventory", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setCharges(data.charges || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  async function saveCharge(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/institution/charges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        componentId,
        applicableChargeInr: Number(chargeInr),
        regulatoryNote: note,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Failed", description: data.error, type: "error" });
      return;
    }
    toast({ title: "Processing charge updated", type: "success" });
    await load();
  }

  return (
    <DashboardShell
      title="Applicable Processing Charges"
      subtitle="Publish transparent, NBTC/SBTC-regulated testing and processing fees. Blood itself is never priced or sold."
      roleLabel="Institution Admin"
      user={user}
      navItems={INSTITUTION_NAV_ITEMS}
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Update Component Processing Fee</CardTitle>
            <CardDescription>Ensure compliance with Government of India / SBTC ceiling rates.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveCharge} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Blood Component</label>
                <Select value={componentId} onChange={(e) => setComponentId(e.target.value)}>
                  {STANDARD_BLOOD_COMPONENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Applicable Charge (INR ₹)</label>
                <Input type="number" min={0} max={20000} value={chargeInr} onChange={(e) => setChargeInr(Number(e.target.value))} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Regulatory Note</label>
                <Input value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
              <Button type="submit" className="w-full">Save Regulated Charge</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Published Processing Charges</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {charges.length === 0 ? (
              <p className="text-slate-500">No charges published yet.</p>
            ) : (
              charges.map((c) => (
                <div key={String(c.id)} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div>
                    <p className="font-bold">{String(c.component_name)}</p>
                    <p className="text-xs text-slate-500">Verified: {String(c.last_verified_date)}</p>
                  </div>
                  <span className="text-lg font-black">₹{String(c.applicable_charge_inr)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
