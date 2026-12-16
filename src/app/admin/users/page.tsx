"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function AdminUsersPage() {
  const { toast } = useApp();
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleSuspend(targetUserId: string, suspend: boolean) {
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetUserId,
        suspend,
        reason: suspend ? "Suspended by Super Admin review" : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Action failed", description: data.error, type: "error" });
      return;
    }
    toast({ title: suspend ? "User suspended" : "User reactivated", type: "success" });
    await load();
  }

  return loading ? (
    <Skeleton className="h-64 w-full" />
  ) : (
    <Card>
      <CardHeader><CardTitle>User & Role Management ({users.length})</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Contact</th>
              <th className="py-2 pr-3">Roles</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <tr key={String(u.id)}>
                <td className="py-3 pr-3 font-semibold">
                  {String(u.full_name)}
                  {Boolean(u.is_demo_data) && (
                    <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">Demo</span>
                  )}
                </td>
                <td className="py-3 pr-3 text-xs text-slate-500">
                  {String(u.email || "")} • {String(u.mobile_number || "")}
                </td>
                <td className="py-3 pr-3">
                  <Badge variant="info">{String(u.roles_csv || "patient")}</Badge>
                </td>
                <td className="py-3 pr-3">
                  <Badge variant={u.is_suspended ? "danger" : "success"}>
                    {u.is_suspended ? "Suspended" : "Active"}
                  </Badge>
                </td>
                <td className="py-3">
                  {!String(u.roles_csv || "").includes("super_admin") && (
                    <Button
                      size="sm"
                      variant={u.is_suspended ? "outline" : "destructive"}
                      onClick={() => toggleSuspend(String(u.id), !Boolean(u.is_suspended))}
                    >
                      {u.is_suspended ? "Unsuspend" : "Suspend"}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
