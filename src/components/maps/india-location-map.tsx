"use client";

import React from "react";
import { MapPin, Navigation, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import { getGoogleMapsDirectionsUrl } from "@/lib/integrations/maps";

export interface MapMarkerPoint {
  id: string;
  label: string;
  sublabel: string;
  kind: "blood_bank" | "donor_approx";
  lat: number | null;
  lng: number | null;
  distanceKm?: number | null;
  address?: string;
}

export function IndiaLocationMap({
  markers,
  title = "Location & Proximity View",
}: {
  markers: MapMarkerPoint[];
  title?: string;
}) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const validMarkers = markers.filter((m) => m.lat != null && m.lng != null);

  // Normalize lat/lng onto a responsive SVG radar grid when Google Maps API key is not configured
  const lats = validMarkers.map((m) => m.lat as number);
  const lngs = validMarkers.map((m) => m.lng as number);
  const minLat = lats.length ? Math.min(...lats) - 0.15 : 8;
  const maxLat = lats.length ? Math.max(...lats) + 0.15 : 35;
  const minLng = lngs.length ? Math.min(...lngs) - 0.15 : 68;
  const maxLng = lngs.length ? Math.max(...lngs) + 0.15 : 97;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#C62828]" />
          <h3 className="text-sm font-bold text-[#172033] dark:text-white">{title}</h3>
        </div>
        <Badge variant={apiKey ? "success" : "info"}>
          {apiKey ? "Google Maps API Ready" : "Coordinate Proximity Map (Configure Google Maps Key for Tiles)"}
        </Badge>
      </div>

      <div className="relative h-64 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
        {validMarkers.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            No coordinate markers match the current filter.
          </div>
        ) : (
          <svg viewBox="0 0 600 260" className="h-full w-full">
            <defs>
              <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
                <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="600" height="260" fill="url(#grid)" />
            <circle cx="300" cy="130" r="95" fill="none" stroke="rgba(198,40,40,0.18)" strokeDasharray="4 4" />
            <circle cx="300" cy="130" r="50" fill="none" stroke="rgba(198,40,40,0.25)" strokeDasharray="4 4" />

            {validMarkers.map((m) => {
              const x = 50 + (((m.lng as number) - minLng) / Math.max(0.01, maxLng - minLng)) * 500;
              const y = 225 - (((m.lat as number) - minLat) / Math.max(0.01, maxLat - minLat)) * 190;
              const isBank = m.kind === "blood_bank";
              return (
                <g key={m.id} transform={`translate(${x}, ${y})`}>
                  {isBank ? (
                    <circle r="8" fill="#C62828" stroke="#FFFFFF" strokeWidth="2" />
                  ) : (
                    <circle r="14" fill="rgba(37,99,235,0.18)" stroke="#2563EB" strokeWidth="1.5" strokeDasharray="3 2" />
                  )}
                  <text
                    x="12"
                    y="4"
                    className="fill-slate-700 text-[10px] font-semibold dark:fill-slate-200"
                  >
                    {m.label.slice(0, 26)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 text-blue-600" />
          Donors are shown as approximate zone circles only; exact addresses are never plotted publicly.
        </span>
        {validMarkers.find((m) => m.kind === "blood_bank") && (
          <a
            href={getGoogleMapsDirectionsUrl({
              lat: validMarkers.find((m) => m.kind === "blood_bank")?.lat,
              lng: validMarkers.find((m) => m.kind === "blood_bank")?.lng,
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#C62828] hover:underline"
          >
            <Navigation className="h-3.5 w-3.5" />
            Open Nearest Centre in Google Maps
          </a>
        )}
      </div>
    </div>
  );
}
