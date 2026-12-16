import crypto from "node:crypto";
import { getSqliteDb } from "@/lib/db/sqlite";
import { logAuditEvent } from "@/lib/db/auth-repo";
import { sanitizeText } from "@/lib/security/validation";
import type { SessionUser, VerificationStatus } from "@/types/database";

// ============================================================================
// PATIENT DASHBOARD & PROFILE
// ============================================================================
export function getPatientDashboardData(userId: string) {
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

export function updateUserProfile(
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

// ============================================================================
// DONOR DASHBOARD & SETTINGS
// ============================================================================
export function getDonorDashboardData(userId: string) {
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

export function updateDonorSettings(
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

export function addDonorHistoryEntry(
  userId: string,
  input: { donationDate: string; centreName: string; componentDonated: string; notes?: string }
) {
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

// ============================================================================
// BLOOD BANK / INSTITUTION DASHBOARD & INVENTORY
// ============================================================================
export function getInstitutionDashboardData(userId: string) {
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

export function addOrUpdateBloodInventory(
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
  if (input.availableUnits < 0) {
    return { ok: false as const, error: "Available units cannot be negative." };
  }

  const nowIso = new Date().toISOString();
  const computedAvailability =
    input.availabilityStatus ||
    (input.availableUnits === 0 ? "unavailable" : input.availableUnits <= 3 ? "low_stock" : "available");

  db.exec("BEGIN");
  try {
    if (input.inventoryId) {
      // Strictly verify ownership: one blood bank CANNOT edit another blood bank's inventory!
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

export function removeExpiredInventory(user: SessionUser, inventoryId: string) {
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

export function upsertProcessingCharge(
  user: SessionUser,
  input: { componentId: string; applicableChargeInr: number; regulatoryNote?: string }
) {
  const db = getSqliteDb();
  const bank = db
    .prepare("SELECT id FROM blood_banks WHERE admin_user_id = ? AND deleted_at IS NULL")
    .get(user.id) as { id: string } | undefined;
  if (!bank) return { ok: false as const, error: "Blood bank not found." };
  if (input.applicableChargeInr < 0) return { ok: false as const, error: "Charge cannot be negative." };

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

export function saveInstitutionDocumentMetadata(
  user: SessionUser,
  input: {
    documentType: string;
    fileName: string;
    storagePath: string;
    mimeType: string;
    fileSizeBytes: number;
  }
) {
  const db = getSqliteDb();
  const bank = db.prepare("SELECT id FROM blood_banks WHERE admin_user_id = ?").get(user.id) as { id: string } | undefined;
  const hosp = db.prepare("SELECT id FROM hospitals WHERE admin_user_id = ?").get(user.id) as { id: string } | undefined;
  if (!bank && !hosp) return { ok: false as const, error: "Institution not found." };

  const id = crypto.randomUUID();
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

// ============================================================================
// SUPER ADMIN ANALYTICS & MANAGEMENT
// ============================================================================
export function getAdminDashboardData() {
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

export function verifyOrRejectInstitution(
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
  const db = getSqliteDb();
  const table = params.institutionType === "blood_bank" ? "blood_banks" : "hospitals";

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

  logAuditEvent({
    actorUserId: admin.id,
    actorRole: "super_admin",
    action: `INSTITUTION_${params.status.toUpperCase()}`,
    resourceType: table,
    resourceId: params.institutionId,
    metadata: { reason: params.reason ?? null },
  });

  return { ok: true as const };
}

export function suspendOrUnsuspendUser(
  admin: SessionUser,
  params: { targetUserId: string; suspend: boolean; reason?: string }
) {
  if (!admin.roles.includes("super_admin")) {
    return { ok: false as const, error: "Forbidden: Super Admin access required." };
  }
  if (params.targetUserId === admin.id) {
    return { ok: false as const, error: "You cannot suspend your own Super Admin account." };
  }
  const db = getSqliteDb();
  db.prepare(`
    UPDATE profiles SET is_suspended = ?, suspension_reason = ?, updated_at = datetime('now') WHERE id = ?
  `).run(params.suspend ? 1 : 0, params.reason ? sanitizeText(params.reason) : null, params.targetUserId);

  logAuditEvent({
    actorUserId: admin.id,
    actorRole: "super_admin",
    action: params.suspend ? "USER_SUSPENDED" : "USER_UNSUSPENDED",
    resourceType: "profile",
    resourceId: params.targetUserId,
    metadata: { reason: params.reason ?? null },
  });

  return { ok: true as const };
}

export function updatePlatformSetting(admin: SessionUser, key: string, value: unknown) {
  if (!admin.roles.includes("super_admin")) {
    return { ok: false as const, error: "Forbidden" };
  }
  const db = getSqliteDb();
  db.prepare(`
    INSERT INTO platform_settings (key, value, updated_by, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = datetime('now')
  `).run(key, JSON.stringify(value), admin.id);

  logAuditEvent({
    actorUserId: admin.id,
    actorRole: "super_admin",
    action: "PLATFORM_SETTING_UPDATED",
    resourceType: "platform_settings",
    resourceId: key,
  });

  return { ok: true as const };
}

export function submitComplaint(
  user: SessionUser,
  input: { targetType: string; targetId?: string; category: string; subject: string; description: string }
) {
  const db = getSqliteDb();
  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO complaints (id, reporter_user_id, target_type, target_id, category, subject, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, user.id, input.targetType, input.targetId ?? null, input.category, sanitizeText(input.subject), sanitizeText(input.description));
  return { ok: true as const, id };
}

export function resolveComplaint(admin: SessionUser, complaintId: string, status: string, resolutionNotes: string) {
  if (!admin.roles.includes("super_admin")) return { ok: false as const, error: "Forbidden" };
  const db = getSqliteDb();
  db.prepare(`
    UPDATE complaints SET status = ?, resolution_notes = ?, resolved_by = ?, resolved_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(status, sanitizeText(resolutionNotes), admin.id, complaintId);
  return { ok: true as const };
}

// ============================================================================
// CHAT, NOTIFICATIONS & CONTACT
// ============================================================================
export function listUserConversations(user: SessionUser) {
  const db = getSqliteDb();
  return db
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

export function startOrGetBloodBankConversation(user: SessionUser, bloodBankId: string, requestId?: string) {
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

export function getConversationMessages(user: SessionUser, conversationId: string) {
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

export function sendChatMessage(user: SessionUser, conversationId: string, body: string) {
  const data = getConversationMessages(user, conversationId);
  if (!data) return { ok: false as const, error: "Conversation not found or unauthorized." };
  if (data.conversation.is_blocked) {
    return { ok: false as const, error: "This conversation has been blocked." };
  }
  const db = getSqliteDb();
  const msgId = crypto.randomUUID();
  db.prepare(`
    INSERT INTO messages (id, conversation_id, sender_user_id, body)
    VALUES (?, ?, ?, ?)
  `).run(msgId, conversationId, user.id, sanitizeText(body));
  db.prepare("UPDATE conversations SET updated_at = datetime('now') WHERE id = ?").run(conversationId);
  return { ok: true as const, messageId: msgId };
}

export function blockChatConversation(user: SessionUser, conversationId: string) {
  const data = getConversationMessages(user, conversationId);
  if (!data) return { ok: false as const, error: "Unauthorized" };
  const db = getSqliteDb();
  db.prepare("UPDATE conversations SET is_blocked = 1, blocked_by = ?, updated_at = datetime('now') WHERE id = ?").run(
    user.id,
    conversationId
  );
  return { ok: true as const };
}

export function submitPublicContactMessage(input: {
  name: string;
  email?: string;
  phone?: string;
  subject: string;
  message: string;
}) {
  const db = getSqliteDb();
  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO contact_submissions (id, name, email, phone, subject, message)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    id,
    sanitizeText(input.name),
    input.email?.trim() || null,
    input.phone?.trim() || null,
    sanitizeText(input.subject),
    sanitizeText(input.message)
  );
  return { ok: true as const, id };
}

export function markUserNotificationsRead(userId: string) {
  const db = getSqliteDb();
  db.prepare("UPDATE notifications SET is_read = 1, read_at = datetime('now') WHERE user_id = ? AND is_read = 0").run(
    userId
  );
}

export function updateNotificationPreferences(
  userId: string,
  prefs: { inApp?: boolean; push?: boolean; email?: boolean; sms?: boolean; whatsapp?: boolean }
) {
  const db = getSqliteDb();
  db.prepare(`
    INSERT INTO notification_preferences (user_id, in_app_enabled, push_enabled, email_enabled, sms_enabled, whatsapp_enabled)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      in_app_enabled = excluded.in_app_enabled,
      push_enabled = excluded.push_enabled,
      email_enabled = excluded.email_enabled,
      sms_enabled = excluded.sms_enabled,
      whatsapp_enabled = excluded.whatsapp_enabled,
      updated_at = datetime('now')
  `).run(
    userId,
    prefs.inApp === false ? 0 : 1,
    prefs.push ? 1 : 0,
    prefs.email === false ? 0 : 1,
    prefs.sms === false ? 0 : 1,
    prefs.whatsapp ? 1 : 0
  );
  return { ok: true as const };
}
