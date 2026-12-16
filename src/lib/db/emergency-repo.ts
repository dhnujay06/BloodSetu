import crypto from "node:crypto";
import { getSqliteDb } from "@/lib/db/sqlite";
import { findCoordinatesForLocation, haversineDistanceKm } from "@/lib/constants/india-locations";
import { logAuditEvent } from "@/lib/db/auth-repo";
import { dispatchEmailNotification, dispatchWhatsAppNotification } from "@/lib/integrations/notifications";
import { maskPhoneNumber } from "@/lib/security/session";
import { sanitizeText } from "@/lib/security/validation";
import type { EmergencyStatus, SessionUser } from "@/types/database";

function getConfiguredEscalationRadii(): number[] {
  const db = getSqliteDb();
  const row = db
    .prepare("SELECT value FROM platform_settings WHERE key = 'escalation_radii_km'")
    .get() as { value: string } | undefined;
  if (!row) return [5, 10, 25, 50];
  try {
    const parsed = JSON.parse(row.value);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(Number);
  } catch {
    // fallback
  }
  return [5, 10, 25, 50];
}

async function createMultiChannelNotification(params: {
  userId: string;
  title: string;
  body: string;
  category:
    | "emergency_request"
    | "donor_accepted"
    | "blood_bank_confirmed"
    | "status_updated"
    | "stock_updated"
    | "donation_reminder"
    | "system_alert";
  relatedRequestId?: string;
  actionUrl?: string;
}) {
  const db = getSqliteDb();
  db.prepare(`
    INSERT INTO notifications (id, user_id, title, body, category, channel, delivery_status, related_request_id, action_url)
    VALUES (?, ?, ?, ?, ?, 'in_app', 'delivered', ?, ?)
  `).run(
    crypto.randomUUID(),
    params.userId,
    params.title,
    params.body,
    params.category,
    params.relatedRequestId ?? null,
    params.actionUrl ?? null
  );

  const pref = db
    .prepare(
      `SELECT np.email_enabled, np.whatsapp_enabled, p.email, p.mobile_number
       FROM profiles p
       LEFT JOIN notification_preferences np ON np.user_id = p.id
       WHERE p.id = ?`
    )
    .get(params.userId) as
    | { email_enabled: number | null; whatsapp_enabled: number | null; email: string | null; mobile_number: string | null }
    | undefined;

  if (pref?.email_enabled && pref.email) {
    const res = await dispatchEmailNotification(pref.email, `[BloodSetu] ${params.title}`, params.body);
    if (res.deliveryStatus !== "requires_configuration") {
      db.prepare(`
        INSERT INTO notifications (id, user_id, title, body, category, channel, delivery_status, related_request_id)
        VALUES (?, ?, ?, ?, ?, 'email', ?, ?)
      `).run(crypto.randomUUID(), params.userId, params.title, params.body, params.category, res.deliveryStatus, params.relatedRequestId ?? null);
    }
  }

  if (pref?.whatsapp_enabled && pref.mobile_number) {
    const res = await dispatchWhatsAppNotification(pref.mobile_number, `${params.title}: ${params.body}`);
    if (res.deliveryStatus !== "requires_configuration") {
      db.prepare(`
        INSERT INTO notifications (id, user_id, title, body, category, channel, delivery_status, related_request_id)
        VALUES (?, ?, ?, ?, ?, 'whatsapp', ?, ?)
      `).run(crypto.randomUUID(), params.userId, params.title, params.body, params.category, res.deliveryStatus, params.relatedRequestId ?? null);
    }
  }
}

function matchEligibleOptedInDonors(params: {
  requestId: string;
  bloodGroup: string;
  state: string;
  district: string;
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  requesterUserId: string;
}) {
  const db = getSqliteDb();

  // Only donors who match blood group, are available, not paused, not suspended, and explicitly opted in
  const candidates = db
    .prepare(
      `SELECT d.id as donor_id, d.user_id, d.state, d.district, d.approx_lat, d.approx_lng
       FROM donors d
       JOIN profiles p ON p.id = d.user_id
       JOIN donor_availability da ON da.donor_id = d.id
       JOIN donor_consent dc ON dc.donor_id = d.id
       WHERE d.blood_group = ?
         AND d.deleted_at IS NULL
         AND p.deleted_at IS NULL
         AND p.is_active = 1
         AND p.is_suspended = 0
         AND da.is_available = 1
         AND (da.paused_until IS NULL OR da.paused_until <= datetime('now'))
         AND dc.emergency_alert_consent = 1
         AND d.user_id != ?`
    )
    .all(params.bloodGroup, params.requesterUserId) as Array<{
    donor_id: string;
    user_id: string;
    state: string;
    district: string;
    approx_lat: number | null;
    approx_lng: number | null;
  }>;

  const matched: Array<{ donorId: string; userId: string }> = [];

  for (const c of candidates) {
    let withinRadius = false;
    if (params.lat != null && params.lng != null && c.approx_lat != null && c.approx_lng != null) {
      const dist = haversineDistanceKm(params.lat, params.lng, c.approx_lat, c.approx_lng);
      withinRadius = dist <= params.radiusKm;
    } else if (c.district.toLowerCase() === params.district.toLowerCase()) {
      withinRadius = true;
    } else if (params.radiusKm >= 50 && c.state.toLowerCase() === params.state.toLowerCase()) {
      withinRadius = true;
    }

    if (!withinRadius) continue;

    // Prevent duplicate notification for same request+donor
    const res = db
      .prepare(
        `INSERT OR IGNORE INTO donor_responses (id, request_id, donor_id, notification_radius_km, response_status)
         VALUES (?, ?, ?, ?, 'pending')`
      )
      .run(crypto.randomUUID(), params.requestId, c.donor_id, params.radiusKm);

    if (res.changes > 0) {
      matched.push({ donorId: c.donor_id, userId: c.user_id });
    }
  }

  return matched;
}

export async function createEmergencyRequest(
  user: SessionUser,
  input: {
    patientName: string;
    bloodGroup: string;
    componentId: string;
    unitsRequired: number;
    urgencyLevel: "critical" | "urgent" | "planned";
    hospitalName: string;
    city: string;
    district: string;
    state: string;
    pincode: string;
    searchRadiusKm: 5 | 10 | 25 | 50;
    medicalNotes?: string;
    preferredBloodBankId?: string;
  }
) {
  const db = getSqliteDb();
  const requestId = crypto.randomUUID();
  const requestCode = `BS-REQ-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
  const coords = findCoordinatesForLocation(input.state, input.district);
  const maskedContact = maskPhoneNumber(user.mobile_number);

  const stages = getConfiguredEscalationRadii();
  const stageIdx = Math.max(1, stages.indexOf(input.searchRadiusKm) + 1);

  // Locate verified blood banks in the district/state to notify
  const nearbyBanks = db
    .prepare(
      `SELECT id, admin_user_id, centre_name
       FROM blood_banks
       WHERE verification_status = 'verified' AND deleted_at IS NULL AND supports_emergency_alerts = 1
         AND (LOWER(district) = LOWER(?) OR LOWER(state) = LOWER(?))
       LIMIT 5`
    )
    .all(input.district, input.state) as Array<{ id: string; admin_user_id: string; centre_name: string }>;

  const assignedBankId = input.preferredBloodBankId || nearbyBanks[0]?.id || null;

  db.exec("BEGIN");
  try {
    db.prepare(`
      INSERT INTO emergency_requests (
        id, request_code, requester_user_id, patient_name, blood_group, component_id,
        units_required, units_fulfilled, urgency_level, hospital_name, assigned_blood_bank_id,
        city, district, state, pincode, approx_lat, approx_lng,
        current_search_radius_km, escalation_stage, status, medical_notes, attendant_contact_masked, is_demo_data
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Request Created', ?, ?, 0)
    `).run(
      requestId,
      requestCode,
      user.id,
      sanitizeText(input.patientName),
      input.bloodGroup,
      input.componentId,
      input.unitsRequired,
      input.urgencyLevel,
      sanitizeText(input.hospitalName),
      assignedBankId,
      sanitizeText(input.city),
      sanitizeText(input.district),
      sanitizeText(input.state),
      input.pincode,
      coords?.lat ?? null,
      coords?.lng ?? null,
      input.searchRadiusKm,
      stageIdx,
      input.medicalNotes ? sanitizeText(input.medicalNotes) : null,
      maskedContact
    );

    const addHist = db.prepare(
      `INSERT INTO request_status_history (id, request_id, status, changed_by, note) VALUES (?, ?, ?, ?, ?)`
    );
    addHist.run(crypto.randomUUID(), requestId, "Request Created", user.id, "Emergency blood request created.");
    addHist.run(crypto.randomUUID(), requestId, "Request Sent", user.id, `Alert initiated with ${input.searchRadiusKm} KM radius.`);

    let finalStatus: EmergencyStatus = "Request Sent";

    if (nearbyBanks.length > 0) {
      finalStatus = "Blood Bank Notified";
      addHist.run(
        crypto.randomUUID(),
        requestId,
        "Blood Bank Notified",
        user.id,
        `Notified ${nearbyBanks.length} verified blood centre(s) in ${input.state}.`
      );
    }

    const matchedDonors = matchEligibleOptedInDonors({
      requestId,
      bloodGroup: input.bloodGroup,
      state: input.state,
      district: input.district,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      radiusKm: input.searchRadiusKm,
      requesterUserId: user.id,
    });

    if (matchedDonors.length > 0) {
      finalStatus = "Donors Notified";
      addHist.run(
        crypto.randomUUID(),
        requestId,
        "Donors Notified",
        user.id,
        `Notified ${matchedDonors.length} matching opted-in donor(s) within ${input.searchRadiusKm} KM.`
      );
    }

    db.prepare("UPDATE emergency_requests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
      finalStatus,
      requestId
    );
    db.exec("COMMIT");

    // Dispatch notifications outside transaction
    for (const bank of nearbyBanks) {
      await createMultiChannelNotification({
        userId: bank.admin_user_id,
        title: `Incoming ${input.urgencyLevel.toUpperCase()} Request (${input.bloodGroup})`,
        body: `${input.unitsRequired} unit(s) needed at ${input.hospitalName}, ${input.city}. Code: ${requestCode}`,
        category: "emergency_request",
        relatedRequestId: requestId,
        actionUrl: "/institution/requests",
      });
    }

    for (const d of matchedDonors) {
      await createMultiChannelNotification({
        userId: d.userId,
        title: `Emergency ${input.bloodGroup} Blood Needed (${input.searchRadiusKm} KM)`,
        body: `${input.unitsRequired} unit(s) at ${input.hospitalName}, ${input.city}. Review and Accept or Reject.`,
        category: "emergency_request",
        relatedRequestId: requestId,
        actionUrl: "/donor/requests",
      });
    }

    logAuditEvent({
      actorUserId: user.id,
      actorRole: user.roles[0],
      action: "EMERGENCY_REQUEST_CREATED",
      resourceType: "emergency_request",
      resourceId: requestId,
      metadata: {
        requestCode,
        bloodGroup: input.bloodGroup,
        radiusKm: input.searchRadiusKm,
        donorsNotified: matchedDonors.length,
        banksNotified: nearbyBanks.length,
      },
    });

    return {
      ok: true as const,
      requestId,
      requestCode,
      status: finalStatus,
      donorsNotified: matchedDonors.length,
      banksNotified: nearbyBanks.length,
    };
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed to create request" };
  }
}

export async function escalateEmergencyRequest(user: SessionUser, requestId: string) {
  const db = getSqliteDb();
  const req = db
    .prepare("SELECT * FROM emergency_requests WHERE id = ? AND deleted_at IS NULL")
    .get(requestId) as
    | {
        id: string;
        request_code: string;
        requester_user_id: string;
        blood_group: string;
        units_required: number;
        hospital_name: string;
        city: string;
        district: string;
        state: string;
        approx_lat: number | null;
        approx_lng: number | null;
        current_search_radius_km: number;
        escalation_stage: number;
        status: EmergencyStatus;
      }
    | undefined;

  if (!req) return { ok: false as const, error: "Request not found." };
  if (req.requester_user_id !== user.id && !user.roles.includes("super_admin")) {
    return { ok: false as const, error: "Unauthorized to escalate this request." };
  }
  if (["Completed", "Cancelled", "Unfulfilled"].includes(req.status)) {
    return { ok: false as const, error: `Cannot escalate a ${req.status} request.` };
  }

  const radii = getConfiguredEscalationRadii();
  const nextIndex = radii.findIndex((r) => r > req.current_search_radius_km);
  if (nextIndex === -1) {
    return { ok: false as const, error: `Already at maximum configured search radius (${req.current_search_radius_km} KM).` };
  }
  const nextRadius = radii[nextIndex];
  const nextStage = nextIndex + 1;

  const newMatches = matchEligibleOptedInDonors({
    requestId: req.id,
    bloodGroup: req.blood_group,
    state: req.state,
    district: req.district,
    lat: req.approx_lat,
    lng: req.approx_lng,
    radiusKm: nextRadius,
    requesterUserId: req.requester_user_id,
  });

  db.prepare(`
    UPDATE emergency_requests
    SET current_search_radius_km = ?, escalation_stage = ?, last_escalated_at = datetime('now'),
        status = CASE WHEN ? > 0 AND status IN ('Request Created', 'Request Sent', 'Blood Bank Notified') THEN 'Donors Notified' ELSE status END,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(nextRadius, nextStage, newMatches.length, req.id);

  db.prepare(`
    INSERT INTO request_status_history (id, request_id, status, changed_by, note)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    req.id,
    newMatches.length > 0 ? "Donors Notified" : req.status,
    user.id,
    `Escalated search radius to ${nextRadius} KM (Stage ${nextStage}). Newly notified ${newMatches.length} donor(s).`
  );

  for (const d of newMatches) {
    await createMultiChannelNotification({
      userId: d.userId,
      title: `Escalated Emergency ${req.blood_group} Alert (${nextRadius} KM)`,
      body: `${req.units_required} unit(s) needed at ${req.hospital_name}, ${req.city}.`,
      category: "emergency_request",
      relatedRequestId: req.id,
      actionUrl: "/donor/requests",
    });
  }

  return {
    ok: true as const,
    newRadiusKm: nextRadius,
    stage: nextStage,
    newlyNotifiedDonors: newMatches.length,
  };
}

export async function respondToEmergencyRequest(
  user: SessionUser,
  params: { requestId: string; decision: "accepted" | "rejected"; donorNote?: string }
) {
  const db = getSqliteDb();
  const donor = db
    .prepare("SELECT id, blood_group FROM donors WHERE user_id = ? AND deleted_at IS NULL")
    .get(user.id) as { id: string; blood_group: string } | undefined;

  if (!donor) return { ok: false as const, error: "Donor profile not found." };

  const req = db
    .prepare("SELECT * FROM emergency_requests WHERE id = ? AND deleted_at IS NULL")
    .get(params.requestId) as
    | {
        id: string;
        request_code: string;
        requester_user_id: string;
        units_required: number;
        units_fulfilled: number;
        status: EmergencyStatus;
      }
    | undefined;

  if (!req) return { ok: false as const, error: "Emergency request not found." };

  if (["Completed", "Cancelled", "Unfulfilled"].includes(req.status) || req.units_fulfilled >= req.units_required) {
    return {
      ok: false as const,
      error: "This request has already reached its donation requirement or is closed.",
    };
  }

  const existingResp = db
    .prepare("SELECT id, response_status FROM donor_responses WHERE request_id = ? AND donor_id = ?")
    .get(req.id, donor.id) as { id: string; response_status: string } | undefined;

  if (!existingResp) {
    return { ok: false as const, error: "You were not matched/notified for this request." };
  }

  if (params.decision === "accepted") {
    // Prevent more donors from accepting once accepted count already meets units_required
    const acceptedCountRow = db
      .prepare("SELECT COUNT(*) as cnt FROM donor_responses WHERE request_id = ? AND response_status = 'accepted'")
      .get(req.id) as { cnt: number };

    if (acceptedCountRow.cnt >= req.units_required && existingResp.response_status !== "accepted") {
      return {
        ok: false as const,
        error: "Required number of consenting donors have already responded for this request.",
      };
    }
  }

  db.exec("BEGIN");
  try {
    db.prepare(`
      UPDATE donor_responses
      SET response_status = ?, responded_at = datetime('now'), donor_note = ?,
          consent_to_share_contact = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      params.decision,
      params.donorNote ? sanitizeText(params.donorNote) : null,
      params.decision === "accepted" ? 1 : 0,
      existingResp.id
    );

    if (params.decision === "accepted") {
      // IMPORTANT: Do NOT mark the request Completed just because a donor accepted!
      // Move status to 'Donor Responded' and create a consent-verified communication thread.
      db.prepare(`
        UPDATE emergency_requests
        SET status = CASE WHEN status IN ('Request Created', 'Request Sent', 'Blood Bank Notified', 'Donors Notified') THEN 'Donor Responded' ELSE status END,
            updated_at = datetime('now')
        WHERE id = ?
      `).run(req.id);

      db.prepare(`
        INSERT INTO request_status_history (id, request_id, status, changed_by, note)
        VALUES (?, ?, 'Donor Responded', ?, 'A matching voluntary donor accepted the request with consent to coordinate via BloodSetu.')
      `).run(crypto.randomUUID(), req.id, user.id);

      const existingConv = db
        .prepare(
          `SELECT id FROM conversations
           WHERE request_id = ? AND participant_a_user_id = ? AND participant_b_user_id = ?`
        )
        .get(req.id, req.requester_user_id, user.id) as { id: string } | undefined;

      if (!existingConv) {
        const convId = crypto.randomUUID();
        db.prepare(`
          INSERT INTO conversations (id, request_id, participant_a_user_id, participant_b_user_id, conversation_type, is_consent_verified)
          VALUES (?, ?, ?, ?, 'patient_donor', 1)
        `).run(convId, req.id, req.requester_user_id, user.id);

        db.prepare(`
          INSERT INTO messages (id, conversation_id, sender_user_id, body, is_system_message)
          VALUES (?, ?, ?, ?, 1)
        `).run(
          crypto.randomUUID(),
          convId,
          user.id,
          "Donor accepted the emergency request with explicit communication consent. Please coordinate donation only through an authorized licensed blood centre where medical eligibility and cross-matching will be performed."
        );
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Response failed" };
  }

  if (params.decision === "accepted") {
    await createMultiChannelNotification({
      userId: req.requester_user_id,
      title: `Donor Accepted Request ${req.request_code}`,
      body: "A matching voluntary donor has consented to connect. Open your request details to coordinate via secure chat.",
      category: "donor_accepted",
      relatedRequestId: req.id,
      actionUrl: `/patient/requests/${req.id}`,
    });
  }

  logAuditEvent({
    actorUserId: user.id,
    actorRole: "donor",
    action: `DONOR_${params.decision.toUpperCase()}_REQUEST`,
    resourceType: "emergency_request",
    resourceId: req.id,
  });

  return { ok: true as const, decision: params.decision };
}

export async function updateEmergencyRequestStatus(
  user: SessionUser,
  params: { requestId: string; status: EmergencyStatus; note?: string; unitsFulfilled?: number }
) {
  const db = getSqliteDb();
  const req = db
    .prepare("SELECT * FROM emergency_requests WHERE id = ? AND deleted_at IS NULL")
    .get(params.requestId) as
    | { id: string; request_code: string; requester_user_id: string; assigned_blood_bank_id: string | null; status: EmergencyStatus }
    | undefined;

  if (!req) return { ok: false as const, error: "Emergency request not found." };

  const isOwner = req.requester_user_id === user.id;
  const isStaff = user.roles.includes("blood_bank_admin") || user.roles.includes("hospital_admin") || user.roles.includes("super_admin");

  if (!isOwner && !isStaff) {
    return { ok: false as const, error: "Unauthorized to update this request." };
  }
  // Patient/requester can only cancel their own request
  if (isOwner && !isStaff && params.status !== "Cancelled") {
    return { ok: false as const, error: "Only an authorized blood centre or admin can confirm availability or mark fulfilment." };
  }

  db.exec("BEGIN");
  try {
    db.prepare(`
      UPDATE emergency_requests
      SET status = ?,
          units_fulfilled = COALESCE(?, units_fulfilled),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(params.status, params.unitsFulfilled ?? null, req.id);

    db.prepare(`
      INSERT INTO request_status_history (id, request_id, status, changed_by, note)
      VALUES (?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), req.id, params.status, user.id, params.note ? sanitizeText(params.note) : null);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Update failed" };
  }

  await createMultiChannelNotification({
    userId: req.requester_user_id,
    title: `Request ${req.request_code}: ${params.status}`,
    body: params.note || `Your emergency request status is now "${params.status}".`,
    category: params.status === "Blood Availability Confirmed" ? "blood_bank_confirmed" : "status_updated",
    relatedRequestId: req.id,
    actionUrl: `/patient/requests/${req.id}`,
  });

  logAuditEvent({
    actorUserId: user.id,
    actorRole: user.roles[0],
    action: "EMERGENCY_REQUEST_STATUS_UPDATED",
    resourceType: "emergency_request",
    resourceId: req.id,
    metadata: { status: params.status },
  });

  return { ok: true as const };
}

export function getEmergencyRequestDetails(user: SessionUser, requestId: string) {
  const db = getSqliteDb();
  const req = db
    .prepare(
      `SELECT er.*, bc.name as component_name, bb.centre_name as assigned_centre_name, bb.official_phone as assigned_centre_phone
       FROM emergency_requests er
       JOIN blood_components bc ON bc.id = er.component_id
       LEFT JOIN blood_banks bb ON bb.id = er.assigned_blood_bank_id
       WHERE er.id = ? AND er.deleted_at IS NULL`
    )
    .get(requestId) as Record<string, unknown> | undefined;

  if (!req) return null;

  const isStaff = user.roles.includes("super_admin") || user.roles.includes("blood_bank_admin") || user.roles.includes("hospital_admin");
  const isOwner = req.requester_user_id === user.id;
  const isMatchedDonor = Boolean(
    db
      .prepare(
        `SELECT dr.id FROM donor_responses dr JOIN donors d ON d.id = dr.donor_id WHERE dr.request_id = ? AND d.user_id = ?`
      )
      .get(requestId, user.id)
  );

  if (!isOwner && !isStaff && !isMatchedDonor) return null;

  const timeline = db
    .prepare(
      `SELECT rsh.id, rsh.status, rsh.note, rsh.created_at, p.full_name as changed_by_name
       FROM request_status_history rsh
       LEFT JOIN profiles p ON p.id = rsh.changed_by
       WHERE rsh.request_id = ?
       ORDER BY rsh.created_at ASC`
    )
    .all(requestId);

  const donorResponses = db
    .prepare(
      `SELECT dr.id, dr.response_status, dr.notification_radius_km, dr.responded_at, dr.donor_note,
              d.blood_group, d.city, d.district, d.approx_area_label,
              CASE WHEN dr.consent_to_share_contact = 1 THEN p.full_name ELSE 'Consented Donor' END as donor_display_name
       FROM donor_responses dr
       JOIN donors d ON d.id = dr.donor_id
       JOIN profiles p ON p.id = d.user_id
       WHERE dr.request_id = ?
       ORDER BY dr.updated_at DESC`
    )
    .all(requestId);

  return {
    request: req,
    timeline,
    donorResponses,
  };
}
