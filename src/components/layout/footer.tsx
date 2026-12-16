import React from "react";
import Link from "next/link";
import { Droplet, PhoneCall, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-[#172033] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 rounded-xl border border-red-400/30 bg-red-950/40 p-4 text-xs leading-relaxed text-red-100">
          <strong className="font-semibold text-white">Medical & Regulatory Disclaimer:</strong> BloodSetu is a
          blood availability discovery and emergency donor coordination platform for India. It does NOT replace
          hospital or ambulance emergency services, does NOT certify donor medical eligibility, and does NOT sell or
          trade blood. Final compatibility testing, cross-matching, and transfusion are performed exclusively by
          licensed blood centres under Drugs & Cosmetics Rules and NBTC / NACO guidelines.
        </div>

        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#C62828] text-white">
                <Droplet className="h-4 w-4 fill-white" />
              </div>
              <span className="text-lg font-bold text-white">BloodSetu</span>
            </div>
            <p className="mt-3 text-sm text-slate-400">
              Every Drop Connects a Life. Connecting patients, licensed blood centres, hospitals, and consenting
              voluntary donors across India.
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              DPDP Act Consent-First Architecture
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/find-blood" className="hover:text-white">Find Blood</Link></li>
              <li><Link href="/find-donors" className="hover:text-white">Find Donors & Rare Registry</Link></li>
              <li><Link href="/blood-banks" className="hover:text-white">Verified Blood Banks</Link></li>
              <li><Link href="/how-it-works" className="hover:text-white">How It Works</Link></li>
              <li><Link href="/blood-donation-info" className="hover:text-white">Blood Donation Information</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white">Support & Legal</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/about" className="hover:text-white">About BloodSetu</Link></li>
              <li><Link href="/faqs" className="hover:text-white">FAQs</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy (DPDP Act)</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms & Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white">Emergency Helplines (India)</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex items-center gap-2"><PhoneCall className="h-4 w-4 text-red-400" /> National Emergency: <strong className="text-white">112</strong></li>
              <li className="flex items-center gap-2"><PhoneCall className="h-4 w-4 text-red-400" /> Medical Ambulance: <strong className="text-white">108 / 102</strong></li>
              <li className="flex items-center gap-2"><PhoneCall className="h-4 w-4 text-red-400" /> National Blood Helpline: <strong className="text-white">104 / e-RaktKosh</strong></li>
            </ul>
            <div className="mt-4">
              <Link
                href="/register?role=institution"
                className="text-xs font-semibold text-red-300 underline hover:text-white"
              >
                Register a Licensed Blood Bank / Hospital →
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} BloodSetu Healthcare Platform. Voluntary non-commercial blood connection.</p>
          <p>Aligned with NBTC / NACO & DPDP Act Principles</p>
        </div>
      </div>
    </footer>
  );
}
