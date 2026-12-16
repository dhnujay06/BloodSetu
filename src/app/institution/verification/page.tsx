"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileCheck2, Upload } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { INSTITUTION_NAV_ITEMS } from "@/lib/constants/navigation";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Select } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function InstitutionVerificationPage() {
  const { user, toast } = useApp();
  const [inst, setInst] = useState<Record<string, unknown> | null>(null);
  const [docs, setDocs] = useState<Array<Record<string, unknown>>>([]);
  const [documentType, setDocumentType] = useState("state_drug_licence");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/institution/inventory", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setInst(data.bloodBank || data.hospital || null);
      setDocs(data.documents || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("documentType", documentType);
    fd.append("file", file);

    const res = await fetch("/api/institution/documents", { method: "POST", body: fd });
    const data = await res.json();
    setUploading(false);
    if (!res.ok) {
      toast({ title: "Upload failed", description: data.error, type: "error" });
      return;
    }
    toast({ title: "Verification document uploaded securely", type: "success" });
    setFile(null);
    await load();
  }

  return (
    <DashboardShell
      title="Institutional Verification Status"
      subtitle="Upload State Drug Licence, NBTC compliance, or Hospital Registration certificates for Super Admin approval."
      roleLabel="Institution Admin"
      user={user}
      navItems={INSTITUTION_NAV_ITEMS}
    >
      {inst && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Current Verification Status</CardTitle>
              <Badge variant={inst.verification_status === "verified" ? "success" : "warning"}>
                {String(inst.verification_status).toUpperCase()}
              </Badge>
            </div>
            {Boolean(inst.rejection_reason) && (
              <CardDescription className="text-red-600">
                Reviewer Note: {String(inst.rejection_reason)}
              </CardDescription>
            )}
          </CardHeader>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Upload Verification Document</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Document Type</label>
                <Select value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
                  <option value="state_drug_licence">State Drug Controller Blood Bank Licence</option>
                  <option value="nbtc_compliance">NBTC / SBTC Compliance Certificate</option>
                  <option value="hospital_registration">Hospital Registration Certificate</option>
                  <option value="blood_storage_approval">Blood Storage Centre Approval</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Document File (PDF, PNG, JPG — max 5 MB)</label>
                <input
                  type="file"
                  required
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs"
                />
              </div>
              <Button type="submit" disabled={uploading || !file}>
                <Upload className="h-4 w-4" />
                {uploading ? "Uploading..." : "Upload Document"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Submitted Documents ({docs.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {docs.length === 0 ? (
              <p className="text-slate-500">No documents uploaded yet.</p>
            ) : (
              docs.map((d) => (
                <div key={String(d.id)} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 text-[#C62828]" />
                    <div>
                      <p className="font-semibold">{String(d.file_name)}</p>
                      <p className="text-xs text-slate-500">{String(d.document_type)}</p>
                    </div>
                  </div>
                  <Badge variant={d.review_status === "approved" ? "success" : "warning"}>
                    {String(d.review_status)}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
