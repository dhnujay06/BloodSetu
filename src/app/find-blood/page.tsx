"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  ShieldAlert,
} from "lucide-react";
import { BloodSearchWidget } from "@/components/blood/blood-search-widget";
import { IndiaLocationMap } from "@/components/maps/india-location-map";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { getGoogleMapsDirectionsUrl } from "@/lib/integrations/maps";
import { formatIndianDateTime } from "@/lib/utils";
import { useApp } from "@/components/providers/app-provider";
import type { BloodSearchResultRow } from "@/lib/db/search-repo";

function FindBloodContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, toast } = useApp();

  const [results, setResults] = useState<BloodSearchResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchResults = useCallback(async (params: URLSearchParams) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/search/blood?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Search failed");
      setResults(data.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load blood availability");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchResults(new URLSearchParams(searchParams.toString()));
  }, [searchParams, fetchResults]);

  async function handleContactBank(bankId: string) {
    if (!user) {
      toast({
        title: "Login required to chat",
        description: "You can call the blood bank directly or login to message them on BloodSetu.",
        type: "info",
      });
      router.push("/login");
      return;
    }
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start_bank", bloodBankId: bankId }),
    });
    const data = await res.json();
    if (data.ok) {
      router.push(`/patient?tab=chat&conversationId=${data.conversationId}`);
    } else {
      toast({ title: "Unable to open chat", description: data.error, type: "error" });
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">Find Available Blood</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Search verified blood centres across India. Reported stock and recently confirmed updates are clearly separated, and outdated listings are flagged automatically.
        </p>
      </div>

      <BloodSearchWidget
        compact
        initialValues={{
          bloodGroup: searchParams.get("bloodGroup") || "ALL",
          componentCode: searchParams.get("componentCode") || "ALL",
          state: searchParams.get("state") || "ALL",
          district: searchParams.get("district") || "ALL",
          cityOrPincode: searchParams.get("cityOrPincode") || "",
          unitsRequired: searchParams.get("unitsRequired") || "1",
          maxDistanceKm: searchParams.get("maxDistanceKm") || "",
        }}
        onSearchSubmit={(params) => {
          router.replace(`/find-blood?${params.toString()}`);
          fetchResults(params);
        }}
      />

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        <strong className="font-semibold">Clinical Accuracy Notice:</strong> BloodSetu never claims stock is live unless the licensed centre submitted a recent verified real-time update. Always call the blood bank to confirm cross-matching availability before travelling.
      </div>

      <IndiaLocationMap
        title="Matching Verified Blood Centres"
        markers={results.map((r) => ({
          id: r.inventoryId,
          label: r.centreName,
          sublabel: `${r.bloodGroup} ${r.componentName} (${r.availableUnits} units)`,
          kind: "blood_bank",
          lat: r.latitude,
          lng: r.longitude,
          distanceKm: r.distanceKm,
          address: r.fullAddress,
        }))}
      />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : error ? (
        <Card className="border-red-200 p-6 text-center text-red-700">{error}</Card>
      ) : results.length === 0 ? (
        <Card className="p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-lg font-bold">No matching blood stock found</h3>
          <p className="mt-1 text-sm text-slate-500">
            Try widening your district/component filters, or submit an Emergency Blood Request to alert nearby consenting voluntary donors.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link href="/find-donors">
              <Button variant="outline">Search Voluntary Donors</Button>
            </Link>
            <Link href="/patient/emergency-request">
              <Button>Raise Emergency Request</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {results.map((row) => (
            <Card key={row.inventoryId} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" /> Verified Centre
                    </Badge>
                    {row.confirmationType === "verified_realtime_update" && !row.isOutdated ? (
                      <Badge variant="info">Recently Confirmed Update</Badge>
                    ) : (
                      <Badge variant="neutral">Reported Stock</Badge>
                    )}
                    {row.isOutdated && (
                      <Badge variant="warning">
                        <AlertTriangle className="h-3 w-3" /> Outdated (&gt;24h)
                      </Badge>
                    )}
                    {row.isDemoData && <Badge variant="warning">Demo Data</Badge>}
                  </div>
                  <span className="rounded-lg bg-red-50 px-2.5 py-1 text-lg font-black text-[#C62828] dark:bg-red-950">
                    {row.bloodGroup}
                  </span>
                </div>
                <CardTitle className="mt-2">{row.centreName}</CardTitle>
                <p className="text-xs text-slate-500">{row.centreType}</p>
              </CardHeader>

              <CardContent className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                  <div>
                    <p className="text-xs text-slate-500">Component</p>
                    <p className="font-semibold">{row.componentName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Reported Available Units</p>
                    <p className="font-bold text-[#172033] dark:text-white">
                      {row.availableUnits} unit(s) ({row.availabilityStatus})
                    </p>
                  </div>
                </div>

                <p className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C62828]" />
                  <span>
                    {row.fullAddress}, {row.city}, {row.district}, {row.state} - {row.pincode}
                    {row.distanceKm != null && (
                      <strong className="ml-1.5 text-xs text-slate-800 dark:text-slate-200">
                        ({row.distanceKm} KM away)
                      </strong>
                    )}
                  </span>
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Last updated: {formatIndianDateTime(row.lastConfirmedAt)}
                  </span>
                  {row.applicableChargeInr != null && (
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Processing Charge: ₹{row.applicableChargeInr} (Regulated)
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <a href={`tel:${row.officialPhone}`}>
                    <Button size="sm" variant="outline">
                      <Phone className="h-3.5 w-3.5" /> Call Centre
                    </Button>
                  </a>
                  <a
                    href={getGoogleMapsDirectionsUrl({
                      lat: row.latitude,
                      lng: row.longitude,
                      address: `${row.centreName}, ${row.city}, ${row.state}`,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button size="sm" variant="outline">
                      <Navigation className="h-3.5 w-3.5" /> Directions
                    </Button>
                  </a>
                  <Button size="sm" variant="secondary" onClick={() => handleContactBank(row.bloodBankId)}>
                    <MessageSquare className="h-3.5 w-3.5" /> Message
                  </Button>
                  <Link
                    href={`/patient/emergency-request?bloodGroup=${encodeURIComponent(row.bloodGroup)}&bankId=${encodeURIComponent(row.bloodBankId)}&state=${encodeURIComponent(row.state)}&district=${encodeURIComponent(row.district)}`}
                  >
                    <Button size="sm">Request Availability</Button>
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

export default function FindBloodPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl p-8"><Skeleton className="h-64 w-full" /></div>}>
      <FindBloodContent />
    </Suspense>
  );
}
