import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  blockChatConversation,
  getConversationMessages,
  getCurrentSessionUser,
  listUserConversations,
  sendChatMessage,
  startOrGetBloodBankConversation,
} from "@/lib/db";

const messageSchema = z.object({
  action: z.enum(["send", "start_bank", "block"]).default("send"),
  conversationId: z.string().optional(),
  bloodBankId: z.string().optional(),
  requestId: z.string().optional(),
  body: z.string().trim().min(1).max(1000).optional(),
});

export async function GET(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const conversationId = searchParams.get("conversationId");
  if (conversationId) {
    const data = await getConversationMessages(user, conversationId);
    if (!data) return NextResponse.json({ ok: false, error: "Not found or unauthorized" }, { status: 404 });
    return NextResponse.json({ ok: true, ...data });
  }

  return NextResponse.json({ ok: true, conversations: await listUserConversations(user) });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const body = await req.json();
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid message payload" }, { status: 400 });

  if (parsed.data.action === "start_bank") {
    if (!parsed.data.bloodBankId) {
      return NextResponse.json({ ok: false, error: "bloodBankId required" }, { status: 400 });
    }
    const res = await startOrGetBloodBankConversation(user, parsed.data.bloodBankId, parsed.data.requestId);
    return NextResponse.json(res, { status: res.ok ? 200 : 404 });
  }

  if (parsed.data.action === "block") {
    if (!parsed.data.conversationId) return NextResponse.json({ ok: false, error: "conversationId required" }, { status: 400 });
    return NextResponse.json(await blockChatConversation(user, parsed.data.conversationId));
  }

  if (!parsed.data.conversationId || !parsed.data.body) {
    return NextResponse.json({ ok: false, error: "conversationId and message body required" }, { status: 400 });
  }
  const res = await sendChatMessage(user, parsed.data.conversationId, parsed.data.body);
  if (!res.ok) return NextResponse.json(res, { status: 403 });
  return NextResponse.json(res, { status: 201 });
}
