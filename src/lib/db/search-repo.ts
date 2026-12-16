import crypto from "node:crypto";
import { getSqliteDb } from "@/lib/db/sqlite";
import { findCoordinatesForLocation, haversineDistanceKm } from "@/lib/constants/india-locations";
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/clients";
import type { PublicDonorSummary } from "@/types/database";

function sbAdmin() {
  return isSupabaseAdminConfigured() ? createSupabaseAdminClient() : null;
}

export interface BloodSearchParams {
  bloodGroup?: string;
  componentCode?: string;
  state?: string;
  district?: string;
  cityOrPincode?: string;
  unitsRequired?: number;
  maxDistanceKm?: number;
  userId?: string | null;
}

export interface BloodSearchResultRow {
  inventoryId: string;
  bloodBankId: string;
  centreName: string;
  centreType: string;
  verificationStatus: string;
  fullAddress: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  officialPhone: string;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  bloodGroup: string;
  componentId: string;
  componentCode: string;
  componentName: string;
  availableUnits: number;
  availabilityStatus: string;
  confirmationType: "reported" | "verified_realtime_update";
  lastConfirmedAt: string;
  isOutdated: boolean;
  applicableChargeInr: number | null;
  chargeVerifiedDate: string | null;
  isDemoData: boolean;
}

async function getStaleHoursSetting(): Promise<number> {
  const sb = sbAdmin();
  if (sb) {
    const { data } = await sb.from("platform_settings").select("value").eq("key", "stock_stale_hours").maybeSingle();
    const num = Number(data?.value);
    return Number.isFinite(num) && num > 0 ? num : 24;
  }

  const db = getSqliteDb();
  const row = db
    .prepare("SELECT value FROM platform_settings WHERE key = 'stock_stale_hours'")
    .get() as { value: string } | undefined;
  if (!row) return 24;
  try {
    const parsed = Number(JSON.parse(row.value));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 24;
  } catch {
    return 24;
  }
}

export async function searchBloodInventory(params: BloodSearchParams): Promise<BloodSearchResultRow[]> {
  const staleHours = await getStaleHoursSetting();
  const staleCutoffMs = Date.now() - staleHours * 60 * 60 * 1000;
  const refCoords = findCoordinatesForLocation(params.state, params.district);
  const sb = sbAdmin();

  let mapped: BloodSearchResultRow[] = [];

  if (sb) {
    let query = sb
      .from("blood_inventory")
      .select(
        `id, blood_bank_id, blood_group, component_id, available_units, availability_status, confirmation_type, last_confirmed_at, is_demo_data, processing_status,
         blood_banks!inner(id, centre_name, centre_type, verification_status, full_address, city, district, state, pincode, official_phone, latitude, longitude, deleted_at),
         blood_components!inner(id, code, name)`
      )
      .is("deleted_at", null)
      .neq("availability_status", "expired")
      .neq("processing_status", "expired")
      .eq("blood_banks.verification_status", "verified")
      .is("blood_banks.deleted_at", null);

    if (params.bloodGroup && params.bloodGroup !== "ALL") query = query.eq("blood_group", params.bloodGroup);
    if (params.unitsRequired && params.unitsRequired > 0) query = query.gte("available_units", params.unitsRequired);

    const { data: rows } = await query;
    const { data: charges } = await sb.from("processing_charges").select("blood_bank_id, component_id, applicable_charge_inr, last_verified_date");

    const chargeMap = new Map<string, { charge: number; date: string }>();
    for (const c of charges ?? []) {
      chargeMap.set(`${c.blood_bank_id}:${c.component_id}`, {
        charge: Number(c.applicable_charge_inr),
        date: String(c.last_verified_date),
      });
    }

    mapped = (rows ?? [])
      .map((r) => {
        const bb = r.blood_banks as unknown as Record<string, unknown>;
        const bc = r.blood_components as unknown as Record<string, unknown>;
        if (params.componentCode && params.componentCode !== "ALL" && bc.code !== params.componentCode) return null;
        if (params.state && params.state !== "ALL" && String(bb.state).toLowerCase() !== params.state.toLowerCase()) return null;
        if (params.district && params.district !== "ALL" && String(bb.district).toLowerCase() !== params.district.toLowerCase()) return null;
        if (params.cityOrPincode && params.cityOrPincode.trim()) {
          const q = params.cityOrPincode.trim().toLowerCase();
          const hit =
            String(bb.city).toLowerCase().includes(q) ||
            String(bb.pincode).includes(q) ||
            String(bb.district).toLowerCase().includes(q);
          if (!hit) return null;
        }

        const lat = bb.latitude != null ? Number(bb.latitude) : null;
        const lng = bb.longitude != null ? Number(bb.longitude) : null;
        const distanceKm = refCoords && lat != null && lng != null ? haversineDistanceKm(refCoords.lat, refCoords.lng, lat, lng) : null;
        const confirmedMs = Date.parse(String(r.last_confirmed_at));
        const isOutdated = Number.isNaN(confirmedMs) ? true : confirmedMs < staleCutoffMs;
        const chargeInfo = chargeMap.get(`${bb.id}:${bc.id}`);

        return {
          inventoryId: String(r.id),
          bloodBankId: String(bb.id),
          centreName: String(bb.centre_name),
          centreType: String(bb.centre_type),
          verificationStatus: String(bb.verification_status),
          fullAddress: String(bb.full_address),
          city: String(bb.city),
          district: String(bb.district),
          state: String(bb.state),
          pincode: String(bb.pincode),
          officialPhone: String(bb.official_phone),
          latitude: lat,
          longitude: lng,
          distanceKm,
          bloodGroup: String(r.blood_group),
          componentId: String(bc.id),
          componentCode: String(bc.code),
          componentName: String(bc.name),
          availableUnits: Number(r.available_units),
          availabilityStatus: String(r.availability_status),
          confirmationType: r.confirmation_type as "reported" | "verified_realtime_update",
          lastConfirmedAt: String(r.last_confirmed_at),
          isOutdated,
          applicableChargeInr: chargeInfo?.charge ?? null,
          chargeVerifiedDate: chargeInfo?.date ?? null,
          isDemoData: Boolean(r.is_demo_data),
        } satisfies BloodSearchResultRow;
      })
      .filter((x): x is BloodSearchResultRow => x !== null)
      .filter((item) => (!params.maxDistanceKm || item.distanceKm == null ? true : item.distanceKm <= params.maxDistanceKm))
      .sort((a, b) => Date.parse(b.lastConfirmedAt) - Date.parse(a.lastConfirmedAt));

    if (params.userId) {
      await sb.from("search_history").insert({
        user_id: params.userId,
        blood_group: params.bloodGroup ?? null,
        component_code: params.componentCode ?? null,
        state: params.state ?? null,
        district: params.district ?? null,
        city_or_pincode: params.cityOrPincode ?? null,
        units_requested: params.unitsRequired ?? null,
        results_count: mapped.length,
      });
    }
    return mapped;
  }

  const db = getSqliteDb();
  const conditions: string[] = [
    "bb.verification_status = 'verified'",
    "bb.deleted_at IS NULL",
    "bi.deleted_at IS NULL",
    "bi.availability_status != 'expired'",
    "bi.processing_status != 'expired'",
  ];
  const args: (string | number)[] = [];

  if (params.bloodGroup && params.bloodGroup !== "ALL") {
    conditions.push("bi.blood_group = ?");
    args.push(params.bloodGroup);
  }
  if (params.componentCode && params.componentCode !== "ALL") {
    conditions.push("bc.code = ?");
    args.push(params.componentCode);
  }
  if (params.state && params.state !== "ALL") {
    conditions.push("LOWER(bb.state) = LOWER(?)");
    args.push(params.state);
  }
  if (params.district && params.district !== "ALL") {
    conditions.push("LOWER(bb.district) = LOWER(?)");
    args.push(params.district);
  }
  if (params.cityOrPincode && params.cityOrPincode.trim()) {
    const q = `%${params.cityOrPincode.trim().toLowerCase()}%`;
    conditions.push("(LOWER(bb.city) LIKE ? OR bb.pincode LIKE ? OR LOWER(bb.district) LIKE ?)");
    args.push(q, q, q);
  }
  if (params.unitsRequired && params.unitsRequired > 0) {
    conditions.push("bi.available_units >= ?");
    args.push(params.unitsRequired);
  }

  const sql = `
    SELECT
      bi.id as inventory_id, bb.id as blood_bank_id, bb.centre_name, bb.centre_type,
      bb.verification_status, bb.full_address, bb.city, bb.district, bb.state, bb.pincode,
      bb.official_phone, bb.latitude, bb.longitude, bi.blood_group,
      bc.id as component_id, bc.code as component_code, bc.name as component_name,
      bi.available_units, bi.availability_status, bi.confirmation_type, bi.last_confirmed_at,
      bi.is_demo_data, pc.applicable_charge_inr, pc.last_verified_date as charge_verified_date
    FROM blood_inventory bi
    JOIN blood_banks bb ON bb.id = bi.blood_bank_id
    JOIN blood_components bc ON bc.id = bi.component_id
    LEFT JOIN processing_charges pc ON pc.blood_bank_id = bb.id AND pc.component_id = bc.id
    WHERE ${conditions.join(" AND ")}
    ORDER BY bi.confirmation_type DESC, bi.last_confirmed_at DESC, bi.available_units DESC
  `;

  const rows = db.prepare(sql).all(...args) as Array<Record<string, unknown>>;

  mapped = rows
    .map((r) => {
      const lat = r.latitude != null ? Number(r.latitude) : null;
      const lng = r.longitude != null ? Number(r.longitude) : null;
      const distanceKm = refCoords && lat != null && lng != null ? haversineDistanceKm(refCoords.lat, refCoords.lng, lat, lng) : null;
      const confirmedMs = Date.parse(String(r.last_confirmed_at));
      const isOutdated = Number.isNaN(confirmedMs) ? true : confirmedMs < staleCutoffMs;

      return {
        inventoryId: String(r.inventory_id),
        bloodBankId: String(r.blood_bank_id),
        centreName: String(r.centre_name),
        centreType: String(r.centre_type),
        verificationStatus: String(r.verification_status),
        fullAddress: String(r.full_address),
        city: String(r.city),
        district: String(r.district),
        state: String(r.state),
        pincode: String(r.pincode),
        officialPhone: String(r.official_phone),
        latitude: lat,
        longitude: lng,
        distanceKm,
        bloodGroup: String(r.blood_group),
        componentId: String(r.component_id),
        componentCode: String(r.component_code),
        componentName: String(r.component_name),
        availableUnits: Number(r.available_units),
        availabilityStatus: String(r.availability_status),
        confirmationType: r.confirmation_type as "reported" | "verified_realtime_update",
        lastConfirmedAt: String(r.last_confirmed_at),
        isOutdated,
        applicableChargeInr: r.applicable_charge_inr != null ? Number(r.applicable_charge_inr) : null,
        chargeVerifiedDate: r.charge_verified_date ? String(r.charge_verified_date) : null,
        isDemoData: Boolean(r.is_demo_data),
      };
    })
    .filter((item) => (!params.maxDistanceKm || item.distanceKm == null ? true : item.distanceKm <= params.maxDistanceKm));

  if (params.userId) {
    db.prepare(`
      INSERT INTO search_history (id, user_id, blood_group, component_code, state, district, city_or_pincode, units_requested, results_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      params.userId,
      params.bloodGroup ?? null,
      params.componentCode ?? null,
      params.state ?? null,
      params.district ?? null,
      params.cityOrPincode ?? null,
      params.unitsRequired ?? null,
      mapped.length
    );
  }

  return mapped;
}

export async function listVerifiedBloodBanks(filters?: { state?: string; district?: string; search?: string }) {
  const sb = sbAdmin();
  if (sb) {
    const { data } = await sb
      .from("blood_banks")
      .select(
        "id, centre_name, centre_type, licence_number, contact_person, official_phone, official_email, full_address, city, district, state, pincode, latitude, longitude, verification_status, operating_hours, is_demo_data, updated_at"
      )
      .eq("verification_status", "verified")
      .is("deleted_at", null)
      .order("centre_name", { ascending: true });

    return (data ?? []).filter((b) => {
      if (filters?.state && filters.state !== "ALL" && b.state.toLowerCase() !== filters.state.toLowerCase()) return false;
      if (filters?.district && filters.district !== "ALL" && b.district.toLowerCase() !== filters.district.toLowerCase()) return false;
      if (filters?.search?.trim()) {
        const q = filters.search.trim().toLowerCase();
        return b.centre_name.toLowerCase().includes(q) || b.city.toLowerCase().includes(q) || b.pincode.includes(q);
      }
      return true;
    });
  }

  const db = getSqliteDb();
  const conditions = ["verification_status = 'verified'", "deleted_at IS NULL"];
  const args: string[] = [];

  if (filters?.state && filters.state !== "ALL") {
    conditions.push("LOWER(state) = LOWER(?)");
    args.push(filters.state);
  }
  if (filters?.district && filters.district !== "ALL") {
    conditions.push("LOWER(district) = LOWER(?)");
    args.push(filters.district);
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    conditions.push("(LOWER(centre_name) LIKE ? OR LOWER(city) LIKE ? OR pincode LIKE ?)");
    args.push(q, q, q);
  }

  return db
    .prepare(
      `SELECT id, centre_name, centre_type, licence_number, contact_person, official_phone, official_email,
              full_address, city, district, state, pincode, latitude, longitude, verification_status,
              operating_hours, is_demo_data, updated_at
       FROM blood_banks
       WHERE ${conditions.join(" AND ")}
       ORDER BY centre_name ASC`
    )
    .all(...args);
}

export async function searchPublicDonors(params: {
  bloodGroup?: string;
  state?: string;
  district?: string;
  availableOnly?: boolean;
  rareOnly?: boolean;
  maxDistanceKm?: number;
}): Promise<PublicDonorSummary[]> {
  const refCoords = findCoordinatesForLocation(params.state, params.district);
  const sb = sbAdmin();

  if (sb) {
    let query = sb
      .from("donors")
      .select(
        `id, blood_group, blood_group_verified, rh_subtype, extended_phenotype, city, district, state, approx_area_label, approx_lat, approx_lng, medical_screening_note, is_demo_data,
         profiles!inner(full_name, is_active, is_suspended, deleted_at),
         donor_availability!inner(is_available, paused_until),
         donor_consent!inner(emergency_alert_consent, directory_listing_consent, rare_registry_consent)`
      )
      .is("deleted_at", null)
      .is("profiles.deleted_at", null)
      .eq("profiles.is_active", true)
      .eq("profiles.is_suspended", false)
      .eq("donor_consent.directory_listing_consent", true);

    if (params.bloodGroup && params.bloodGroup !== "ALL") query = query.eq("blood_group", params.bloodGroup);

    const { data } = await query;
    return (data ?? [])
      .map((r): PublicDonorSummary | null => {
        const p = r.profiles as unknown as Record<string, unknown>;
        const da = r.donor_availability as unknown as Record<string, unknown>;
        const dc = r.donor_consent as unknown as Record<string, unknown>;
        if (params.state && params.state !== "ALL" && String(r.state).toLowerCase() !== params.state.toLowerCase()) return null;
        if (params.district && params.district !== "ALL" && String(r.district).toLowerCase() !== params.district.toLowerCase()) return null;
        const availableNow =
          Boolean(da.is_available) && (!da.paused_until || Date.parse(String(da.paused_until)) <= Date.now());
        if (params.availableOnly && !availableNow) return null;
        if (params.rareOnly && !r.rh_subtype && !r.extended_phenotype) return null;

        const initials = String(p.full_name)
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() ?? "")
          .join(".");
        const lat = r.approx_lat != null ? Number(r.approx_lat) : null;
        const lng = r.approx_lng != null ? Number(r.approx_lng) : null;
        const distanceKm = refCoords && lat != null && lng != null ? haversineDistanceKm(refCoords.lat, refCoords.lng, lat, lng) : null;
        if (params.maxDistanceKm && distanceKm != null && distanceKm > params.maxDistanceKm) return null;

        return {
          donor_id: String(r.id),
          display_initials: `${initials || "V.D"}.`,
          blood_group: String(r.blood_group),
          blood_group_verified: Boolean(r.blood_group_verified),
          rh_subtype: r.rh_subtype ? String(r.rh_subtype) : null,
          extended_phenotype: r.extended_phenotype ? String(r.extended_phenotype) : null,
          city: String(r.city),
          district: String(r.district),
          state: String(r.state),
          approx_area_label: r.approx_area_label ? String(r.approx_area_label) : null,
          approx_lat: lat,
          approx_lng: lng,
          distance_km: distanceKm,
          is_available: availableNow,
          paused_until: da.paused_until ? String(da.paused_until) : null,
          emergency_alert_consent: Boolean(dc.emergency_alert_consent),
          rare_registry_consent: Boolean(dc.rare_registry_consent),
          medical_screening_note: String(r.medical_screening_note),
          is_demo_data: Boolean(r.is_demo_data),
        };
      })
      .filter((x): x is PublicDonorSummary => x !== null);
  }

  const db = getSqliteDb();
  const conditions = [
    "d.deleted_at IS NULL",
    "p.deleted_at IS NULL",
    "p.is_active = 1",
    "p.is_suspended = 0",
    "dc.directory_listing_consent = 1",
  ];
  const args: string[] = [];

  if (params.bloodGroup && params.bloodGroup !== "ALL") {
    conditions.push("d.blood_group = ?");
    args.push(params.bloodGroup);
  }
  if (params.state && params.state !== "ALL") {
    conditions.push("LOWER(d.state) = LOWER(?)");
    args.push(params.state);
  }
  if (params.district && params.district !== "ALL") {
    conditions.push("LOWER(d.district) = LOWER(?)");
    args.push(params.district);
  }
  if (params.availableOnly) {
    conditions.push("da.is_available = 1");
    conditions.push("(da.paused_until IS NULL OR da.paused_until <= datetime('now'))");
  }
  if (params.rareOnly) {
    conditions.push("(d.rh_subtype IS NOT NULL OR d.extended_phenotype IS NOT NULL)");
  }

  const rows = db
    .prepare(
      `SELECT
        d.id as donor_id, p.full_name, d.blood_group, d.blood_group_verified,
        d.rh_subtype, d.extended_phenotype, d.city, d.district, d.state,
        d.approx_area_label, d.approx_lat, d.approx_lng, da.is_available,
        da.paused_until, dc.emergency_alert_consent, dc.rare_registry_consent,
        d.medical_screening_note, d.is_demo_data
      FROM donors d
      JOIN profiles p ON p.id = d.user_id
      JOIN donor_availability da ON da.donor_id = d.id
      JOIN donor_consent dc ON dc.donor_id = d.id
      WHERE ${conditions.join(" AND ")}
      ORDER BY da.is_available DESC, d.blood_group_verified DESC`
    )
    .all(...args) as Array<Record<string, unknown>>;

  return rows
    .map((r) => {
      const initials = String(r.full_name)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join(".");
      const lat = r.approx_lat != null ? Number(r.approx_lat) : null;
      const lng = r.approx_lng != null ? Number(r.approx_lng) : null;
      const distanceKm = refCoords && lat != null && lng != null ? haversineDistanceKm(refCoords.lat, refCoords.lng, lat, lng) : null;
      return {
        donor_id: String(r.donor_id),
        display_initials: `${initials || "V.D"}.`,
        blood_group: String(r.blood_group),
        blood_group_verified: Boolean(r.blood_group_verified),
        rh_subtype: r.rh_subtype ? String(r.rh_subtype) : null,
        extended_phenotype: r.extended_phenotype ? String(r.extended_phenotype) : null,
        city: String(r.city),
        district: String(r.district),
        state: String(r.state),
        approx_area_label: r.approx_area_label ? String(r.approx_area_label) : null,
        approx_lat: lat,
        approx_lng: lng,
        distance_km: distanceKm,
        is_available: Boolean(r.is_available) && (!r.paused_until || Date.parse(String(r.paused_until)) <= Date.now()),
        paused_until: r.paused_until ? String(r.paused_until) : null,
        emergency_alert_consent: Boolean(r.emergency_alert_consent),
        rare_registry_consent: Boolean(r.rare_registry_consent),
        medical_screening_note: String(r.medical_screening_note),
        is_demo_data: Boolean(r.is_demo_data),
      };
    })
    .filter((d) => (!params.maxDistanceKm || d.distance_km == null ? true : d.distance_km <= params.maxDistanceKm));
}

export async function listPublicBloodDonationCamps() {
  const sb = sbAdmin();
  if (sb) {
    const { data } = await sb
      .from("blood_donation_camps")
      .select("id, title, organizer_name, venue, city, district, state, pincode, camp_date, start_time, end_time, contact_phone, is_verified, is_demo_data")
      .order("camp_date", { ascending: true });
    return data ?? [];
  }

  return getSqliteDb()
    .prepare(
      `SELECT id, title, organizer_name, venue, city, district, state, pincode, camp_date, start_time, end_time, contact_phone, is_verified, is_demo_data
       FROM blood_donation_camps ORDER BY camp_date ASC`
    )
    .all();
}

export async function listPublicProcessingCharges() {
  const sb = sbAdmin();
  if (sb) {
    const { data } = await sb
      .from("processing_charges")
      .select(
        `id, applicable_charge_inr, currency, regulatory_note, last_verified_date,
         blood_banks!inner(centre_name, city, state, official_phone, verification_status, deleted_at, is_demo_data),
         blood_components!inner(name)`
      )
      .eq("blood_banks.verification_status", "verified")
      .is("blood_banks.deleted_at", null);

    return (data ?? []).map((r) => {
      const bb = r.blood_banks as unknown as Record<string, unknown>;
      const bc = r.blood_components as unknown as Record<string, unknown>;
      return {
        id: r.id,
        centre_name: bb.centre_name,
        city: bb.city,
        state: bb.state,
        official_phone: bb.official_phone,
        component_name: bc.name,
        applicable_charge_inr: r.applicable_charge_inr,
        currency: r.currency,
        regulatory_note: r.regulatory_note,
        last_verified_date: r.last_verified_date,
        is_demo_data: bb.is_demo_data,
      };
    });
  }

  return getSqliteDb()
    .prepare(
      `SELECT pc.id, bb.centre_name, bb.city, bb.state, bb.official_phone, bc.name as component_name,
              pc.applicable_charge_inr, pc.currency, pc.regulatory_note, pc.last_verified_date, bb.is_demo_data
       FROM processing_charges pc
       JOIN blood_banks bb ON bb.id = pc.blood_bank_id
       JOIN blood_components bc ON bc.id = pc.component_id
       WHERE bb.verification_status = 'verified' AND bb.deleted_at IS NULL
       ORDER BY bb.centre_name ASC, bc.name ASC`
    )
    .all();
}

export async function listBloodComponents() {
  const sb = sbAdmin();
  if (sb) {
    const { data } = await sb
      .from("blood_components")
      .select("id, code, name, name_hi, description, typical_shelf_life_days")
      .eq("is_active", true)
      .order("is_standard", { ascending: false });
    return data ?? [];
  }

  return getSqliteDb()
    .prepare("SELECT id, code, name, name_hi, description, typical_shelf_life_days FROM blood_components WHERE is_active = 1 ORDER BY is_standard DESC, name ASC")
    .all() as Array<{
    id: string;
    code: string;
    name: string;
    name_hi: string | null;
    description: string | null;
    typical_shelf_life_days: number | null;
  }>;
}
