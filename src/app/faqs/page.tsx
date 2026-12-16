import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default function FaqsPage() {
  const items = [
    {
      q: "Do I need an account to search for blood?",
      a: "No. Searching verified blood banks, blood inventory, and public donor zone availability works without creating an account. Creating and tracking emergency blood requests requires an account so alerts can be verified and tracked securely.",
    },
    {
      q: "Why do some blood inventory items show 'Outdated (>24h)' or 'Reported Stock'?",
      a: "BloodSetu never fabricates live availability. Unless a verified blood bank staff member has confirmed stock recently via a verified real-time update, the listing is clearly labelled as Reported Stock and flagged if older than the admin-configured threshold.",
    },
    {
      q: "Can BloodSetu tell me if I am medically eligible to donate?",
      a: "No. BloodSetu allows you to record your last donation date and receive configurable reminders, but final medical eligibility is always determined by an authorized medical professional at the blood centre.",
    },
    {
      q: "Are donor phone numbers shared publicly?",
      a: "Never. Public donor searches display only initials, approximate zone/district, and availability. Personal communication happens inside BloodSetu only after a donor explicitly accepts an emergency request.",
    },
    {
      q: "Does BloodSetu sell blood or charge commissions?",
      a: "No. Blood trading is illegal in India. BloodSetu only displays institution-verified, government-regulated testing and processing service charges.",
    },
    {
      q: "How are blood banks and hospitals verified?",
      a: "Institutions register with their official licence/registration number and upload supporting regulatory documents. Only after Super Admin verification can a blood bank publish official inventory.",
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">Frequently Asked Questions</h1>
      <div className="space-y-4">
        {items.map((item) => (
          <Card key={item.q}>
            <CardHeader><CardTitle className="text-base">{item.q}</CardTitle></CardHeader>
            <CardContent className="text-sm text-slate-600 dark:text-slate-300">{item.a}</CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
