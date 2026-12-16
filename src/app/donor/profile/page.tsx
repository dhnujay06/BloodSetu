"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DONOR_NAV_ITEMS } from "@/lib/constants/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function DonorProfilePage() {
  const router = useRouter();
  const { user, toast, refreshUser } = useApp();

  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [approxAreaLabel, setApproxAreaLabel] = useState("");
  const [rhSubtype, setRhSubtype] = useState("");
  const [extendedPhenotype, setExtendedPhenotype] = useState("");

  useEffect(() => {
    fetch("/api/donor/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.donor) {
          setCity(String(data.donor.city || ""));
          setDistrict(String(data.donor.district || ""));
          setState(String(data.donor.state || ""));
          setPincode(String(data.donor.pincode || ""));
          setApproxAreaLabel(String(data.donor.approx_area_label || ""));
          setRhSubtype(String(data.donor.rh_subtype || ""));
          setExtendedPhenotype(String(data.donor.extended_phenotype || ""));
        }
      });
  }, []);

  if (!user) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/donor/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city,
        district,
        state,
        pincode,
        approxAreaLabel,
        rhSubtype: rhSubtype || null,
        extendedPhenotype: extendedPhenotype || null,
      }),
    });
    if (res.ok) {
      toast({ title: "Donor profile updated", type: "success" });
    } else {
      toast({ title: "Update failed", type: "error" });
    }
  }

  async function handleDeactivate() {
    const res = await fetch("/api/auth/account", { method: "DELETE" });
    if (res.ok) {
      await refreshUser();
      toast({ title: "Donor account deactivated", type: "info" });
      router.push("/");
    }
  }

  return (
    <DashboardShell
      title="Donor Profile & Rare Phenotype Details"
      subtitle="Update your approximate zone or optional verified rare blood group information."
      roleLabel="Blood Donor"
      user={user}
      navItems={DONOR_NAV_ITEMS}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Location & Optional Rare Blood Subtype Fields</CardTitle>
          <CardDescription>
            Blood group updates require verification by an authorized blood centre. Rare subtypes are never inferred from ABO/Rh alone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">State</label>
                <Input value={state} onChange={(e) => setState(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">District</label>
                <Input value={district} onChange={(e) => setDistrict(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">City</label>
                <Input value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">PIN Code</label>
                <Input maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Approximate Area Label (Shown publicly instead of address)</label>
              <Input value={approxAreaLabel} onChange={(e) => setApproxAreaLabel(e.target.value)} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Verified Rh Subtype (Optional)</label>
                <Input placeholder="e.g. RhD- (ccddee)" value={rhSubtype} onChange={(e) => setRhSubtype(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Extended Blood Phenotype (Optional)</label>
                <Input placeholder="e.g. K-, Fy(a-b+)" value={extendedPhenotype} onChange={(e) => setExtendedPhenotype(e.target.value)} />
              </div>
            </div>

            <Button type="submit">Save Donor Profile</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-red-200">
        <CardHeader><CardTitle className="text-red-700">Deactivate / Delete Account</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 text-sm">
          <p className="text-slate-600">Immediately stops all emergency notifications and removes you from public donor search.</p>
          <Button variant="destructive" onClick={handleDeactivate}>Deactivate Donor Account</Button>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
