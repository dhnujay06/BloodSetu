"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function AdminComplaintsPage() {
  const { toast } = useApp();
  const [complaints, setComplaints] = useState<Array<Record<string, unknown>>>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setComplaints(data.complaints || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function resolve(complaintId: string, status: "resolved" | "dismissed") {
    const res = await fetch("/api/admin/complaints", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        complaintId,
        status,
        resolutionNotes: notes[complaintId] || `Marked ${status} by Super Admin`,
      }),
    });
    if (res.ok) {
      toast({ title: `Complaint ${status}`, type: "success" });
      await load();
    }
  }

  return loading ? (
    <Skeleton className="h-52 w-full" />
  ) : complaints.length === 0 ? (
    <Card className="p-8 text-center text-sm text-slate-500">No complaints or abuse reports filed.</Card>
  ) : (
    <div className="space-y-4">
      {complaints.map((c) => {
        const id = String(c.id);
        return (
          <Card key={id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{String(c.subject)}</CardTitle>
                <Badge variant={c.status === "resolved" ? "success" : "warning"}>{String(c.status)}</Badge>
              </div>
              <p className="text-xs text-slate-500">
                Category: {String(c.category)} • Reporter: {String(c.reporter_name)}
              </p>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>{String(c.description)}</p>
              {c.status === "open" && (
                <div className="flex flex-wrap gap-2">
                  <Input
                    placeholder="Resolution notes..."
                    value={notes[id] || ""}
                    onChange={(e) => setNotes({ ...notes, [id]: e.target.value })}
                    className="max-w-sm"
                  />
                  <Button size="sm" variant="success" onClick={() => resolve(id, "resolved")}>
                    Resolve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => resolve(id, "dismissed")}>
                    Dismiss
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
