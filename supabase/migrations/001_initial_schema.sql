-- ==============================================================================
-- BloodSetu Complete PostgreSQL Schema (Supabase Compatible)
-- Covers all 22 core normalized tables + security & operational support tables
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger for automatic updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 1. profiles
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  full_name TEXT NOT NULL,
  mobile_number TEXT UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT,
  avatar_url TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi')),
  city TEXT,
  district TEXT,
  state TEXT,
  pincode TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  suspension_reason TEXT,
  dpdp_consent_at TIMESTAMPTZ,
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_profiles_mobile ON public.profiles(mobile_number) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_profiles_location ON public.profiles(state, district, city) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 2. user_roles (Never trust client-supplied role; always verify here)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('patient', 'donor', 'blood_bank_admin', 'hospital_admin', 'super_admin')),
  assigned_by UUID REFERENCES public.profiles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id) WHERE is_active = TRUE;

DROP TRIGGER IF EXISTS trg_user_roles_updated_at ON public.user_roles;
CREATE TRIGGER trg_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. donors
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.donors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  date_of_birth DATE NOT NULL,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  blood_group_verified BOOLEAN NOT NULL DEFAULT FALSE,
  blood_group_verified_by UUID REFERENCES public.profiles(id),
  rh_subtype TEXT,
  extended_phenotype TEXT,
  rare_donor_notes TEXT,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  approx_lat DOUBLE PRECISION,
  approx_lng DOUBLE PRECISION,
  approx_area_label TEXT,
  last_donation_date DATE,
  total_reported_donations INTEGER NOT NULL DEFAULT 0,
  medical_screening_note TEXT NOT NULL DEFAULT 'Final eligibility must be medically assessed by an authorized blood centre.',
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_donors_blood_location ON public.donors(blood_group, state, district, pincode) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_donors_coords ON public.donors(approx_lat, approx_lng) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_donors_updated_at ON public.donors;
CREATE TRIGGER trg_donors_updated_at
  BEFORE UPDATE ON public.donors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. donor_availability
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.donor_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID NOT NULL UNIQUE REFERENCES public.donors(id) ON DELETE CASCADE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  paused_until TIMESTAMPTZ,
  pause_reason TEXT,
  available_days_json JSONB NOT NULL DEFAULT '["mon","tue","wed","thu","fri","sat","sun"]'::jsonb,
  preferred_time_window TEXT NOT NULL DEFAULT 'anytime',
  next_reminder_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_donor_availability_active ON public.donor_availability(is_available, paused_until);

DROP TRIGGER IF EXISTS trg_donor_availability_updated_at ON public.donor_availability;
CREATE TRIGGER trg_donor_availability_updated_at
  BEFORE UPDATE ON public.donor_availability
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 5. donor_consent
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.donor_consent (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID NOT NULL UNIQUE REFERENCES public.donors(id) ON DELETE CASCADE,
  emergency_alert_consent BOOLEAN NOT NULL DEFAULT FALSE,
  directory_listing_consent BOOLEAN NOT NULL DEFAULT TRUE,
  masked_contact_consent BOOLEAN NOT NULL DEFAULT TRUE,
  rare_registry_consent BOOLEAN NOT NULL DEFAULT FALSE,
  consent_version TEXT NOT NULL DEFAULT 'v1.0-dpdp',
  consented_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_donor_consent_updated_at ON public.donor_consent;
CREATE TRIGGER trg_donor_consent_updated_at
  BEFORE UPDATE ON public.donor_consent
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 6. donor_history
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.donor_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID NOT NULL REFERENCES public.donors(id) ON DELETE CASCADE,
  donation_date DATE NOT NULL,
  centre_name TEXT NOT NULL,
  blood_bank_id UUID,
  component_donated TEXT NOT NULL DEFAULT 'Whole Blood',
  units_donated NUMERIC(4,2) NOT NULL DEFAULT 1,
  verified_by_centre BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_donor_history_donor ON public.donor_history(donor_id, donation_date DESC);

DROP TRIGGER IF EXISTS trg_donor_history_updated_at ON public.donor_history;
CREATE TRIGGER trg_donor_history_updated_at
  BEFORE UPDATE ON public.donor_history
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 7. blood_banks
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blood_banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  centre_name TEXT NOT NULL,
  centre_type TEXT NOT NULL CHECK (centre_type IN ('Government Blood Bank', 'Charitable / Red Cross Blood Bank', 'Hospital-Attached Blood Centre', 'Private Licensed Blood Centre', 'Blood Storage Centre')),
  licence_number TEXT NOT NULL UNIQUE,
  contact_person TEXT NOT NULL,
  official_phone TEXT NOT NULL,
  official_email TEXT NOT NULL,
  full_address TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'under_review', 'verified', 'rejected', 'suspended')),
  verified_by UUID REFERENCES public.profiles(id),
  verified_at TIMESTAMPTZ,
  rejection_reason TEXT,
  operating_hours TEXT NOT NULL DEFAULT '24x7 Emergency Service',
  supports_emergency_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  eraktkosh_facility_id TEXT,
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_blood_banks_location ON public.blood_banks(state, district, city, pincode) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_blood_banks_verification ON public.blood_banks(verification_status) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_blood_banks_updated_at ON public.blood_banks;
CREATE TRIGGER trg_blood_banks_updated_at
  BEFORE UPDATE ON public.blood_banks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 8. hospitals
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.hospitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  hospital_name TEXT NOT NULL,
  hospital_type TEXT NOT NULL CHECK (hospital_type IN ('Government Hospital', 'Medical College Hospital', 'Multi-Specialty Private Hospital', 'Trauma & Emergency Centre', 'Trust / Charitable Hospital')),
  registration_number TEXT NOT NULL UNIQUE,
  contact_person TEXT NOT NULL,
  official_phone TEXT NOT NULL,
  official_email TEXT NOT NULL,
  full_address TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  has_blood_storage_unit BOOLEAN NOT NULL DEFAULT FALSE,
  linked_blood_bank_id UUID REFERENCES public.blood_banks(id),
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'under_review', 'verified', 'rejected', 'suspended')),
  verified_by UUID REFERENCES public.profiles(id),
  verified_at TIMESTAMPTZ,
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_hospitals_location ON public.hospitals(state, district, city) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_hospitals_updated_at ON public.hospitals;
CREATE TRIGGER trg_hospitals_updated_at
  BEFORE UPDATE ON public.hospitals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 9. institution_documents
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.institution_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_type TEXT NOT NULL CHECK (institution_type IN ('blood_bank', 'hospital')),
  blood_bank_id UUID REFERENCES public.blood_banks(id) ON DELETE CASCADE,
  hospital_id UUID REFERENCES public.hospitals(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id),
  document_type TEXT NOT NULL CHECK (document_type IN ('state_drug_licence', 'nbtc_compliance', 'hospital_registration', 'blood_storage_approval', 'other')),
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id),
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inst_docs_bank ON public.institution_documents(blood_bank_id);

DROP TRIGGER IF EXISTS trg_institution_documents_updated_at ON public.institution_documents;
CREATE TRIGGER trg_institution_documents_updated_at
  BEFORE UPDATE ON public.institution_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 10. blood_components
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blood_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_hi TEXT,
  description TEXT,
  typical_shelf_life_days INTEGER,
  is_standard BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_blood_bank_id UUID REFERENCES public.blood_banks(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 11. blood_inventory (Only verified centres can publish official stock)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blood_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blood_bank_id UUID NOT NULL REFERENCES public.blood_banks(id) ON DELETE CASCADE,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  component_id UUID NOT NULL REFERENCES public.blood_components(id),
  available_units INTEGER NOT NULL DEFAULT 0 CHECK (available_units >= 0),
  collection_date DATE,
  expiry_date DATE,
  processing_status TEXT NOT NULL DEFAULT 'tested_ready' CHECK (processing_status IN ('collected', 'testing_in_progress', 'tested_ready', 'quarantined', 'expired')),
  availability_status TEXT NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'low_stock', 'reserved', 'unavailable', 'expired')),
  confirmation_type TEXT NOT NULL DEFAULT 'reported' CHECK (confirmation_type IN ('reported', 'verified_realtime_update')),
  last_confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES public.profiles(id),
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_blood_inventory_search ON public.blood_inventory(blood_group, component_id, availability_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_blood_inventory_bank ON public.blood_inventory(blood_bank_id) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_blood_inventory_updated_at ON public.blood_inventory;
CREATE TRIGGER trg_blood_inventory_updated_at
  BEFORE UPDATE ON public.blood_inventory
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 12. inventory_history
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id UUID NOT NULL REFERENCES public.blood_inventory(id) ON DELETE CASCADE,
  blood_bank_id UUID NOT NULL REFERENCES public.blood_banks(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('added', 'incremented', 'decremented', 'marked_unavailable', 'expired_removed', 'confirmed_update')),
  previous_units INTEGER NOT NULL,
  new_units INTEGER NOT NULL,
  changed_by UUID NOT NULL REFERENCES public.profiles(id),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_history_bank ON public.inventory_history(blood_bank_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 13. processing_charges (Regulated processing charges — never blood pricing/sales)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.processing_charges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blood_bank_id UUID NOT NULL REFERENCES public.blood_banks(id) ON DELETE CASCADE,
  component_id UUID NOT NULL REFERENCES public.blood_components(id),
  applicable_charge_inr NUMERIC(10,2) NOT NULL CHECK (applicable_charge_inr >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  regulatory_note TEXT NOT NULL DEFAULT 'Testing & processing service charge as per NBTC / State Blood Transfusion Council guidelines. Blood itself is never sold.',
  last_verified_date DATE NOT NULL DEFAULT CURRENT_DATE,
  verified_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (blood_bank_id, component_id)
);

DROP TRIGGER IF EXISTS trg_processing_charges_updated_at ON public.processing_charges;
CREATE TRIGGER trg_processing_charges_updated_at
  BEFORE UPDATE ON public.processing_charges
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 14. emergency_requests
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.emergency_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_code TEXT NOT NULL UNIQUE,
  requester_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  patient_name TEXT NOT NULL,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  component_id UUID NOT NULL REFERENCES public.blood_components(id),
  units_required INTEGER NOT NULL CHECK (units_required BETWEEN 1 AND 20),
  units_fulfilled INTEGER NOT NULL DEFAULT 0,
  urgency_level TEXT NOT NULL CHECK (urgency_level IN ('critical', 'urgent', 'planned')),
  hospital_name TEXT NOT NULL,
  hospital_id UUID REFERENCES public.hospitals(id),
  assigned_blood_bank_id UUID REFERENCES public.blood_banks(id),
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  approx_lat DOUBLE PRECISION,
  approx_lng DOUBLE PRECISION,
  current_search_radius_km INTEGER NOT NULL DEFAULT 5 CHECK (current_search_radius_km IN (5, 10, 25, 50)),
  escalation_stage INTEGER NOT NULL DEFAULT 1 CHECK (escalation_stage BETWEEN 1 AND 4),
  last_escalated_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'Request Created' CHECK (status IN (
    'Request Created',
    'Request Sent',
    'Blood Bank Notified',
    'Donors Notified',
    'Donor Responded',
    'Blood Availability Confirmed',
    'Collection Coordinated',
    'Completed',
    'Cancelled',
    'Unfulfilled'
  )),
  medical_notes TEXT,
  attendant_contact_masked TEXT,
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_emergency_requests_status ON public.emergency_requests(status, blood_group, district) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_emergency_requests_user ON public.emergency_requests(requester_user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_emergency_requests_updated_at ON public.emergency_requests;
CREATE TRIGGER trg_emergency_requests_updated_at
  BEFORE UPDATE ON public.emergency_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 15. donor_responses
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.donor_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.emergency_requests(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES public.donors(id) ON DELETE CASCADE,
  notified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notification_radius_km INTEGER NOT NULL DEFAULT 5,
  response_status TEXT NOT NULL DEFAULT 'pending' CHECK (response_status IN ('pending', 'accepted', 'rejected', 'expired', 'withdrawn')),
  responded_at TIMESTAMPTZ,
  donor_note TEXT,
  consent_to_share_contact BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, donor_id)
);

CREATE INDEX IF NOT EXISTS idx_donor_responses_donor ON public.donor_responses(donor_id, response_status);
CREATE INDEX IF NOT EXISTS idx_donor_responses_request ON public.donor_responses(request_id, response_status);

DROP TRIGGER IF EXISTS trg_donor_responses_updated_at ON public.donor_responses;
CREATE TRIGGER trg_donor_responses_updated_at
  BEFORE UPDATE ON public.donor_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 16. request_status_history
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.request_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.emergency_requests(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  changed_by UUID REFERENCES public.profiles(id),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_req_status_hist_req ON public.request_status_history(request_id, created_at ASC);

-- ------------------------------------------------------------------------------
-- 17. notifications
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('emergency_request', 'donor_accepted', 'blood_bank_confirmed', 'status_updated', 'stock_updated', 'donation_reminder', 'system_alert')),
  channel TEXT NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'push', 'email', 'sms', 'whatsapp')),
  delivery_status TEXT NOT NULL DEFAULT 'delivered' CHECK (delivery_status IN ('queued', 'delivered', 'requires_configuration', 'failed')),
  related_request_id UUID REFERENCES public.emergency_requests(id) ON DELETE SET NULL,
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- ------------------------------------------------------------------------------
-- 18. conversations
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES public.emergency_requests(id) ON DELETE SET NULL,
  participant_a_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  participant_b_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  blood_bank_id UUID REFERENCES public.blood_banks(id) ON DELETE CASCADE,
  conversation_type TEXT NOT NULL CHECK (conversation_type IN ('patient_donor', 'patient_blood_bank')),
  is_consent_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conversations_participants ON public.conversations(participant_a_user_id, participant_b_user_id);

DROP TRIGGER IF EXISTS trg_conversations_updated_at ON public.conversations;
CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 19. messages
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  is_system_message BOOLEAN NOT NULL DEFAULT FALSE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(conversation_id, created_at ASC);

-- ------------------------------------------------------------------------------
-- 20. complaints
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('donor', 'blood_bank', 'hospital', 'patient', 'platform', 'other')),
  target_id UUID,
  category TEXT NOT NULL CHECK (category IN ('harassment_or_spam', 'inaccurate_stock', 'unauthorized_charges', 'suspected_commercial_activity', 'privacy_violation', 'technical_issue', 'other')),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
  resolution_notes TEXT,
  resolved_by UUID REFERENCES public.profiles(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_status ON public.complaints(status, created_at DESC);

DROP TRIGGER IF EXISTS trg_complaints_updated_at ON public.complaints;
CREATE TRIGGER trg_complaints_updated_at
  BEFORE UPDATE ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 21. audit_logs
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_user_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 22. platform_settings
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- Supporting Operational Tables (OTP, Notification Preferences, Camps, Search History, Contact)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.otp_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile_number TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('login', 'register', 'reset_password', 'verify_blood_group')),
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_mobile ON public.otp_challenges(mobile_number, created_at DESC);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sms_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  fcm_token TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blood_donation_camps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_blood_bank_id UUID REFERENCES public.blood_banks(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  organizer_name TEXT NOT NULL,
  venue TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT,
  camp_date DATE NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  contact_phone TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.search_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  blood_group TEXT,
  component_code TEXT,
  state TEXT,
  district TEXT,
  city_or_pincode TEXT,
  units_requested INTEGER,
  results_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.contact_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Realtime on key collaborative tables in Supabase
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.blood_inventory;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.emergency_requests;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.donor_responses;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
EXCEPTION WHEN others THEN
  NULL;
END $$;
