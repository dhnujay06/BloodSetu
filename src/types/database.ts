export type UserRole =
  | "patient"
  | "donor"
  | "blood_bank_admin"
  | "hospital_admin"
  | "super_admin";

export type VerificationStatus =
  | "pending"
  | "under_review"
  | "verified"
  | "rejected"
  | "suspended";

export type EmergencyStatus =
  | "Request Created"
  | "Request Sent"
  | "Blood Bank Notified"
  | "Donors Notified"
  | "Donor Responded"
  | "Blood Availability Confirmed"
  | "Collection Coordinated"
  | "Completed"
  | "Cancelled"
  | "Unfulfilled";

export interface Profile {
  id: string;
  auth_user_id: string | null;
  full_name: string;
  mobile_number: string | null;
  email: string | null;
  avatar_url: string | null;
  preferred_language: "en" | "hi";
  city: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  is_active: boolean;
  is_suspended: boolean;
  suspension_reason: string | null;
  dpdp_consent_at: string | null;
  is_demo_data: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SessionUser {
  id: string;
  full_name: string;
  mobile_number: string | null;
  email: string | null;
  roles: UserRole[];
  preferred_language: "en" | "hi";
  is_demo_data: boolean;
}

export interface BloodBank {
  id: string;
  admin_user_id: string;
  centre_name: string;
  centre_type: string;
  licence_number: string;
  contact_person: string;
  official_phone: string;
  official_email: string;
  full_address: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  verification_status: VerificationStatus;
  verified_by: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
  operating_hours: string;
  supports_emergency_alerts: boolean;
  eraktkosh_facility_id: string | null;
  is_demo_data: boolean;
  created_at: string;
  updated_at: string;
}

export interface BloodInventoryItem {
  id: string;
  blood_bank_id: string;
  blood_group: string;
  component_id: string;
  component_code?: string;
  component_name?: string;
  available_units: number;
  collection_date: string | null;
  expiry_date: string | null;
  processing_status: string;
  availability_status: string;
  confirmation_type: "reported" | "verified_realtime_update";
  last_confirmed_at: string;
  is_outdated?: boolean;
  is_demo_data: boolean;
  updated_at: string;
}

export interface PublicDonorSummary {
  donor_id: string;
  display_initials: string;
  blood_group: string;
  blood_group_verified: boolean;
  rh_subtype: string | null;
  extended_phenotype: string | null;
  city: string;
  district: string;
  state: string;
  approx_area_label: string | null;
  approx_lat: number | null;
  approx_lng: number | null;
  distance_km?: number | null;
  is_available: boolean;
  paused_until: string | null;
  emergency_alert_consent: boolean;
  rare_registry_consent: boolean;
  medical_screening_note: string;
  is_demo_data: boolean;
}

export interface EmergencyRequestRecord {
  id: string;
  request_code: string;
  requester_user_id: string;
  patient_name: string;
  blood_group: string;
  component_id: string;
  component_name?: string;
  units_required: number;
  units_fulfilled: number;
  urgency_level: "critical" | "urgent" | "planned";
  hospital_name: string;
  hospital_id: string | null;
  assigned_blood_bank_id: string | null;
  city: string;
  district: string;
  state: string;
  pincode: string;
  approx_lat: number | null;
  approx_lng: number | null;
  current_search_radius_km: 5 | 10 | 25 | 50;
  escalation_stage: number;
  last_escalated_at: string | null;
  status: EmergencyStatus;
  medical_notes: string | null;
  attendant_contact_masked: string | null;
  is_demo_data: boolean;
  created_at: string;
  updated_at: string;
}
