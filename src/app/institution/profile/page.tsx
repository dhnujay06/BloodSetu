"use client";

import React, { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { INSTITUTION_NAV_ITEMS } from "@/lib/constants/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-provider";

export default function InstitutionProfilePage() {
  const { user } = useApp();
  const [inst, setInst] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/institution/inventory", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setInst(d.bloodBank || d.hospital || null);
        setLoading(false);
      });
  }, []);

  if (!user) return null;

  return (
    <DashboardShell
      title="Institutional Centre Profile"
      subtitle="Registered license, address, and emergency contact metadata."
      roleLabel="Institution Admin"
      user={user}
      navItems={INSTITUTION_NAV_ITEMS}
    >
      {loading ? (
        <Skeleton className="h-44 w-full" />
      ) : !inst ? (
        <Card className="p-6">No institution found.</Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{String(inst.centre_name || inst.hospital_name)}</CardTitle>
              <Badge variant={inst.verification_status === "verified" ? "success" : "warning"}>
                {String(inst.verification_status).toUpperCase()}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <p><strong>Type:</strong> {String(inst.centre_type || inst.hospital_type)}</p>
            <p><strong>Licence / Reg No:</strong> {String(inst.licence_number || inst.registration_number)}</p>
            <p><strong>Contact Person:</strong> {String(inst.contact_person)}</p>
            <p><strong>Official Phone:</strong> {String(inst.official_phone)}</p>
            <p><strong>Official Email:</strong> {String(inst.official_email)}</p>
            <p><strong>Address:</strong> {String(inst.full_address)}, {String(inst.city)}, {String(inst.district)}, {String(inst.state)} - {String(inst.pincode)}</p>
          </CardContent>
        </Card>
      )}
    </DashboardShell>
  );
}
