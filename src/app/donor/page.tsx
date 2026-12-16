"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, CalendarCheck, HeartPulse, ShieldCheck } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DONOR_NAV_ITEMS } from "@/lib/constants/navigation";
import { ChatPanel } from "@/components/chat/chat-panel";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function DonorDashboardPage() {
  const { user, toast } = useApp();
  const [data, setData] = useState<{
    donor: Record<string, unknown> | null;
    incomingRequests: Array<Record<string, unknown>>;
    donationHistory: Array<Record<string, unknown>>;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/donor/settings", { cache: "no-store" });
    if (res.ok) {
      setData(await res.json());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  async function toggleAvailability(next: boolean) {
    const res = await fetch("/api/donor/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: next, pausedUntil: null, pauseReason: null }),
    });
    if (res.ok) {
      toast({
        title: next ? "Availability turned ON" : "Availability turned OFF",
        type: "success",
      });
      await load();
    }
  }

  const donor = data?.donor;
  const pendingAlerts = (data?.incomingRequests || []).filter((r) => r.response_status === "pending");

  return (
    <DashboardShell
      title="Voluntary Donor Dashboard"
      subtitle="Manage your availability, respond to emergency blood alerts, and keep your donation records updated."
      roleLabel="Blood Donor"
      user={user}
      navItems={DONOR_NAV_ITEMS}
    >
      {loading ? (
        <Skeleton className="h-52 w-full" />
      ) : !donor ? (
        <Card className="p-6">No donor profile linked to this account.</Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs uppercase text-slate-500">Blood Group</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-black text-[#C62828]">{String(donor.blood_group)}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {donor.blood_group_verified ? "Verified by Centre" : "Self-Reported (Centre verifies at donation)"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
                  <HeartPulse className="h-4 w-4 text-[#C62828]" /> Availability
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Badge variant={donor.is_available ? "success" : "neutral"}>
                  {donor.is_available ? "Available ON" : "Unavailable OFF"}
                </Badge>
                <div>
                  <Button
                    size="sm"
                    variant={donor.is_available ? "outline" : "success"}
                    onClick={() => toggleAvailability(!donor.is_available)}
                  >
                    Turn {donor.is_available ? "OFF" : "ON"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
                  <BellRing className="h-4 w-4 text-[#C62828]" /> Pending Alerts
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-black">{pendingAlerts.length}</p>
                <Link href="/donor/requests" className="text-xs font-semibold text-[#C62828] hover:underline">
                  Review Requests →
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
                  <CalendarCheck className="h-4 w-4 text-[#C62828]" /> Last Donation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-base font-bold">{String(donor.last_donation_date || "Not recorded")}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Total recorded: {String(donor.total_reported_donations || 0)}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
            <p className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-4 w-4" /> Medical & Privacy Protection
            </p>
            <p className="mt-1">{String(donor.medical_screening_note)} Your mobile number and exact address are never exposed publicly.</p>
          </div>

          <ChatPanel />
        </>
      )}
    </DashboardShell>
  );
}
