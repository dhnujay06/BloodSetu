import crypto from "node:crypto";
import { getSqliteDb } from "@/lib/db/sqlite";
import { findCoordinatesForLocation, haversineDistanceKm } from "@/lib/constants/india-locations";
import { logAuditEvent } from "@/lib/db/auth-repo";
import { dispatchEmailNotification, dispatchWhatsAppNotification } from "@/lib/integrations/notifications";
import { maskPhoneNumber } from "@/lib/security/session";
import { sanitizeText } from "@/lib/security/validation";
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/clients";
import type { EmergencyStatus, SessionUser } from "@/types/database";

function sbAdmin() {
  return isSupabaseAdminConfigured() ? createSupabaseAdminClient() : null;
}

async function getConfiguredEscalationRadii(): Promise<number[]> {
  const sb = sbAdmin();
  if (sb) {
    const { data } = await sb.from("platform_settings").select("value").eq("key", "escalation_radii_km").maybeSingle();
    if (Array.isArray(data?.value) && data.value.length > 0) return data.value.map(Number);
    return [5, 10, 25, 50];
  }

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
  const sb = sbAdmin();
  if (sb) {
    await sb.from("notifications").insert({
      user_id: params.userId,
      title: params.title,
      body: params.body,
      category: params.category,
      channel: "in_app",
      delivery_status: "delivered",
      related_request_id: params.relatedRequestId ?? null,
      action_url: params.actionUrl ?? null,
    });

    const { data: prof } = await sb
      .from("profiles")
      .select("email, mobile_number, notification_preferences(email_enabled, whatsapp_enabled)")
      .eq("id", params.userId)
      .maybeSingle();

    const pref = Array.isArray(prof?.notification_preferences)
      ? prof.notification_preferences[0]
      : prof?.notification_preferences;

    if (pref?.email_enabled && prof?.email) {
      const res = await dispatchEmailNotification(prof.email, `[BloodSetu] ${params.title}`, params.body);
      if (res.deliveryStatus !== "requires_configuration") {
        await sb.from("notifications").insert({
          user_id: params.userId,
          title: params.title,
          body: params.body,
          category: params.category,
          channel: "email",
          delivery_status: res.deliveryStatus,
          related_request_id: params.relatedRequestId ?? null,
        });
      }
    }

    if (pref?.whatsapp_enabled && prof?.mobile_number) {
      const res = await dispatchWhatsAppNotification(prof.mobile_number, `${params.title}: ${params.body}`);
      if (res.deliveryStatus !== "requires_configuration") {
        await sb.from("notifications").insert({
          user_id: params.userId,
          title: params.title,
          body: params.body,
          category: params.category,
          channel: "whatsapp",
          delivery_status: res.deliveryStatus,
          related_request_id: params.relatedRequestId ?? null,
        });
      }
    }
    return;
  }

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

async function matchEligibleOptedInDonors(params: {
  requestId: string;
  bloodGroup: string;
  state: string;
  district: string;
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  requesterUserId: string;
}) {
  const sb = sbAdmin();
  if (sb) {
    const { data: candidates } = await sb
      .from("donors")
      .select(
        `id, user_id, state, district, approx_lat, approx_lng,
         profiles!inner(is_active, is_suspended, deleted_at),
         donor_availability!inner(is_available, paused_until),
         donor_consent!inner(emergency_alert_consent)`
      )
      .eq("blood_group", params.bloodGroup)
      .is("deleted_at", null)
      .is("profiles.deleted_at", null)
      .eq("profiles.is_active", true)
      .eq("profiles.is_suspended", false)
      .eq("donor_availability.is_available", true)
      .eq("donor_consent.emergency_alert_consent", true)
      .neq("user_id", params.requesterUserId);

    const matched: Array<{ donorId: string; userId: string }> = [];
    for (const c of candidates ?? []) {
      const da = c.donor_availability as unknown as { paused_until?: string | null };
      if (da?.paused_until && Date.parse(da.paused_until) > Date.now()) continue;

      let withinRadius = false;
      if (params.lat != null && params.lng != null && c.approx_lat != null && c.approx_lng != null) {
        withinRadius = haversineDistanceKm(params.lat, params.lng, Number(c.approx_lat), Number(c.approx_lng)) <= params.radiusKm;
      } else if (String(c.district).toLowerCase() === params.district.toLowerCase()) {
        withinRadius = true;
      } else if (params.radiusKm >= 50 && String(c.state).toLowerCase() === params.state.toLowerCase()) {
        withinRadius = true;
      }
      if (!withinRadius) continue;

      const { data: existing } = await sb
        .from("donor_responses")
        .select("id")
        .eq("request_id", params.requestId)
        .eq("donor_id", c.id)
        .maybeSingle();

      if (!existing) {
        const { error } = await sb.from("donor_responses").insert({
          request_id: params.requestId,
          donor_id: c.id,
          notification_radius_km: params.radiusKm,
          response_status: "pending",
        });
        if (!error) matched.push({ donorId: String(c.id), userId: String(c.user_id) });
      }
    }
    return matched;
  }

  const db = getSqliteDb();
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
  const requestId = crypto.randomUUID();
  const requestCode = `BS-REQ-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
  const coords = findCoordinatesForLocation(input.state, input.district);
  const maskedContact = maskPhoneNumber(user.mobile_number);
  const stages = await getConfiguredEscalationRadii();
  const stageIdx = Math.max(1, stages.indexOf(input.searchRadiusKm) + 1);
  const sb = sbAdmin();

  if (sb) {
    const { data: banks } = await sb
      .from("blood_banks")
      .select("id, admin_user_id, centre_name, district, state")
      .eq("verification_status", "verified")
      .is("deleted_at", null)
      .eq("supports_emergency_alerts", true);

    const nearbyBanks = (banks ?? [])
      .filter(
        (b) =>
          b.district.toLowerCase() === input.district.toLowerCase() ||
          b.state.toLowerCase() === input.state.toLowerCase()
      )
      .slice(0, 5);

    const assignedBankId = input.preferredBloodBankId || nearbyBanks[0]?.id || null;

    const { error: insErr } = await sb.from("emergency_requests").insert({
      id: requestId,
      request_code: requestCode,
      requester_user_id: user.id,
      patient_name: sanitizeText(input.patientName),
      blood_group: input.bloodGroup,
      component_id: input.componentId,
      units_required: input.unitsRequired,
      units_fulfilled: 0,
      urgency_level: input.urgencyLevel,
      hospital_name: sanitizeText(input.hospitalName),
      assigned_blood_bank_id: assignedBankId,
      city: sanitizeText(input.city),
      district: sanitizeText(input.district),
      state: sanitizeText(input.state),
      pincode: input.pincode,
      approx_lat: coords?.lat ?? null,
      approx_lng: coords?.lng ?? null,
      current_search_radius_km: input.searchRadiusKm,
      escalation_stage: stageIdx,
      status: "Request Created",
      medical_notes: input.medicalNotes ? sanitizeText(input.medicalNotes) : null,
      attendant_contact_masked: maskedContact,
      is_demo_data: false,
    });
    if (insErr) return { ok: false as const, error: insErr.message };

    const histEntries: Array<{ request_id: string; status: string; changed_by: string; note: string }> = [
      { request_id: requestId, status: "Request Created", changed_by: user.id, note: "Emergency blood request created." },
      { request_id: requestId, status: "Request Sent", changed_by: user.id, note: `Alert initiated with ${input.searchRadiusKm} KM radius.` },
    ];

    let finalStatus: EmergencyStatus = "Request Sent";
    if (nearbyBanks.length > 0) {
      finalStatus = "Blood Bank Notified";
      histEntries.push({
        request_id: requestId,
        status: "Blood Bank Notified",
        changed_by: user.id,
        note: `Notified ${nearbyBanks.length} verified blood centre(s) in ${input.state}.`,
      });
    }

    const matchedDonors = await matchEligibleOptedInDonors({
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
      histEntries.push({
        request_id: requestId,
        status: "Donors Notified",
        changed_by: user.id,
        note: `Notified ${matchedDonors.length} matching opted-in donor(s) within ${input.searchRadiusKm} KM.`,
      });
    }

    await sb.from("request_status_history").insert(histEntries);
    await sb.from("emergency_requests").update({ status: finalStatus }).eq("id", requestId);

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

    await logAuditEvent({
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
  }

  const db = getSqliteDb();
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

    const matchedDonors = await matchEligibleOptedInDonors({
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

    await logAuditEvent({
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
  const sb = sbAdmin();
  const radii = await getConfiguredEscalationRadii();

  if (sb) {
    const { data: req } = await sb
      .from("emergency_requests")
      .select("*")
      .eq("id", requestId)
      .is("deleted_at", null)
      .maybeSingle();

    if (!req) return { ok: false as const, error: "Request not found." };
    if (req.requester_user_id !== user.id && !user.roles.includes("super_admin")) {
      return { ok: false as const, error: "Unauthorized to escalate this request." };
    }
    if (["Completed", "Cancelled", "Unfulfilled"].includes(req.status)) {
      return { ok: false as const, error: `Cannot escalate a ${req.status} request.` };
    }

    const nextIndex = radii.findIndex((r) => r > Number(req.current_search_radius_km));
    if (nextIndex === -1) {
      return { ok: false as const, error: `Already at maximum configured search radius (${req.current_search_radius_km} KM).` };
    }
    const nextRadius = radii[nextIndex];
    const nextStage = nextIndex + 1;

    const newMatches = await matchEligibleOptedInDonors({
      requestId: req.id,
      bloodGroup: req.blood_group,
      state: req.state,
      district: req.district,
      lat: req.approx_lat,
      lng: req.approx_lng,
      radiusKm: nextRadius,
      requesterUserId: req.requester_user_id,
    });

    const newStatus =
      newMatches.length > 0 && ["Request Created", "Request Sent", "Blood Bank Notified"].includes(req.status)
        ? "Donors Notified"
        : req.status;

    await sb
      .from("emergency_requests")
      .update({
        current_search_radius_km: nextRadius,
        escalation_stage: nextStage,
        last_escalated_at: new Date().toISOString(),
        status: newStatus,
      })
      .eq("id", req.id);

    await sb.from("request_status_history").insert({
      request_id: req.id,
      status: newStatus,
      changed_by: user.id,
      note: `Escalated search radius to ${nextRadius} KM (Stage ${nextStage}). Newly notified ${newMatches.length} donor(s).`,
    });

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

    return { ok: true as const, newRadiusKm: nextRadius, stage: nextStage, newlyNotifiedDonors: newMatches.length };
  }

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

  const nextIndex = radii.findIndex((r) => r > req.current_search_radius_km);
  if (nextIndex === -1) {
    return { ok: false as const, error: `Already at maximum configured search radius (${req.current_search_radius_km} KM).` };
  }
  const nextRadius = radii[nextIndex];
  const nextStage = nextIndex + 1;

  const newMatches = await matchEligibleOptedInDonors({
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
  const sb = sbAdmin();

  if (sb) {
    const { data: donor } = await sb
      .from("donors")
      .select("id, blood_group")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();
    if (!donor) return { ok: false as const, error: "Donor profile not found." };

    const { data: req } = await sb
      .from("emergency_requests")
      .select("id, request_code, requester_user_id, units_required, units_fulfilled, status")
      .eq("id", params.requestId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!req) return { ok: false as const, error: "Emergency request not found." };

    if (["Completed", "Cancelled", "Unfulfilled"].includes(req.status) || req.units_fulfilled >= req.units_required) {
      return { ok: false as const, error: "This request has already reached its donation requirement or is closed." };
    }

    const { data: existingResp } = await sb
      .from("donor_responses")
      .select("id, response_status")
      .eq("request_id", req.id)
      .eq("donor_id", donor.id)
      .maybeSingle();
    if (!existingResp) return { ok: false as const, error: "You were not matched/notified for this request." };

    if (params.decision === "accepted") {
      const { count } = await sb
        .from("donor_responses")
        .select("id", { count: "exact", head: true })
        .eq("request_id", req.id)
        .eq("response_status", "accepted");
      if ((count ?? 0) >= req.units_required && existingResp.response_status !== "accepted") {
        return { ok: false as const, error: "Required number of consenting donors have already responded for this request." };
      }
    }

    await sb
      .from("donor_responses")
      .update({
        response_status: params.decision,
        responded_at: new Date().toISOString(),
        donor_note: params.donorNote ? sanitizeText(params.donorNote) : null,
        consent_to_share_contact: params.decision === "accepted",
      })
      .eq("id", existingResp.id);

    if (params.decision === "accepted") {
      if (["Request Created", "Request Sent", "Blood Bank Notified", "Donors Notified"].includes(req.status)) {
        await sb.from("emergency_requests").update({ status: "Donor Responded" }).eq("id", req.id);
      }

      await sb.from("request_status_history").insert({
        request_id: req.id,
        status: "Donor Responded",
        changed_by: user.id,
        note: "A matching voluntary donor accepted the request with consent to coordinate via BloodSetu.",
      });

      const { data: existingConv } = await sb
        .from("conversations")
        .select("id")
        .eq("request_id", req.id)
        .eq("participant_a_user_id", req.requester_user_id)
        .eq("participant_b_user_id", user.id)
        .maybeSingle();

      if (!existingConv) {
        const convId = crypto.randomUUID();
        await sb.from("conversations").insert({
          id: convId,
          request_id: req.id,
          participant_a_user_id: req.requester_user_id,
          participant_b_user_id: user.id,
          conversation_type: "patient_donor",
          is_consent_verified: true,
        });
        await sb.from("messages").insert({
          conversation_id: convId,
          sender_user_id: user.id,
          body: "Donor accepted the emergency request with explicit communication consent. Please coordinate donation only through an authorized licensed blood centre where medical eligibility and cross-matching will be performed.",
          is_system_message: true,
        });
      }

      await createMultiChannelNotification({
        userId: req.requester_user_id,
        title: `Donor Accepted Request ${req.request_code}`,
        body: "A matching voluntary donor has consented to connect. Open your request details to coordinate via secure chat.",
        category: "donor_accepted",
        relatedRequestId: req.id,
        actionUrl: `/patient/requests/${req.id}`,
      });
    }

    await logAuditEvent({
      actorUserId: user.id,
      actorRole: "donor",
      action: `DONOR_${params.decision.toUpperCase()}_REQUEST`,
      resourceType: "emergency_request",
      resourceId: req.id,
    });

    return { ok: true as const, decision: params.decision };
  }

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

  await logAuditEvent({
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
  const isStaff = user.roles.includes("blood_bank_admin") || user.roles.includes("hospital_admin") || user.roles.includes("super_admin");
  const sb = sbAdmin();

  if (sb) {
    const { data: req } = await sb
      .from("emergency_requests")
      .select("id, request_code, requester_user_id")
      .eq("id", params.requestId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!req) return { ok: false as const, error: "Emergency request not found." };

    const isOwner = req.requester_user_id === user.id;
    if (!isOwner && !isStaff) return { ok: false as const, error: "Unauthorized to update this request." };
    if (isOwner && !isStaff && params.status !== "Cancelled") {
      return { ok: false as const, error: "Only an authorized blood centre or admin can confirm availability or mark fulfilment." };
    }

    const patch: Record<string, unknown> = { status: params.status };
    if (params.unitsFulfilled != null) patch.units_fulfilled = params.unitsFulfilled;
    await sb.from("emergency_requests").update(patch).eq("id", req.id);

    await sb.from("request_status_history").insert({
      request_id: req.id,
      status: params.status,
      changed_by: user.id,
      note: params.note ? sanitizeText(params.note) : null,
    });

    await createMultiChannelNotification({
      userId: req.requester_user_id,
      title: `Request ${req.request_code}: ${params.status}`,
      body: params.note || `Your emergency request status is now "${params.status}".`,
      category: params.status === "Blood Availability Confirmed" ? "blood_bank_confirmed" : "status_updated",
      relatedRequestId: req.id,
      actionUrl: `/patient/requests/${req.id}`,
    });

    await logAuditEvent({
      actorUserId: user.id,
      actorRole: user.roles[0],
      action: "EMERGENCY_REQUEST_STATUS_UPDATED",
      resourceType: "emergency_request",
      resourceId: req.id,
      metadata: { status: params.status },
    });

    return { ok: true as const };
  }

  const db = getSqliteDb();
  const req = db
    .prepare("SELECT * FROM emergency_requests WHERE id = ? AND deleted_at IS NULL")
    .get(params.requestId) as
    | { id: string; request_code: string; requester_user_id: string; assigned_blood_bank_id: string | null; status: EmergencyStatus }
    | undefined;

  if (!req) return { ok: false as const, error: "Emergency request not found." };

  const isOwner = req.requester_user_id === user.id;
  if (!isOwner && !isStaff) {
    return { ok: false as const, error: "Unauthorized to update this request." };
  }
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

  await logAuditEvent({
    actorUserId: user.id,
    actorRole: user.roles[0],
    action: "EMERGENCY_REQUEST_STATUS_UPDATED",
    resourceType: "emergency_request",
    resourceId: req.id,
    metadata: { status: params.status },
  });

  return { ok: true as const };
}

export async function getEmergencyRequestDetails(user: SessionUser, requestId: string) {
  const isStaff = user.roles.includes("super_admin") || user.roles.includes("blood_bank_admin") || user.roles.includes("hospital_admin");
  const sb = sbAdmin();

  if (sb) {
    const { data: req } = await sb
      .from("emergency_requests")
      .select("*, blood_components(name), blood_banks(centre_name, official_phone)")
      .eq("id", requestId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!req) return null;

    const isOwner = req.requester_user_id === user.id;
    const { data: myDonor } = await sb.from("donors").select("id").eq("user_id", user.id).maybeSingle();
    const isMatchedDonor = myDonor
      ? Boolean((await sb.from("donor_responses").select("id").eq("request_id", requestId).eq("donor_id", myDonor.id).maybeSingle()).data)
      : false;

    if (!isOwner && !isStaff && !isMatchedDonor) return null;

    const { data: timelineRaw } = await sb
      .from("request_status_history")
      .select("id, status, note, created_at, profiles(full_name)")
      .eq("request_id", requestId)
      .order("created_at", { ascending: true });

    const { data: responsesRaw } = await sb
      .from("donor_responses")
      .select("id, response_status, notification_radius_km, responded_at, donor_note, consent_to_share_contact, donors(blood_group, city, district, approx_area_label, profiles(full_name))")
      .eq("request_id", requestId)
      .order("updated_at", { ascending: false });

    const bc = req.blood_components as unknown as { name?: string } | null;
    const bb = req.blood_banks as unknown as { centre_name?: string; official_phone?: string } | null;

    return {
      request: {
        ...req,
        component_name: bc?.name,
        assigned_centre_name: bb?.centre_name ?? null,
        assigned_centre_phone: bb?.official_phone ?? null,
      },
      timeline: (timelineRaw ?? []).map((t) => ({
        id: t.id,
        status: t.status,
        note: t.note,
        created_at: t.created_at,
        changed_by_name: (t.profiles as unknown as { full_name?: string } | null)?.full_name ?? null,
      })),
      donorResponses: (responsesRaw ?? []).map((r) => {
        const d = r.donors as unknown as {
          blood_group?: string;
          city?: string;
          district?: string;
          approx_area_label?: string;
          profiles?: { full_name?: string } | null;
        } | null;
        return {
          id: r.id,
          response_status: r.response_status,
          notification_radius_km: r.notification_radius_km,
          responded_at: r.responded_at,
          donor_note: r.donor_note,
          blood_group: d?.blood_group,
          city: d?.city,
          district: d?.district,
          approx_area_label: d?.approx_area_label,
          donor_display_name: r.consent_to_share_contact ? d?.profiles?.full_name ?? "Consented Donor" : "Consented Donor",
        };
      }),
    };
  }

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

  return { request: req, timeline, donorResponses };
}
