"use client";

import React, { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DONOR_NAV_ITEMS } from "@/lib/constants/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function DonorAvailabilityPage() {
  const { user, toast } = useApp();
  const [isAvailable, setIsAvailable] = useState(true);
  const [pausedUntil, setPausedUntil] = useState("");
  const [pauseReason, setPauseReason] = useState("");
  const [lastDonationDate, setLastDonationDate] = useState("");
  const [nextReminderDate, setNextReminderDate] = useState("");
  const [emergencyAlertConsent, setEmergencyAlertConsent] = useState(true);
  const [directoryListingConsent, setDirectoryListingConsent] = useState(true);
  const [rareRegistryConsent, setRareRegistryConsent] = useState(false);

  const [prefInApp, setPrefInApp] = useState(true);
  const [prefPush, setPrefPush] = useState(false);
  const [prefEmail, setPrefEmail] = useState(true);
  const [prefSms, setPrefSms] = useState(true);
  const [prefWhatsapp, setPrefWhatsapp] = useState(false);

  useEffect(() => {
    fetch("/api/donor/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.donor) {
          setIsAvailable(Boolean(data.donor.is_available));
          setPausedUntil(data.donor.paused_until ? String(data.donor.paused_until).slice(0, 10) : "");
          setPauseReason(String(data.donor.pause_reason || ""));
          setLastDonationDate(String(data.donor.last_donation_date || ""));
          setNextReminderDate(String(data.donor.next_reminder_date || ""));
          setEmergencyAlertConsent(Boolean(data.donor.emergency_alert_consent));
          setDirectoryListingConsent(Boolean(data.donor.directory_listing_consent));
          setRareRegistryConsent(Boolean(data.donor.rare_registry_consent));
        }
        if (data.notificationPrefs) {
          setPrefInApp(Boolean(data.notificationPrefs.in_app_enabled));
          setPrefPush(Boolean(data.notificationPrefs.push_enabled));
          setPrefEmail(Boolean(data.notificationPrefs.email_enabled));
          setPrefSms(Boolean(data.notificationPrefs.sms_enabled));
          setPrefWhatsapp(Boolean(data.notificationPrefs.whatsapp_enabled));
        }
      });
  }, []);

  if (!user) return null;

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res1 = await fetch("/api/donor/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isAvailable,
        pausedUntil: pausedUntil || null,
        pauseReason: pauseReason || null,
        lastDonationDate: lastDonationDate || null,
        nextReminderDate: nextReminderDate || null,
        emergencyAlertConsent,
        directoryListingConsent,
        rareRegistryConsent,
      }),
    });

    const res2 = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferences: {
          inApp: prefInApp,
          push: prefPush,
          email: prefEmail,
          sms: prefSms,
          whatsapp: prefWhatsapp,
        },
      }),
    });

    if (res1.ok && res2.ok) {
      toast({ title: "Availability & notification preferences saved", type: "success" });
    } else {
      toast({ title: "Could not save preferences", type: "error" });
    }
  }

  return (
    <DashboardShell
      title="Availability Calendar & Notification Preferences"
      subtitle="Control when you receive emergency requests, set temporary pauses, and configure personal reminders."
      roleLabel="Blood Donor"
      user={user}
      navItems={DONOR_NAV_ITEMS}
    >
      <form onSubmit={saveSettings} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Donation Availability & Consent</CardTitle>
            <CardDescription>
              BloodSetu does not use an automated universal waiting period to certify medical eligibility; discuss your exact donation interval with a licensed blood centre doctor.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} />
              Available for Voluntary Blood Donation
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={emergencyAlertConsent}
                onChange={(e) => setEmergencyAlertConsent(e.target.checked)}
              />
              Consent to receive matching emergency request notifications
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={directoryListingConsent}
                onChange={(e) => setDirectoryListingConsent(e.target.checked)}
              />
              Show approximate zone & initials in Donor Finder directory
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={rareRegistryConsent}
                onChange={(e) => setRareRegistryConsent(e.target.checked)}
              />
              Allow authorized personnel to view optional rare blood group / phenotype notes
            </label>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Temporary Pause Until (Optional)</label>
                <Input type="date" value={pausedUntil} onChange={(e) => setPausedUntil(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Pause Reason (Private)</label>
                <Input placeholder="e.g. Travelling / Medical recovery" value={pauseReason} onChange={(e) => setPauseReason(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Last Donation Date</label>
                <Input type="date" value={lastDonationDate} onChange={(e) => setLastDonationDate(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Configurable Reminder Date</label>
                <Input type="date" value={nextReminderDate} onChange={(e) => setNextReminderDate(e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Notification Channels</CardTitle></CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prefInApp} onChange={(e) => setPrefInApp(e.target.checked)} /> In-App Alerts
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prefEmail} onChange={(e) => setPrefEmail(e.target.checked)} /> Email Notifications
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prefSms} onChange={(e) => setPrefSms(e.target.checked)} /> SMS Alerts
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prefPush} onChange={(e) => setPrefPush(e.target.checked)} /> Browser Push (FCM)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prefWhatsapp} onChange={(e) => setPrefWhatsapp(e.target.checked)} /> WhatsApp Alerts
            </label>
          </CardContent>
        </Card>

        <Button type="submit" size="lg">Save Availability & Notification Settings</Button>
      </form>
    </DashboardShell>
  );
}
