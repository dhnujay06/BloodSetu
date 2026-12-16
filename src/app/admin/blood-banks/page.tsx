"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function AdminBloodBanksPage() {
  const { toast } = useApp();
  const [banks, setBanks] = useState<Array<Record<string, unknown>>>([]);
  const [docs, setDocs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setBanks(data.bloodBanks || []);
      setDocs(data.documents || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function verifyBank(institutionId: string, status: "verified" | "rejected" | "suspended") {
    const res = await fetch("/api/admin/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        institutionType: "blood_bank",
        institutionId,
        status,
        reason: status === "rejected" ? "Incomplete or invalid drug licence documentation" : undefined,
      }),
    });
    if (res.ok) {
      toast({ title: `Blood bank marked ${status}`, type: "success" });
      await load();
    } else {
      const d = await res.json();
      toast({ title: "Error", description: d.error, type: "error" });
    }
  }

  return loading ? (
    <Skeleton className="h-64 w-full" />
  ) : (
    <div className="space-y-4">
      {banks.map((b) => {
        const bankDocs = docs.filter((d) => String(d.blood_bank_id) === String(b.id));
        return (
          <Card key={String(b.id)}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{String(b.centre_name)}</CardTitle>
                <div className="flex items-center gap-2">
                  {Boolean(b.is_demo_data) && <Badge variant="warning">Demo Data</Badge>}
                  <Badge
                    variant={
                      b.verification_status === "verified"
                        ? "success"
                        : b.verification_status === "rejected" || b.verification_status === "suspended"
                        ? "danger"
                        : "warning"
                    }
                  >
                    {String(b.verification_status).toUpperCase()}
                  </Badge>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                {String(b.centre_type)} • Licence: {String(b.licence_number)} • {String(b.city)}, {String(b.state)}
              </p>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                <strong>Contact:</strong> {String(b.contact_person)} ({String(b.official_phone)} / {String(b.official_email)})
              </p>
              <p className="text-xs text-slate-500">
                Uploaded Documents: {bankDocs.length > 0 ? bankDocs.map((d) => String(d.file_name)).join(", ") : "None"}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="success" onClick={() => verifyBank(String(b.id), "verified")}>
                  Approve & Verify
                </Button>
                <Button size="sm" variant="outline" onClick={() => verifyBank(String(b.id), "rejected")}>
                  Reject
                </Button>
                <Button size="sm" variant="destructive" onClick={() => verifyBank(String(b.id), "suspended")}>
                  Suspend
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
