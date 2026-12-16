import React from "react";
import { STANDARD_BLOOD_COMPONENTS } from "@/lib/constants/blood";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default function BloodDonationInfoPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">
          Blood Donation & Component Information
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Educational awareness aligned with NACO / NBTC voluntary blood donation practices in India. Final eligibility is always assessed medically by the blood centre physician on site.
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        <strong>Medical Assessment Notice:</strong> BloodSetu never calculates or certifies medical eligibility automatically. Blood banks conduct haemoglobin, blood pressure, medical history, and infectious disease screening per Drugs & Cosmetics Rules before every donation.
      </div>

      <section className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>General Voluntary Donation Guidance</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <p>• Bring a valid photo ID when visiting a licensed blood centre.</p>
            <p>• Eat a healthy meal and hydrate well before donating.</p>
            <p>• Disclose all recent illnesses, medications, vaccinations, surgeries, or travel truthfully during medical screening.</p>
            <p>• Donation intervals differ by component (Whole Blood vs. Platelets/Apheresis) and individual health—consult the blood centre medical officer.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>After Donating Blood</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <p>• Rest for 15–20 minutes at the blood centre refreshment area.</p>
            <p>• Drink plenty of fluids over the next 24 hours.</p>
            <p>• Avoid strenuous physical exertion for the rest of the day.</p>
            <p>• Update your last donation date in your BloodSetu Donor Dashboard to pause alerts during recovery.</p>
          </CardContent>
        </Card>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">Standard Blood Components</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {STANDARD_BLOOD_COMPONENTS.map((comp) => (
            <Card key={comp.id}>
              <CardHeader>
                <CardTitle className="text-base">{comp.name}</CardTitle>
                <p className="text-xs text-slate-500">{comp.nameHi}</p>
              </CardHeader>
              <CardContent className="text-sm text-slate-600 dark:text-slate-300">
                <p>{comp.description}</p>
                <p className="mt-2 text-xs font-semibold text-slate-500">
                  Typical shelf life (storage dependent): ~{comp.shelfLifeDays} days
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
