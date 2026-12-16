import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock next/headers cookies for Vitest node environment
const cookieStore = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieStore.has(name) ? { value: cookieStore.get(name)! } : undefined),
    getAll: () => Array.from(cookieStore.entries()).map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
}));

import {
  addOrUpdateBloodInventory,
  createEmergencyRequest,
  createOtpChallenge,
  deactivateOrDeleteOwnAccount,
  escalateEmergencyRequest,
  getEmergencyRequestDetails,
  getSqliteDb,
  loginWithPassword,
  loginWithVerifiedOtp,
  registerDonorAccount,
  registerInstitutionAccount,
  registerPatientAccount,
  resetSqliteDbForTests,
  respondToEmergencyRequest,
  searchBloodInventory,
  searchPublicDonors,
  sendChatMessage,
  suspendOrUnsuspendUser,
  updateDonorSettings,
  updateEmergencyRequestStatus,
  verifyOrRejectInstitution,
  listUserConversations,
} from "@/lib/db";
import { STANDARD_BLOOD_COMPONENTS } from "@/lib/constants/blood";
import { checkRateLimit, resetRateLimitsForTests } from "@/lib/security/rate-limit";
import type { SessionUser } from "@/types/database";

describe("BloodSetu Full-Stack Core Flows & Security", () => {
  beforeEach(() => {
    cookieStore.clear();
    resetRateLimitsForTests();
    process.env.BLOODSETU_DB_PATH = ":memory:";
    resetSqliteDbForTests();
    getSqliteDb();
  });

  it("registers a patient, creates OTP challenge, verifies OTP login, and blocks brute-force rate limit", async () => {
    const reg = await registerPatientAccount({
      fullName: "Test Patient",
      mobileNumber: "9876543210",
      email: "testpatient@example.com",
      password: "Password123!",
      city: "New Delhi",
      district: "New Delhi",
      state: "Delhi",
      pincode: "110029",
    });
    expect(reg.ok).toBe(true);

    const otpChallenge = await createOtpChallenge({
      mobileNumber: "9876543210",
      purpose: "login",
    });
    expect(otpChallenge.localVerificationOtp).toMatch(/^\d{6}$/);

    const otpLogin = await loginWithVerifiedOtp("9876543210", otpChallenge.localVerificationOtp!);
    expect(otpLogin.ok).toBe(true);
    if (otpLogin.ok) {
      expect(otpLogin.user.roles).toContain("patient");
    }

    // Rate limit check
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit("otp:9876543210", 5, 60000).allowed).toBe(true);
    }
    expect(checkRateLimit("otp:9876543210", 5, 60000).allowed).toBe(false);
  });

  it("enforces donor privacy: never exposes mobile number or exact address in public donor search", async () => {
    await registerDonorAccount({
      fullName: "Raghavendra Rao",
      mobileNumber: "9811223344",
      email: "raghav@example.com",
      password: "Password123!",
      dateOfBirth: "1992-04-12",
      bloodGroup: "O-",
      city: "Pune",
      district: "Pune",
      state: "Maharashtra",
      pincode: "411001",
      approxAreaLabel: "Shivajinagar Zone",
      isAvailable: true,
      emergencyAlertConsent: true,
    });

    const donors = await searchPublicDonors({ bloodGroup: "O-", state: "Maharashtra", availableOnly: true });
    expect(donors.length).toBeGreaterThanOrEqual(1);
    const serialized = JSON.stringify(donors);
    expect(serialized).not.toContain("9811223344");
    expect(serialized).not.toContain("raghav@example.com");
    expect(donors[0].display_initials).toBe("R.R.");
  });

  it("enforces RBAC: unverified blood banks cannot publish stock; normal users cannot verify banks; cross-bank edits blocked", async () => {
    const instReg = await registerInstitutionAccount({
      institutionRole: "blood_bank_admin",
      centreName: "Pune Life Blood Bank",
      centreType: "Charitable / Red Cross Blood Bank",
      licenceNumber: "MH-PUNE-999",
      contactPerson: "Dr. Meera",
      officialPhone: "9822334455",
      officialEmail: "pune@bank.org",
      password: "Password123!",
      fullAddress: "FC Road, Pune",
      city: "Pune",
      district: "Pune",
      state: "Maharashtra",
      pincode: "411004",
    });
    expect(instReg.ok).toBe(true);
    if (!instReg.ok) return;

    const bankUser: SessionUser = {
      id: instReg.userId,
      full_name: "Dr. Meera",
      mobile_number: "9822334455",
      email: "pune@bank.org",
      roles: ["blood_bank_admin"],
      preferred_language: "en",
      is_demo_data: false,
    };

    // Unverified blood bank cannot publish stock
    const blockedAdd = await addOrUpdateBloodInventory(bankUser, {
      bloodGroup: "AB+",
      componentId: STANDARD_BLOOD_COMPONENTS[0].id,
      availableUnits: 5,
    });
    expect(blockedAdd.ok).toBe(false);

    // Normal user cannot verify blood bank
    const patientUser: SessionUser = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0002",
      full_name: "Patient",
      mobile_number: "9810000001",
      email: "patient@demo.bloodsetu.in",
      roles: ["patient"],
      preferred_language: "en",
      is_demo_data: true,
    };
    const unauthorizedVerify = await verifyOrRejectInstitution(patientUser, {
      institutionType: "blood_bank",
      institutionId: instReg.institutionId,
      status: "verified",
    });
    expect(unauthorizedVerify.ok).toBe(false);

    // Super Admin verifies blood bank
    const adminUser: SessionUser = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001",
      full_name: "Super Admin",
      mobile_number: "9810000000",
      email: "admin@bloodsetu.in",
      roles: ["super_admin"],
      preferred_language: "en",
      is_demo_data: true,
    };
    const verified = await verifyOrRejectInstitution(adminUser, {
      institutionType: "blood_bank",
      institutionId: instReg.institutionId,
      status: "verified",
    });
    expect(verified.ok).toBe(true);

    // Now verified blood bank CAN publish stock
    const added = await addOrUpdateBloodInventory(bankUser, {
      bloodGroup: "AB+",
      componentId: STANDARD_BLOOD_COMPONENTS[0].id,
      availableUnits: 7,
      confirmationType: "verified_realtime_update",
    });
    expect(added.ok).toBe(true);

    // Search finds the newly added stock
    const searchRes = await searchBloodInventory({ bloodGroup: "AB+", state: "Maharashtra", district: "Pune" });
    expect(searchRes.some((r) => r.centreName === "Pune Life Blood Bank" && r.availableUnits === 7)).toBe(true);

    // Another blood bank admin CANNOT edit Pune Life Blood Bank's inventory
    const otherBankLogin = await loginWithPassword("bank@demo.bloodsetu.in", "BloodSetu@Bank1");
    expect(otherBankLogin.ok).toBe(true);
    if (otherBankLogin.ok && added.ok) {
      const crossEdit = await addOrUpdateBloodInventory(otherBankLogin.user, {
        inventoryId: added.inventoryId,
        bloodGroup: "AB+",
        componentId: STANDARD_BLOOD_COMPONENTS[0].id,
        availableUnits: 0,
      });
      expect(crossEdit.ok).toBe(false);
    }
  });

  it("handles emergency request matching, escalation, donor accept/reject, consent chat, and prevents over-claiming", async () => {
    const patientLogin = await loginWithPassword("patient@demo.bloodsetu.in", "BloodSetu@User1");
    const donorLogin = await loginWithPassword("donor@demo.bloodsetu.in", "BloodSetu@Donor1");
    expect(patientLogin.ok && donorLogin.ok).toBe(true);
    if (!patientLogin.ok || !donorLogin.ok) return;

    // Create new 1-unit emergency request for O+ in New Delhi
    const req = await createEmergencyRequest(patientLogin.user, {
      patientName: "Emergency Patient",
      bloodGroup: "O+",
      componentId: STANDARD_BLOOD_COMPONENTS[1].id,
      unitsRequired: 1,
      urgencyLevel: "critical",
      hospitalName: "Delhi Trauma Centre",
      city: "New Delhi",
      district: "New Delhi",
      state: "Delhi",
      pincode: "110029",
      searchRadiusKm: 5,
    });
    expect(req.ok).toBe(true);
    if (!req.ok) return;
    expect(req.donorsNotified).toBeGreaterThanOrEqual(1);

    // Escalate from 5 KM to 10 KM
    const esc = await escalateEmergencyRequest(patientLogin.user, req.requestId);
    expect(esc.ok).toBe(true);
    if (esc.ok) expect(esc.newRadiusKm).toBe(10);

    // Donor accepts request -> status becomes 'Donor Responded' (NOT 'Completed') and opens chat
    const resp = await respondToEmergencyRequest(donorLogin.user, {
      requestId: req.requestId,
      decision: "accepted",
      donorNote: "Reaching blood centre in 30 mins",
    });
    expect(resp.ok).toBe(true);

    const details = await getEmergencyRequestDetails(patientLogin.user, req.requestId);
    expect(details?.request.status).toBe("Donor Responded");
    expect(details?.timeline.length).toBeGreaterThanOrEqual(4);

    // Consent-based chat works between patient and donor
    const convs = (await listUserConversations(patientLogin.user)) as Array<{ id: string; request_id: string }>;
    const reqConv = convs.find((c) => c.request_id === req.requestId);
    expect(reqConv).toBeDefined();
    if (reqConv) {
      const msgRes = await sendChatMessage(patientLogin.user, reqConv.id, "Thank you, please meet at Blood Bank Reception.");
      expect(msgRes.ok).toBe(true);
    }

    // Authorized blood bank marks request Completed
    const bankLogin = await loginWithPassword("bank@demo.bloodsetu.in", "BloodSetu@Bank1");
    expect(bankLogin.ok).toBe(true);
    if (bankLogin.ok) {
      const done = await updateEmergencyRequestStatus(bankLogin.user, {
        requestId: req.requestId,
        status: "Completed",
        unitsFulfilled: 1,
        note: "Issued after cross-matching",
      });
      expect(done.ok).toBe(true);
    }

    // Another donor cannot claim an already Completed request
    const donor2Reg = await registerDonorAccount({
      fullName: "Late Donor",
      mobileNumber: "9899887766",
      password: "Password123!",
      dateOfBirth: "1995-03-01",
      bloodGroup: "O+",
      city: "New Delhi",
      district: "New Delhi",
      state: "Delhi",
      pincode: "110029",
      isAvailable: true,
      emergencyAlertConsent: true,
    });
    expect(donor2Reg.ok).toBe(true);
    if (donor2Reg.ok) {
      const lateResp = await respondToEmergencyRequest(
        {
          id: donor2Reg.userId,
          full_name: "Late Donor",
          mobile_number: "9899887766",
          email: null,
          roles: ["donor"],
          preferred_language: "en",
          is_demo_data: false,
        },
        { requestId: req.requestId, decision: "accepted" }
      );
      expect(lateResp.ok).toBe(false);
    }
  });

  it("supports account deactivation, donor availability toggle, and admin suspension", async () => {
    const donorReg = await registerDonorAccount({
      fullName: "Sonia Kapoor",
      mobileNumber: "9877665544",
      password: "Password123!",
      dateOfBirth: "1997-08-10",
      bloodGroup: "B-",
      city: "Jaipur",
      district: "Jaipur",
      state: "Rajasthan",
      pincode: "302001",
      isAvailable: true,
      emergencyAlertConsent: true,
    });
    expect(donorReg.ok).toBe(true);
    if (!donorReg.ok) return;

    await updateDonorSettings(donorReg.userId, { isAvailable: false, emergencyAlertConsent: false });
    const afterOff = await searchPublicDonors({ bloodGroup: "B-", state: "Rajasthan", availableOnly: true });
    expect(afterOff.length).toBe(0);

    await deactivateOrDeleteOwnAccount(donorReg.userId);
    const loginAfterDelete = await loginWithPassword("9877665544", "Password123!");
    expect(loginAfterDelete.ok).toBe(false);

    // Super admin cannot suspend self
    const adminUser: SessionUser = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001",
      full_name: "Super Admin",
      mobile_number: "9810000000",
      email: "admin@bloodsetu.in",
      roles: ["super_admin"],
      preferred_language: "en",
      is_demo_data: true,
    };
    const selfSuspend = await suspendOrUnsuspendUser(adminUser, {
      targetUserId: adminUser.id,
      suspend: true,
    });
    expect(selfSuspend.ok).toBe(false);
  });
});
