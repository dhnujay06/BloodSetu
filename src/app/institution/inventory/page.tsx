"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle, Trash2 } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { INSTITUTION_NAV_ITEMS } from "@/lib/constants/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";
import { formatIndianDateTime } from "@/lib/utils";

export default function InstitutionInventoryPage() {
  const { user, toast } = useApp();
  const [inventory, setInventory] = useState<Array<Record<string, unknown>>>([]);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/institution/inventory", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setInventory(data.inventory || []);
      setHistory(data.history || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  async function markUnavailable(item: Record<string, unknown>) {
    const res = await fetch("/api/institution/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inventoryId: item.id,
        bloodGroup: item.blood_group,
        componentId: item.component_id,
        availableUnits: 0,
        availabilityStatus: "unavailable",
        confirmationType: "verified_realtime_update",
        reason: "Marked unavailable by blood bank staff",
      }),
    });
    if (res.ok) {
      toast({ title: "Batch marked unavailable", type: "info" });
      await load();
    } else {
      const d = await res.json();
      toast({ title: "Action failed", description: d.error, type: "error" });
    }
  }

  async function removeExpired(id: string) {
    const res = await fetch(`/api/institution/inventory?inventoryId=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Expired stock removed", type: "success" });
      await load();
    }
  }

  return (
    <DashboardShell
      title="Inventory Management"
      subtitle="Transaction-safe stock records, expiry removal, and complete audit trail."
      roleLabel="Institution Admin"
      user={user}
      navItems={INSTITUTION_NAV_ITEMS}
    >
      <div className="flex flex-wrap justify-end gap-2">
        <Link href="/institution/inventory/add">
          <Button size="sm"><PlusCircle className="h-4 w-4" /> Add Blood Stock</Button>
        </Link>
        <Link href="/institution/inventory/update">
          <Button size="sm" variant="outline">Update Existing Stock</Button>
        </Link>
      </div>

      {loading ? (
        <Skeleton className="h-60 w-full" />
      ) : (
        <>
          <Card>
            <CardHeader><CardTitle className="text-base">Active Blood Stock ({inventory.length})</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">Group</th>
                    <th className="py-2 pr-3">Component</th>
                    <th className="py-2 pr-3">Units</th>
                    <th className="py-2 pr-3">Expiry</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Last Confirmed</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {inventory.map((item) => (
                    <tr key={String(item.id)}>
                      <td className="py-3 pr-3 font-black text-[#C62828]">{String(item.blood_group)}</td>
                      <td className="py-3 pr-3">{String(item.component_name)}</td>
                      <td className="py-3 pr-3 font-bold">{String(item.available_units)}</td>
                      <td className="py-3 pr-3 text-xs">{String(item.expiry_date || "N/A")}</td>
                      <td className="py-3 pr-3">
                        <Badge variant={item.availability_status === "available" ? "success" : "warning"}>
                          {String(item.availability_status)}
                        </Badge>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500">
                        {formatIndianDateTime(String(item.last_confirmed_at))}
                      </td>
                      <td className="flex flex-wrap gap-1.5 py-3">
                        <Button size="sm" variant="outline" onClick={() => markUnavailable(item)}>
                          Mark Unavailable
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => removeExpired(String(item.id))} title="Remove expired">
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Stock Change History</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {history.map((h) => (
                <div key={String(h.id)} className="flex flex-wrap justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                  <span>
                    <strong>{String(h.blood_group)} {String(h.component_name)}</strong> — {String(h.action_type)} ({String(h.previous_units)} → {String(h.new_units)} units)
                  </span>
                  <span className="text-slate-500">
                    {String(h.changed_by_name)} • {formatIndianDateTime(String(h.created_at))}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </DashboardShell>
  );
}
