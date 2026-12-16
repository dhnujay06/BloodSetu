"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { PATIENT_NAV_ITEMS } from "@/lib/constants/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";
import { formatIndianDateTime } from "@/lib/utils";

export default function PatientNotificationsPage() {
  const { user, toast } = useApp();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setItems(data.notifications || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    toast({ title: "All notifications marked read", type: "success" });
    await load();
  }

  return (
    <DashboardShell
      title="Notifications"
      subtitle="Real-time alerts on emergency requests, donor acceptances, and centre confirmations."
      roleLabel="Patient / User"
      user={user}
      navItems={PATIENT_NAV_ITEMS}
    >
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={markAllRead}>
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Bell className="h-4 w-4 text-[#C62828]" /> Inbox</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? (
            <p className="text-sm text-slate-500">No notifications yet.</p>
          ) : (
            items.map((n) => (
              <div key={String(n.id)} className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-sm">{String(n.title)}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant={n.is_read ? "neutral" : "default"}>{n.is_read ? "Read" : "Unread"}</Badge>
                    <span className="text-xs text-slate-500">{formatIndianDateTime(String(n.created_at))}</span>
                  </div>
                </div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{String(n.body)}</p>
                {Boolean(n.action_url) && (
                  <Link href={String(n.action_url)} className="mt-2 inline-block text-xs font-semibold text-[#C62828] hover:underline">
                    Open Details →
                  </Link>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
