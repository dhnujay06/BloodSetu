"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, AlertCircle } from "lucide-react";
import { BLOOD_GROUPS, STANDARD_BLOOD_COMPONENTS } from "@/lib/constants/blood";
import { INDIA_STATES_AND_UTS, getDistrictsForState } from "@/lib/constants/india-locations";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-provider";

export function BloodSearchWidget({
  initialValues,
  compact = false,
  onSearchSubmit,
}: {
  initialValues?: {
    bloodGroup?: string;
    componentCode?: string;
    state?: string;
    district?: string;
    cityOrPincode?: string;
    unitsRequired?: string;
    maxDistanceKm?: string;
  };
  compact?: boolean;
  onSearchSubmit?: (params: URLSearchParams) => void;
}) {
  const router = useRouter();
  const { t } = useApp();

  const [bloodGroup, setBloodGroup] = useState(initialValues?.bloodGroup || "ALL");
  const [componentCode, setComponentCode] = useState(initialValues?.componentCode || "ALL");
  const [state, setState] = useState(initialValues?.state || "ALL");
  const [district, setDistrict] = useState(initialValues?.district || "ALL");
  const [cityOrPincode, setCityOrPincode] = useState(initialValues?.cityOrPincode || "");
  const [unitsRequired, setUnitsRequired] = useState(initialValues?.unitsRequired || "1");
  const [maxDistanceKm, setMaxDistanceKm] = useState(initialValues?.maxDistanceKm || "");

  const districts = useMemo(
    () => (state !== "ALL" ? getDistrictsForState(state) : []),
    [state]
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (bloodGroup !== "ALL") params.set("bloodGroup", bloodGroup);
    if (componentCode !== "ALL") params.set("componentCode", componentCode);
    if (state !== "ALL") params.set("state", state);
    if (district !== "ALL") params.set("district", district);
    if (cityOrPincode.trim()) params.set("cityOrPincode", cityOrPincode.trim());
    if (unitsRequired) params.set("unitsRequired", unitsRequired);
    if (maxDistanceKm) params.set("maxDistanceKm", maxDistanceKm);

    if (onSearchSubmit) {
      onSearchSubmit(params);
    } else {
      router.push(`/find-blood?${params.toString()}`);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Blood Group
          </label>
          <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} aria-label="Blood Group">
            <option value="ALL">All Blood Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Blood Component
          </label>
          <Select value={componentCode} onChange={(e) => setComponentCode(e.target.value)} aria-label="Blood Component">
            <option value="ALL">All Components</option>
            {STANDARD_BLOOD_COMPONENTS.map((comp) => (
              <option key={comp.code} value={comp.code}>
                {comp.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            State / Union Territory
          </label>
          <Select
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setDistrict("ALL");
            }}
            aria-label="State"
          >
            <option value="ALL">All States & UTs</option>
            {INDIA_STATES_AND_UTS.map((s) => (
              <option key={s.state} value={s.state}>
                {s.state}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            District
          </label>
          <Select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            disabled={state === "ALL"}
            aria-label="District"
          >
            <option value="ALL">{state === "ALL" ? "Select State first" : "All Districts"}</option>
            {districts.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            City / PIN Code
          </label>
          <Input
            placeholder="e.g. New Delhi or 110029"
            value={cityOrPincode}
            onChange={(e) => setCityOrPincode(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Required Units
            </label>
            <Input
              type="number"
              min={1}
              max={20}
              value={unitsRequired}
              onChange={(e) => setUnitsRequired(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Distance
            </label>
            <Select value={maxDistanceKm} onChange={(e) => setMaxDistanceKm(e.target.value)} aria-label="Distance">
              <option value="">Any KM</option>
              <option value="5">5 KM</option>
              <option value="10">10 KM</option>
              <option value="25">25 KM</option>
              <option value="50">50 KM</option>
            </Select>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" className="flex-1 sm:flex-none">
          <Search className="h-4 w-4" />
          {t("searchButton")}
        </Button>
        {!compact && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => router.push("/patient/emergency-request")}
            className="border-[#C62828] text-[#C62828] hover:bg-red-50"
          >
            <AlertCircle className="h-4 w-4" />
            Emergency Blood Request
          </Button>
        )}
      </div>
    </form>
  );
}
