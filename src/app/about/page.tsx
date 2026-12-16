import React from "react";
import Link from "next/link";
import { ShieldCheck, HeartHandshake, Building2, Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">About BloodSetu</h1>
        <p className="mt-2 text-base text-slate-600 dark:text-slate-300">
          <strong>BloodSetu — Every Drop Connects a Life.</strong> Built for India&apos;s healthcare ecosystem to bridge patients in urgent need with verified blood banks, hospitals, blood storage centres, and consenting voluntary donors.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <HeartHandshake className="h-5 w-5 text-[#C62828]" /> Strictly Non-Commercial
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-300">
            BloodSetu is NOT a blood marketplace. We prohibit blood sales, auctions, donor payments, and commissions. Only licensed blood centres may publish regulated testing and processing service charges.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5 text-[#C62828]" /> Verified Institutions Only
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-300">
            Every blood bank and hospital undergoes license and document review before publishing official blood stock. Reported vs. verified real-time stock timestamps are transparently displayed.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Lock className="h-5 w-5 text-[#C62828]" /> Privacy & DPDP Act Alignment
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-300">
            Voluntary donors&apos; mobile numbers and exact home addresses are never exposed publicly. Emergency notifications respect explicit consent and availability toggles.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldCheck className="h-5 w-5 text-[#C62828]" /> Medical Authority First
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-300">
            BloodSetu never auto-certifies donor eligibility or cross-match safety. All medical screening, collection, testing, and issuance occur solely at authorized blood centres.
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/find-blood"><Button>Search Available Blood</Button></Link>
        <Link href="/register?role=donor"><Button variant="outline">Become a Voluntary Donor</Button></Link>
      </div>
    </div>
  );
}
