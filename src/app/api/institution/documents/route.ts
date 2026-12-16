import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionUser, saveInstitutionDocumentMetadata } from "@/lib/db";
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/clients";

const ALLOWED_MIME = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp"]);
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!user.roles.includes("blood_bank_admin") && !user.roles.includes("hospital_admin")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  const documentType = String(formData.get("documentType") || "state_drug_licence");

  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "A valid file is required." }, { status: 400 });
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json({ ok: false, error: "Only PDF, PNG, JPG, or WEBP files are permitted." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: "File exceeds 5 MB maximum limit." }, { status: 400 });
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storageKey = `${user.id}/${crypto.randomUUID()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (isSupabaseAdminConfigured()) {
    const adminClient = createSupabaseAdminClient();
    if (adminClient) {
      await adminClient.storage.from("institution-documents").upload(storageKey, buffer, {
        contentType: file.type,
        upsert: false,
      });
    }
  } else {
    const baseDir = process.env.VERCEL ? "/tmp" : process.cwd();
    const uploadDir = path.join(baseDir, "uploads", "institution-documents", user.id);
    fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, `${crypto.randomUUID()}-${safeName}`), buffer);
  }

  const saved = await saveInstitutionDocumentMetadata(user, {
    documentType,
    fileName: safeName,
    storagePath: storageKey,
    mimeType: file.type,
    fileSizeBytes: file.size,
  });

  if (!saved.ok) return NextResponse.json(saved, { status: 400 });
  return NextResponse.json(saved, { status: 201 });
}
