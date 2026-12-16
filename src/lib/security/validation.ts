import { z } from "zod";
import { BLOOD_GROUPS } from "@/lib/constants/blood";

export const indianMobileSchema = z
  .string()
  .trim()
  .regex(/^(\+91)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number");

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit Indian PIN code");

export const bloodGroupSchema = z.enum(BLOOD_GROUPS);

export function sanitizeText(input: string): string {
  return input
    .replace(/[<>]/g, "")
    .replace(/\u0000/g, "")
    .trim();
}

export function normalizeIndianMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  return digits;
}

export const registerPatientSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  mobileNumber: indianMobileSchema,
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  city: z.string().trim().min(2).max(80).optional().or(z.literal("")),
  district: z.string().trim().min(2).max(80).optional().or(z.literal("")),
  state: z.string().trim().min(2).max(80).optional().or(z.literal("")),
  pincode: pincodeSchema.optional().or(z.literal("")),
  dpdpConsent: z.literal(true, {
    errorMap: () => ({ message: "DPDP Act data processing consent is required" }),
  }),
});

export const registerDonorSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  mobileNumber: indianMobileSchema,
  email: z.string().trim().email().optional().or(z.literal("")),
  password: z.string().min(8).max(100),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date of birth (YYYY-MM-DD) is required"),
  bloodGroup: bloodGroupSchema,
  city: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: pincodeSchema,
  approxAreaLabel: z.string().trim().max(120).optional().or(z.literal("")),
  lastDonationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  isAvailable: z.boolean().default(true),
  emergencyAlertConsent: z.boolean(),
  dpdpConsent: z.literal(true, {
    errorMap: () => ({ message: "DPDP Act consent is required" }),
  }),
});

export const registerInstitutionSchema = z.object({
  institutionRole: z.enum(["blood_bank_admin", "hospital_admin"]),
  centreName: z.string().trim().min(3).max(160),
  centreType: z.string().trim().min(3).max(100),
  licenceNumber: z.string().trim().min(4).max(80),
  contactPerson: z.string().trim().min(2).max(120),
  officialPhone: indianMobileSchema,
  officialEmail: z.string().trim().email(),
  password: z.string().min(8).max(100),
  fullAddress: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: pincodeSchema,
  latitude: z.number().min(6).max(38).optional().nullable(),
  longitude: z.number().min(68).max(98).optional().nullable(),
  dpdpConsent: z.literal(true),
});

export const createEmergencyRequestSchema = z.object({
  patientName: z.string().trim().min(2).max(120),
  bloodGroup: bloodGroupSchema,
  componentId: z.string().trim().min(4),
  unitsRequired: z.number().int().min(1).max(20),
  urgencyLevel: z.enum(["critical", "urgent", "planned"]),
  hospitalName: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: pincodeSchema,
  searchRadiusKm: z.union([z.literal(5), z.literal(10), z.literal(25), z.literal(50)]).default(5),
  medicalNotes: z.string().trim().max(500).optional().or(z.literal("")),
});
