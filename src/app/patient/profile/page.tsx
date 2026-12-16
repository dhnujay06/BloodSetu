"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { PATIENT_NAV_ITEMS } from "@/lib/constants/navigation";
import { Card, CardContent, CardHeader, CardTitle, Input, Select, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function PatientProfilePage() {
  const router = useRouter();
  const { user, toast, refreshUser } = useApp();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [saving, setSaving] = useState(false);

  // Complaint / Abuse report form
  const [category, setCategory] = useState("inaccurate_stock");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  if (!user) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/auth/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, email, city: city || undefined, state: state || undefined }),
    });
    setSaving(false);
    if (res.ok) {
      await refreshUser();
      toast({ title: "Profile updated", type: "success" });
    } else {
      toast({ title: "Update failed", type: "error" });
    }
  }

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "platform",
        category,
        subject,
        description,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      toast({ title: "Report submitted to Super Admin", type: "success" });
      setSubject("");
      setDescription("");
    } else {
      toast({ title: "Failed", description: data.error, type: "error" });
    }
  }

  async function handleDeactivate() {
    const res = await fetch("/api/auth/account", { method: "DELETE" });
    if (res.ok) {
      await refreshUser();
      toast({ title: "Account deactivated", type: "info" });
      router.push("/");
    }
  }

  return (
    <DashboardShell
      title="My Profile & Privacy Controls"
      subtitle="Update your contact details, submit grievances, or deactivate your account."
      roleLabel="Patient / User"
      user={user}
      navItems={PATIENT_NAV_ITEMS}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Personal Details</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Full Name</label>
                <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Email</label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">City</label>
                  <Input value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">State</label>
                  <Input value={state} onChange={(e) => setState(e.target.value)} />
                </div>
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Report Abuse / Inaccurate Stock / Grievance</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Category</label>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="inaccurate_stock">Inaccurate Stock Listing</option>
                  <option value="unauthorized_charges">Unauthorized Processing Charges</option>
                  <option value="suspected_commercial_activity">Suspected Commercial Blood Trading</option>
                  <option value="harassment_or_spam">Harassment / Spam</option>
                  <option value="privacy_violation">Privacy Violation</option>
                </Select>
              </div>
              <Input required placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
              <Textarea required placeholder="Describe the issue clearly..." value={description} onChange={(e) => setDescription(e.target.value)} />
              <Button type="submit" variant="outline">Submit Report</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card className="border-red-200">
        <CardHeader><CardTitle className="text-red-700">Deactivate / Delete Account (DPDP Right to Erasure)</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 text-sm">
          <p className="text-slate-600">Deactivating revokes all emergency alerts and disables login immediately.</p>
          <Button variant="destructive" onClick={handleDeactivate}>Deactivate My Account</Button>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
