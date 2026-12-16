"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { BLOOD_GROUPS, STANDARD_BLOOD_COMPONENTS } from "@/lib/constants/blood";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { INSTITUTION_NAV_ITEMS } from "@/lib/constants/navigation";
import { Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function AddBloodStockPage() {
  const router = useRouter();
  const { user, toast } = useApp();

  const [bloodGroup, setBloodGroup] = useState("O+");
  const [componentId, setComponentId] = useState(STANDARD_BLOOD_COMPONENTS[1].id);
  const [availableUnits, setAvailableUnits] = useState(5);
  const [collectionDate, setCollectionDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [confirmationType, setConfirmationType] = useState<"verified_realtime_update" | "reported">("verified_realtime_update");
  const [submitting, setSubmitting] = useState(false);

  if (!user) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await fetch("/api/institution/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bloodGroup,
        componentId,
        availableUnits: Number(availableUnits),
        collectionDate: collectionDate || undefined,
        expiryDate: expiryDate || undefined,
        confirmationType,
      }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      toast({ title: "Failed to add stock", description: data.error, type: "error" });
      return;
    }
    toast({ title: "Blood stock batch added", type: "success" });
    router.push("/institution/inventory");
  }

  return (
    <DashboardShell
      title="Add Blood Stock"
      subtitle="Publish new tested inventory from your verified blood bank."
      roleLabel="Institution Admin"
      user={user}
      navItems={INSTITUTION_NAV_ITEMS}
    >
      <Card>
        <CardHeader><CardTitle className="text-base">New Inventory Batch</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Blood Group *</label>
              <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Blood Component *</label>
              <Select value={componentId} onChange={(e) => setComponentId(e.target.value)}>
                {STANDARD_BLOOD_COMPONENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Available Units *</label>
              <Input type="number" min={0} max={5000} required value={availableUnits} onChange={(e) => setAvailableUnits(Number(e.target.value))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Confirmation Status</label>
              <Select value={confirmationType} onChange={(e) => setConfirmationType(e.target.value as "verified_realtime_update" | "reported")}>
                <option value="verified_realtime_update">Verified Real-Time Update (Confirmed Now)</option>
                <option value="reported">Reported Stock</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Collection Date</label>
              <Input type="date" value={collectionDate} onChange={(e) => setCollectionDate(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Expiry Date</label>
              <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={submitting} size="lg">
                {submitting ? "Saving..." : "Add to Official Inventory"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
