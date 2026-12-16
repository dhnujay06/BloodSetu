"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Dna, MapPin, ShieldCheck, Search, AlertCircle } from "lucide-react";
import { BLOOD_GROUPS } from "@/lib/constants/blood";
import { INDIA_STATES_AND_UTS, getDistrictsForState } from "@/lib/constants/india-locations";
import { IndiaLocationMap } from "@/components/maps/india-location-map";
import { Badge, Card, CardContent, CardHeader, CardTitle, Select, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import type { PublicDonorSummary } from "@/types/database";

export default function FindDonorsPage() {
  const [bloodGroup, setBloodGroup] = useState("ALL");
  const [state, setState] = useState("ALL");
  const [district, setDistrict] = useState("ALL");
  const [availableOnly, setAvailableOnly] = useState(true);
  const [rareOnly, setRareOnly] = useState(false);
  const [maxDistanceKm, setMaxDistanceKm] = useState("");
  const [donors, setDonors] = useState<PublicDonorSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const districts = useMemo(
    () => (state !== "ALL" ? getDistrictsForState(state) : []),
    [state]
  );

  const loadDonors = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (bloodGroup !== "ALL") params.set("bloodGroup", bloodGroup);
    if (state !== "ALL") params.set("state", state);
    if (district !== "ALL") params.set("district", district);
    if (availableOnly) params.set("availableOnly", "true");
    if (rareOnly) params.set("rareOnly", "true");
    if (maxDistanceKm) params.set("maxDistanceKm", maxDistanceKm);

    const res = await fetch(`/api/search/donors?${params.toString()}`, { cache: "no-store" });
    const data = await res.json();
    setDonors(data.donors || []);
    setLoading(false);
  }, [bloodGroup, state, district, availableOnly, rareOnly, maxDistanceKm]);

  useEffect(() => {
    loadDonors();
  }, [loadDonors]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">
            Voluntary Donor & Rare Blood Group Finder
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Privacy-protected directory of consenting voluntary donors. Personal phone numbers and exact home addresses are strictly hidden.
          </p>
        </div>
        <Link href="/patient/emergency-request">
          <Button>
            <AlertCircle className="h-4 w-4" /> Send Emergency Alert to Donors
          </Button>
        </Link>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
        <strong>Medical & Privacy Safeguard:</strong> BloodSetu never displays donors&apos; mobile numbers publicly and never automatically certifies medical eligibility or rare phenotype compatibility. Donors must explicitly consent to an emergency request before contact is enabled, and an authorized blood centre performs final screening.
      </div>

      <Card className="p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-semibold">Blood Group</label>
            <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
              <option value="ALL">All Blood Groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">State / UT</label>
            <Select
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                setDistrict("ALL");
              }}
            >
              <option value="ALL">All States</option>
              {INDIA_STATES_AND_UTS.map((s) => (
                <option key={s.state} value={s.state}>{s.state}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">District</label>
            <Select value={district} onChange={(e) => setDistrict(e.target.value)} disabled={state === "ALL"}>
              <option value="ALL">All Districts</option>
              {districts.map((d) => (
                <option key={d.name} value={d.name}>{d.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Max Distance</label>
            <Select value={maxDistanceKm} onChange={(e) => setMaxDistanceKm(e.target.value)}>
              <option value="">Any Distance</option>
              <option value="5">Within 5 KM</option>
              <option value="10">Within 10 KM</option>
              <option value="25">Within 25 KM</option>
              <option value="50">Within 50 KM</option>
            </Select>
          </div>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="rounded border-slate-300"
              />
              Available Now Only
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={rareOnly}
                onChange={(e) => setRareOnly(e.target.checked)}
                className="rounded border-slate-300"
              />
              Rare Subtypes / Phenotypes Only
            </label>
          </div>
        </div>
        <div className="mt-4">
          <Button onClick={loadDonors}>
            <Search className="h-4 w-4" /> Filter Voluntary Donors
          </Button>
        </div>
      </Card>

      <IndiaLocationMap
        title="Approximate Donor Zones (Privacy-Masked)"
        markers={donors.map((d) => ({
          id: d.donor_id,
          label: `${d.display_initials} (${d.blood_group})`,
          sublabel: d.approx_area_label || d.city,
          kind: "donor_approx",
          lat: d.approx_lat,
          lng: d.approx_lng,
          distanceKm: d.distance_km,
        }))}
      />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : donors.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="font-semibold">No matching consenting donors found.</p>
          <p className="mt-1 text-sm text-slate-500">Try clearing the rare subtype or distance filter.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {donors.map((donor) => (
            <Card key={donor.donor_id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-base font-black text-[#C62828] dark:bg-red-950">
                      {donor.blood_group}
                    </span>
                    <div>
                      <CardTitle className="text-base">Donor {donor.display_initials}</CardTitle>
                      <p className="text-xs text-slate-500">
                        {donor.blood_group_verified ? "Verified Blood Group" : "Self-Reported Blood Group"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={donor.is_available ? "success" : "neutral"}>
                      {donor.is_available ? "Available" : "Unavailable"}
                    </Badge>
                    {donor.is_demo_data && <Badge variant="warning">Demo Donor</Badge>}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <p className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C62828]" />
                  <span>
                    {donor.approx_area_label || donor.city}, {donor.district}, {donor.state}
                    {donor.distance_km != null && ` (~${donor.distance_km} KM)`}
                  </span>
                </p>

                {(donor.rh_subtype || donor.extended_phenotype) && (
                  <div className="rounded-lg border border-purple-200 bg-purple-50 p-2.5 text-xs text-purple-900 dark:border-purple-900/50 dark:bg-purple-950/30 dark:text-purple-200">
                    <p className="flex items-center gap-1 font-semibold">
                      <Dna className="h-3.5 w-3.5" /> Verified Rare Subtype / Phenotype
                    </p>
                    {donor.rh_subtype && <p className="mt-0.5">Rh Subtype: {donor.rh_subtype}</p>}
                    {donor.extended_phenotype && <p>Phenotype: {donor.extended_phenotype}</p>}
                  </div>
                )}

                <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  {donor.medical_screening_note}
                </p>

                <div className="pt-2">
                  <Link href={`/patient/emergency-request?bloodGroup=${encodeURIComponent(donor.blood_group)}&state=${encodeURIComponent(donor.state)}&district=${encodeURIComponent(donor.district)}`}>
                    <Button size="sm" variant="outline" className="w-full" disabled={!donor.emergency_alert_consent}>
                      {donor.emergency_alert_consent
                        ? "Send Consent-Based Emergency Request"
                        : "Not Opted Into Emergency Alerts"}
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
