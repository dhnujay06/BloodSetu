import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { getSqliteDb } from "@/lib/db/sqlite";
import { findCoordinatesForLocation } from "@/lib/constants/india-locations";
import { dispatchSmsOtp } from "@/lib/integrations/notifications";
import {
  clearSessionCookie,
  getSessionCookieToken,
  setSessionCookie,
  signSessionToken,
  verifySessionToken,
} from "@/lib/security/session";
import { normalizeIndianMobile, sanitizeText } from "@/lib/security/validation";
import type { SessionUser, UserRole } from "@/types/database";

export function logAuditEvent(params: {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  const db = getSqliteDb();
  db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, actor_role, action, resource_type, resource_id, metadata, ip_address)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    params.actorUserId ?? null,
    params.actorRole ?? null,
    params.action,
    params.resourceType,
    params.resourceId ?? null,
    JSON.stringify(params.metadata ?? {}),
    params.ipAddress ?? null
  );
}

export function getUserRoles(userId: string): UserRole[] {
  const db = getSqliteDb();
  const rows = db
    .prepare("SELECT role FROM user_roles WHERE user_id = ? AND is_active = 1")
    .all(userId) as { role: UserRole }[];
  return rows.map((r) => r.role);
}

export async function getCurrentSessionUser(): Promise<SessionUser | null> {
  const token = await getSessionCookieToken();
  if (!token) return null;
  const payload = await verifySessionToken(token);
  if (!payload?.sub) return null;

  const db = getSqliteDb();
  const user = db
    .prepare(
      `SELECT id, full_name, mobile_number, email, preferred_language, is_active, is_suspended, is_demo_data, deleted_at
       FROM profiles WHERE id = ?`
    )
    .get(payload.sub) as
    | {
        id: string;
        full_name: string;
        mobile_number: string | null;
        email: string | null;
        preferred_language: "en" | "hi";
        is_active: number;
        is_suspended: number;
        is_demo_data: number;
        deleted_at: string | null;
      }
    | undefined;

  if (!user || !user.is_active || user.is_suspended || user.deleted_at) {
    return null;
  }

  // Always resolve roles fresh from database — never trust client/JWT alone if revoked
  const roles = getUserRoles(user.id);
  if (roles.length === 0) return null;

  return {
    id: user.id,
    full_name: user.full_name,
    mobile_number: user.mobile_number,
    email: user.email,
    roles,
    preferred_language: user.preferred_language,
    is_demo_data: Boolean(user.is_demo_data),
  };
}

export async function createOtpChallenge(params: {
  mobileNumber: string;
  purpose: "login" | "register" | "reset_password" | "verify_blood_group";
}) {
  const db = getSqliteDb();
  const mobile = normalizeIndianMobile(params.mobileNumber);
  const otp = String(crypto.randomInt(100000, 999999));
  const otpHash = bcrypt.hashSync(otp, 6);
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO otp_challenges (id, mobile_number, otp_hash, purpose, expires_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, mobile, otpHash, params.purpose, expiresAt);

  const delivery = await dispatchSmsOtp(mobile, otp);

  return {
    challengeId: id,
    mobileNumber: mobile,
    expiresAt,
    delivery,
    // Only expose local verification hint when SMS provider is explicitly unconfigured in non-production
    localVerificationOtp:
      delivery.deliveryStatus === "requires_configuration" && process.env.NODE_ENV !== "production"
        ? otp
        : undefined,
  };
}

export function verifyOtpChallenge(params: {
  mobileNumber: string;
  otp: string;
  purpose: "login" | "register" | "reset_password" | "verify_blood_group";
}): { ok: boolean; error?: string } {
  const db = getSqliteDb();
  const mobile = normalizeIndianMobile(params.mobileNumber);
  const row = db
    .prepare(
      `SELECT id, otp_hash, expires_at, attempts, verified_at
       FROM otp_challenges
       WHERE mobile_number = ? AND purpose = ?
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(mobile, params.purpose) as
    | { id: string; otp_hash: string; expires_at: string; attempts: number; verified_at: string | null }
    | undefined;

  if (!row) return { ok: false, error: "No active OTP challenge found. Request a new OTP." };
  if (row.verified_at) return { ok: false, error: "OTP already used. Request a new OTP." };
  if (row.attempts >= 5) return { ok: false, error: "Too many incorrect attempts. Request a new OTP." };
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return { ok: false, error: "OTP has expired. Request a new OTP." };
  }

  const valid = bcrypt.compareSync(params.otp.trim(), row.otp_hash);
  if (!valid) {
    db.prepare("UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?").run(row.id);
    return { ok: false, error: "Invalid OTP code." };
  }

  db.prepare("UPDATE otp_challenges SET verified_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
  return { ok: true };
}

export async function loginWithPassword(identifier: string, password: string) {
  const db = getSqliteDb();
  const clean = identifier.trim();
  const normalizedMobile = /^\+?[\d\s-]{10,13}$/.test(clean) ? normalizeIndianMobile(clean) : null;

  const user = db
    .prepare(
      `SELECT id, full_name, mobile_number, email, password_hash, preferred_language, is_active, is_suspended, suspension_reason, is_demo_data, deleted_at
       FROM profiles
       WHERE (email = ? OR mobile_number = ?) AND deleted_at IS NULL`
    )
    .get(clean.toLowerCase(), normalizedMobile ?? clean) as
    | {
        id: string;
        full_name: string;
        mobile_number: string | null;
        email: string | null;
        password_hash: string | null;
        preferred_language: "en" | "hi";
        is_active: number;
        is_suspended: number;
        suspension_reason: string | null;
        is_demo_data: number;
      }
    | undefined;

  if (!user || !user.password_hash || !bcrypt.compareSync(password, user.password_hash)) {
    return { ok: false as const, error: "Invalid credentials." };
  }
  if (!user.is_active) {
    return { ok: false as const, error: "Account has been deactivated." };
  }
  if (user.is_suspended) {
    return { ok: false as const, error: `Account suspended: ${user.suspension_reason || "Contact administrator."}` };
  }

  const roles = getUserRoles(user.id);
  const token = await signSessionToken(user.id, roles);
  await setSessionCookie(token);

  logAuditEvent({
    actorUserId: user.id,
    actorRole: roles[0],
    action: "USER_LOGIN_PASSWORD",
    resourceType: "profile",
    resourceId: user.id,
  });

  return {
    ok: true as const,
    user: {
      id: user.id,
      full_name: user.full_name,
      mobile_number: user.mobile_number,
      email: user.email,
      roles,
      preferred_language: user.preferred_language,
      is_demo_data: Boolean(user.is_demo_data),
    },
  };
}

export async function loginWithVerifiedOtp(mobileNumber: string, otp: string) {
  const check = verifyOtpChallenge({ mobileNumber, otp, purpose: "login" });
  if (!check.ok) return { ok: false as const, error: check.error };

  const db = getSqliteDb();
  const mobile = normalizeIndianMobile(mobileNumber);
  const user = db
    .prepare(
      `SELECT id, full_name, mobile_number, email, preferred_language, is_active, is_suspended, is_demo_data
       FROM profiles WHERE mobile_number = ? AND deleted_at IS NULL`
    )
    .get(mobile) as
    | {
        id: string;
        full_name: string;
        mobile_number: string;
        email: string | null;
        preferred_language: "en" | "hi";
        is_active: number;
        is_suspended: number;
        is_demo_data: number;
      }
    | undefined;

  if (!user) return { ok: false as const, error: "No account found for this mobile number." };
  if (!user.is_active || user.is_suspended) {
    return { ok: false as const, error: "Account is inactive or suspended." };
  }

  const roles = getUserRoles(user.id);
  const token = await signSessionToken(user.id, roles);
  await setSessionCookie(token);

  logAuditEvent({
    actorUserId: user.id,
    actorRole: roles[0],
    action: "USER_LOGIN_OTP",
    resourceType: "profile",
    resourceId: user.id,
  });

  return {
    ok: true as const,
    user: {
      id: user.id,
      full_name: user.full_name,
      mobile_number: user.mobile_number,
      email: user.email,
      roles,
      preferred_language: user.preferred_language,
      is_demo_data: Boolean(user.is_demo_data),
    },
  };
}

export async function registerPatientAccount(input: {
  fullName: string;
  mobileNumber: string;
  email?: string;
  password: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
}) {
  const db = getSqliteDb();
  const mobile = normalizeIndianMobile(input.mobileNumber);
  const email = input.email?.trim() ? input.email.trim().toLowerCase() : null;

  const existing = db
    .prepare("SELECT id FROM profiles WHERE mobile_number = ? OR (email IS NOT NULL AND email = ?)")
    .get(mobile, email ?? "__none__") as { id: string } | undefined;
  if (existing) {
    return { ok: false as const, error: "An account with this mobile number or email already exists." };
  }

  const userId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const hash = bcrypt.hashSync(input.password, 8);

  db.exec("BEGIN");
  try {
    db.prepare(`
      INSERT INTO profiles (id, full_name, mobile_number, email, password_hash, city, district, state, pincode, dpdp_consent_at, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      userId,
      sanitizeText(input.fullName),
      mobile,
      email,
      hash,
      input.city ? sanitizeText(input.city) : null,
      input.district ? sanitizeText(input.district) : null,
      input.state ? sanitizeText(input.state) : null,
      input.pincode ?? null,
      nowIso
    );

    db.prepare(`INSERT INTO user_roles (id, user_id, role, is_active) VALUES (?, ?, 'patient', 1)`).run(
      crypto.randomUUID(),
      userId
    );
    db.prepare(`INSERT INTO notification_preferences (user_id) VALUES (?)`).run(userId);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Registration failed" };
  }

  const token = await signSessionToken(userId, ["patient"]);
  await setSessionCookie(token);

  logAuditEvent({
    actorUserId: userId,
    actorRole: "patient",
    action: "PATIENT_REGISTERED",
    resourceType: "profile",
    resourceId: userId,
  });

  return { ok: true as const, userId, roles: ["patient"] as UserRole[] };
}

export async function registerDonorAccount(input: {
  fullName: string;
  mobileNumber: string;
  email?: string;
  password: string;
  dateOfBirth: string;
  bloodGroup: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  approxAreaLabel?: string;
  lastDonationDate?: string;
  isAvailable: boolean;
  emergencyAlertConsent: boolean;
}) {
  const db = getSqliteDb();
  const mobile = normalizeIndianMobile(input.mobileNumber);
  const email = input.email?.trim() ? input.email.trim().toLowerCase() : null;

  const existing = db
    .prepare("SELECT id FROM profiles WHERE mobile_number = ? OR (email IS NOT NULL AND email = ?)")
    .get(mobile, email ?? "__none__") as { id: string } | undefined;
  if (existing) {
    return { ok: false as const, error: "An account with this mobile number or email already exists." };
  }

  const userId = crypto.randomUUID();
  const donorId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const hash = bcrypt.hashSync(input.password, 8);
  const coords = findCoordinatesForLocation(input.state, input.district);
  // Add small ~1km jitter so exact donor coordinates are never stored as precise residential location
  const approxLat = coords ? Math.round((coords.lat + (Math.random() - 0.5) * 0.015) * 1000) / 1000 : null;
  const approxLng = coords ? Math.round((coords.lng + (Math.random() - 0.5) * 0.015) * 1000) / 1000 : null;

  db.exec("BEGIN");
  try {
    db.prepare(`
      INSERT INTO profiles (id, full_name, mobile_number, email, password_hash, city, district, state, pincode, dpdp_consent_at, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      userId,
      sanitizeText(input.fullName),
      mobile,
      email,
      hash,
      sanitizeText(input.city),
      sanitizeText(input.district),
      sanitizeText(input.state),
      input.pincode,
      nowIso
    );

    db.prepare(`INSERT INTO user_roles (id, user_id, role, is_active) VALUES (?, ?, 'donor', 1)`).run(
      crypto.randomUUID(),
      userId
    );
    db.prepare(`INSERT INTO notification_preferences (user_id) VALUES (?)`).run(userId);

    db.prepare(`
      INSERT INTO donors (id, user_id, date_of_birth, blood_group, blood_group_verified, city, district, state, pincode, approx_lat, approx_lng, approx_area_label, last_donation_date, is_demo_data)
      VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      donorId,
      userId,
      input.dateOfBirth,
      input.bloodGroup,
      sanitizeText(input.city),
      sanitizeText(input.district),
      sanitizeText(input.state),
      input.pincode,
      approxLat,
      approxLng,
      input.approxAreaLabel ? sanitizeText(input.approxAreaLabel) : `${sanitizeText(input.city)} Zone (Approx.)`,
      input.lastDonationDate || null
    );

    db.prepare(`INSERT INTO donor_availability (id, donor_id, is_available) VALUES (?, ?, ?)`).run(
      crypto.randomUUID(),
      donorId,
      input.isAvailable ? 1 : 0
    );

    db.prepare(`
      INSERT INTO donor_consent (id, donor_id, emergency_alert_consent, directory_listing_consent, masked_contact_consent, consented_at)
      VALUES (?, ?, ?, 1, 1, ?)
    `).run(crypto.randomUUID(), donorId, input.emergencyAlertConsent ? 1 : 0, nowIso);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Donor registration failed" };
  }

  const token = await signSessionToken(userId, ["donor"]);
  await setSessionCookie(token);

  logAuditEvent({
    actorUserId: userId,
    actorRole: "donor",
    action: "DONOR_REGISTERED",
    resourceType: "donor",
    resourceId: donorId,
  });

  return { ok: true as const, userId, donorId, roles: ["donor"] as UserRole[] };
}

export async function registerInstitutionAccount(input: {
  institutionRole: "blood_bank_admin" | "hospital_admin";
  centreName: string;
  centreType: string;
  licenceNumber: string;
  contactPerson: string;
  officialPhone: string;
  officialEmail: string;
  password: string;
  fullAddress: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  latitude?: number | null;
  longitude?: number | null;
}) {
  const db = getSqliteDb();
  const phone = normalizeIndianMobile(input.officialPhone);
  const email = input.officialEmail.trim().toLowerCase();

  const existingUser = db
    .prepare("SELECT id FROM profiles WHERE mobile_number = ? OR email = ?")
    .get(phone, email) as { id: string } | undefined;
  if (existingUser) {
    return { ok: false as const, error: "Phone or official email already registered." };
  }

  const fallbackCoords = findCoordinatesForLocation(input.state, input.district);
  const lat = input.latitude ?? fallbackCoords?.lat ?? null;
  const lng = input.longitude ?? fallbackCoords?.lng ?? null;

  const userId = crypto.randomUUID();
  const instId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const hash = bcrypt.hashSync(input.password, 8);

  db.exec("BEGIN");
  try {
    db.prepare(`
      INSERT INTO profiles (id, full_name, mobile_number, email, password_hash, city, district, state, pincode, dpdp_consent_at, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      userId,
      sanitizeText(input.contactPerson),
      phone,
      email,
      hash,
      sanitizeText(input.city),
      sanitizeText(input.district),
      sanitizeText(input.state),
      input.pincode,
      nowIso
    );

    db.prepare(`INSERT INTO user_roles (id, user_id, role, is_active) VALUES (?, ?, ?, 1)`).run(
      crypto.randomUUID(),
      userId,
      input.institutionRole
    );
    db.prepare(`INSERT INTO notification_preferences (user_id) VALUES (?)`).run(userId);

    if (input.institutionRole === "blood_bank_admin") {
      db.prepare(`
        INSERT INTO blood_banks (id, admin_user_id, centre_name, centre_type, licence_number, contact_person, official_phone, official_email, full_address, city, district, state, pincode, latitude, longitude, verification_status, is_demo_data)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0)
      `).run(
        instId,
        userId,
        sanitizeText(input.centreName),
        sanitizeText(input.centreType),
        sanitizeText(input.licenceNumber),
        sanitizeText(input.contactPerson),
        phone,
        email,
        sanitizeText(input.fullAddress),
        sanitizeText(input.city),
        sanitizeText(input.district),
        sanitizeText(input.state),
        input.pincode,
        lat,
        lng
      );
    } else {
      db.prepare(`
        INSERT INTO hospitals (id, admin_user_id, hospital_name, hospital_type, registration_number, contact_person, official_phone, official_email, full_address, city, district, state, pincode, latitude, longitude, verification_status, is_demo_data)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0)
      `).run(
        instId,
        userId,
        sanitizeText(input.centreName),
        sanitizeText(input.centreType),
        sanitizeText(input.licenceNumber),
        sanitizeText(input.contactPerson),
        phone,
        email,
        sanitizeText(input.fullAddress),
        sanitizeText(input.city),
        sanitizeText(input.district),
        sanitizeText(input.state),
        input.pincode,
        lat,
        lng
      );
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return { ok: false as const, error: err instanceof Error ? err.message : "Institution registration failed" };
  }

  const token = await signSessionToken(userId, [input.institutionRole]);
  await setSessionCookie(token);

  logAuditEvent({
    actorUserId: userId,
    actorRole: input.institutionRole,
    action: "INSTITUTION_REGISTERED_PENDING_VERIFICATION",
    resourceType: input.institutionRole === "blood_bank_admin" ? "blood_bank" : "hospital",
    resourceId: instId,
  });

  return { ok: true as const, userId, institutionId: instId, roles: [input.institutionRole] as UserRole[] };
}

export async function logoutSession() {
  await clearSessionCookie();
}

export async function deactivateOrDeleteOwnAccount(userId: string) {
  const db = getSqliteDb();
  const nowIso = new Date().toISOString();
  db.exec("BEGIN");
  try {
    db.prepare(
      `UPDATE profiles SET is_active = 0, deleted_at = ?, updated_at = ? WHERE id = ?`
    ).run(nowIso, nowIso, userId);
    db.prepare(
      `UPDATE donor_availability SET is_available = 0, updated_at = ? WHERE donor_id IN (SELECT id FROM donors WHERE user_id = ?)`
    ).run(nowIso, userId);
    db.prepare(
      `UPDATE donor_consent SET emergency_alert_consent = 0, directory_listing_consent = 0, revoked_at = ?, updated_at = ? WHERE donor_id IN (SELECT id FROM donors WHERE user_id = ?)`
    ).run(nowIso, nowIso, userId);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  logAuditEvent({
    actorUserId: userId,
    action: "ACCOUNT_DEACTIVATED_BY_USER",
    resourceType: "profile",
    resourceId: userId,
  });
  await clearSessionCookie();
}
