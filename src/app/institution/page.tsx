"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Building2, CheckCircle2, ClipboardList, Droplet, PlusCircle } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { INSTITUTION_NAV_ITEMS } from "@/lib/constants/navigation";
import { ChatPanel } from "@/components/chat/chat-panel";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function InstitutionDashboardPage() {
  const { user } = useApp();
  const [data, setData] = useState<{
    bloodBank: Record<string, unknown> | null;
    hospital: Record<string, unknown> | null;
    inventory: Array<Record<string, unknown>>;
    incomingRequests: Array<Record<string, unknown>>;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/institution/inventory", { cache: "no-store" });
    if (res.ok) setData(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  const inst = data?.bloodBank || data?.hospital;
  const isVerified = inst?.verification_status === "verified";
  const totalUnits = (data?.inventory || []).reduce((acc, row) => acc + Number(row.available_units || 0), 0);
  const lowStockCount = (data?.inventory || []).filter((row) => Number(row.available_units || 0) <= 3).length;

  return (
    <DashboardShell
      title="Blood Bank & Hospital Dashboard"
      subtitle="Manage verified inventory, respond to emergency requests, and keep regulatory documents current."
      roleLabel="Institution Admin"
      user={user}
      navItems={INSTITUTION_NAV_ITEMS}
    >
      {loading ? (
        <Skeleton className="h-52 w-full" />
      ) : !inst ? (
        <Card className="p-6">No institution record found for this account.</Card>
      ) : (
        <>
          <div
            className={`rounded-xl border p-4 text-sm ${
              isVerified
                ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
                : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                {isVerified ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
                {String(inst.centre_name || inst.hospital_name)} — Status:{" "}
                {String(inst.verification_status).toUpperCase()}
              </div>
              {!isVerified && (
                <Link href="/institution/verification">
                  <Button size="sm" variant="warning">Upload Licence Documents</Button>
                </Link>
              )}
            </div>
            {!isVerified && (
              <p className="mt-1 text-xs">
                Only Super Admin verified institutions can publish official blood stock listings publicly.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
                  <Droplet className="h-4 w-4 text-[#C62828]" /> Total Units Listed
                </CardTitle>
              </CardHeader>
              <CardContent><p className="text-3xl font-black">{totalUnits}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
                  <AlertTriangle className="h-4 w-4 text-amber-600" /> Low-Stock Batches
                </CardTitle>
              </CardHeader>
              <CardContent><p className="text-3xl font-black">{lowStockCount}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-xs uppercase text-slate-500">
                  <ClipboardList className="h-4 w-4 text-[#C62828]" /> Regional Requests
                </CardTitle>
              </CardHeader>
              <CardContent><p className="text-3xl font-black">{data?.incomingRequests.length || 0}</p></CardContent>
            </Card>
            <Card className="flex flex-col justify-between p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <Building2 className="h-4 w-4 text-[#C62828]" /> Quick Actions
              </p>
              <div className="mt-2 flex flex-col gap-2">
                <Link href="/institution/inventory/add">
                  <Button size="sm" className="w-full" disabled={!isVerified}>
                    <PlusCircle className="h-3.5 w-3.5" /> Add Blood Stock
                  </Button>
                </Link>
                <Link href="/institution/requests">
                  <Button size="sm" variant="outline" className="w-full">Review Requests</Button>
                </Link>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Current Inventory Snapshot</CardTitle>
              <Link href="/institution/inventory" className="text-xs font-semibold text-[#C62828] hover:underline">
                Manage All →
              </Link>
            </CardHeader>
            <CardContent>
              {data?.inventory.length === 0 ? (
                <p className="text-sm text-slate-500">No inventory entries added yet.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data?.inventory.slice(0, 6).map((item) => (
                    <div key={String(item.id)} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <span className="text-lg font-black text-[#C62828]">{String(item.blood_group)}</span>
                        <Badge variant={Number(item.available_units) <= 3 ? "warning" : "success"}>
                          {String(item.available_units)} units
                        </Badge>
                      </div>
                      <p className="mt-1 font-medium">{String(item.component_name)}</p>
                      <p className="text-xs text-slate-500">
                        {item.confirmation_type === "verified_realtime_update" ? "Real-time Verified" : "Reported"}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <ChatPanel />
        </>
      )}
    </DashboardShell>
  );
}
