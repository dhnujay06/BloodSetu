"use client";

import { useEffect } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/clients";

export function useSupabaseRealtimeTable(
  table: "blood_inventory" | "emergency_requests" | "donor_responses" | "notifications" | "messages",
  onChange: () => void
) {
  useEffect(() => {
    const client = createSupabaseBrowserClient();
    if (!client) return;

    const channel = client
      .channel(`bloodsetu-rt-${table}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        () => {
          onChange();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [table, onChange]);
}
