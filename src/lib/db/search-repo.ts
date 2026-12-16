import crypto from "node:crypto";
import { getSqliteDb } from "@/lib/db/sqlite";
import { findCoordinatesForLocation, haversineDistanceKm } from "@/lib/constants/india-locations";
import type { PublicDonorSummary } from "@/types/database";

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

function getStaleHoursSetting(): number {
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

export function searchBloodInventory(params: BloodSearchParams): BloodSearchResultRow[] {
  const db = getSqliteDb();
  const staleHours = getStaleHoursSetting();
  const staleCutoffMs = Date.now() - staleHours * 60 * 60 * 1000;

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
      bi.id as inventory_id,
      bb.id as blood_bank_id,
      bb.centre_name,
      bb.centre_type,
      bb.verification_status,
      bb.full_address,
      bb.city,
      bb.district,
      bb.state,
      bb.pincode,
      bb.official_phone,
      bb.latitude,
      bb.longitude,
      bi.blood_group,
      bc.id as component_id,
      bc.code as component_code,
      bc.name as component_name,
      bi.available_units,
      bi.availability_status,
      bi.confirmation_type,
      bi.last_confirmed_at,
      bi.is_demo_data,
      pc.applicable_charge_inr,
      pc.last_verified_date as charge_verified_date
    FROM blood_inventory bi
    JOIN blood_banks bb ON bb.id = bi.blood_bank_id
    JOIN blood_components bc ON bc.id = bi.component_id
    LEFT JOIN processing_charges pc ON pc.blood_bank_id = bb.id AND pc.component_id = bc.id
    WHERE ${conditions.join(" AND ")}
    ORDER BY bi.confirmation_type DESC, bi.last_confirmed_at DESC, bi.available_units DESC
  `;

  const rows = db.prepare(sql).all(...args) as Array<{
    inventory_id: string;
    blood_bank_id: string;
    centre_name: string;
    centre_type: string;
    verification_status: string;
    full_address: string;
    city: string;
    district: string;
    state: string;
    pincode: string;
    official_phone: string;
    latitude: number | null;
    longitude: number | null;
    blood_group: string;
    component_id: string;
    component_code: string;
    component_name: string;
    available_units: number;
    availability_status: string;
    confirmation_type: "reported" | "verified_realtime_update";
    last_confirmed_at: string;
    is_demo_data: number;
    applicable_charge_inr: number | null;
    charge_verified_date: string | null;
  }>;

  const refCoords = findCoordinatesForLocation(params.state, params.district);

  const mapped: BloodSearchResultRow[] = rows
    .map((r) => {
      const distanceKm =
        refCoords && r.latitude != null && r.longitude != null
          ? haversineDistanceKm(refCoords.lat, refCoords.lng, r.latitude, r.longitude)
          : null;
      const confirmedMs = Date.parse(r.last_confirmed_at);
      const isOutdated = Number.isNaN(confirmedMs) ? true : confirmedMs < staleCutoffMs;

      return {
        inventoryId: r.inventory_id,
        bloodBankId: r.blood_bank_id,
        centreName: r.centre_name,
        centreType: r.centre_type,
        verificationStatus: r.verification_status,
        fullAddress: r.full_address,
        city: r.city,
        district: r.district,
        state: r.state,
        pincode: r.pincode,
        officialPhone: r.official_phone,
        latitude: r.latitude,
        longitude: r.longitude,
        distanceKm,
        bloodGroup: r.blood_group,
        componentId: r.component_id,
        componentCode: r.component_code,
        componentName: r.component_name,
        availableUnits: r.available_units,
        availabilityStatus: r.availability_status,
        confirmationType: r.confirmation_type,
        lastConfirmedAt: r.last_confirmed_at,
        isOutdated,
        applicableChargeInr: r.applicable_charge_inr,
        chargeVerifiedDate: r.charge_verified_date,
        isDemoData: Boolean(r.is_demo_data),
      };
    })
    .filter((item) => {
      if (params.maxDistanceKm && item.distanceKm != null) {
        return item.distanceKm <= params.maxDistanceKm;
      }
      return true;
    });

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

export function listVerifiedBloodBanks(filters?: { state?: string; district?: string; search?: string }) {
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

/**
 * Public Donor Finder — STRICT PRIVACY ENFORCEMENT:
 * Never returns donor mobile_number, email, full residential address, or exact coordinates.
 */
export function searchPublicDonors(params: {
  bloodGroup?: string;
  state?: string;
  district?: string;
  availableOnly?: boolean;
  rareOnly?: boolean;
  maxDistanceKm?: number;
}): PublicDonorSummary[] {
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
        d.id as donor_id,
        p.full_name,
        d.blood_group,
        d.blood_group_verified,
        d.rh_subtype,
        d.extended_phenotype,
        d.city,
        d.district,
        d.state,
        d.approx_area_label,
        d.approx_lat,
        d.approx_lng,
        da.is_available,
        da.paused_until,
        dc.emergency_alert_consent,
        dc.rare_registry_consent,
        d.medical_screening_note,
        d.is_demo_data
      FROM donors d
      JOIN profiles p ON p.id = d.user_id
      JOIN donor_availability da ON da.donor_id = d.id
      JOIN donor_consent dc ON dc.donor_id = d.id
      WHERE ${conditions.join(" AND ")}
      ORDER BY da.is_available DESC, d.blood_group_verified DESC`
    )
    .all(...args) as Array<{
    donor_id: string;
    full_name: string;
    blood_group: string;
    blood_group_verified: number;
    rh_subtype: string | null;
    extended_phenotype: string | null;
    city: string;
    district: string;
    state: string;
    approx_area_label: string | null;
    approx_lat: number | null;
    approx_lng: number | null;
    is_available: number;
    paused_until: string | null;
    emergency_alert_consent: number;
    rare_registry_consent: number;
    medical_screening_note: string;
    is_demo_data: number;
  }>;

  const refCoords = findCoordinatesForLocation(params.state, params.district);

  return rows
    .map((r) => {
      const initials = r.full_name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join(".");
      const distanceKm =
        refCoords && r.approx_lat != null && r.approx_lng != null
          ? haversineDistanceKm(refCoords.lat, refCoords.lng, r.approx_lat, r.approx_lng)
          : null;
      return {
        donor_id: r.donor_id,
        display_initials: `${initials || "V.D"}.`,
        blood_group: r.blood_group,
        blood_group_verified: Boolean(r.blood_group_verified),
        rh_subtype: r.rh_subtype,
        extended_phenotype: r.extended_phenotype,
        city: r.city,
        district: r.district,
        state: r.state,
        approx_area_label: r.approx_area_label,
        approx_lat: r.approx_lat,
        approx_lng: r.approx_lng,
        distance_km: distanceKm,
        is_available: Boolean(r.is_available) && (!r.paused_until || Date.parse(r.paused_until) <= Date.now()),
        paused_until: r.paused_until,
        emergency_alert_consent: Boolean(r.emergency_alert_consent),
        rare_registry_consent: Boolean(r.rare_registry_consent),
        medical_screening_note: r.medical_screening_note,
        is_demo_data: Boolean(r.is_demo_data),
      };
    })
    .filter((d) => {
      if (params.maxDistanceKm && d.distance_km != null) {
        return d.distance_km <= params.maxDistanceKm;
      }
      return true;
    });
}

export function listPublicBloodDonationCamps() {
  const db = getSqliteDb();
  return db
    .prepare(
      `SELECT id, title, organizer_name, venue, city, district, state, pincode, camp_date, start_time, end_time, contact_phone, is_verified, is_demo_data
       FROM blood_donation_camps
       ORDER BY camp_date ASC`
    )
    .all();
}

export function listPublicProcessingCharges() {
  const db = getSqliteDb();
  return db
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

export function listBloodComponents() {
  const db = getSqliteDb();
  return db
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
