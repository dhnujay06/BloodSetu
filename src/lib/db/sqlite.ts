import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import bcrypt from "bcryptjs";
import { STANDARD_BLOOD_COMPONENTS } from "@/lib/constants/blood";

const globalForDb = globalThis as unknown as {
  __bloodsetuDb?: DatabaseSyncType;
  __bloodsetuDbPath?: string;
};

function resolveDbPath(): string {
  if (process.env.BLOODSETU_DB_PATH) {
    return process.env.BLOODSETU_DB_PATH;
  }
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, "bloodsetu.db");
}

export function getSqliteDb(): DatabaseSyncType {
  const targetPath = resolveDbPath();
  if (globalForDb.__bloodsetuDb && globalForDb.__bloodsetuDbPath === targetPath) {
    return globalForDb.__bloodsetuDb;
  }

  const req = createRequire(import.meta.url);
  const sqliteModuleName = "node:" + "sqlite";
  const { DatabaseSync } = req(sqliteModuleName) as { DatabaseSync: typeof DatabaseSyncType };

  const db = new DatabaseSync(targetPath);
  db.exec("PRAGMA foreign_keys = ON;");
  if (targetPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  initSqliteSchema(db);
  seedDemoDataIfEmpty(db);

  globalForDb.__bloodsetuDb = db;
  globalForDb.__bloodsetuDbPath = targetPath;
  return db;
}

export function resetSqliteDbForTests() {
  if (globalForDb.__bloodsetuDb) {
    try {
      globalForDb.__bloodsetuDb.close();
    } catch {
      // ignore
    }
  }
  globalForDb.__bloodsetuDb = undefined;
  globalForDb.__bloodsetuDbPath = undefined;
}

function initSqliteSchema(db: DatabaseSyncType) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      auth_user_id TEXT UNIQUE,
      full_name TEXT NOT NULL,
      mobile_number TEXT UNIQUE,
      email TEXT UNIQUE,
      password_hash TEXT,
      avatar_url TEXT,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      city TEXT,
      district TEXT,
      state TEXT,
      pincode TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_suspended INTEGER NOT NULL DEFAULT 0,
      suspension_reason TEXT,
      dpdp_consent_at TEXT,
      is_demo_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_roles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      assigned_by TEXT REFERENCES profiles(id),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, role)
    );

    CREATE TABLE IF NOT EXISTS donors (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
      date_of_birth TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      blood_group_verified INTEGER NOT NULL DEFAULT 0,
      blood_group_verified_by TEXT REFERENCES profiles(id),
      rh_subtype TEXT,
      extended_phenotype TEXT,
      rare_donor_notes TEXT,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      approx_lat REAL,
      approx_lng REAL,
      approx_area_label TEXT,
      last_donation_date TEXT,
      total_reported_donations INTEGER NOT NULL DEFAULT 0,
      medical_screening_note TEXT NOT NULL DEFAULT 'Final eligibility must be medically assessed by an authorized blood centre.',
      is_demo_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS donor_availability (
      id TEXT PRIMARY KEY,
      donor_id TEXT NOT NULL UNIQUE REFERENCES donors(id) ON DELETE CASCADE,
      is_available INTEGER NOT NULL DEFAULT 1,
      paused_until TEXT,
      pause_reason TEXT,
      available_days_json TEXT NOT NULL DEFAULT '["mon","tue","wed","thu","fri","sat","sun"]',
      preferred_time_window TEXT NOT NULL DEFAULT 'anytime',
      next_reminder_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donor_consent (
      id TEXT PRIMARY KEY,
      donor_id TEXT NOT NULL UNIQUE REFERENCES donors(id) ON DELETE CASCADE,
      emergency_alert_consent INTEGER NOT NULL DEFAULT 0,
      directory_listing_consent INTEGER NOT NULL DEFAULT 1,
      masked_contact_consent INTEGER NOT NULL DEFAULT 1,
      rare_registry_consent INTEGER NOT NULL DEFAULT 0,
      consent_version TEXT NOT NULL DEFAULT 'v1.0-dpdp',
      consented_at TEXT,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donor_history (
      id TEXT PRIMARY KEY,
      donor_id TEXT NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
      donation_date TEXT NOT NULL,
      centre_name TEXT NOT NULL,
      blood_bank_id TEXT,
      component_donated TEXT NOT NULL DEFAULT 'Whole Blood',
      units_donated REAL NOT NULL DEFAULT 1,
      verified_by_centre INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS blood_banks (
      id TEXT PRIMARY KEY,
      admin_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
      centre_name TEXT NOT NULL,
      centre_type TEXT NOT NULL,
      licence_number TEXT NOT NULL UNIQUE,
      contact_person TEXT NOT NULL,
      official_phone TEXT NOT NULL,
      official_email TEXT NOT NULL,
      full_address TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      verification_status TEXT NOT NULL DEFAULT 'pending',
      verified_by TEXT REFERENCES profiles(id),
      verified_at TEXT,
      rejection_reason TEXT,
      operating_hours TEXT NOT NULL DEFAULT '24x7 Emergency Service',
      supports_emergency_alerts INTEGER NOT NULL DEFAULT 1,
      eraktkosh_facility_id TEXT,
      is_demo_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS hospitals (
      id TEXT PRIMARY KEY,
      admin_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
      hospital_name TEXT NOT NULL,
      hospital_type TEXT NOT NULL,
      registration_number TEXT NOT NULL UNIQUE,
      contact_person TEXT NOT NULL,
      official_phone TEXT NOT NULL,
      official_email TEXT NOT NULL,
      full_address TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      has_blood_storage_unit INTEGER NOT NULL DEFAULT 0,
      linked_blood_bank_id TEXT REFERENCES blood_banks(id),
      verification_status TEXT NOT NULL DEFAULT 'pending',
      verified_by TEXT REFERENCES profiles(id),
      verified_at TEXT,
      is_demo_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS institution_documents (
      id TEXT PRIMARY KEY,
      institution_type TEXT NOT NULL,
      blood_bank_id TEXT REFERENCES blood_banks(id) ON DELETE CASCADE,
      hospital_id TEXT REFERENCES hospitals(id) ON DELETE CASCADE,
      uploaded_by TEXT NOT NULL REFERENCES profiles(id),
      document_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      storage_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'pending',
      reviewed_by TEXT REFERENCES profiles(id),
      review_notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS blood_components (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      name_hi TEXT,
      description TEXT,
      typical_shelf_life_days INTEGER,
      is_standard INTEGER NOT NULL DEFAULT 1,
      created_by_blood_bank_id TEXT REFERENCES blood_banks(id),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS blood_inventory (
      id TEXT PRIMARY KEY,
      blood_bank_id TEXT NOT NULL REFERENCES blood_banks(id) ON DELETE CASCADE,
      blood_group TEXT NOT NULL,
      component_id TEXT NOT NULL REFERENCES blood_components(id),
      available_units INTEGER NOT NULL DEFAULT 0,
      collection_date TEXT,
      expiry_date TEXT,
      processing_status TEXT NOT NULL DEFAULT 'tested_ready',
      availability_status TEXT NOT NULL DEFAULT 'available',
      confirmation_type TEXT NOT NULL DEFAULT 'reported',
      last_confirmed_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_by TEXT REFERENCES profiles(id),
      is_demo_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS inventory_history (
      id TEXT PRIMARY KEY,
      inventory_id TEXT NOT NULL REFERENCES blood_inventory(id) ON DELETE CASCADE,
      blood_bank_id TEXT NOT NULL REFERENCES blood_banks(id) ON DELETE CASCADE,
      action_type TEXT NOT NULL,
      previous_units INTEGER NOT NULL,
      new_units INTEGER NOT NULL,
      changed_by TEXT NOT NULL REFERENCES profiles(id),
      reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS processing_charges (
      id TEXT PRIMARY KEY,
      blood_bank_id TEXT NOT NULL REFERENCES blood_banks(id) ON DELETE CASCADE,
      component_id TEXT NOT NULL REFERENCES blood_components(id),
      applicable_charge_inr REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      regulatory_note TEXT NOT NULL DEFAULT 'Testing & processing service charge as per NBTC / State Blood Transfusion Council guidelines. Blood itself is never sold.',
      last_verified_date TEXT NOT NULL DEFAULT (date('now')),
      verified_by TEXT REFERENCES profiles(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(blood_bank_id, component_id)
    );

    CREATE TABLE IF NOT EXISTS emergency_requests (
      id TEXT PRIMARY KEY,
      request_code TEXT NOT NULL UNIQUE,
      requester_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
      patient_name TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      component_id TEXT NOT NULL REFERENCES blood_components(id),
      units_required INTEGER NOT NULL,
      units_fulfilled INTEGER NOT NULL DEFAULT 0,
      urgency_level TEXT NOT NULL,
      hospital_name TEXT NOT NULL,
      hospital_id TEXT REFERENCES hospitals(id),
      assigned_blood_bank_id TEXT REFERENCES blood_banks(id),
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      approx_lat REAL,
      approx_lng REAL,
      current_search_radius_km INTEGER NOT NULL DEFAULT 5,
      escalation_stage INTEGER NOT NULL DEFAULT 1,
      last_escalated_at TEXT,
      status TEXT NOT NULL DEFAULT 'Request Created',
      medical_notes TEXT,
      attendant_contact_masked TEXT,
      is_demo_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS donor_responses (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES emergency_requests(id) ON DELETE CASCADE,
      donor_id TEXT NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
      notified_at TEXT NOT NULL DEFAULT (datetime('now')),
      notification_radius_km INTEGER NOT NULL DEFAULT 5,
      response_status TEXT NOT NULL DEFAULT 'pending',
      responded_at TEXT,
      donor_note TEXT,
      consent_to_share_contact INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(request_id, donor_id)
    );

    CREATE TABLE IF NOT EXISTS request_status_history (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES emergency_requests(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      changed_by TEXT REFERENCES profiles(id),
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'in_app',
      delivery_status TEXT NOT NULL DEFAULT 'delivered',
      related_request_id TEXT REFERENCES emergency_requests(id) ON DELETE SET NULL,
      action_url TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      read_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      request_id TEXT REFERENCES emergency_requests(id) ON DELETE SET NULL,
      participant_a_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      participant_b_user_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
      blood_bank_id TEXT REFERENCES blood_banks(id) ON DELETE CASCADE,
      conversation_type TEXT NOT NULL,
      is_consent_verified INTEGER NOT NULL DEFAULT 0,
      is_blocked INTEGER NOT NULL DEFAULT 0,
      blocked_by TEXT REFERENCES profiles(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      is_system_message INTEGER NOT NULL DEFAULT 0,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      reporter_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL,
      target_id TEXT,
      category TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      resolution_notes TEXT,
      resolved_by TEXT REFERENCES profiles(id),
      resolved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      actor_role TEXT,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT,
      updated_by TEXT REFERENCES profiles(id),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS otp_challenges (
      id TEXT PRIMARY KEY,
      mobile_number TEXT NOT NULL,
      otp_hash TEXT NOT NULL,
      purpose TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notification_preferences (
      user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
      in_app_enabled INTEGER NOT NULL DEFAULT 1,
      push_enabled INTEGER NOT NULL DEFAULT 0,
      email_enabled INTEGER NOT NULL DEFAULT 1,
      sms_enabled INTEGER NOT NULL DEFAULT 1,
      whatsapp_enabled INTEGER NOT NULL DEFAULT 0,
      fcm_token TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS blood_donation_camps (
      id TEXT PRIMARY KEY,
      organizer_blood_bank_id TEXT REFERENCES blood_banks(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      organizer_name TEXT NOT NULL,
      venue TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT,
      camp_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      contact_phone TEXT,
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_demo_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS search_history (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
      blood_group TEXT,
      component_code TEXT,
      state TEXT,
      district TEXT,
      city_or_pincode TEXT,
      units_requested INTEGER,
      results_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_submissions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedDemoDataIfEmpty(db: DatabaseSyncType) {
  // Always ensure standard blood components exist
  const insertComp = db.prepare(`
    INSERT OR IGNORE INTO blood_components (id, code, name, name_hi, description, typical_shelf_life_days, is_standard, is_active)
    VALUES (?, ?, ?, ?, ?, ?, 1, 1)
  `);
  for (const c of STANDARD_BLOOD_COMPONENTS) {
    insertComp.run(c.id, c.code, c.name, c.nameHi, c.description, c.shelfLifeDays);
  }

  // Always ensure default platform settings exist
  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO platform_settings (key, value, description)
    VALUES (?, ?, ?)
  `);
  insertSetting.run("escalation_radii_km", JSON.stringify([5, 10, 25, 50]), "Emergency donor search radius stages in KM");
  insertSetting.run("escalation_interval_minutes", JSON.stringify(15), "Auto-escalation interval in minutes");
  insertSetting.run("stock_stale_hours", JSON.stringify(24), "Hours after which reported blood stock is flagged as outdated");
  insertSetting.run(
    "operational_districts",
    JSON.stringify({
      mode: "all_india_with_priority",
      priority_districts: ["New Delhi", "Mumbai", "Bengaluru Urban", "Hyderabad", "Chennai", "Pune", "Jaipur", "Lucknow"],
    }),
    "Operational districts configured by Super Admin"
  );
  insertSetting.run(
    "compliance_notices",
    JSON.stringify({
      disclaimer:
        "BloodSetu is an emergency blood availability and donor connection platform. It does not replace medical care, certify donor eligibility, or sell blood.",
    }),
    "Mandatory regulatory compliance notices"
  );

  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM profiles").get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const nowIso = new Date().toISOString();
  const staleIso = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();
  const recentIso = new Date(Date.now() - 25 * 60 * 1000).toISOString();

  // Demo user IDs (clearly flagged is_demo_data = 1)
  const adminId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001";
  const patientId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0002";
  const donor1UserId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0003";
  const donor2UserId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0004";
  const donor3UserId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0005";
  const donor4UserId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0006";
  const bankAdmin1Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007";
  const bankAdmin2Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0008";
  const bankAdminPendingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0009";
  const hospitalAdminId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0010";

  const insertProfile = db.prepare(`
    INSERT INTO profiles (id, full_name, mobile_number, email, password_hash, preferred_language, city, district, state, pincode, dpdp_consent_at, is_demo_data)
    VALUES (?, ?, ?, ?, ?, 'en', ?, ?, ?, ?, ?, 1)
  `);

  insertProfile.run(adminId, "Dr. Ananya Deshmukh (Super Admin)", "9810000000", "admin@bloodsetu.in", bcrypt.hashSync("BloodSetu@Admin1", 8), "New Delhi", "New Delhi", "Delhi", "110029", nowIso);
  insertProfile.run(patientId, "Rohan Verma (Demo Patient)", "9810000001", "patient@demo.bloodsetu.in", bcrypt.hashSync("BloodSetu@User1", 8), "New Delhi", "New Delhi", "Delhi", "110029", nowIso);
  insertProfile.run(donor1UserId, "Vikram Singh (Demo Donor)", "9810000002", "donor@demo.bloodsetu.in", bcrypt.hashSync("BloodSetu@Donor1", 8), "New Delhi", "New Delhi", "Delhi", "110029", nowIso);
  insertProfile.run(donor2UserId, "Priya Nair (Demo Donor)", "9810000003", "donor2@demo.bloodsetu.in", bcrypt.hashSync("BloodSetu@Donor1", 8), "South Delhi", "South Delhi", "Delhi", "110017", nowIso);
  insertProfile.run(donor3UserId, "Arjun Kulkarni (Demo Donor)", "9810000004", "donor3@demo.bloodsetu.in", bcrypt.hashSync("BloodSetu@Donor1", 8), "Mumbai", "Mumbai", "Maharashtra", "400001", nowIso);
  insertProfile.run(donor4UserId, "Kavya Iyer (Demo Rare Donor)", "9810000005", "donor4@demo.bloodsetu.in", bcrypt.hashSync("BloodSetu@Donor1", 8), "Bengaluru", "Bengaluru Urban", "Karnataka", "560001", nowIso);
  insertProfile.run(bankAdmin1Id, "Dr. Rajesh Sharma (Demo Bank Admin)", "9810000006", "bank@demo.bloodsetu.in", bcrypt.hashSync("BloodSetu@Bank1", 8), "New Delhi", "New Delhi", "Delhi", "110029", nowIso);
  insertProfile.run(bankAdmin2Id, "Meera Joshi (Demo Bank Admin)", "9810000007", "bank2@demo.bloodsetu.in", bcrypt.hashSync("BloodSetu@Bank1", 8), "Mumbai", "Mumbai", "Maharashtra", "400012", nowIso);
  insertProfile.run(bankAdminPendingId, "Suresh Patel (Pending Bank)", "9810000008", "pendingbank@demo.bloodsetu.in", bcrypt.hashSync("BloodSetu@Bank1", 8), "Jaipur", "Jaipur", "Rajasthan", "302001", nowIso);
  insertProfile.run(hospitalAdminId, "Dr. Neha Kapoor (Demo Hospital)", "9810000009", "hospital@demo.bloodsetu.in", bcrypt.hashSync("BloodSetu@Hosp1", 8), "New Delhi", "New Delhi", "Delhi", "110029", nowIso);

  const insertRole = db.prepare(`INSERT INTO user_roles (id, user_id, role, is_active) VALUES (?, ?, ?, 1)`);
  insertRole.run(crypto.randomUUID(), adminId, "super_admin");
  insertRole.run(crypto.randomUUID(), patientId, "patient");
  insertRole.run(crypto.randomUUID(), donor1UserId, "donor");
  insertRole.run(crypto.randomUUID(), donor2UserId, "donor");
  insertRole.run(crypto.randomUUID(), donor3UserId, "donor");
  insertRole.run(crypto.randomUUID(), donor4UserId, "donor");
  insertRole.run(crypto.randomUUID(), bankAdmin1Id, "blood_bank_admin");
  insertRole.run(crypto.randomUUID(), bankAdmin2Id, "blood_bank_admin");
  insertRole.run(crypto.randomUUID(), bankAdminPendingId, "blood_bank_admin");
  insertRole.run(crypto.randomUUID(), hospitalAdminId, "hospital_admin");

  // Notification preferences for seeded users
  const insertPref = db.prepare(`INSERT INTO notification_preferences (user_id, in_app_enabled, push_enabled, email_enabled, sms_enabled, whatsapp_enabled) VALUES (?, 1, 0, 1, 1, 0)`);
  for (const uid of [adminId, patientId, donor1UserId, donor2UserId, donor3UserId, donor4UserId, bankAdmin1Id, bankAdmin2Id, bankAdminPendingId, hospitalAdminId]) {
    insertPref.run(uid);
  }

  // Donors (approximate coordinates only — never exact residential addresses)
  const donor1Id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0001";
  const donor2Id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0002";
  const donor3Id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0003";
  const donor4Id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0004";

  const insertDonor = db.prepare(`
    INSERT INTO donors (id, user_id, date_of_birth, blood_group, blood_group_verified, rh_subtype, extended_phenotype, city, district, state, pincode, approx_lat, approx_lng, approx_area_label, last_donation_date, total_reported_donations, is_demo_data)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertDonor.run(donor1Id, donor1UserId, "1994-05-14", "O+", 1, "RhD+ (CCee)", null, "New Delhi", "New Delhi", "Delhi", "110029", 28.568, 77.212, "Safdarjung Enclave Zone (Approx.)", "2026-07-10", 4);
  insertDonor.run(donor2Id, donor2UserId, "1996-11-22", "A-", 1, "RhD- (ccddee)", "K- (Kell negative)", "South Delhi", "South Delhi", "Delhi", "110017", 28.528, 77.209, "Saket / Malviya Nagar Zone (Approx.)", "2026-06-01", 3);
  insertDonor.run(donor3Id, donor3UserId, "1991-02-09", "B+", 1, null, null, "Mumbai", "Mumbai", "Maharashtra", "400001", 19.076, 72.877, "Fort / South Mumbai Zone (Approx.)", "2026-08-15", 6);
  insertDonor.run(donor4Id, donor4UserId, "1993-09-03", "AB-", 1, "Bombay / Rare Screened Negative", "Fy(a-b+), Jk(a+b-)", "Bengaluru", "Bengaluru Urban", "Karnataka", "560001", 12.9716, 77.5946, "MG Road / Central Bengaluru Zone (Approx.)", "2026-05-20", 5);

  const insertAvail = db.prepare(`INSERT INTO donor_availability (id, donor_id, is_available, next_reminder_date) VALUES (?, ?, 1, ?)`);
  insertAvail.run(crypto.randomUUID(), donor1Id, "2026-10-10");
  insertAvail.run(crypto.randomUUID(), donor2Id, "2026-09-01");
  insertAvail.run(crypto.randomUUID(), donor3Id, "2026-11-15");
  insertAvail.run(crypto.randomUUID(), donor4Id, "2026-08-20");

  const insertConsent = db.prepare(`INSERT INTO donor_consent (id, donor_id, emergency_alert_consent, directory_listing_consent, masked_contact_consent, rare_registry_consent, consented_at) VALUES (?, ?, 1, 1, 1, ?, ?)`);
  insertConsent.run(crypto.randomUUID(), donor1Id, 0, nowIso);
  insertConsent.run(crypto.randomUUID(), donor2Id, 1, nowIso);
  insertConsent.run(crypto.randomUUID(), donor3Id, 0, nowIso);
  insertConsent.run(crypto.randomUUID(), donor4Id, 1, nowIso);

  const insertDonorHist = db.prepare(`INSERT INTO donor_history (id, donor_id, donation_date, centre_name, component_donated, units_donated, verified_by_centre, notes) VALUES (?, ?, ?, ?, ?, 1, 1, ?)`);
  insertDonorHist.run(crypto.randomUUID(), donor1Id, "2026-07-10", "Demo Central Delhi Blood Centre", "Whole Blood", "Voluntary donation recorded (Demo)");
  insertDonorHist.run(crypto.randomUUID(), donor2Id, "2026-06-01", "Demo South Delhi Red Cross Centre", "Packed Red Blood Cells (PRBC)", "Voluntary donation recorded (Demo)");

  // Blood Banks (2 verified demo centres + 1 pending review demo centre)
  const bank1Id = "cccccccc-cccc-4ccc-8ccc-cccccccc0001";
  const bank2Id = "cccccccc-cccc-4ccc-8ccc-cccccccc0002";
  const bank3Id = "cccccccc-cccc-4ccc-8ccc-cccccccc0003";

  const insertBank = db.prepare(`
    INSERT INTO blood_banks (id, admin_user_id, centre_name, centre_type, licence_number, contact_person, official_phone, official_email, full_address, city, district, state, pincode, latitude, longitude, verification_status, verified_by, verified_at, operating_hours, is_demo_data)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  insertBank.run(
    bank1Id,
    bankAdmin1Id,
    "Delhi Central Voluntary Blood Centre (Demo)",
    "Charitable / Red Cross Blood Bank",
    "DL-DEMO-BB-2026-001",
    "Dr. Rajesh Sharma",
    "01126590001",
    "centre.delhi@demo.bloodsetu.in",
    "Block C, Ansari Nagar Medical Enclave, New Delhi",
    "New Delhi",
    "New Delhi",
    "Delhi",
    "110029",
    28.5672,
    77.21,
    "verified",
    adminId,
    nowIso,
    "24x7 Emergency Service"
  );

  insertBank.run(
    bank2Id,
    bankAdmin2Id,
    "Mumbai Metropolitan Regional Blood Centre (Demo)",
    "Government Blood Bank",
    "MH-DEMO-BB-2026-002",
    "Meera Joshi",
    "02224130002",
    "centre.mumbai@demo.bloodsetu.in",
    "Parel Hospital Campus, Dr. E. Borges Road, Mumbai",
    "Mumbai",
    "Mumbai",
    "Maharashtra",
    "400012",
    19.0022,
    72.8424,
    "verified",
    adminId,
    nowIso,
    "24x7 Emergency Service"
  );

  insertBank.run(
    bank3Id,
    bankAdminPendingId,
    "Jaipur Lifecare Blood Storage Unit (Demo Pending)",
    "Private Licensed Blood Centre",
    "RJ-DEMO-BB-2026-003",
    "Suresh Patel",
    "01412560003",
    "centre.jaipur@demo.bloodsetu.in",
    "Tonk Road Medical Hub, Jaipur",
    "Jaipur",
    "Jaipur",
    "Rajasthan",
    "302001",
    26.9124,
    75.7873,
    "pending",
    null,
    null,
    "08:00 AM - 10:00 PM"
  );

  // Hospital
  const hosp1Id = "dddddddd-dddd-4ddd-8ddd-dddddddd0001";
  db.prepare(`
    INSERT INTO hospitals (id, admin_user_id, hospital_name, hospital_type, registration_number, contact_person, official_phone, official_email, full_address, city, district, state, pincode, latitude, longitude, has_blood_storage_unit, linked_blood_bank_id, verification_status, verified_by, verified_at, is_demo_data)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'verified', ?, ?, 1)
  `).run(
    hosp1Id,
    hospitalAdminId,
    "Apex Trauma & General Hospital (Demo)",
    "Multi-Specialty Private Hospital",
    "DL-DEMO-HOSP-2026-01",
    "Dr. Neha Kapoor",
    "01126590099",
    "hospital@demo.bloodsetu.in",
    "Ring Road Medical Corridor, New Delhi",
    "New Delhi",
    "New Delhi",
    "Delhi",
    "110029",
    28.569,
    77.215,
    bank1Id,
    adminId,
    nowIso
  );

  // Institution verification document (Demo metadata)
  db.prepare(`
    INSERT INTO institution_documents (id, institution_type, blood_bank_id, uploaded_by, document_type, file_name, storage_path, mime_type, file_size_bytes, review_status)
    VALUES (?, 'blood_bank', ?, ?, 'state_drug_licence', 'jaipur-drug-licence-demo.pdf', 'demo/jaipur-drug-licence-demo.pdf', 'application/pdf', 245760, 'pending')
  `).run(crypto.randomUUID(), bank3Id, bankAdminPendingId);

  // Blood Inventory (mix of verified_realtime_update and older reported stock to showcase staleness flagging)
  const insertInv = db.prepare(`
    INSERT INTO blood_inventory (id, blood_bank_id, blood_group, component_id, available_units, collection_date, expiry_date, processing_status, availability_status, confirmation_type, last_confirmed_at, updated_by, is_demo_data)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'tested_ready', ?, ?, ?, ?, 1)
  `);
  const wbId = STANDARD_BLOOD_COMPONENTS[0].id;
  const prbcId = STANDARD_BLOOD_COMPONENTS[1].id;
  const pltId = STANDARD_BLOOD_COMPONENTS[2].id;
  const ffpId = STANDARD_BLOOD_COMPONENTS[3].id;

  insertInv.run("eeeeeeee-eeee-4eee-8eee-eeeeeeee0001", bank1Id, "O+", prbcId, 14, "2026-12-01", "2027-01-12", "available", "verified_realtime_update", recentIso, bankAdmin1Id);
  insertInv.run("eeeeeeee-eeee-4eee-8eee-eeeeeeee0002", bank1Id, "A+", wbId, 8, "2026-12-03", "2027-01-07", "available", "verified_realtime_update", recentIso, bankAdmin1Id);
  insertInv.run("eeeeeeee-eeee-4eee-8eee-eeeeeeee0003", bank1Id, "A-", prbcId, 2, "2026-11-28", "2027-01-09", "low_stock", "reported", staleIso, bankAdmin1Id);
  insertInv.run("eeeeeeee-eeee-4eee-8eee-eeeeeeee0004", bank1Id, "B+", pltId, 6, "2026-12-14", "2026-12-19", "available", "verified_realtime_update", recentIso, bankAdmin1Id);
  insertInv.run("eeeeeeee-eeee-4eee-8eee-eeeeeeee0005", bank2Id, "B+", prbcId, 11, "2026-12-02", "2027-01-13", "available", "verified_realtime_update", recentIso, bankAdmin2Id);
  insertInv.run("eeeeeeee-eeee-4eee-8eee-eeeeeeee0006", bank2Id, "O-", ffpId, 4, "2026-11-15", "2027-11-15", "available", "reported", staleIso, bankAdmin2Id);

  // Regulated Processing Charges (NBTC aligned sample values)
  const insertCharge = db.prepare(`
    INSERT INTO processing_charges (id, blood_bank_id, component_id, applicable_charge_inr, last_verified_date, verified_by)
    VALUES (?, ?, ?, ?, '2026-12-01', ?)
  `);
  insertCharge.run(crypto.randomUUID(), bank1Id, wbId, 1100, bankAdmin1Id);
  insertCharge.run(crypto.randomUUID(), bank1Id, prbcId, 1100, bankAdmin1Id);
  insertCharge.run(crypto.randomUUID(), bank1Id, pltId, 400, bankAdmin1Id);
  insertCharge.run(crypto.randomUUID(), bank1Id, ffpId, 400, bankAdmin1Id);
  insertCharge.run(crypto.randomUUID(), bank2Id, wbId, 1050, bankAdmin2Id);
  insertCharge.run(crypto.randomUUID(), bank2Id, prbcId, 1050, bankAdmin2Id);

  // Sample Emergency Request
  const req1Id = "ffffffff-ffff-4fff-8fff-ffffffff0001";
  db.prepare(`
    INSERT INTO emergency_requests (id, request_code, requester_user_id, patient_name, blood_group, component_id, units_required, units_fulfilled, urgency_level, hospital_name, hospital_id, assigned_blood_bank_id, city, district, state, pincode, approx_lat, approx_lng, current_search_radius_km, escalation_stage, status, medical_notes, attendant_contact_masked, is_demo_data)
    VALUES (?, 'BS-REQ-2026-1001', ?, 'Aarav Verma (Demo Case)', 'O+', ?, 2, 0, 'urgent', 'Apex Trauma & General Hospital (Demo)', ?, ?, 'New Delhi', 'New Delhi', 'Delhi', '110029', 28.569, 77.215, 5, 1, 'Donors Notified', 'Pre-operative transfusion standby. Final cross-match at hospital blood bank.', '98XXXXXX01', 1)
  `).run(req1Id, patientId, prbcId, hosp1Id, bank1Id);

  db.prepare(`INSERT INTO donor_responses (id, request_id, donor_id, notification_radius_km, response_status) VALUES (?, ?, ?, 5, 'pending')`).run(
    crypto.randomUUID(),
    req1Id,
    donor1Id
  );

  const insertHist = db.prepare(`INSERT INTO request_status_history (id, request_id, status, changed_by, note) VALUES (?, ?, ?, ?, ?)`);
  insertHist.run(crypto.randomUUID(), req1Id, "Request Created", patientId, "Emergency request submitted by attendant.");
  insertHist.run(crypto.randomUUID(), req1Id, "Blood Bank Notified", patientId, "Notified Delhi Central Voluntary Blood Centre (Demo).");
  insertHist.run(crypto.randomUUID(), req1Id, "Donors Notified", patientId, "Matched 1 eligible opted-in O+ donor within 5 KM.");

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, user_id, title, body, category, channel, delivery_status, related_request_id, action_url)
    VALUES (?, ?, ?, ?, ?, 'in_app', 'delivered', ?, ?)
  `);
  insertNotif.run(
    crypto.randomUUID(),
    donor1UserId,
    "Emergency O+ Request Nearby (5 KM)",
    "2 units of PRBC needed at Apex Trauma & General Hospital (Demo), New Delhi. Tap to review and Accept or Reject.",
    "emergency_request",
    req1Id,
    "/donor/requests"
  );
  insertNotif.run(
    crypto.randomUUID(),
    patientId,
    "Donors Notified for BS-REQ-2026-1001",
    "Nearby consenting O+ donors within 5 KM and Delhi Central Voluntary Blood Centre (Demo) have been notified.",
    "status_updated",
    req1Id,
    `/patient/requests/${req1Id}`
  );

  // Blood Donation Camps
  db.prepare(`
    INSERT INTO blood_donation_camps (id, organizer_blood_bank_id, title, organizer_name, venue, city, district, state, pincode, camp_date, start_time, end_time, contact_phone, is_verified, is_demo_data)
    VALUES (?, ?, 'Winter Voluntary Blood Donation Drive (Demo)', 'Delhi Central Voluntary Blood Centre (Demo)', 'AIIMS Community Hall, Ansari Nagar', 'New Delhi', 'New Delhi', 'Delhi', '110029', '2026-12-22', '09:30 AM', '04:30 PM', '01126590001', 1, 1)
  `).run(crypto.randomUUID(), bank1Id);
  db.prepare(`
    INSERT INTO blood_donation_camps (id, organizer_blood_bank_id, title, organizer_name, venue, city, district, state, pincode, camp_date, start_time, end_time, contact_phone, is_verified, is_demo_data)
    VALUES (?, ?, 'Parel Citizen Blood Donation Camp (Demo)', 'Mumbai Metropolitan Regional Blood Centre (Demo)', 'KEM Civic Auditorium, Parel', 'Mumbai', 'Mumbai', 'Maharashtra', '400012', '2026-12-27', '10:00 AM', '05:00 PM', '02224130002', 1, 1)
  `).run(crypto.randomUUID(), bank2Id);

  // Sample Audit Log
  db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, actor_role, action, resource_type, resource_id, metadata)
    VALUES (?, ?, 'super_admin', 'SEED_DEMO_ENVIRONMENT', 'system', 'initial', '{"note":"Initialized clearly-labelled demo dataset"}')
  `).run(crypto.randomUUID(), adminId);
}
