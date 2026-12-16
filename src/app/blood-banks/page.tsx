import React from "react";
import Link from "next/link";
import { Building2, CheckCircle2, MapPin, Navigation, Phone, ShieldCheck } from "lucide-react";
import { listPublicProcessingCharges, listVerifiedBloodBanks } from "@/lib/db";
import { fetchAuthorizedExternalRegistryPreview } from "@/lib/integrations/eraktkosh";
import { getGoogleMapsDirectionsUrl } from "@/lib/integrations/maps";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function BloodBanksPage() {
  const banks = (await listVerifiedBloodBanks()) as Array<{
    id: string;
    centre_name: string;
    centre_type: string;
    licence_number: string;
    official_phone: string;
    official_email: string;
    full_address: string;
    city: string;
    district: string;
    state: string;
    pincode: string;
    latitude: number | null;
    longitude: number | null;
    operating_hours: string;
    is_demo_data: number;
  }>;

  const charges = (await listPublicProcessingCharges()) as Array<{
    id: string;
    centre_name: string;
    city: string;
    state: string;
    official_phone: string;
    component_name: string;
    applicable_charge_inr: number;
    regulatory_note: string;
    last_verified_date: string;
    is_demo_data: number;
  }>;

  const externalRegistry = await fetchAuthorizedExternalRegistryPreview({});

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">
            Verified Blood Banks & Processing Charges
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Only institutions verified by BloodSetu administration against licensing documentation appear here.
          </p>
        </div>
        <Link href="/register?role=institution">
          <Button variant="outline">
            <Building2 className="h-4 w-4" /> Register Your Blood Bank / Hospital
          </Button>
        </Link>
      </div>

      {/* Authorized Govt Registry Integration Status */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            Government / e-RaktKosh Registry Integration Status
          </span>
          <Badge variant={externalRegistry.enabled ? "success" : "neutral"}>
            {externalRegistry.enabled ? "Authorized API Connected" : "Requires Official API Credentials"}
          </Badge>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">{externalRegistry.message}</p>
      </div>

      {/* Verified Centres Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {banks.map((bank) => (
          <Card key={bank.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="success">
                  <CheckCircle2 className="h-3 w-3" /> Verified Licensed Centre
                </Badge>
                {Boolean(bank.is_demo_data) && <Badge variant="warning">Demo Sample Centre</Badge>}
              </div>
              <CardTitle className="mt-2">{bank.centre_name}</CardTitle>
              <p className="text-xs text-slate-500">
                {bank.centre_type} • Licence: {bank.licence_number}
              </p>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <p className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C62828]" />
                {bank.full_address}, {bank.city}, {bank.district}, {bank.state} - {bank.pincode}
              </p>
              <p className="text-xs text-slate-500">
                Phone: {bank.official_phone} • Email: {bank.official_email} • Hours: {bank.operating_hours}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Link href={`/find-blood?state=${encodeURIComponent(bank.state)}&district=${encodeURIComponent(bank.district)}`}>
                  <Button size="sm">View Inventory</Button>
                </Link>
                <a href={`tel:${bank.official_phone}`}>
                  <Button size="sm" variant="outline">
                    <Phone className="h-3.5 w-3.5" /> Call
                  </Button>
                </a>
                <a
                  href={getGoogleMapsDirectionsUrl({
                    lat: bank.latitude,
                    lng: bank.longitude,
                    address: `${bank.centre_name}, ${bank.city}`,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button size="sm" variant="outline">
                    <Navigation className="h-3.5 w-3.5" /> Directions
                  </Button>
                </a>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Regulated Processing Charges */}
      <Card>
        <CardHeader>
          <CardTitle>Applicable Blood Testing & Processing Service Charges</CardTitle>
          <p className="text-xs text-slate-500">
            BloodSetu is strictly non-commercial. Blood itself is never sold; centres only report government-regulated testing and processing fees per NBTC / State Blood Transfusion Council norms.
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pr-4">Centre Name</th>
                  <th className="py-2.5 pr-4">Component</th>
                  <th className="py-2.5 pr-4">Applicable Charge</th>
                  <th className="py-2.5 pr-4">Last Verified</th>
                  <th className="py-2.5">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {charges.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pr-4 font-medium">
                      {c.centre_name}
                      {Boolean(c.is_demo_data) && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          Demo
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4">{c.component_name}</td>
                    <td className="py-3 pr-4 font-bold text-[#172033] dark:text-white">₹{c.applicable_charge_inr}</td>
                    <td className="py-3 pr-4 text-xs text-slate-500">{c.last_verified_date}</td>
                    <td className="py-3 text-xs">{c.official_phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
