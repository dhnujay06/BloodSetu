import React from "react";
import { CheckCircle2, Clock } from "lucide-react";
import { formatIndianDateTime } from "@/lib/utils";

export interface TimelineEntry {
  id: string;
  status: string;
  note: string | null;
  created_at: string;
  changed_by_name?: string | null;
}

export function RequestTimeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="relative ml-3 space-y-5 border-l-2 border-red-200 dark:border-red-900/50">
      {entries.map((item, idx) => {
        const isLatest = idx === entries.length - 1;
        return (
          <li key={item.id} className="ml-5">
            <span
              className={`absolute -left-[11px] flex h-5 w-5 items-center justify-center rounded-full ${
                isLatest ? "bg-[#C62828] text-white" : "bg-emerald-600 text-white"
              }`}
            >
              {isLatest ? <Clock className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
            </span>
            <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#172033] dark:text-white">{item.status}</p>
                <span className="text-xs text-slate-500">{formatIndianDateTime(item.created_at)}</span>
              </div>
              {item.note && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{item.note}</p>}
              {item.changed_by_name && (
                <p className="mt-1 text-[11px] text-slate-400">Updated by: {item.changed_by_name}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
