"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BLOOD_GROUPS } from "@/lib/constants/blood";
import { INDIA_STATES_AND_UTS, getDistrictsForState } from "@/lib/constants/india-locations";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

type RegTab = "patient" | "donor" | "institution";

function RegisterFormContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast, refreshUser } = useApp();

  const initialRole = searchParams.get("role");
  const [tab, setTab] = useState<RegTab>(
    initialRole === "donor" ? "donor" : initialRole === "institution" ? "institution" : "patient"
  );

  // Common fields
  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, setState] = useState("Delhi");
  const [district, setDistrict] = useState("New Delhi");
  const [city, setCity] = useState("New Delhi");
  const [pincode, setPincode] = useState("110029");
  const [dpdpConsent, setDpdpConsent] = useState(false);

  // Donor fields
  const [dateOfBirth, setDateOfBirth] = useState("1995-01-01");
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [approxAreaLabel, setApproxAreaLabel] = useState("");
  const [lastDonationDate, setLastDonationDate] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [emergencyAlertConsent, setEmergencyAlertConsent] = useState(true);

  // Institution fields
  const [institutionRole, setInstitutionRole] = useState<"blood_bank_admin" | "hospital_admin">("blood_bank_admin");
  const [centreName, setCentreName] = useState("");
  const [centreType, setCentreType] = useState("Charitable / Red Cross Blood Bank");
  const [licenceNumber, setLicenceNumber] = useState("");
  const [fullAddress, setFullAddress] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const districts = useMemo(() => getDistrictsForState(state), [state]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dpdpConsent) {
      toast({ title: "Consent required", description: "Please accept the DPDP Act privacy consent.", type: "error" });
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        tab === "patient"
          ? {
              accountType: "patient",
              fullName,
              mobileNumber,
              email,
              password,
              city,
              district,
              state,
              pincode,
              dpdpConsent: true,
            }
          : tab === "donor"
          ? {
              accountType: "donor",
              fullName,
              mobileNumber,
              email,
              password,
              dateOfBirth,
              bloodGroup,
              city,
              district,
              state,
              pincode,
              approxAreaLabel,
              lastDonationDate,
              isAvailable,
              emergencyAlertConsent,
              dpdpConsent: true,
            }
          : {
              accountType: "institution",
              institutionRole,
              centreName,
              centreType,
              licenceNumber,
              contactPerson: fullName,
              officialPhone: mobileNumber,
              officialEmail: email,
              password,
              fullAddress,
              city,
              district,
              state,
              pincode,
              dpdpConsent: true,
            };

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");

      await refreshUser();
      toast({
        title: "Account created successfully",
        description:
          tab === "institution"
            ? "Upload your licence documents in the dashboard for Super Admin verification."
            : "Welcome to BloodSetu!",
        type: "success",
      });
      router.push(tab === "donor" ? "/donor" : tab === "institution" ? "/institution" : "/patient");
      router.refresh();
    } catch (err) {
      toast({ title: "Registration error", description: err instanceof Error ? err.message : "Failed", type: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Register on BloodSetu</CardTitle>
          <CardDescription>
            Choose your registration type. Voluntary donors&apos; contact details stay private by default.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-6 grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {[
              { id: "patient", label: "Patient / User" },
              { id: "donor", label: "Voluntary Donor" },
              { id: "institution", label: "Blood Bank / Hospital" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as RegTab)}
                className={`rounded-lg py-2.5 text-xs font-bold transition-colors sm:text-sm ${
                  tab === item.id
                    ? "bg-[#C62828] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "institution" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Institution Role *</label>
                  <Select
                    value={institutionRole}
                    onChange={(e) => setInstitutionRole(e.target.value as "blood_bank_admin" | "hospital_admin")}
                  >
                    <option value="blood_bank_admin">Blood Bank / Storage Centre Admin</option>
                    <option value="hospital_admin">Hospital Admin</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Official Centre / Hospital Name *</label>
                  <Input required value={centreName} onChange={(e) => setCentreName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Centre / Hospital Type *</label>
                  <Select value={centreType} onChange={(e) => setCentreType(e.target.value)}>
                    <option value="Government Blood Bank">Government Blood Bank</option>
                    <option value="Charitable / Red Cross Blood Bank">Charitable / Red Cross Blood Bank</option>
                    <option value="Hospital-Attached Blood Centre">Hospital-Attached Blood Centre</option>
                    <option value="Private Licensed Blood Centre">Private Licensed Blood Centre</option>
                    <option value="Blood Storage Centre">Blood Storage Centre</option>
                    <option value="Multi-Specialty Private Hospital">Multi-Specialty Private Hospital</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Licence / Registration Number *</label>
                  <Input required value={licenceNumber} onChange={(e) => setLicenceNumber(e.target.value)} />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {tab === "institution" ? "Authorized Contact Person *" : "Full Name *"}
                </label>
                <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {tab === "institution" ? "Official Phone (10-digit) *" : "Mobile Number (10-digit) *"}
                </label>
                <Input required placeholder="98XXXXXXXX" value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {tab === "institution" ? "Official Email *" : "Email (Optional)"}
                </label>
                <Input
                  type="email"
                  required={tab === "institution"}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Password (min 8 chars) *</label>
                <Input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            </div>

            {tab === "donor" && (
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Date of Birth *</label>
                  <Input required type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Blood Group *</label>
                  <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Last Donation Date (Optional)</label>
                  <Input type="date" value={lastDonationDate} onChange={(e) => setLastDonationDate(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Approximate Area / Locality (Publicly Safe)</label>
                  <Input
                    placeholder="e.g. South Extension Zone"
                    value={approxAreaLabel}
                    onChange={(e) => setApproxAreaLabel(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                  />
                  Mark me as currently available for voluntary donation
                </label>
                <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={emergencyAlertConsent}
                    onChange={(e) => setEmergencyAlertConsent(e.target.checked)}
                  />
                  I consent to receive emergency blood request alerts when my blood group matches nearby
                </label>
              </div>
            )}

            {tab === "institution" && (
              <div>
                <label className="mb-1 block text-xs font-semibold">Full Institutional Address *</label>
                <Textarea required value={fullAddress} onChange={(e) => setFullAddress(e.target.value)} />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">State / UT *</label>
                <Select
                  value={state}
                  onChange={(e) => {
                    const next = e.target.value;
                    setState(next);
                    const firstDist = getDistrictsForState(next)[0];
                    setDistrict(firstDist?.name || "");
                    setCity(firstDist?.cities[0] || "");
                    setPincode(firstDist?.samplePincode || "");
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

            <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
              <input
                type="checkbox"
                checked={dpdpConsent}
                onChange={(e) => setDpdpConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I consent to BloodSetu processing my information in accordance with the{" "}
                <Link href="/privacy-policy" className="font-semibold text-[#C62828] underline">
                  DPDP Act Privacy Policy
                </Link>{" "}
                and understand that medical eligibility & cross-matching are performed solely by licensed blood centres.
              </span>
            </label>

            <Button type="submit" disabled={submitting} size="lg" className="w-full">
              {submitting ? "Creating Account..." : "Complete Registration"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl p-8">Loading registration form...</div>}>
      <RegisterFormContent />
    </Suspense>
  );
}
