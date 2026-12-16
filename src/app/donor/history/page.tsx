"use client";

import React, { useCallback, useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DONOR_NAV_ITEMS } from "@/lib/constants/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function DonorHistoryPage() {
  const { user, toast } = useApp();
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [donationDate, setDonationDate] = useState("");
  const [centreName, setCentreName] = useState("");
  const [componentDonated, setComponentDonated] = useState("Whole Blood");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/donor/settings", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setHistory(data.donationHistory || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/donor/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ donationDate, centreName, componentDonated, notes }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Error", description: data.error, type: "error" });
      return;
    }
    toast({ title: "Donation recorded", type: "success" });
    setDonationDate("");
    setCentreName("");
    setNotes("");
    await load();
  }

  return (
    <DashboardShell
      title="Donation History"
      subtitle="Keep track of your voluntary blood donations and verified centre records."
      roleLabel="Blood Donor"
      user={user}
      navItems={DONOR_NAV_ITEMS}
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader><CardTitle className="text-base">Log a Past Donation</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Donation Date *</label>
                <Input required type="date" value={donationDate} onChange={(e) => setDonationDate(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Blood Centre / Camp Name *</label>
                <Input required value={centreName} onChange={(e) => setCentreName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Component</label>
                <Select value={componentDonated} onChange={(e) => setComponentDonated(e.target.value)}>
                  <option value="Whole Blood">Whole Blood</option>
                  <option value="Packed Red Blood Cells (PRBC)">Packed Red Blood Cells (PRBC)</option>
                  <option value="Platelets (SDP/RDP)">Platelets (SDP/RDP)</option>
                  <option value="Plasma">Plasma</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Notes</label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <Button type="submit" className="w-full">Save Donation Entry</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Recorded Donations ({history.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {history.length === 0 ? (
              <p className="text-sm text-slate-500">No donations logged yet.</p>
            ) : (
              history.map((h) => (
                <div key={String(h.id)} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{String(h.centre_name)}</span>
                    <Badge variant={h.verified_by_centre ? "success" : "neutral"}>
                      {h.verified_by_centre ? "Centre Verified" : "Self-Reported"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {String(h.donation_date)} • {String(h.component_donated)}
                  </p>
                  {Boolean(h.notes) && <p className="mt-1 text-xs">{String(h.notes)}</p>}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
