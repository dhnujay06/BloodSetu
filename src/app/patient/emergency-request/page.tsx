"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { BLOOD_GROUPS, STANDARD_BLOOD_COMPONENTS } from "@/lib/constants/blood";
import { INDIA_STATES_AND_UTS, getDistrictsForState } from "@/lib/constants/india-locations";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { PATIENT_NAV_ITEMS } from "@/lib/constants/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

function EmergencyRequestFormContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, toast } = useApp();

  const [patientName, setPatientName] = useState("");
  const [bloodGroup, setBloodGroup] = useState(searchParams.get("bloodGroup") || "O+");
  const [componentId, setComponentId] = useState(STANDARD_BLOOD_COMPONENTS[1].id);
  const [unitsRequired, setUnitsRequired] = useState(1);
  const [urgencyLevel, setUrgencyLevel] = useState<"critical" | "urgent" | "planned">("urgent");
  const [hospitalName, setHospitalName] = useState("");
  const [state, setState] = useState(searchParams.get("state") || "Delhi");
  const [district, setDistrict] = useState(searchParams.get("district") || "New Delhi");
  const [city, setCity] = useState("New Delhi");
  const [pincode, setPincode] = useState("110029");
  const [searchRadiusKm, setSearchRadiusKm] = useState<5 | 10 | 25 | 50>(5);
  const [medicalNotes, setMedicalNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const districts = useMemo(() => getDistrictsForState(state), [state]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <Card className="p-8">
          <AlertCircle className="mx-auto h-10 w-10 text-[#C62828]" />
          <h1 className="mt-3 text-xl font-bold">Account Required for Emergency Requests</h1>
          <p className="mt-2 text-sm text-slate-600">
            Basic blood search is available without login. Creating and tracking emergency blood requests requires a verified account to prevent spam and protect donor privacy.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button onClick={() => router.push("/login")}>Login</Button>
            <Button variant="outline" onClick={() => router.push("/register")}>Create Free Account</Button>
          </div>
        </Card>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/emergency-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName,
          bloodGroup,
          componentId,
          unitsRequired: Number(unitsRequired),
          urgencyLevel,
          hospitalName,
          city,
          district,
          state,
          pincode,
          searchRadiusKm,
          medicalNotes,
          preferredBloodBankId: searchParams.get("bankId") || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit request");
      toast({
        title: `Request ${data.requestCode} Created`,
        description: `Notified ${data.donorsNotified} donor(s) and ${data.banksNotified} blood centre(s).`,
        type: "success",
      });
      router.push(`/patient/requests/${data.requestId}`);
    } catch (err) {
      toast({ title: "Submission error", description: err instanceof Error ? err.message : "Error", type: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell
      title="Create Emergency Blood Request"
      subtitle="Alerts matching opted-in donors and nearby verified blood centres with configurable radius escalation."
      roleLabel="Patient / User"
      user={user}
      navItems={PATIENT_NAV_ITEMS}
    >
      <Card>
        <CardHeader>
          <CardTitle>Emergency Request Form</CardTitle>
          <CardDescription>
            Final compatibility & cross-matching must always be performed by the hospital / licensed blood centre.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Patient Name *</label>
                <Input required value={patientName} onChange={(e) => setPatientName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Hospital Name *</label>
                <Input required placeholder="e.g. AIIMS Trauma Centre" value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Required Blood Group *</label>
                <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Blood Component *</label>
                <Select value={componentId} onChange={(e) => setComponentId(e.target.value)}>
                  {STANDARD_BLOOD_COMPONENTS.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Required Units (1-20) *</label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={unitsRequired}
                  onChange={(e) => setUnitsRequired(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Urgency Level *</label>
                <Select value={urgencyLevel} onChange={(e) => setUrgencyLevel(e.target.value as "critical" | "urgent" | "planned")}>
                  <option value="critical">Critical (Immediate / ICU / Trauma)</option>
                  <option value="urgent">Urgent (Within Few Hours)</option>
                  <option value="planned">Planned Surgery / Scheduled</option>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">State / UT *</label>
                <Select
                  value={state}
                  onChange={(e) => {
                    const next = e.target.value;
                    setState(next);
                    const first = getDistrictsForState(next)[0];
                    setDistrict(first?.name || "");
                    setCity(first?.cities[0] || "");
                    setPincode(first?.samplePincode || "");
                  }}
                >
                  {INDIA_STATES_AND_UTS.map((s) => (
                    <option key={s.state} value={s.state}>{s.state}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">District *</label>
                <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
                  {districts.map((d) => (
                    <option key={d.name} value={d.name}>{d.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">City *</label>
                <Input required value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">PIN Code *</label>
                <Input required maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Initial Donor Search Radius</label>
              <Select
                value={String(searchRadiusKm)}
                onChange={(e) => setSearchRadiusKm(Number(e.target.value) as 5 | 10 | 25 | 50)}
              >
                <option value="5">5 KM (Stage 1 — Closest Donors First)</option>
                <option value="10">10 KM (Stage 2)</option>
                <option value="25">25 KM (Stage 3)</option>
                <option value="50">50 KM (Stage 4 — Wide City/District Alert)</option>
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Clinical / Requisition Notes (Optional)</label>
              <Textarea
                placeholder="Ward/requisition reference (do not share sensitive personal IDs)"
                value={medicalNotes}
                onChange={(e) => setMedicalNotes(e.target.value)}
              />
            </div>

            <Button type="submit" size="lg" disabled={submitting} className="w-full">
              <AlertCircle className="h-4 w-4" />
              {submitting ? "Dispatching Alerts..." : "Submit Emergency Blood Request"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}

export default function CreateEmergencyRequestPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading form...</div>}>
      <EmergencyRequestFormContent />
    </Suspense>
  );
}
