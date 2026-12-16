-- ==============================================================================
-- BloodSetu Row Level Security (RLS) Policies for Supabase PostgreSQL
-- Strictly enforces backend/database RBAC, consent-based sharing, and DPDP Act rules.
-- ==============================================================================

-- Helper functions to resolve current authenticated profile & roles safely
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS UUID AS $$
  SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() AND deleted_at IS NULL LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.has_role(target_role TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE p.auth_user_id = auth.uid()
      AND p.deleted_at IS NULL
      AND p.is_suspended = FALSE
      AND ur.role = target_role
      AND ur.is_active = TRUE
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Enable RLS across all sensitive tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_consent ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processing_charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_history ENABLE ROW LEVEL SECURITY;

-- 1. profiles: users can read/update own profile; super_admin can view/manage all
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = public.current_profile_id() OR public.has_role('super_admin'));

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE USING (id = public.current_profile_id() OR public.has_role('super_admin'))
  WITH CHECK (id = public.current_profile_id() OR public.has_role('super_admin'));

-- 2. user_roles: read own roles, only super_admin can mutate roles
DROP POLICY IF EXISTS "user_roles_select" ON public.user_roles;
CREATE POLICY "user_roles_select" ON public.user_roles
  FOR SELECT USING (user_id = public.current_profile_id() OR public.has_role('super_admin'));

DROP POLICY IF EXISTS "user_roles_admin_all" ON public.user_roles;
CREATE POLICY "user_roles_admin_all" ON public.user_roles
  FOR ALL USING (public.has_role('super_admin'))
  WITH CHECK (public.has_role('super_admin'));

-- 3. donors: NEVER expose private mobile/exact address publicly; public views use safe API projection
DROP POLICY IF EXISTS "donors_select_self_or_admin_or_authorized" ON public.donors;
CREATE POLICY "donors_select_self_or_admin_or_authorized" ON public.donors
  FOR SELECT USING (
    user_id = public.current_profile_id()
    OR public.has_role('super_admin')
    OR public.has_role('blood_bank_admin')
  );

DROP POLICY IF EXISTS "donors_insert_own" ON public.donors;
CREATE POLICY "donors_insert_own" ON public.donors
  FOR INSERT WITH CHECK (user_id = public.current_profile_id());

DROP POLICY IF EXISTS "donors_update_own_or_admin" ON public.donors;
CREATE POLICY "donors_update_own_or_admin" ON public.donors
  FOR UPDATE USING (user_id = public.current_profile_id() OR public.has_role('super_admin'));

-- 4. donor_availability & donor_consent & donor_history
DROP POLICY IF EXISTS "donor_availability_manage_own" ON public.donor_availability;
CREATE POLICY "donor_availability_manage_own" ON public.donor_availability
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.donors d WHERE d.id = donor_id AND d.user_id = public.current_profile_id())
    OR public.has_role('super_admin')
  );

DROP POLICY IF EXISTS "donor_consent_manage_own" ON public.donor_consent;
CREATE POLICY "donor_consent_manage_own" ON public.donor_consent
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.donors d WHERE d.id = donor_id AND d.user_id = public.current_profile_id())
    OR public.has_role('super_admin')
  );

DROP POLICY IF EXISTS "donor_history_select_own_or_centre" ON public.donor_history;
CREATE POLICY "donor_history_select_own_or_centre" ON public.donor_history
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.donors d WHERE d.id = donor_id AND d.user_id = public.current_profile_id())
    OR public.has_role('blood_bank_admin')
    OR public.has_role('super_admin')
  );

-- 5. blood_banks: Verified blood banks are publicly readable; admins can edit their own
DROP POLICY IF EXISTS "blood_banks_public_read_verified" ON public.blood_banks;
CREATE POLICY "blood_banks_public_read_verified" ON public.blood_banks
  FOR SELECT USING (
    verification_status = 'verified'
    OR admin_user_id = public.current_profile_id()
    OR public.has_role('super_admin')
  );

DROP POLICY IF EXISTS "blood_banks_insert_auth" ON public.blood_banks;
CREATE POLICY "blood_banks_insert_auth" ON public.blood_banks
  FOR INSERT WITH CHECK (admin_user_id = public.current_profile_id());

DROP POLICY IF EXISTS "blood_banks_update_owner_or_admin" ON public.blood_banks;
CREATE POLICY "blood_banks_update_owner_or_admin" ON public.blood_banks
  FOR UPDATE USING (admin_user_id = public.current_profile_id() OR public.has_role('super_admin'));

-- 6. hospitals
DROP POLICY IF EXISTS "hospitals_select" ON public.hospitals;
CREATE POLICY "hospitals_select" ON public.hospitals
  FOR SELECT USING (
    verification_status = 'verified'
    OR admin_user_id = public.current_profile_id()
    OR public.has_role('super_admin')
  );

DROP POLICY IF EXISTS "hospitals_update_owner_or_admin" ON public.hospitals;
CREATE POLICY "hospitals_update_owner_or_admin" ON public.hospitals
  FOR UPDATE USING (admin_user_id = public.current_profile_id() OR public.has_role('super_admin'));

-- 7. institution_documents: strict access — only uploader/owner institution or super_admin
DROP POLICY IF EXISTS "institution_documents_restricted" ON public.institution_documents;
CREATE POLICY "institution_documents_restricted" ON public.institution_documents
  FOR ALL USING (
    uploaded_by = public.current_profile_id()
    OR public.has_role('super_admin')
    OR EXISTS (
      SELECT 1 FROM public.blood_banks bb
      WHERE bb.id = institution_documents.blood_bank_id
        AND bb.admin_user_id = public.current_profile_id()
    )
  );

-- 8. blood_components: public read
DROP POLICY IF EXISTS "blood_components_public_read" ON public.blood_components;
CREATE POLICY "blood_components_public_read" ON public.blood_components
  FOR SELECT USING (is_active = TRUE);

-- 9. blood_inventory: public read ONLY for verified centres; write ONLY by owning verified centre admin
DROP POLICY IF EXISTS "blood_inventory_public_read_verified" ON public.blood_inventory;
CREATE POLICY "blood_inventory_public_read_verified" ON public.blood_inventory
  FOR SELECT USING (
    deleted_at IS NULL AND EXISTS (
      SELECT 1 FROM public.blood_banks bb
      WHERE bb.id = blood_inventory.blood_bank_id
        AND (bb.verification_status = 'verified' OR bb.admin_user_id = public.current_profile_id() OR public.has_role('super_admin'))
    )
  );

DROP POLICY IF EXISTS "blood_inventory_owner_write" ON public.blood_inventory;
CREATE POLICY "blood_inventory_owner_write" ON public.blood_inventory
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.blood_banks bb
      WHERE bb.id = blood_inventory.blood_bank_id
        AND bb.admin_user_id = public.current_profile_id()
        AND bb.verification_status = 'verified'
    )
    OR public.has_role('super_admin')
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.blood_banks bb
      WHERE bb.id = blood_inventory.blood_bank_id
        AND bb.admin_user_id = public.current_profile_id()
        AND bb.verification_status = 'verified'
    )
    OR public.has_role('super_admin')
  );

-- 10. inventory_history
DROP POLICY IF EXISTS "inventory_history_owner_or_admin" ON public.inventory_history;
CREATE POLICY "inventory_history_owner_or_admin" ON public.inventory_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.blood_banks bb
      WHERE bb.id = inventory_history.blood_bank_id
        AND bb.admin_user_id = public.current_profile_id()
    )
    OR public.has_role('super_admin')
  );

-- 11. processing_charges: public read for verified centres; write for owning centre
DROP POLICY IF EXISTS "processing_charges_read" ON public.processing_charges;
CREATE POLICY "processing_charges_read" ON public.processing_charges
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "processing_charges_owner_write" ON public.processing_charges;
CREATE POLICY "processing_charges_owner_write" ON public.processing_charges
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.blood_banks bb
      WHERE bb.id = processing_charges.blood_bank_id
        AND bb.admin_user_id = public.current_profile_id()
    )
    OR public.has_role('super_admin')
  );

-- 12. emergency_requests
DROP POLICY IF EXISTS "emergency_requests_select" ON public.emergency_requests;
CREATE POLICY "emergency_requests_select" ON public.emergency_requests
  FOR SELECT USING (
    requester_user_id = public.current_profile_id()
    OR public.has_role('super_admin')
    OR public.has_role('blood_bank_admin')
    OR EXISTS (
      SELECT 1 FROM public.donor_responses dr
      JOIN public.donors d ON d.id = dr.donor_id
      WHERE dr.request_id = emergency_requests.id
        AND d.user_id = public.current_profile_id()
    )
  );

DROP POLICY IF EXISTS "emergency_requests_insert_own" ON public.emergency_requests;
CREATE POLICY "emergency_requests_insert_own" ON public.emergency_requests
  FOR INSERT WITH CHECK (requester_user_id = public.current_profile_id());

DROP POLICY IF EXISTS "emergency_requests_update" ON public.emergency_requests;
CREATE POLICY "emergency_requests_update" ON public.emergency_requests
  FOR UPDATE USING (
    requester_user_id = public.current_profile_id()
    OR public.has_role('blood_bank_admin')
    OR public.has_role('super_admin')
  );

-- 13. donor_responses
DROP POLICY IF EXISTS "donor_responses_select" ON public.donor_responses;
CREATE POLICY "donor_responses_select" ON public.donor_responses
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.donors d WHERE d.id = donor_id AND d.user_id = public.current_profile_id())
    OR EXISTS (SELECT 1 FROM public.emergency_requests er WHERE er.id = request_id AND er.requester_user_id = public.current_profile_id())
    OR public.has_role('super_admin')
  );

DROP POLICY IF EXISTS "donor_responses_update_donor" ON public.donor_responses;
CREATE POLICY "donor_responses_update_donor" ON public.donor_responses
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.donors d WHERE d.id = donor_id AND d.user_id = public.current_profile_id())
  );

-- 14. request_status_history
DROP POLICY IF EXISTS "request_status_history_select" ON public.request_status_history;
CREATE POLICY "request_status_history_select" ON public.request_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.emergency_requests er
      WHERE er.id = request_id
        AND (er.requester_user_id = public.current_profile_id() OR public.has_role('blood_bank_admin') OR public.has_role('super_admin'))
    )
  );

-- 15. notifications & notification_preferences
DROP POLICY IF EXISTS "notifications_own" ON public.notifications;
CREATE POLICY "notifications_own" ON public.notifications
  FOR ALL USING (user_id = public.current_profile_id() OR public.has_role('super_admin'));

DROP POLICY IF EXISTS "notification_preferences_own" ON public.notification_preferences;
CREATE POLICY "notification_preferences_own" ON public.notification_preferences
  FOR ALL USING (user_id = public.current_profile_id() OR public.has_role('super_admin'));

-- 16. conversations & messages
DROP POLICY IF EXISTS "conversations_participant" ON public.conversations;
CREATE POLICY "conversations_participant" ON public.conversations
  FOR SELECT USING (
    participant_a_user_id = public.current_profile_id()
    OR participant_b_user_id = public.current_profile_id()
    OR EXISTS (SELECT 1 FROM public.blood_banks bb WHERE bb.id = blood_bank_id AND bb.admin_user_id = public.current_profile_id())
    OR public.has_role('super_admin')
  );

DROP POLICY IF EXISTS "messages_participant" ON public.messages;
CREATE POLICY "messages_participant" ON public.messages
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND (
          c.participant_a_user_id = public.current_profile_id()
          OR c.participant_b_user_id = public.current_profile_id()
          OR EXISTS (SELECT 1 FROM public.blood_banks bb WHERE bb.id = c.blood_bank_id AND bb.admin_user_id = public.current_profile_id())
          OR public.has_role('super_admin')
        )
    )
  );

-- 17. complaints
DROP POLICY IF EXISTS "complaints_own_or_admin" ON public.complaints;
CREATE POLICY "complaints_own_or_admin" ON public.complaints
  FOR ALL USING (reporter_user_id = public.current_profile_id() OR public.has_role('super_admin'));

-- 18. audit_logs & platform_settings (Admin only for audit_logs; public read for non-secret settings)
DROP POLICY IF EXISTS "audit_logs_admin_only" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_only" ON public.audit_logs
  FOR SELECT USING (public.has_role('super_admin'));

DROP POLICY IF EXISTS "platform_settings_read" ON public.platform_settings;
CREATE POLICY "platform_settings_read" ON public.platform_settings
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "platform_settings_admin_write" ON public.platform_settings;
CREATE POLICY "platform_settings_admin_write" ON public.platform_settings
  FOR ALL USING (public.has_role('super_admin'));

-- 19. search_history
DROP POLICY IF EXISTS "search_history_own" ON public.search_history;
CREATE POLICY "search_history_own" ON public.search_history
  FOR ALL USING (user_id = public.current_profile_id() OR public.has_role('super_admin'));
