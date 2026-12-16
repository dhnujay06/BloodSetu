import React from "react";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-10 text-sm leading-relaxed text-slate-700 sm:px-6 lg:px-8 dark:text-slate-300">
      <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">Terms and Conditions</h1>
      <p>
        By using BloodSetu, you agree to comply with Indian laws governing blood transfusion services, including the Drugs and Cosmetics Act & Rules and NACO / NBTC guidelines.
      </p>
      <h2 className="text-lg font-bold text-[#172033] dark:text-white">1. No Commercial Blood Trading</h2>
      <p>
        Soliciting, offering, or demanding money for blood or donor compensation is strictly prohibited and will result in immediate account suspension and regulatory reporting.
      </p>
      <h2 className="text-lg font-bold text-[#172033] dark:text-white">2. Medical Disclaimer</h2>
      <p>
        BloodSetu does not provide medical advice, emergency ambulance dispatch, donor medical certification, or blood cross-matching. Always rely on licensed hospitals and authorized blood centres.
      </p>
      <h2 className="text-lg font-bold text-[#172033] dark:text-white">3. Institutional Responsibility</h2>
      <p>
        Verified blood banks and hospitals are solely responsible for the accuracy of their inventory counts, expiry management, and applicable regulated processing charges.
      </p>
    </div>
  );
}
