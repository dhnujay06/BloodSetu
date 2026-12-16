import React from "react";
import Link from "next/link";
import { AlertCircle, BellRing, CheckCircle2, Search, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export default function HowItWorksPage() {
  const steps = [
    {
      icon: Search,
      title: "Step 1: Instant Public Blood & Centre Search",
      body: "Anyone can search BloodSetu without signing in by Blood Group, Component, State, District, City/PIN, and Distance. Only verified centres appear, with clear labels distinguishing recently confirmed updates from older reported stock.",
    },
    {
      icon: AlertCircle,
      title: "Step 2: Emergency Request & Radius Escalation",
      body: "Authenticated patients/attendants submit hospital details and required units. BloodSetu notifies verified blood centres in the region and matches opted-in, available donors starting at 5 KM, escalating to 10 KM, 25 KM, and 50 KM.",
    },
    {
      icon: BellRing,
      title: "Step 3: Consent-Based Donor Accept / Reject",
      body: "Matched donors view hospital name, approximate zone, blood group, component, and urgency—without exposing patient or donor private phone numbers. Only after a donor accepts with consent does secure chat open.",
    },
    {
      icon: CheckCircle2,
      title: "Step 4: Tracking & Licensed Blood Centre Fulfilment",
      body: "Patients track every milestone on a timestamped timeline (Created → Sent → Blood Bank Notified → Donors Notified → Donor Responded → Availability Confirmed → Collection Coordinated → Completed). Donor acceptance never prematurely marks a case fulfilled.",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">How BloodSetu Works</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          End-to-end emergency coordination designed around patient urgency, donor privacy, and clinical safety.
        </p>
      </div>

      <div className="space-y-4">
        {steps.map((s) => (
          <Card key={s.title}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <s.icon className="h-5 w-5 text-[#C62828]" />
                {s.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-600 dark:text-slate-300">{s.body}</CardContent>
          </Card>
        ))}
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
        <ShieldCheck className="h-5 w-5 shrink-0" />
        All blood collection, infectious disease screening, cross-matching, and transfusion are strictly carried out by licensed blood centres.
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/find-blood"><Button>Find Blood Now</Button></Link>
        <Link href="/patient/emergency-request"><Button variant="outline">Create Emergency Request</Button></Link>
      </div>
    </div>
  );
}
