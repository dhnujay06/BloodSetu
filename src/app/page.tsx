import React from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  HeartHandshake,
  MapPin,
  Radio,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { listPublicBloodDonationCamps, listVerifiedBloodBanks } from "@/lib/db";
import { BLOOD_GROUP_INFO, BLOOD_GROUPS } from "@/lib/constants/blood";
import { BloodSearchWidget } from "@/components/blood/blood-search-widget";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let verifiedBanks: Array<{
    id: string;
    centre_name: string;
    centre_type: string;
    city: string;
    district: string;
    state: string;
    operating_hours: string;
    is_demo_data: number;
  }> = [];

  let upcomingCamps: Array<{
    id: string;
    title: string;
    organizer_name: string;
    venue: string;
    city: string;
    state: string;
    camp_date: string;
    start_time: string;
    end_time: string;
    is_demo_data: number;
  }> = [];

  let dbConfigError: string | null = null;
  try {
    verifiedBanks = (await listVerifiedBloodBanks()) as typeof verifiedBanks;
    upcomingCamps = (await listPublicBloodDonationCamps()) as typeof upcomingCamps;
  } catch (err) {
    dbConfigError = err instanceof Error ? err.message : "Database configuration required";
  }

  const faqs = [
    {
      q: "Is BloodSetu free for patients and voluntary donors?",
      a: "Yes. BloodSetu is not a blood marketplace and charges zero commissions. Licensed blood centres may display government-regulated testing/processing service charges.",
    },
    {
      q: "Does BloodSetu guarantee real-time blood stock or medical compatibility?",
      a: "No. BloodSetu clearly distinguishes recently confirmed updates from older reported stock, flags outdated entries, and requires licensed blood centres to perform cross-matching and donor medical screening.",
    },
    {
      q: "How is donor privacy protected under DPDP Act guidelines?",
      a: "Donors' phone numbers and exact home addresses are never shown publicly. Emergency alerts only contact donors who have explicitly opted in, and communication opens only after donor acceptance.",
    },
    {
      q: "How does the emergency radius escalation work?",
      a: "Alerts start at 5 KM and can expand to 10 KM, 25 KM, and 50 KM while notifying participating verified blood centres.",
    },
  ];

  return (
    <div>
      {dbConfigError && (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-center text-xs font-medium text-amber-900">
          Database setup pending: Configure <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and <code>SUPABASE_SERVICE_ROLE_KEY</code> in Vercel Environment Variables.
        </div>
      )}
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-white via-red-50/40 to-slate-50 py-14 lg:py-20 dark:border-slate-800 dark:from-slate-950 dark:via-red-950/10 dark:to-slate-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <Badge variant="default" className="mb-4 px-3 py-1 text-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              India Blood Availability & Emergency Donor Connection Platform
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight text-[#172033] sm:text-5xl lg:text-6xl dark:text-white">
              Find Blood. Connect with Donors.{" "}
              <span className="text-[#C62828]">Save Lives.</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg dark:text-slate-300">
              One platform connecting patients, verified blood banks and voluntary donors across India.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-5xl">
            <BloodSearchWidget />
            <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
              Basic blood availability search is open without login. Creating and tracking emergency requests requires a free verified account.
            </p>
          </div>
        </div>
      </section>

      {/* HOW BLOODSETU WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-extrabold text-[#172033] sm:text-3xl dark:text-white">
              How BloodSetu Works
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Transparent coordination between patients, licensed blood centres, and consenting voluntary donors.
            </p>
          </div>
          <Link href="/how-it-works" className="text-sm font-semibold text-[#C62828] hover:underline">
            View full workflow →
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-4">
          {[
            {
              icon: Search,
              step: "1. Search Verified Centres",
              desc: "Filter blood groups and components across Indian States, Districts, and PIN codes with clear timestamp & confirmation labels.",
            },
            {
              icon: AlertCircle,
              step: "2. Raise Emergency Request",
              desc: "Submit patient hospital details and required units. Start alerts within 5 KM and escalate up to 50 KM if needed.",
            },
            {
              icon: Radio,
              step: "3. Consent-Based Matching",
              desc: "Only available, opted-in voluntary donors receive alerts and can Accept or Reject without exposing private contact details.",
            },
            {
              icon: HeartHandshake,
              step: "4. Licensed Centre Fulfilment",
              desc: "Authorized blood centre professionals perform donor screening, cross-matching, and safe blood issuance.",
            },
          ].map((item) => (
            <Card key={item.step} className="transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-[#C62828] dark:bg-red-950">
                  <item.icon className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">{item.step}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-600 dark:text-slate-400">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* SEARCH BLOOD BANKS & BECOME A DONOR SPLIT */}
      <section className="border-y border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-7 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-2 text-[#C62828]">
              <Building2 className="h-5 w-5" />
              <span className="text-xs font-bold uppercase tracking-wider">Search Blood Banks</span>
            </div>
            <h3 className="mt-2 text-2xl font-bold text-[#172033] dark:text-white">
              Verified Blood Centres & Regulated Charges
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Browse licensed Government, Red Cross, Charitable, and Hospital blood centres. Inspect last confirmed stock timestamps, directions, and applicable NBTC-aligned processing charges.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/blood-banks">
                <Button>Explore Blood Banks</Button>
              </Link>
              <Link href="/register?role=institution">
                <Button variant="outline">Register Blood Centre</Button>
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-red-200 bg-gradient-to-br from-[#C62828] to-[#8E1414] p-7 text-white shadow-md">
            <div className="flex items-center gap-2 text-red-100">
              <Users className="h-5 w-5" />
              <span className="text-xs font-bold uppercase tracking-wider">Emergency Donor Network</span>
            </div>
            <h3 className="mt-2 text-2xl font-bold">Become a Voluntary Blood Donor</h3>
            <p className="mt-2 text-sm text-red-100">
              Your mobile number and home address stay private. Toggle availability anytime, pause notifications when travelling, and respond only when you consent.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/register?role=donor">
                <Button className="bg-white text-[#C62828] hover:bg-red-50">Register as Donor</Button>
              </Link>
              <Link href="/find-donors">
                <Button variant="outline" className="border-white/50 bg-transparent text-white hover:bg-white/10">
                  Search Donor Network
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* VERIFIED BLOOD CENTRES (REAL DB RECORDS — LABELLED DEMO WHEN APPLICABLE) */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-[#172033] dark:text-white">
              Participating Verified Blood Centres
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Loaded directly from the database. Sample records are explicitly marked as Demo Data.
            </p>
          </div>
          <Link href="/find-blood" className="text-sm font-semibold text-[#C62828] hover:underline">
            Search Inventory →
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {verifiedBanks.map((bank) => (
            <Card key={bank.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" /> Verified Centre
                  </Badge>
                  {Boolean(bank.is_demo_data) && <Badge variant="warning">Demo Sample Data</Badge>}
                </div>
                <CardTitle className="mt-2 text-base">{bank.centre_name}</CardTitle>
                <p className="text-xs font-medium text-slate-500">{bank.centre_type}</p>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 shrink-0 text-[#C62828]" />
                  {bank.city}, {bank.district}, {bank.state}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Activity className="h-3.5 w-3.5 shrink-0" /> Hours: {bank.operating_hours}
                </p>
                <div className="pt-2">
                  <Link href={`/find-blood?state=${encodeURIComponent(bank.state)}&district=${encodeURIComponent(bank.district)}`}>
                    <Button variant="outline" size="sm" className="w-full">
                      Check Reported Stock
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* BLOOD GROUP INFORMATION */}
      <section className="border-y border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-[#172033] dark:text-white">
                Blood Group Reference Guide
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                ABO/Rh guidance only — final compatibility and cross-matching must always be confirmed by a licensed blood bank.
              </p>
            </div>
            <Link href="/blood-donation-info" className="text-sm font-semibold text-[#C62828] hover:underline">
              Donation Eligibility & Guidelines →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BLOOD_GROUPS.map((bg) => (
              <div
                key={bg}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-black text-[#C62828]">{bg}</span>
                  <Link
                    href={`/find-blood?bloodGroup=${encodeURIComponent(bg)}`}
                    className="text-xs font-semibold text-slate-600 hover:text-[#C62828] dark:text-slate-300"
                  >
                    Search →
                  </Link>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  {BLOOD_GROUP_INFO[bg].populationNote}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  <strong>RBC Note:</strong> {BLOOD_GROUP_INFO[bg].canDonateRbcToNote}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BLOOD DONATION CAMPS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-extrabold text-[#172033] dark:text-white">
          Upcoming Blood Donation Camps
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Community voluntary donation drives organized by participating blood centres.
        </p>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {upcomingCamps.map((camp) => (
            <Card key={camp.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="info">
                    <Calendar className="h-3 w-3" /> {camp.camp_date} ({camp.start_time} – {camp.end_time})
                  </Badge>
                  {Boolean(camp.is_demo_data) && <Badge variant="warning">Demo Camp</Badge>}
                </div>
                <CardTitle className="mt-2 text-base">{camp.title}</CardTitle>
                <p className="text-xs text-slate-500">{camp.organizer_name}</p>
              </CardHeader>
              <CardContent className="text-sm text-slate-600 dark:text-slate-300">
                <p>{camp.venue}, {camp.city}, {camp.state}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* FREQUENTLY ASKED QUESTIONS */}
      <section className="border-t border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-extrabold text-[#172033] dark:text-white">
              Frequently Asked Questions
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Key safety, privacy, and operational answers for patients, donors, and hospitals.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {faqs.map((f) => (
              <div key={f.q} className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">
                <h3 className="text-sm font-bold text-[#172033] dark:text-white">{f.q}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{f.a}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 text-center">
            <Link href="/faqs">
              <Button variant="outline">View All FAQs</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
