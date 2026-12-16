import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { submitPublicContactMessage } from "@/lib/db";
import { checkRateLimit } from "@/lib/security/rate-limit";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(15).optional().or(z.literal("")),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(10).max(2000),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`contact:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) return NextResponse.json({ ok: false, error: "Too many messages." }, { status: 429 });

  const body = await req.json();
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid contact form" }, { status: 400 });
  }

  return NextResponse.json(await submitPublicContactMessage(parsed.data), { status: 201 });
}
