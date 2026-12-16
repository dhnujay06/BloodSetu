import React from "react";

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-10 text-sm leading-relaxed text-slate-700 sm:px-6 lg:px-8 dark:text-slate-300">
      <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">
        Privacy Policy (DPDP Act Compliant)
      </h1>
      <p>
        BloodSetu processes personal and health-related data in alignment with the Digital Personal Data Protection (DPDP) Act, India and applicable healthcare privacy rules.
      </p>
      <h2 className="text-lg font-bold text-[#172033] dark:text-white">1. Consent & Purpose Limitation</h2>
      <p>
        We collect your name, mobile number, location, and optional blood group / donation history solely to coordinate blood availability searches and consent-based emergency blood requests.
      </p>
      <h2 className="text-lg font-bold text-[#172033] dark:text-white">2. Donor Anonymity & Masked Contact</h2>
      <p>
        Voluntary donors&apos; mobile numbers, emails, and exact residential addresses are never exposed on public pages or maps. Emergency request communication requires explicit donor acceptance and consent.
      </p>
      <h2 className="text-lg font-bold text-[#172033] dark:text-white">3. Data Rights & Account Deletion</h2>
      <p>
        Users and donors may withdraw consent, toggle notification preferences, or deactivate/delete their account at any time from their Profile or Availability Settings.
      </p>
    </div>
  );
}
