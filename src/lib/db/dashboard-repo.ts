import crypto from "node:crypto";
import { getSqliteDb } from "@/lib/db/sqlite";
import { logAuditEvent } from "@/lib/db/auth-repo";
import { sanitizeText } from "@/lib/security/validation";
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/clients";
import type { SessionUser, VerificationStatus } from "@/types/database";

function sbAdmin() {
  return isSupabaseAdminConfigured() ? createSupabaseAdminClient() : null;
}

export async function getPatientDashboardData(userId: string) {
  const sb = sbAdmin();
  if (sb) {
    const [{ data: profile }, { data: requestsRaw }, { data: notifications }, { data: searchHistory }] =
      await Promise.all([
        sb
          .from("profiles")
          .select("id, full_name, mobile_number, email, preferred_language, city, district, state, pincode, is_demo_data, created_at")
          .eq("id", userId)
          .maybeSingle(),
        sb
          .from("emergency_requests")
          .select("*, blood_components(name), donor_responses(response_status)")
          .eq("requester_user_id", userId)
          .is("deleted_at", null)
          .order("created_at", { ascending: false }),
        sb
          .from("notifications")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(30),
        sb
          .from("search_history")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

    const requests = (requestsRaw ?? []).map((r) => {
      const bc = r.blood_components as unknown as { name?: string } | null;
      const responses = (r.donor_responses as unknown as Array<{ response_status: string }>) ?? [];
      return {
        ...r,
        component_name: bc?.name ?? "",
        accepted_donors_count: responses.filter((x) => x.response_status === "accepted").length,
      };
    });

    return {
      profile: profile ?? null,
      requests,
      notifications: notifications ?? [],
      searchHistory: searchHistory ?? [],
    };
  }

  const db = getSqliteDb();
  const profile = db
    .prepare(
      `SELECT id, full_name, mobile_number, email, preferred_language, city, district, state, pincode, is_demo_data, created_at
       FROM profiles WHERE id = ?`
    )
    .get(userId);

  const requests = db
    .prepare(
      `SELECT er.*, bc.name as component_name,
              (SELECT COUNT(*) FROM donor_responses dr WHERE dr.request_id = er.id AND dr.response_status = 'accepted') as accepted_donors_count
       FROM emergency_requests er
       JOIN blood_components bc ON bc.id = er.component_id
       WHERE er.requester_user_id = ? AND er.deleted_at IS NULL
       ORDER BY er.created_at DESC`
    )
    .all(userId);

  const notifications = db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30")
    .all(userId);

  const searchHistory = db
    .prepare("SELECT * FROM search_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 10")
    .all(userId);

  return { profile, requests, notifications, searchHistory };
}

export async function updateUserProfile(
  userId: string,
  input: {
    fullName?: string;
    email?: string;
    city?: string;
    district?: string;
    state?: string;
    pincode?: string;
    preferredLanguage?: "en" | "hi";
  }
) {
  const sb = sbAdmin();
  if (sb) {
    const patch: Record<string, unknown> = {};
    if (input.fullName) patch.full_name = sanitizeText(input.fullName);
    if (input.email) patch.email = input.email.trim().toLowerCase();
    if (input.city) patch.city = sanitizeText(input.city);
    if (input.district) patch.district = sanitizeText(input.district);
    if (input.state) patch.state = sanitizeText(input.state);
    if (input.pincode) patch.pincode = input.pincode;
    if (input.preferredLanguage) patch.preferred_language = input.preferredLanguage;
    if (Object.keys(patch).length > 0) {
      await sb.from("profiles").update(patch).eq("id", userId);
    }
    return { ok: true as const };
  }

  const db = getSqliteDb();
  db.prepare(`
    UPDATE profiles
    SET full_name = COALESCE(?, full_name),
        email = COALESCE(?, email),
        city = COALESCE(?, city),
        district = COALESCE(?, district),
        state = COALESCE(?, state),
        pincode = COALESCE(?, pincode),
        preferred_language = COALESCE(?, preferred_language),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    input.fullName ? sanitizeText(input.fullName) : null,
    input.email ? input.email.trim().toLowerCase() : null,
    input.city ? sanitizeText(input.city) : null,
    input.district ? sanitizeText(input.district) : null,
    input.state ? sanitizeText(input.state) : null,
    input.pincode ?? null,
    input.preferredLanguage ?? null,
    userId
  );
  return { ok: true as const };
}

export async function getDonorDashboardData(userId: string) {
  const sb = sbAdmin();
  if (sb) {
    const [{ data: profile }, { data: donorRaw }, { data: notificationPrefs }] = await Promise.all([
      sb
        .from("profiles")
        .select("id, full_name, mobile_number, email, preferred_language, city, district, state, pincode, is_demo_data")
        .eq("id", userId)
        .maybeSingle(),
      sb
        .from("donors")
        .select("*, donor_availability(*), donor_consent(*)")
        .eq("user_id", userId)
        .is("deleted_at", null)
        .maybeSingle(),
      sb.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle(),
    ]);

    if (!donorRaw) {
      return { profile, donor: null, incomingRequests: [], donationHistory: [], notificationPrefs };
    }

    const da = Array.isArray(donorRaw.donor_availability) ? donorRaw.donor_availability[0] : donorRaw.donor_availability;
    const dc = Array.isArray(donorRaw.donor_consent) ? donorRaw.donor_consent[0] : donorRaw.donor_consent;
    const donor = {
      ...donorRaw,
      is_available: da?.is_available ?? false,
      paused_until: da?.paused_until ?? null,
      pause_reason: da?.pause_reason ?? null,
      available_days_json: da?.available_days_json ?? [],
      preferred_time_window: da?.preferred_time_window ?? "anytime",
      next_reminder_date: da?.next_reminder_date ?? null,
      emergency_alert_consent: dc?.emergency_alert_consent ?? false,
      directory_listing_consent: dc?.directory_listing_consent ?? true,
      masked_contact_consent: dc?.masked_contact_consent ?? true,
      rare_registry_consent: dc?.rare_registry_consent ?? false,
    };

    const [{ data: responsesRaw }, { data: history }] = await Promise.all([
      sb
        .from("donor_responses")
        .select("id, request_id, notification_radius_km, response_status, responded_at, donor_note, created_at, emergency_requests!inner(request_code, blood_group, units_required, urgency_level, hospital_name, city, district, state, status, created_at, deleted_at, blood_components(name))")
        .eq("donor_id", donor.id)
        .is("emergency_requests.deleted_at", null)
        .order("created_at", { ascending: false }),
      sb
        .from("donor_history")
        .select("*")
        .eq("donor_id", donor.id)
        .order("donation_date", { ascending: false }),
    ]);

    const incomingRequests = (responsesRaw ?? []).map((r) => {
      const er = r.emergency_requests as unknown as Record<string, unknown>;
      const bc = er?.blood_components as unknown as { name?: string } | null;
      return {
        response_id: r.id,
        request_id: r.request_id,
        notification_radius_km: r.notification_radius_km,
        response_status: r.response_status,
        responded_at: r.responded_at,
        donor_note: r.donor_note,
        request_code: er?.request_code,
        blood_group: er?.blood_group,
        units_required: er?.units_required,
        urgency_level: er?.urgency_level,
        hospital_name: er?.hospital_name,
        city: er?.city,
        district: er?.district,
        state: er?.state,
        request_status: er?.status,
        requested_at: er?.created_at,
        component_name: bc?.name ?? "",
      };
    });

    return { profile, donor, incomingRequests, donationHistory: history ?? [], notificationPrefs };
  }

  const db = getSqliteDb();
  const profile = db
    .prepare(
      `SELECT id, full_name, mobile_number, email, preferred_language, city, district, state, pincode, is_demo_data
       FROM profiles WHERE id = ?`
    )
    .get(userId);

  const donor = db
    .prepare(
      `SELECT d.*, da.is_available, da.paused_until, da.pause_reason, da.available_days_json, da.preferred_time_window, da.next_reminder_date,
              dc.emergency_alert_consent, dc.directory_listing_consent, dc.masked_contact_consent, dc.rare_registry_consent
       FROM donors d
       JOIN donor_availability da ON da.donor_id = d.id
       JOIN donor_consent dc ON dc.donor_id = d.id
       WHERE d.user_id = ? AND d.deleted_at IS NULL`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!donor) return { profile, donor: null, incomingRequests: [], donationHistory: [], notificationPrefs: null };

  const incomingRequests = db
    .prepare(
      `SELECT dr.id as response_id, dr.request_id, dr.notification_radius_km, dr.response_status, dr.responded_at, dr.donor_note,
              er.request_code, er.blood_group, er.units_required, er.urgency_level, er.hospital_name, er.city, er.district, er.state, er.status as request_status, er.created_at as requested_at,
              bc.name as component_name
       FROM donor_responses dr
       JOIN emergency_requests er ON er.id = dr.request_id
       JOIN blood_components bc ON bc.id = er.component_id
       WHERE dr.donor_id = ? AND er.deleted_at IS NULL
       ORDER BY dr.created_at DESC`
    )
    .all(String(donor.id));

  const donationHistory = db
    .prepare("SELECT * FROM donor_history WHERE donor_id = ? ORDER BY donation_date DESC")
    .all(String(donor.id));

  const notificationPrefs = db
    .prepare("SELECT * FROM notification_preferences WHERE user_id = ?")
    .get(userId);

  return { profile, donor, incomingRequests, donationHistory, notificationPrefs };
}

export async function updateDonorSettings(
  userId: string,
  input: {
    isAvailable?: boolean;
    pausedUntil?: string | null;
    pauseReason?: string | null;
    lastDonationDate?: string | null;
    nextReminderDate?: string | null;
    emergencyAlertConsent?: boolean;
    directoryListingConsent?: boolean;
    rareRegistryConsent?: boolean;
    rhSubtype?: string | null;
    extendedPhenotype?: string | null;
    city?: string;
    district?: string;
    state?: string;
    pincode?: string;
    approxAreaLabel?: string;
  }
) {
  const sb = sbAdmin();
  if (sb) {
    const { data: donor } = await sb.from("donors").select("id").eq("user_id", userId).maybeSingle();
    if (!donor) return { ok: false as const, error: "Donor record not found." };

    const donorPatch: Record<string, unknown> = {};
    if (input.lastDonationDate !== undefined) donorPatch.last_donation_date = input.lastDonationDate;
    if (input.rhSubtype !== undefined) donorPatch.rh_subtype = input.rhSubtype ? sanitizeText(input.rhSubtype) : null;
    if (input.extendedPhenotype !== undefined) donorPatch.extended_phenotype = input.extendedPhenotype ? sanitizeText(input.extendedPhenotype) : null;
    if (input.city) donorPatch.city = sanitizeText(input.city);
    if (input.district) donorPatch.district = sanitizeText(input.district);
    if (input.state) donorPatch.state = sanitizeText(input.state);
    if (input.pincode) donorPatch.pincode = input.pincode;
    if (input.approxAreaLabel) donorPatch.approx_area_label = sanitizeText(input.approxAreaLabel);
    if (Object.keys(donorPatch).length > 0) await sb.from("donors").update(donorPatch).eq("id", donor.id);

    const availPatch: Record<string, unknown> = {};
    if (input.isAvailable !== undefined) availPatch.is_available = input.isAvailable;
    if (input.pausedUntil !== undefined) availPatch.paused_until = input.pausedUntil;
    if (input.pauseReason !== undefined) availPatch.pause_reason = input.pauseReason ? sanitizeText(input.pauseReason) : null;
    if (input.nextReminderDate !== undefined) availPatch.next_reminder_date = input.nextReminderDate;
    if (Object.keys(availPatch).length > 0) await sb.from("donor_availability").update(availPatch).eq("donor_id", donor.id);

    const consentPatch: Record<string, unknown> = {};
    if (input.emergencyAlertConsent !== undefined) consentPatch.emergency_alert_consent = input.emergencyAlertConsent;
    if (input.directoryListingConsent !== undefined) consentPatch.directory_listing_consent = input.directoryListingConsent;
    if (input.rareRegistryConsent !== undefined) consentPatch.rare_registry_consent = input.rareRegistryConsent;
    if (Object.keys(consentPatch).length > 0) await sb.from("donor_consent").update(consentPatch).eq("donor_id", donor.id);

    return { ok: true as const };
  }

  const db = getSqliteDb();
  const donor = db.prepare("SELECT id FROM donors WHERE user_id = ?").get(userId) as { id: string } | undefined;
  if (!donor) return { ok: false as const, error: "Donor record not found." };

  db.exec("BEGIN");
  try {
    db.prepare(`
      UPDATE donors
      SET last_donation_date = COALESCE(?, last_donation_date),
          rh_subtype = COALESCE(?, rh_subtype),
          extended_phenotype = COALESCE(?, extended_phenotype),
          city = COALESCE(?, city),
          district = COALESCE(?, district),
          state = COALESCE(?, state),
          pincode = COALESCE(?, pincode),
          approx_area_label = COALESCE(?, approx_area_label),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      input.lastDonationDate === undefined ? null : input.lastDonationDate,
      input.rhSubtype === undefined ? null : input.rhSubtype ? sanitizeText(input.rhSubtype) : null,
      input.extendedPhenotype === undefined ? null : input.extendedPhenotype ? sanitizeText(input.extendedPhenotype) : null,
      input.city ? sanitizeText(input.city) : null,
      input.district ? sanitizeText(input.district) : null,
      input.state ? sanitizeText(input.state) : null,
      input.pincode ?? null,
      input.approxAreaLabel ? sanitizeText(input.approxAreaLabel) : null,
      donor.id
    );

    db.prepare(`
      UPDATE donor_availability
      SET is_available = COALESCE(?, is_available),
          paused_until = CASE WHEN ? = 1 THEN ? ELSE paused_until END,
          pause_reason = CASE WHEN ? = 1 THEN ? ELSE pause_reason END,
          next_reminder_date = COALESCE(?, next_reminder_date),
          updated_at = datetime('now')
      WHERE donor_id = ?
    `).run(
      input.isAvailable === undefined ? null : input.isAvailable ? 1 : 0,
      input.pausedUntil !== undefined ? 1 : 0,
      input.pausedUntil ?? null,
      input.pauseReason !== undefined ? 1 : 0,
      input.pauseReason ? sanitizeText(input.pauseReason) : null,
      input.nextReminderDate ?? null,
      donor.id
    );

    db.prepare(`
      UPDATE donor_consent
      SET emergency_alert_consent = COALESCE(?, emergency_alert_consent),
          directory_listing_consent = COALESCE(?, directory_listing_consent),
          rare_registry_consent = COALESCE(?, rare_registry_consent),
          updated_at = datetime('now')
      WHERE donor_id = ?
    `).run(
      input.emergencyAlertConsent === undefined ? null : input.emergencyAlertConsent ? 1 : 0,
      input.directoryListingConsent === undefined ? null : input.directoryListingConsent ? 1 : 0,
      input.rareRegistryConsent === undefined ? null : input.rareRegistryConsent ? 1 : 0,
      donor.id
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed to update settings" };
  }

  return { ok: true as const };
}

export async function addDonorHistoryEntry(
  userId: string,
  input: { donationDate: string; centreName: string; componentDonated: string; notes?: string }
) {
  const sb = sbAdmin();
  if (sb) {
    const { data: donor } = await sb
      .from("donors")
      .select("id, total_reported_donations")
      .eq("user_id", userId)
      .maybeSingle();
    if (!donor) return { ok: false as const, error: "Donor profile not found." };

    await sb.from("donor_history").insert({
      donor_id: donor.id,
      donation_date: input.donationDate,
      centre_name: sanitizeText(input.centreName),
      component_donated: sanitizeText(input.componentDonated),
      units_donated: 1,
      verified_by_centre: false,
      notes: input.notes ? sanitizeText(input.notes) : null,
    });
    await sb
      .from("donors")
      .update({
        last_donation_date: input.donationDate,
        total_reported_donations: Number(donor.total_reported_donations || 0) + 1,
      })
      .eq("id", donor.id);
    return { ok: true as const };
  }

  const db = getSqliteDb();
  const donor = db.prepare("SELECT id FROM donors WHERE user_id = ?").get(userId) as { id: string } | undefined;
  if (!donor) return { ok: false as const, error: "Donor profile not found." };

  db.exec("BEGIN");
  try {
    db.prepare(`
      INSERT INTO donor_history (id, donor_id, donation_date, centre_name, component_donated, units_donated, verified_by_centre, notes)
      VALUES (?, ?, ?, ?, ?, 1, 0, ?)
    `).run(
      crypto.randomUUID(),
      donor.id,
      input.donationDate,
      sanitizeText(input.centreName),
      sanitizeText(input.componentDonated),
      input.notes ? sanitizeText(input.notes) : null
    );
    db.prepare(
      `UPDATE donors SET last_donation_date = ?, total_reported_donations = total_reported_donations + 1, updated_at = datetime('now') WHERE id = ?`
    ).run(input.donationDate, donor.id);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed to save history" };
  }
  return { ok: true as const };
}

export async function getInstitutionDashboardData(userId: string) {
  const sb = sbAdmin();
  if (sb) {
    const [{ data: bloodBank }, { data: hospital }] = await Promise.all([
      sb.from("blood_banks").select("*").eq("admin_user_id", userId).is("deleted_at", null).limit(1).maybeSingle(),
      sb.from("hospitals").select("*").eq("admin_user_id", userId).is("deleted_at", null).limit(1).maybeSingle(),
    ]);

    if (!bloodBank && !hospital) {
      return { bloodBank: null, hospital: null, inventory: [], history: [], charges: [], documents: [], incomingRequests: [] };
    }

    const bankId = bloodBank?.id ?? null;
    const stateFilter = String((bloodBank ?? hospital)?.state ?? "");

    const [invRes, histRes, chargesRes, docsRes, reqsRes] = await Promise.all([
      bankId
        ? sb
            .from("blood_inventory")
            .select("*, blood_components(name, code)")
            .eq("blood_bank_id", bankId)
            .is("deleted_at", null)
            .order("blood_group")
        : Promise.resolve({ data: [] }),
      bankId
        ? sb
            .from("inventory_history")
            .select("*, profiles(full_name), blood_inventory(blood_group, blood_components(name))")
            .eq("blood_bank_id", bankId)
            .order("created_at", { ascending: false })
            .limit(40)
        : Promise.resolve({ data: [] }),
      bankId
        ? sb.from("processing_charges").select("*, blood_components(name, code)").eq("blood_bank_id", bankId)
        : Promise.resolve({ data: [] }),
      bankId
        ? sb.from("institution_documents").select("*").eq("blood_bank_id", bankId).order("created_at", { ascending: false })
        : hospital
        ? sb.from("institution_documents").select("*").eq("hospital_id", hospital.id).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      sb
        .from("emergency_requests")
        .select("*, blood_components(name)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    const inventory = (invRes.data ?? []).map((r) => {
      const bc = r.blood_components as unknown as { name?: string; code?: string } | null;
      return { ...r, component_name: bc?.name, component_code: bc?.code };
    });

    const history = (histRes.data ?? []).map((h) => {
      const p = h.profiles as unknown as { full_name?: string } | null;
      const bi = h.blood_inventory as unknown as { blood_group?: string; blood_components?: { name?: string } | null } | null;
      return {
        ...h,
        changed_by_name: p?.full_name ?? "Staff",
        blood_group: bi?.blood_group ?? "",
        component_name: bi?.blood_components?.name ?? "",
      };
    });

    const charges = (chargesRes.data ?? []).map((c) => {
      const bc = c.blood_components as unknown as { name?: string; code?: string } | null;
      return { ...c, component_name: bc?.name, component_code: bc?.code };
    });

    const incomingRequests = (reqsRes.data ?? [])
      .filter((r) => r.assigned_blood_bank_id === bankId || String(r.state).toLowerCase() === stateFilter.toLowerCase())
      .map((r) => ({ ...r, component_name: (r.blood_components as unknown as { name?: string } | null)?.name ?? "" }));

    return {
      bloodBank,
      hospital,
      inventory,
      history,
      charges,
      documents: docsRes.data ?? [],
      incomingRequests,
    };
  }

  const db = getSqliteDb();
  const bloodBank = db
    .prepare("SELECT * FROM blood_banks WHERE admin_user_id = ? AND deleted_at IS NULL LIMIT 1")
    .get(userId) as Record<string, unknown> | undefined;

  const hospital = db
    .prepare("SELECT * FROM hospitals WHERE admin_user_id = ? AND deleted_at IS NULL LIMIT 1")
    .get(userId) as Record<string, unknown> | undefined;

  if (!bloodBank && !hospital) {
    return { bloodBank: null, hospital: null, inventory: [], history: [], charges: [], documents: [], incomingRequests: [] };
  }

  const bankId = bloodBank ? String(bloodBank.id) : null;
  const inventory = bankId
    ? db
        .prepare(
          `SELECT bi.*, bc.name as component_name, bc.code as component_code
           FROM blood_inventory bi
           JOIN blood_components bc ON bc.id = bi.component_id
           WHERE bi.blood_bank_id = ? AND bi.deleted_at IS NULL
           ORDER BY bi.blood_group ASC, bc.name ASC`
        )
        .all(bankId)
    : [];

  const history = bankId
    ? db
        .prepare(
          `SELECT ih.*, p.full_name as changed_by_name, bi.blood_group, bc.name as component_name
           FROM inventory_history ih
           JOIN blood_inventory bi ON bi.id = ih.inventory_id
           JOIN blood_components bc ON bc.id = bi.component_id
           JOIN profiles p ON p.id = ih.changed_by
           WHERE ih.blood_bank_id = ?
           ORDER BY ih.created_at DESC LIMIT 40`
        )
        .all(bankId)
    : [];

  const charges = bankId
    ? db
        .prepare(
          `SELECT pc.*, bc.name as component_name, bc.code as component_code
           FROM processing_charges pc
           JOIN blood_components bc ON bc.id = pc.component_id
           WHERE pc.blood_bank_id = ?
           ORDER BY bc.name ASC`
        )
        .all(bankId)
    : [];

  const documents = bankId
    ? db.prepare("SELECT * FROM institution_documents WHERE blood_bank_id = ? ORDER BY created_at DESC").all(bankId)
    : hospital
    ? db.prepare("SELECT * FROM institution_documents WHERE hospital_id = ? ORDER BY created_at DESC").all(String(hospital.id))
    : [];

  const stateFilter = String((bloodBank ?? hospital)?.state ?? "");
  const incomingRequests = db
    .prepare(
      `SELECT er.*, bc.name as component_name
       FROM emergency_requests er
       JOIN blood_components bc ON bc.id = er.component_id
       WHERE er.deleted_at IS NULL
         AND (er.assigned_blood_bank_id = ? OR LOWER(er.state) = LOWER(?))
       ORDER BY er.created_at DESC LIMIT 30`
    )
    .all(bankId ?? "__none__", stateFilter);

  return { bloodBank, hospital, inventory, history, charges, documents, incomingRequests };
}

export async function addOrUpdateBloodInventory(
  user: SessionUser,
  input: {
    inventoryId?: string;
    bloodGroup: string;
    componentId: string;
    availableUnits: number;
    collectionDate?: string;
    expiryDate?: string;
    processingStatus?: string;
    availabilityStatus?: string;
    confirmationType?: "reported" | "verified_realtime_update";
    reason?: string;
  }
) {
  if (input.availableUnits < 0) {
    return { ok: false as const, error: "Available units cannot be negative." };
  }
  const nowIso = new Date().toISOString();
  const computedAvailability =
    input.availabilityStatus ||
    (input.availableUnits === 0 ? "unavailable" : input.availableUnits <= 3 ? "low_stock" : "available");

  const sb = sbAdmin();
  if (sb) {
    const { data: bank } = await sb
      .from("blood_banks")
      .select("id, verification_status, centre_name")
      .eq("admin_user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (!bank) return { ok: false as const, error: "Blood bank profile not found." };
    if (bank.verification_status !== "verified") {
      return { ok: false as const, error: "Only Super Admin verified blood centres can publish official stock information." };
    }

    if (input.inventoryId) {
      const { data: existing } = await sb
        .from("blood_inventory")
        .select("id, blood_bank_id, available_units")
        .eq("id", input.inventoryId)
        .is("deleted_at", null)
        .maybeSingle();
      if (!existing) return { ok: false as const, error: "Inventory item not found." };
      if (existing.blood_bank_id !== bank.id) {
        return { ok: false as const, error: "Forbidden: You cannot modify another blood bank's inventory." };
      }

      await sb
        .from("blood_inventory")
        .update({
          available_units: input.availableUnits,
          ...(input.collectionDate ? { collection_date: input.collectionDate } : {}),
          ...(input.expiryDate ? { expiry_date: input.expiryDate } : {}),
          ...(input.processingStatus ? { processing_status: input.processingStatus } : {}),
          availability_status: computedAvailability,
          confirmation_type: input.confirmationType ?? "verified_realtime_update",
          last_confirmed_at: nowIso,
          updated_by: user.id,
        })
        .eq("id", existing.id);

      const actionType =
        input.availableUnits > existing.available_units
          ? "incremented"
          : input.availableUnits < existing.available_units
          ? "decremented"
          : "confirmed_update";

      await sb.from("inventory_history").insert({
        inventory_id: existing.id,
        blood_bank_id: bank.id,
        action_type: actionType,
        previous_units: existing.available_units,
        new_units: input.availableUnits,
        changed_by: user.id,
        reason: input.reason ? sanitizeText(input.reason) : "Inventory updated by blood centre",
      });

      return { ok: true as const, inventoryId: existing.id };
    } else {
      const invId = crypto.randomUUID();
      const { error } = await sb.from("blood_inventory").insert({
        id: invId,
        blood_bank_id: bank.id,
        blood_group: input.bloodGroup,
        component_id: input.componentId,
        available_units: input.availableUnits,
        collection_date: input.collectionDate ?? null,
        expiry_date: input.expiryDate ?? null,
        processing_status: input.processingStatus ?? "tested_ready",
        availability_status: computedAvailability,
        confirmation_type: input.confirmationType ?? "verified_realtime_update",
        last_confirmed_at: nowIso,
        updated_by: user.id,
        is_demo_data: false,
      });
      if (error) return { ok: false as const, error: error.message };

      await sb.from("inventory_history").insert({
        inventory_id: invId,
        blood_bank_id: bank.id,
        action_type: "added",
        previous_units: 0,
        new_units: input.availableUnits,
        changed_by: user.id,
        reason: input.reason ? sanitizeText(input.reason) : "New blood stock batch added",
      });

      return { ok: true as const, inventoryId: invId };
    }
  }

  const db = getSqliteDb();
  const bank = db
    .prepare("SELECT id, verification_status, centre_name FROM blood_banks WHERE admin_user_id = ? AND deleted_at IS NULL")
    .get(user.id) as { id: string; verification_status: VerificationStatus; centre_name: string } | undefined;

  if (!bank) return { ok: false as const, error: "Blood bank profile not found." };
  if (bank.verification_status !== "verified") {
    return {
      ok: false as const,
      error: "Only Super Admin verified blood centres can publish official stock information.",
    };
  }

  db.exec("BEGIN");
  try {
    if (input.inventoryId) {
      const existing = db
        .prepare("SELECT id, blood_bank_id, available_units FROM blood_inventory WHERE id = ? AND deleted_at IS NULL")
        .get(input.inventoryId) as { id: string; blood_bank_id: string; available_units: number } | undefined;

      if (!existing) {
        db.exec("ROLLBACK");
        return { ok: false as const, error: "Inventory item not found." };
      }
      if (existing.blood_bank_id !== bank.id) {
        db.exec("ROLLBACK");
        return { ok: false as const, error: "Forbidden: You cannot modify another blood bank's inventory." };
      }

      db.prepare(`
        UPDATE blood_inventory
        SET available_units = ?,
            collection_date = COALESCE(?, collection_date),
            expiry_date = COALESCE(?, expiry_date),
            processing_status = COALESCE(?, processing_status),
            availability_status = ?,
            confirmation_type = ?,
            last_confirmed_at = ?,
            updated_by = ?,
            updated_at = ?
        WHERE id = ? AND blood_bank_id = ?
      `).run(
        input.availableUnits,
        input.collectionDate ?? null,
        input.expiryDate ?? null,
        input.processingStatus ?? null,
        computedAvailability,
        input.confirmationType ?? "verified_realtime_update",
        nowIso,
        user.id,
        nowIso,
        existing.id,
        bank.id
      );

      const actionType =
        input.availableUnits > existing.available_units
          ? "incremented"
          : input.availableUnits < existing.available_units
          ? "decremented"
          : "confirmed_update";

      db.prepare(`
        INSERT INTO inventory_history (id, inventory_id, blood_bank_id, action_type, previous_units, new_units, changed_by, reason)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        existing.id,
        bank.id,
        actionType,
        existing.available_units,
        input.availableUnits,
        user.id,
        input.reason ? sanitizeText(input.reason) : "Inventory updated by blood centre"
      );
      db.exec("COMMIT");
      return { ok: true as const, inventoryId: existing.id };
    } else {
      const invId = crypto.randomUUID();
      db.prepare(`
        INSERT INTO blood_inventory (
          id, blood_bank_id, blood_group, component_id, available_units,
          collection_date, expiry_date, processing_status, availability_status,
          confirmation_type, last_confirmed_at, updated_by, is_demo_data
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      `).run(
        invId,
        bank.id,
        input.bloodGroup,
        input.componentId,
        input.availableUnits,
        input.collectionDate ?? null,
        input.expiryDate ?? null,
        input.processingStatus ?? "tested_ready",
        computedAvailability,
        input.confirmationType ?? "verified_realtime_update",
        nowIso,
        user.id
      );

      db.prepare(`
        INSERT INTO inventory_history (id, inventory_id, blood_bank_id, action_type, previous_units, new_units, changed_by, reason)
        VALUES (?, ?, ?, 'added', 0, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        invId,
        bank.id,
        input.availableUnits,
        user.id,
        input.reason ? sanitizeText(input.reason) : "New blood stock batch added"
      );
      db.exec("COMMIT");
      return { ok: true as const, inventoryId: invId };
    }
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Inventory update failed" };
  }
}

export async function removeExpiredInventory(user: SessionUser, inventoryId: string) {
  const sb = sbAdmin();
  if (sb) {
    const { data: bank } = await sb.from("blood_banks").select("id").eq("admin_user_id", user.id).is("deleted_at", null).maybeSingle();
    if (!bank) return { ok: false as const, error: "Blood bank not found." };
    const { data: item } = await sb
      .from("blood_inventory")
      .select("id, blood_bank_id, available_units")
      .eq("id", inventoryId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!item || item.blood_bank_id !== bank.id) {
      return { ok: false as const, error: "Inventory item not found or unauthorized." };
    }
    await sb
      .from("blood_inventory")
      .update({
        available_units: 0,
        processing_status: "expired",
        availability_status: "expired",
        deleted_at: new Date().toISOString(),
        updated_by: user.id,
      })
      .eq("id", item.id);
    await sb.from("inventory_history").insert({
      inventory_id: item.id,
      blood_bank_id: bank.id,
      action_type: "expired_removed",
      previous_units: item.available_units,
      new_units: 0,
      changed_by: user.id,
      reason: "Removed expired blood stock",
    });
    return { ok: true as const };
  }

  const db = getSqliteDb();
  const bank = db
    .prepare("SELECT id FROM blood_banks WHERE admin_user_id = ? AND deleted_at IS NULL")
    .get(user.id) as { id: string } | undefined;
  if (!bank) return { ok: false as const, error: "Blood bank not found." };

  const item = db
    .prepare("SELECT id, blood_bank_id, available_units FROM blood_inventory WHERE id = ? AND deleted_at IS NULL")
    .get(inventoryId) as { id: string; blood_bank_id: string; available_units: number } | undefined;
  if (!item || item.blood_bank_id !== bank.id) {
    return { ok: false as const, error: "Inventory item not found or unauthorized." };
  }

  db.exec("BEGIN");
  try {
    db.prepare(
      `UPDATE blood_inventory SET available_units = 0, processing_status = 'expired', availability_status = 'expired', deleted_at = datetime('now'), updated_by = ? WHERE id = ?`
    ).run(user.id, item.id);
    db.prepare(
      `INSERT INTO inventory_history (id, inventory_id, blood_bank_id, action_type, previous_units, new_units, changed_by, reason)
       VALUES (?, ?, ?, 'expired_removed', ?, 0, ?, 'Removed expired blood stock')`
    ).run(crypto.randomUUID(), item.id, bank.id, item.available_units, user.id);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed" };
  }
  return { ok: true as const };
}

export async function upsertProcessingCharge(
  user: SessionUser,
  input: { componentId: string; applicableChargeInr: number; regulatoryNote?: string }
) {
  if (input.applicableChargeInr < 0) return { ok: false as const, error: "Charge cannot be negative." };

  const sb = sbAdmin();
  if (sb) {
    const { data: bank } = await sb.from("blood_banks").select("id").eq("admin_user_id", user.id).is("deleted_at", null).maybeSingle();
    if (!bank) return { ok: false as const, error: "Blood bank not found." };
    await sb.from("processing_charges").upsert(
      {
        blood_bank_id: bank.id,
        component_id: input.componentId,
        applicable_charge_inr: input.applicableChargeInr,
        ...(input.regulatoryNote ? { regulatory_note: sanitizeText(input.regulatoryNote) } : {}),
        last_verified_date: new Date().toISOString().slice(0, 10),
        verified_by: user.id,
      },
      { onConflict: "blood_bank_id,component_id" }
    );
    return { ok: true as const };
  }

  const db = getSqliteDb();
  const bank = db
    .prepare("SELECT id FROM blood_banks WHERE admin_user_id = ? AND deleted_at IS NULL")
    .get(user.id) as { id: string } | undefined;
  if (!bank) return { ok: false as const, error: "Blood bank not found." };

  const existing = db
    .prepare("SELECT id FROM processing_charges WHERE blood_bank_id = ? AND component_id = ?")
    .get(bank.id, input.componentId) as { id: string } | undefined;

  if (existing) {
    db.prepare(`
      UPDATE processing_charges
      SET applicable_charge_inr = ?, regulatory_note = COALESCE(?, regulatory_note),
          last_verified_date = date('now'), verified_by = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      input.applicableChargeInr,
      input.regulatoryNote ? sanitizeText(input.regulatoryNote) : null,
      user.id,
      existing.id
    );
  } else {
    db.prepare(`
      INSERT INTO processing_charges (id, blood_bank_id, component_id, applicable_charge_inr, verified_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), bank.id, input.componentId, input.applicableChargeInr, user.id);
  }
  return { ok: true as const };
}

export async function saveInstitutionDocumentMetadata(
  user: SessionUser,
  input: {
    documentType: string;
    fileName: string;
    storagePath: string;
    mimeType: string;
    fileSizeBytes: number;
  }
) {
  const id = crypto.randomUUID();
  const sb = sbAdmin();
  if (sb) {
    const [{ data: bank }, { data: hosp }] = await Promise.all([
      sb.from("blood_banks").select("id").eq("admin_user_id", user.id).maybeSingle(),
      sb.from("hospitals").select("id").eq("admin_user_id", user.id).maybeSingle(),
    ]);
    if (!bank && !hosp) return { ok: false as const, error: "Institution not found." };
    await sb.from("institution_documents").insert({
      id,
      institution_type: bank ? "blood_bank" : "hospital",
      blood_bank_id: bank?.id ?? null,
      hospital_id: hosp?.id ?? null,
      uploaded_by: user.id,
      document_type: input.documentType,
      file_name: sanitizeText(input.fileName),
      storage_path: input.storagePath,
      mime_type: input.mimeType,
      file_size_bytes: input.fileSizeBytes,
    });
    return { ok: true as const, documentId: id };
  }

  const db = getSqliteDb();
  const bank = db.prepare("SELECT id FROM blood_banks WHERE admin_user_id = ?").get(user.id) as { id: string } | undefined;
  const hosp = db.prepare("SELECT id FROM hospitals WHERE admin_user_id = ?").get(user.id) as { id: string } | undefined;
  if (!bank && !hosp) return { ok: false as const, error: "Institution not found." };

  db.prepare(`
    INSERT INTO institution_documents (id, institution_type, blood_bank_id, hospital_id, uploaded_by, document_type, file_name, storage_path, mime_type, file_size_bytes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    bank ? "blood_bank" : "hospital",
    bank?.id ?? null,
    hosp?.id ?? null,
    user.id,
    input.documentType,
    sanitizeText(input.fileName),
    input.storagePath,
    input.mimeType,
    input.fileSizeBytes
  );
  return { ok: true as const, documentId: id };
}

export async function getAdminDashboardData() {
  const sb = sbAdmin();
  if (sb) {
    const [
      { data: profilesRaw },
      { data: rolesRaw },
      { data: donorsRaw },
      { data: bloodBanks },
      { data: hospitals },
      { data: invRaw },
      { data: reqsRaw },
      { data: complaintsRaw },
      { data: auditRaw },
      { data: settingsRaw },
      { data: documents },
    ] = await Promise.all([
      sb.from("profiles").select("id, full_name, mobile_number, email, city, state, is_active, is_suspended, suspension_reason, is_demo_data, created_at").is("deleted_at", null).order("created_at", { ascending: false }),
      sb.from("user_roles").select("user_id, role").eq("is_active", true),
      sb.from("donors").select("*, profiles(full_name, mobile_number, is_suspended), donor_availability(is_available), donor_consent(emergency_alert_consent)").is("deleted_at", null),
      sb.from("blood_banks").select("*").is("deleted_at", null).order("verification_status"),
      sb.from("hospitals").select("*").is("deleted_at", null).order("verification_status"),
      sb.from("blood_inventory").select("*, blood_banks(centre_name, district, state, verification_status), blood_components(name)").is("deleted_at", null).order("last_confirmed_at", { ascending: false }),
      sb.from("emergency_requests").select("*, blood_components(name)").is("deleted_at", null).order("created_at", { ascending: false }),
      sb.from("complaints").select("*, profiles!complaints_reporter_user_id_fkey(full_name)").order("created_at", { ascending: false }),
      sb.from("audit_logs").select("*, profiles(full_name)").order("created_at", { ascending: false }).limit(100),
      sb.from("platform_settings").select("*").order("key"),
      sb.from("institution_documents").select("*").order("created_at", { ascending: false }),
    ]);

    const roleMap = new Map<string, string[]>();
    for (const r of rolesRaw ?? []) {
      const arr = roleMap.get(r.user_id) ?? [];
      arr.push(r.role);
      roleMap.set(r.user_id, arr);
    }

    const users = (profilesRaw ?? []).map((p) => ({
      ...p,
      roles_csv: (roleMap.get(p.id) ?? ["patient"]).join(","),
    }));

    const donors = (donorsRaw ?? []).map((d) => {
      const p = d.profiles as unknown as { full_name?: string; mobile_number?: string; is_suspended?: boolean } | null;
      const da = Array.isArray(d.donor_availability) ? d.donor_availability[0] : d.donor_availability;
      const dc = Array.isArray(d.donor_consent) ? d.donor_consent[0] : d.donor_consent;
      return {
        ...d,
        full_name: p?.full_name ?? "",
        mobile_number: p?.mobile_number ?? "",
        is_suspended: p?.is_suspended ?? false,
        is_available: da?.is_available ?? false,
        emergency_alert_consent: dc?.emergency_alert_consent ?? false,
      };
    });

    const requestsMonitor = (reqsRaw ?? []).map((r) => ({
      ...r,
      component_name: (r.blood_components as unknown as { name?: string } | null)?.name ?? "",
    }));

    const demandByGroup = new Map<string, { request_count: number; total_units: number }>();
    const demandByDist = new Map<string, { district: string; state: string; request_count: number }>();
    for (const r of requestsMonitor) {
      const g = demandByGroup.get(r.blood_group) ?? { request_count: 0, total_units: 0 };
      g.request_count += 1;
      g.total_units += Number(r.units_required || 0);
      demandByGroup.set(r.blood_group, g);

      const dKey = `${r.district}::${r.state}`;
      const dObj = demandByDist.get(dKey) ?? { district: r.district, state: r.state, request_count: 0 };
      dObj.request_count += 1;
      demandByDist.set(dKey, dObj);
    }

    const metrics = {
      totalUsers: users.length,
      totalDonors: donors.length,
      activeDonors: donors.filter((d) => Boolean(d.is_available)).length,
      verifiedBloodBanks: (bloodBanks ?? []).filter((b) => b.verification_status === "verified").length,
      totalBloodBanks: (bloodBanks ?? []).length,
      totalHospitals: (hospitals ?? []).length,
      totalRequests: requestsMonitor.length,
      completedRequests: requestsMonitor.filter((r) => r.status === "Completed").length,
      pendingRequests: requestsMonitor.filter((r) => !["Completed", "Cancelled", "Unfulfilled"].includes(r.status)).length,
    };

    return {
      metrics,
      bloodGroupDemand: Array.from(demandByGroup.entries()).map(([blood_group, v]) => ({ blood_group, ...v })),
      districtDemand: Array.from(demandByDist.values()).slice(0, 10),
      users,
      donors,
      bloodBanks: bloodBanks ?? [],
      hospitals: hospitals ?? [],
      inventoryMonitor: (invRaw ?? []).map((i) => {
        const bb = i.blood_banks as unknown as Record<string, unknown> | null;
        const bc = i.blood_components as unknown as { name?: string } | null;
        return {
          ...i,
          centre_name: bb?.centre_name ?? "",
          district: bb?.district ?? "",
          state: bb?.state ?? "",
          verification_status: bb?.verification_status ?? "",
          component_name: bc?.name ?? "",
        };
      }),
      requestsMonitor,
      complaints: (complaintsRaw ?? []).map((c) => ({
        ...c,
        reporter_name: (c.profiles as unknown as { full_name?: string } | null)?.full_name ?? "User",
      })),
      auditLogs: (auditRaw ?? []).map((a) => ({
        ...a,
        actor_name: (a.profiles as unknown as { full_name?: string } | null)?.full_name ?? "System",
        metadata: typeof a.metadata === "string" ? a.metadata : JSON.stringify(a.metadata ?? {}),
      })),
      settings: (settingsRaw ?? []).map((s) => ({
        ...s,
        value: typeof s.value === "string" ? s.value : JSON.stringify(s.value),
      })),
      documents: documents ?? [],
    };
  }

  const db = getSqliteDb();
  const metrics = {
    totalUsers: (db.prepare("SELECT COUNT(*) as cnt FROM profiles WHERE deleted_at IS NULL").get() as { cnt: number }).cnt,
    totalDonors: (db.prepare("SELECT COUNT(*) as cnt FROM donors WHERE deleted_at IS NULL").get() as { cnt: number }).cnt,
    activeDonors: (
      db
        .prepare("SELECT COUNT(*) as cnt FROM donor_availability da JOIN donors d ON d.id = da.donor_id WHERE da.is_available = 1 AND d.deleted_at IS NULL")
        .get() as { cnt: number }
    ).cnt,
    verifiedBloodBanks: (
      db
        .prepare("SELECT COUNT(*) as cnt FROM blood_banks WHERE verification_status = 'verified' AND deleted_at IS NULL")
        .get() as { cnt: number }
    ).cnt,
    totalBloodBanks: (db.prepare("SELECT COUNT(*) as cnt FROM blood_banks WHERE deleted_at IS NULL").get() as { cnt: number }).cnt,
    totalHospitals: (db.prepare("SELECT COUNT(*) as cnt FROM hospitals WHERE deleted_at IS NULL").get() as { cnt: number }).cnt,
    totalRequests: (db.prepare("SELECT COUNT(*) as cnt FROM emergency_requests WHERE deleted_at IS NULL").get() as { cnt: number }).cnt,
    completedRequests: (
      db
        .prepare("SELECT COUNT(*) as cnt FROM emergency_requests WHERE status = 'Completed' AND deleted_at IS NULL")
        .get() as { cnt: number }
    ).cnt,
    pendingRequests: (
      db
        .prepare("SELECT COUNT(*) as cnt FROM emergency_requests WHERE status NOT IN ('Completed', 'Cancelled', 'Unfulfilled') AND deleted_at IS NULL")
        .get() as { cnt: number }
    ).cnt,
  };

  const bloodGroupDemand = db
    .prepare(
      `SELECT blood_group, COUNT(*) as request_count, SUM(units_required) as total_units
       FROM emergency_requests WHERE deleted_at IS NULL GROUP BY blood_group ORDER BY request_count DESC`
    )
    .all();

  const districtDemand = db
    .prepare(
      `SELECT district, state, COUNT(*) as request_count
       FROM emergency_requests WHERE deleted_at IS NULL GROUP BY district, state ORDER BY request_count DESC LIMIT 10`
    )
    .all();

  const users = db
    .prepare(
      `SELECT p.id, p.full_name, p.mobile_number, p.email, p.city, p.state, p.is_active, p.is_suspended, p.suspension_reason, p.is_demo_data, p.created_at,
              GROUP_CONCAT(ur.role) as roles_csv
       FROM profiles p
       LEFT JOIN user_roles ur ON ur.user_id = p.id AND ur.is_active = 1
       WHERE p.deleted_at IS NULL
       GROUP BY p.id
       ORDER BY p.created_at DESC`
    )
    .all();

  const donors = db
    .prepare(
      `SELECT d.*, p.full_name, p.mobile_number, p.is_suspended, da.is_available, dc.emergency_alert_consent
       FROM donors d
       JOIN profiles p ON p.id = d.user_id
       JOIN donor_availability da ON da.donor_id = d.id
       JOIN donor_consent dc ON dc.donor_id = d.id
       WHERE d.deleted_at IS NULL
       ORDER BY d.created_at DESC`
    )
    .all();

  const bloodBanks = db
    .prepare("SELECT * FROM blood_banks WHERE deleted_at IS NULL ORDER BY verification_status ASC, created_at DESC")
    .all();

  const hospitals = db
    .prepare("SELECT * FROM hospitals WHERE deleted_at IS NULL ORDER BY verification_status ASC, created_at DESC")
    .all();

  const inventoryMonitor = db
    .prepare(
      `SELECT bi.*, bb.centre_name, bb.district, bb.state, bb.verification_status, bc.name as component_name
       FROM blood_inventory bi
       JOIN blood_banks bb ON bb.id = bi.blood_bank_id
       JOIN blood_components bc ON bc.id = bi.component_id
       WHERE bi.deleted_at IS NULL
       ORDER BY bi.last_confirmed_at DESC`
    )
    .all();

  const requestsMonitor = db
    .prepare(
      `SELECT er.*, bc.name as component_name
       FROM emergency_requests er
       JOIN blood_components bc ON bc.id = er.component_id
       WHERE er.deleted_at IS NULL
       ORDER BY er.created_at DESC`
    )
    .all();

  const complaints = db
    .prepare(
      `SELECT c.*, p.full_name as reporter_name
       FROM complaints c
       JOIN profiles p ON p.id = c.reporter_user_id
       ORDER BY c.created_at DESC`
    )
    .all();

  const auditLogs = db
    .prepare(
      `SELECT al.*, p.full_name as actor_name
       FROM audit_logs al
       LEFT JOIN profiles p ON p.id = al.actor_user_id
       ORDER BY al.created_at DESC LIMIT 100`
    )
    .all();

  const settings = db.prepare("SELECT * FROM platform_settings ORDER BY key ASC").all();
  const documents = db.prepare("SELECT * FROM institution_documents ORDER BY created_at DESC").all();

  return {
    metrics,
    bloodGroupDemand,
    districtDemand,
    users,
    donors,
    bloodBanks,
    hospitals,
    inventoryMonitor,
    requestsMonitor,
    complaints,
    auditLogs,
    settings,
    documents,
  };
}

export async function verifyOrRejectInstitution(
  admin: SessionUser,
  params: {
    institutionType: "blood_bank" | "hospital";
    institutionId: string;
    status: "verified" | "rejected" | "suspended";
    reason?: string;
  }
) {
  if (!admin.roles.includes("super_admin")) {
    return { ok: false as const, error: "Forbidden: Super Admin access required." };
  }
  const table = params.institutionType === "blood_bank" ? "blood_banks" : "hospitals";
  const sb = sbAdmin();

  if (sb) {
    await sb
      .from(table)
      .update({
        verification_status: params.status,
        verified_by: admin.id,
        verified_at: new Date().toISOString(),
        ...(params.institutionType === "blood_bank"
          ? { rejection_reason: params.reason ? sanitizeText(params.reason) : null }
          : {}),
      })
      .eq("id", params.institutionId);
  } else {
    const db = getSqliteDb();
    if (params.institutionType === "blood_bank") {
      db.prepare(`
        UPDATE blood_banks
        SET verification_status = ?, verified_by = ?, verified_at = datetime('now'), rejection_reason = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(params.status, admin.id, params.reason ? sanitizeText(params.reason) : null, params.institutionId);
    } else {
      db.prepare(`
        UPDATE hospitals
        SET verification_status = ?, verified_by = ?, verified_at = datetime('now'), updated_at = datetime('now')
        WHERE id = ?
      `).run(params.status, admin.id, params.institutionId);
    }
  }

  await logAuditEvent({
    actorUserId: admin.id,
    actorRole: "super_admin",
    action: `INSTITUTION_${params.status.toUpperCase()}`,
    resourceType: table,
    resourceId: params.institutionId,
    metadata: { reason: params.reason ?? null },
  });

  return { ok: true as const };
}

export async function suspendOrUnsuspendUser(
  admin: SessionUser,
  params: { targetUserId: string; suspend: boolean; reason?: string }
) {
  if (!admin.roles.includes("super_admin")) {
    return { ok: false as const, error: "Forbidden: Super Admin access required." };
  }
  if (params.targetUserId === admin.id) {
    return { ok: false as const, error: "You cannot suspend your own Super Admin account." };
  }

  const sb = sbAdmin();
  if (sb) {
    await sb
      .from("profiles")
      .update({
        is_suspended: params.suspend,
        suspension_reason: params.reason ? sanitizeText(params.reason) : null,
      })
      .eq("id", params.targetUserId);
  } else {
    getSqliteDb()
      .prepare(`UPDATE profiles SET is_suspended = ?, suspension_reason = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(params.suspend ? 1 : 0, params.reason ? sanitizeText(params.reason) : null, params.targetUserId);
  }

  await logAuditEvent({
    actorUserId: admin.id,
    actorRole: "super_admin",
    action: params.suspend ? "USER_SUSPENDED" : "USER_UNSUSPENDED",
    resourceType: "profile",
    resourceId: params.targetUserId,
    metadata: { reason: params.reason ?? null },
  });

  return { ok: true as const };
}

export async function updatePlatformSetting(admin: SessionUser, key: string, value: unknown) {
  if (!admin.roles.includes("super_admin")) {
    return { ok: false as const, error: "Forbidden" };
  }
  const sb = sbAdmin();
  if (sb) {
    await sb
      .from("platform_settings")
      .upsert({ key, value, updated_by: admin.id, updated_at: new Date().toISOString() }, { onConflict: "key" });
  } else {
    getSqliteDb()
      .prepare(`
        INSERT INTO platform_settings (key, value, updated_by, updated_at)
        VALUES (?, ?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = datetime('now')
      `)
      .run(key, JSON.stringify(value), admin.id);
  }

  await logAuditEvent({
    actorUserId: admin.id,
    actorRole: "super_admin",
    action: "PLATFORM_SETTING_UPDATED",
    resourceType: "platform_settings",
    resourceId: key,
  });

  return { ok: true as const };
}

export async function submitComplaint(
  user: SessionUser,
  input: { targetType: string; targetId?: string; category: string; subject: string; description: string }
) {
  const id = crypto.randomUUID();
  const sb = sbAdmin();
  if (sb) {
    await sb.from("complaints").insert({
      id,
      reporter_user_id: user.id,
      target_type: input.targetType,
      target_id: input.targetId ?? null,
      category: input.category,
      subject: sanitizeText(input.subject),
      description: sanitizeText(input.description),
    });
    return { ok: true as const, id };
  }

  getSqliteDb()
    .prepare(`
      INSERT INTO complaints (id, reporter_user_id, target_type, target_id, category, subject, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(id, user.id, input.targetType, input.targetId ?? null, input.category, sanitizeText(input.subject), sanitizeText(input.description));
  return { ok: true as const, id };
}

export async function resolveComplaint(admin: SessionUser, complaintId: string, status: string, resolutionNotes: string) {
  if (!admin.roles.includes("super_admin")) return { ok: false as const, error: "Forbidden" };
  const sb = sbAdmin();
  if (sb) {
    await sb
      .from("complaints")
      .update({
        status,
        resolution_notes: sanitizeText(resolutionNotes),
        resolved_by: admin.id,
        resolved_at: new Date().toISOString(),
      })
      .eq("id", complaintId);
    return { ok: true as const };
  }

  getSqliteDb()
    .prepare(`
      UPDATE complaints SET status = ?, resolution_notes = ?, resolved_by = ?, resolved_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `)
    .run(status, sanitizeText(resolutionNotes), admin.id, complaintId);
  return { ok: true as const };
}

export async function listUserConversations(user: SessionUser) {
  const sb = sbAdmin();
  if (sb) {
    const { data: myBanks } = await sb.from("blood_banks").select("id").eq("admin_user_id", user.id);
    const bankIds = new Set((myBanks ?? []).map((b) => b.id));

    const { data } = await sb
      .from("conversations")
      .select(
        `*,
         pa:profiles!conversations_participant_a_user_id_fkey(full_name),
         pb:profiles!conversations_participant_b_user_id_fkey(full_name),
         blood_banks(centre_name),
         emergency_requests(request_code, blood_group)`
      )
      .order("updated_at", { ascending: false });

    return (data ?? [])
      .filter(
        (c) =>
          c.participant_a_user_id === user.id ||
          c.participant_b_user_id === user.id ||
          (c.blood_bank_id && bankIds.has(c.blood_bank_id))
      )
      .map((c) => ({
        ...c,
        participant_a_name: (c.pa as unknown as { full_name?: string } | null)?.full_name ?? "User",
        participant_b_name: (c.pb as unknown as { full_name?: string } | null)?.full_name ?? null,
        blood_bank_name: (c.blood_banks as unknown as { centre_name?: string } | null)?.centre_name ?? null,
        request_code: (c.emergency_requests as unknown as { request_code?: string } | null)?.request_code ?? null,
        blood_group: (c.emergency_requests as unknown as { blood_group?: string } | null)?.blood_group ?? null,
      }));
  }

  return getSqliteDb()
    .prepare(
      `SELECT c.*,
              pa.full_name as participant_a_name,
              pb.full_name as participant_b_name,
              bb.centre_name as blood_bank_name,
              er.request_code, er.blood_group
       FROM conversations c
       JOIN profiles pa ON pa.id = c.participant_a_user_id
       LEFT JOIN profiles pb ON pb.id = c.participant_b_user_id
       LEFT JOIN blood_banks bb ON bb.id = c.blood_bank_id
       LEFT JOIN emergency_requests er ON er.id = c.request_id
       WHERE c.participant_a_user_id = ?
          OR c.participant_b_user_id = ?
          OR bb.admin_user_id = ?
       ORDER BY c.updated_at DESC`
    )
    .all(user.id, user.id, user.id);
}

export async function startOrGetBloodBankConversation(user: SessionUser, bloodBankId: string, requestId?: string) {
  const sb = sbAdmin();
  if (sb) {
    const { data: bank } = await sb
      .from("blood_banks")
      .select("id, admin_user_id")
      .eq("id", bloodBankId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!bank) return { ok: false as const, error: "Blood bank not found." };

    const { data: existing } = await sb
      .from("conversations")
      .select("id")
      .eq("participant_a_user_id", user.id)
      .eq("blood_bank_id", bank.id)
      .eq("conversation_type", "patient_blood_bank")
      .maybeSingle();
    if (existing) return { ok: true as const, conversationId: existing.id };

    const convId = crypto.randomUUID();
    await sb.from("conversations").insert({
      id: convId,
      request_id: requestId ?? null,
      participant_a_user_id: user.id,
      participant_b_user_id: bank.admin_user_id,
      blood_bank_id: bank.id,
      conversation_type: "patient_blood_bank",
      is_consent_verified: true,
    });
    return { ok: true as const, conversationId: convId };
  }

  const db = getSqliteDb();
  const bank = db
    .prepare("SELECT id, admin_user_id, centre_name FROM blood_banks WHERE id = ? AND deleted_at IS NULL")
    .get(bloodBankId) as { id: string; admin_user_id: string; centre_name: string } | undefined;
  if (!bank) return { ok: false as const, error: "Blood bank not found." };

  const existing = db
    .prepare(
      `SELECT id FROM conversations
       WHERE participant_a_user_id = ? AND blood_bank_id = ? AND conversation_type = 'patient_blood_bank'`
    )
    .get(user.id, bank.id) as { id: string } | undefined;
  if (existing) return { ok: true as const, conversationId: existing.id };

  const convId = crypto.randomUUID();
  db.prepare(`
    INSERT INTO conversations (id, request_id, participant_a_user_id, participant_b_user_id, blood_bank_id, conversation_type, is_consent_verified)
    VALUES (?, ?, ?, ?, ?, 'patient_blood_bank', 1)
  `).run(convId, requestId ?? null, user.id, bank.admin_user_id, bank.id);

  return { ok: true as const, conversationId: convId };
}

export async function getConversationMessages(user: SessionUser, conversationId: string) {
  const sb = sbAdmin();
  if (sb) {
    const { data: conv } = await sb
      .from("conversations")
      .select("*, blood_banks(admin_user_id)")
      .eq("id", conversationId)
      .maybeSingle();
    if (!conv) return null;

    const bankAdminId = (conv.blood_banks as unknown as { admin_user_id?: string } | null)?.admin_user_id ?? null;
    const isParticipant =
      conv.participant_a_user_id === user.id ||
      conv.participant_b_user_id === user.id ||
      bankAdminId === user.id ||
      user.roles.includes("super_admin");
    if (!isParticipant) return null;

    const { data: messages } = await sb
      .from("messages")
      .select("*, profiles(full_name)")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    return {
      conversation: conv,
      messages: (messages ?? []).map((m) => ({
        ...m,
        sender_name: (m.profiles as unknown as { full_name?: string } | null)?.full_name ?? "User",
      })),
    };
  }

  const db = getSqliteDb();
  const conv = db
    .prepare(
      `SELECT c.*, bb.admin_user_id as bank_admin_user_id
       FROM conversations c
       LEFT JOIN blood_banks bb ON bb.id = c.blood_bank_id
       WHERE c.id = ?`
    )
    .get(conversationId) as
    | {
        id: string;
        participant_a_user_id: string;
        participant_b_user_id: string | null;
        bank_admin_user_id: string | null;
        is_blocked: number;
      }
    | undefined;

  if (!conv) return null;
  const isParticipant =
    conv.participant_a_user_id === user.id ||
    conv.participant_b_user_id === user.id ||
    conv.bank_admin_user_id === user.id ||
    user.roles.includes("super_admin");
  if (!isParticipant) return null;

  const messages = db
    .prepare(
      `SELECT m.*, p.full_name as sender_name
       FROM messages m
       JOIN profiles p ON p.id = m.sender_user_id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at ASC`
    )
    .all(conversationId);

  return { conversation: conv, messages };
}

export async function sendChatMessage(user: SessionUser, conversationId: string, body: string) {
  const data = await getConversationMessages(user, conversationId);
  if (!data) return { ok: false as const, error: "Conversation not found or unauthorized." };
  if (data.conversation.is_blocked) {
    return { ok: false as const, error: "This conversation has been blocked." };
  }

  const msgId = crypto.randomUUID();
  const sb = sbAdmin();
  if (sb) {
    await sb.from("messages").insert({
      id: msgId,
      conversation_id: conversationId,
      sender_user_id: user.id,
      body: sanitizeText(body),
    });
    await sb.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    return { ok: true as const, messageId: msgId };
  }

  const db = getSqliteDb();
  db.prepare(`
    INSERT INTO messages (id, conversation_id, sender_user_id, body)
    VALUES (?, ?, ?, ?)
  `).run(msgId, conversationId, user.id, sanitizeText(body));
  db.prepare("UPDATE conversations SET updated_at = datetime('now') WHERE id = ?").run(conversationId);
  return { ok: true as const, messageId: msgId };
}

export async function blockChatConversation(user: SessionUser, conversationId: string) {
  const data = await getConversationMessages(user, conversationId);
  if (!data) return { ok: false as const, error: "Unauthorized" };
  const sb = sbAdmin();
  if (sb) {
    await sb.from("conversations").update({ is_blocked: true, blocked_by: user.id }).eq("id", conversationId);
    return { ok: true as const };
  }
  getSqliteDb()
    .prepare("UPDATE conversations SET is_blocked = 1, blocked_by = ?, updated_at = datetime('now') WHERE id = ?")
    .run(user.id, conversationId);
  return { ok: true as const };
}

export async function submitPublicContactMessage(input: {
  name: string;
  email?: string;
  phone?: string;
  subject: string;
  message: string;
}) {
  const id = crypto.randomUUID();
  const sb = sbAdmin();
  if (sb) {
    await sb.from("contact_submissions").insert({
      id,
      name: sanitizeText(input.name),
      email: input.email?.trim() || null,
      phone: input.phone?.trim() || null,
      subject: sanitizeText(input.subject),
      message: sanitizeText(input.message),
    });
    return { ok: true as const, id };
  }

  getSqliteDb()
    .prepare(`
      INSERT INTO contact_submissions (id, name, email, phone, subject, message)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      sanitizeText(input.name),
      input.email?.trim() || null,
      input.phone?.trim() || null,
      sanitizeText(input.subject),
      sanitizeText(input.message)
    );
  return { ok: true as const, id };
}

export async function markUserNotificationsRead(userId: string) {
  const sb = sbAdmin();
  if (sb) {
    await sb
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("is_read", false);
    return;
  }
  getSqliteDb()
    .prepare("UPDATE notifications SET is_read = 1, read_at = datetime('now') WHERE user_id = ? AND is_read = 0")
    .run(userId);
}

export async function updateNotificationPreferences(
  userId: string,
  prefs: { inApp?: boolean; push?: boolean; email?: boolean; sms?: boolean; whatsapp?: boolean }
) {
  const sb = sbAdmin();
  if (sb) {
    await sb.from("notification_preferences").upsert(
      {
        user_id: userId,
        in_app_enabled: prefs.inApp !== false,
        push_enabled: Boolean(prefs.push),
        email_enabled: prefs.email !== false,
        sms_enabled: prefs.sms !== false,
        whatsapp_enabled: Boolean(prefs.whatsapp),
      },
      { onConflict: "user_id" }
    );
    return { ok: true as const };
  }

  getSqliteDb()
    .prepare(`
      INSERT INTO notification_preferences (user_id, in_app_enabled, push_enabled, email_enabled, sms_enabled, whatsapp_enabled)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        in_app_enabled = excluded.in_app_enabled,
        push_enabled = excluded.push_enabled,
        email_enabled = excluded.email_enabled,
        sms_enabled = excluded.sms_enabled,
        whatsapp_enabled = excluded.whatsapp_enabled,
        updated_at = datetime('now')
    `)
    .run(
      userId,
      prefs.inApp === false ? 0 : 1,
      prefs.push ? 1 : 0,
      prefs.email === false ? 0 : 1,
      prefs.sms === false ? 0 : 1,
      prefs.whatsapp ? 1 : 0
    );
  return { ok: true as const };
}
