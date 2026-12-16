"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, MessageSquare, Send, ShieldCheck } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";
import { formatIndianDateTime } from "@/lib/utils";

interface ConversationRow {
  id: string;
  conversation_type: string;
  participant_a_name: string;
  participant_b_name: string | null;
  blood_bank_name: string | null;
  request_code: string | null;
  blood_group: string | null;
  is_blocked: number;
}

interface ChatMessage {
  id: string;
  sender_user_id: string;
  sender_name: string;
  body: string;
  is_system_message: number;
  created_at: string;
}

export function ChatPanel({ initialConversationId }: { initialConversationId?: string }) {
  const { user, toast } = useApp();
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConversationId ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isBlocked, setIsBlocked] = useState(false);
  const [draft, setDraft] = useState("");

  const loadConversations = useCallback(async () => {
    const res = await fetch("/api/chat", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setConversations(data.conversations || []);
      if (!activeId && data.conversations?.length > 0) {
        setActiveId(data.conversations[0].id);
      }
    }
  }, [activeId]);

  const loadMessages = useCallback(async (convId: string) => {
    const res = await fetch(`/api/chat?conversationId=${encodeURIComponent(convId)}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages || []);
      setIsBlocked(Boolean(data.conversation?.is_blocked));
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (activeId) loadMessages(activeId);
  }, [activeId, loadMessages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send", conversationId: activeId, body: draft }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Message blocked", description: data.error, type: "error" });
      return;
    }
    setDraft("");
    await loadMessages(activeId);
  }

  async function handleBlock() {
    if (!activeId) return;
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "block", conversationId: activeId }),
    });
    if (res.ok) {
      toast({ title: "Conversation blocked", type: "info" });
      await loadMessages(activeId);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="h-4 w-4 text-[#C62828]" /> Consent-Based Secure Messaging
          </CardTitle>
          <Badge variant="info">
            <ShieldCheck className="h-3 w-3" /> Personal phone numbers kept private
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {conversations.length === 0 ? (
          <p className="text-sm text-slate-500">
            No active conversations yet. Conversations open automatically when a donor accepts a request or when you message a verified blood bank.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-[240px_1fr]">
            <div className="space-y-1.5 border-r border-slate-200 pr-3 dark:border-slate-800">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`w-full rounded-lg border p-2.5 text-left text-xs ${
                    activeId === c.id
                      ? "border-[#C62828] bg-red-50/50 dark:bg-red-950/30"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <p className="font-bold">
                    {c.blood_bank_name || c.participant_b_name || c.participant_a_name}
                  </p>
                  <p className="text-slate-500">
                    {c.request_code ? `${c.request_code} (${c.blood_group})` : "Blood Centre Inquiry"}
                  </p>
                </button>
              ))}
            </div>

            <div className="flex flex-col justify-between space-y-3">
              <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                {messages.map((m) => {
                  const mine = m.sender_user_id === user?.id;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-lg p-2.5 text-xs ${
                        m.is_system_message
                          ? "border border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200"
                          : mine
                          ? "ml-8 bg-[#C62828] text-white"
                          : "mr-8 bg-white text-slate-800 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                      }`}
                    >
                      <p className="font-semibold opacity-80">{m.is_system_message ? "BloodSetu Safety" : m.sender_name}</p>
                      <p className="mt-0.5 text-sm">{m.body}</p>
                      <p className="mt-1 text-[10px] opacity-70">{formatIndianDateTime(m.created_at)}</p>
                    </div>
                  );
                })}
              </div>

              {isBlocked ? (
                <p className="text-xs font-semibold text-red-600">This conversation has been blocked.</p>
              ) : (
                <form onSubmit={handleSend} className="flex gap-2">
                  <Input
                    placeholder="Write a coordination message..."
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <Button type="submit" size="sm">
                    <Send className="h-4 w-4" />
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={handleBlock} title="Block user">
                    <Ban className="h-4 w-4 text-red-600" />
                  </Button>
                </form>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
