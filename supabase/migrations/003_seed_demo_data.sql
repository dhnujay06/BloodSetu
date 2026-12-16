-- ==============================================================================
-- BloodSetu Clearly-Labelled Demo Seed Data (Supabase PostgreSQL)
-- All demo records have is_demo_data = TRUE so the UI transparently labels them.
-- Uses pgcrypto crypt(..., gen_salt('bf', 8)) compatible with bcryptjs.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

INSERT INTO public.blood_components (id, code, name, name_hi, description, typical_shelf_life_days, is_standard, is_active)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'WHOLE_BLOOD', 'Whole Blood', 'संपूर्ण रक्त (Whole Blood)', 'Unseparated blood collected from a voluntary donor with anticoagulant.', 35, TRUE, TRUE),
  ('11111111-1111-4111-8111-111111111102', 'PRBC', 'Packed Red Blood Cells (PRBC)', 'पैक्ड रेड ब्लड सेल्स (PRBC)', 'Concentrated red blood cells used for anemia, trauma, and surgical blood loss.', 42, TRUE, TRUE),
  ('11111111-1111-4111-8111-111111111103', 'PLATELETS', 'Platelets (RDP / SDP)', 'प्लेटलेट्स (Platelets)', 'Platelet concentrate used in thrombocytopenia, dengue, and oncology care.', 5, TRUE, TRUE),
  ('11111111-1111-4111-8111-111111111104', 'FFP', 'Fresh Frozen Plasma (FFP)', 'फ्रेश फ्रोजन प्लाज्मा (FFP)', 'Plasma separated and frozen within 6-8 hours for clotting factor replacement.', 365, TRUE, TRUE),
  ('11111111-1111-4111-8111-111111111105', 'CRYOPRECIPITATE', 'Cryoprecipitate', 'क्रायोप्रेसिपिटेट', 'Rich in Factor VIII, fibrinogen, and von Willebrand factor.', 365, TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('escalation_radii_km', '[5, 10, 25, 50]'::jsonb, 'Configurable escalation stages in KM for emergency donor alerts'),
  ('escalation_interval_minutes', '15'::jsonb, 'Minutes before auto-expanding emergency alert radius'),
  ('stock_stale_hours', '24'::jsonb, 'Hours after which reported blood stock is flagged as outdated'),
  ('operational_districts', '{"mode": "all_india_with_priority", "priority_districts": ["New Delhi", "Mumbai", "Bengaluru Urban", "Hyderabad", "Chennai", "Pune", "Jaipur", "Lucknow"]}'::jsonb, 'Operational districts managed by Super Admin'),
  ('compliance_notices', '{"disclaimer": "BloodSetu is an emergency blood availability and donor connection platform. It does not certify donor eligibility, perform cross-matching, or sell blood. All transfusions must occur through licensed blood centres under NBTC/Drugs & Cosmetics Rules."}'::jsonb, 'Mandatory medical and legal disclaimers')
ON CONFLICT (key) DO NOTHING;

-- Demo Profiles (only inserted if absent)
INSERT INTO public.profiles (id, full_name, mobile_number, email, password_hash, preferred_language, city, district, state, pincode, dpdp_consent_at, is_demo_data)
VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001', 'Dr. Ananya Deshmukh (Super Admin)', '9810000000', 'admin@bloodsetu.in', crypt('BloodSetu@Admin1', gen_salt('bf', 8)), 'en', 'New Delhi', 'New Delhi', 'Delhi', '110029', NOW(), TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0002', 'Rohan Verma (Demo Patient)', '9810000001', 'patient@demo.bloodsetu.in', crypt('BloodSetu@User1', gen_salt('bf', 8)), 'en', 'New Delhi', 'New Delhi', 'Delhi', '110029', NOW(), TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0003', 'Vikram Singh (Demo Donor)', '9810000002', 'donor@demo.bloodsetu.in', crypt('BloodSetu@Donor1', gen_salt('bf', 8)), 'en', 'New Delhi', 'New Delhi', 'Delhi', '110029', NOW(), TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0004', 'Priya Nair (Demo Donor)', '9810000003', 'donor2@demo.bloodsetu.in', crypt('BloodSetu@Donor1', gen_salt('bf', 8)), 'en', 'South Delhi', 'South Delhi', 'Delhi', '110017', NOW(), TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0005', 'Arjun Kulkarni (Demo Donor)', '9810000004', 'donor3@demo.bloodsetu.in', crypt('BloodSetu@Donor1', gen_salt('bf', 8)), 'en', 'Mumbai', 'Mumbai', 'Maharashtra', '400001', NOW(), TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0006', 'Kavya Iyer (Demo Rare Donor)', '9810000005', 'donor4@demo.bloodsetu.in', crypt('BloodSetu@Donor1', gen_salt('bf', 8)), 'en', 'Bengaluru', 'Bengaluru Urban', 'Karnataka', '560001', NOW(), TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007', 'Dr. Rajesh Sharma (Demo Bank Admin)', '9810000006', 'bank@demo.bloodsetu.in', crypt('BloodSetu@Bank1', gen_salt('bf', 8)), 'en', 'New Delhi', 'New Delhi', 'Delhi', '110029', NOW(), TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0008', 'Meera Joshi (Demo Bank Admin)', '9810000007', 'bank2@demo.bloodsetu.in', crypt('BloodSetu@Bank1', gen_salt('bf', 8)), 'en', 'Mumbai', 'Mumbai', 'Maharashtra', '400012', NOW(), TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0009', 'Suresh Patel (Pending Bank)', '9810000008', 'pendingbank@demo.bloodsetu.in', crypt('BloodSetu@Bank1', gen_salt('bf', 8)), 'en', 'Jaipur', 'Jaipur', 'Rajasthan', '302001', NOW(), TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0010', 'Dr. Neha Kapoor (Demo Hospital)', '9810000009', 'hospital@demo.bloodsetu.in', crypt('BloodSetu@Hosp1', gen_salt('bf', 8)), 'en', 'New Delhi', 'New Delhi', 'Delhi', '110029', NOW(), TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role, is_active)
VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001', 'super_admin', TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0002', 'patient', TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0003', 'donor', TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0004', 'donor', TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0005', 'donor', TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0006', 'donor', TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007', 'blood_bank_admin', TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0008', 'blood_bank_admin', TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0009', 'blood_bank_admin', TRUE),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0010', 'hospital_admin', TRUE)
ON CONFLICT (user_id, role) DO NOTHING;

INSERT INTO public.notification_preferences (user_id)
VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0002'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0003'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0004'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0005'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0006'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0008'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0009'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0010')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.donors (id, user_id, date_of_birth, blood_group, blood_group_verified, rh_subtype, extended_phenotype, city, district, state, pincode, approx_lat, approx_lng, approx_area_label, last_donation_date, total_reported_donations, is_demo_data)
VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0003', '1994-05-14', 'O+', TRUE, 'RhD+ (CCee)', NULL, 'New Delhi', 'New Delhi', 'Delhi', '110029', 28.568, 77.212, 'Safdarjung Enclave Zone (Approx.)', '2026-07-10', 4, TRUE),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0004', '1996-11-22', 'A-', TRUE, 'RhD- (ccddee)', 'K- (Kell negative)', 'South Delhi', 'South Delhi', 'Delhi', '110017', 28.528, 77.209, 'Saket / Malviya Nagar Zone (Approx.)', '2026-06-01', 3, TRUE),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0005', '1991-02-09', 'B+', TRUE, NULL, NULL, 'Mumbai', 'Mumbai', 'Maharashtra', '400001', 19.076, 72.877, 'Fort / South Mumbai Zone (Approx.)', '2026-08-15', 6, TRUE),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0006', '1993-09-03', 'AB-', TRUE, 'Bombay / Rare Screened Negative', 'Fy(a-b+), Jk(a+b-)', 'Bengaluru', 'Bengaluru Urban', 'Karnataka', '560001', 12.9716, 77.5946, 'MG Road / Central Bengaluru Zone (Approx.)', '2026-05-20', 5, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.donor_availability (donor_id, is_available, next_reminder_date)
VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0001', TRUE, '2026-10-10'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0002', TRUE, '2026-09-01'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0003', TRUE, '2026-11-15'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0004', TRUE, '2026-08-20')
ON CONFLICT (donor_id) DO NOTHING;

INSERT INTO public.donor_consent (donor_id, emergency_alert_consent, directory_listing_consent, masked_contact_consent, rare_registry_consent, consented_at)
VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0001', TRUE, TRUE, TRUE, FALSE, NOW()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0002', TRUE, TRUE, TRUE, TRUE, NOW()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0003', TRUE, TRUE, TRUE, FALSE, NOW()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0004', TRUE, TRUE, TRUE, TRUE, NOW())
ON CONFLICT (donor_id) DO NOTHING;

INSERT INTO public.blood_banks (id, admin_user_id, centre_name, centre_type, licence_number, contact_person, official_phone, official_email, full_address, city, district, state, pincode, latitude, longitude, verification_status, verified_by, verified_at, operating_hours, is_demo_data)
VALUES
  ('cccccccc-cccc-4ccc-8ccc-cccccccc0001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007', 'Delhi Central Voluntary Blood Centre (Demo)', 'Charitable / Red Cross Blood Bank', 'DL-DEMO-BB-2026-001', 'Dr. Rajesh Sharma', '01126590001', 'centre.delhi@demo.bloodsetu.in', 'Block C, Ansari Nagar Medical Enclave, New Delhi', 'New Delhi', 'New Delhi', 'Delhi', '110029', 28.5672, 77.21, 'verified', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001', NOW(), '24x7 Emergency Service', TRUE),
  ('cccccccc-cccc-4ccc-8ccc-cccccccc0002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0008', 'Mumbai Metropolitan Regional Blood Centre (Demo)', 'Government Blood Bank', 'MH-DEMO-BB-2026-002', 'Meera Joshi', '02224130002', 'centre.mumbai@demo.bloodsetu.in', 'Parel Hospital Campus, Dr. E. Borges Road, Mumbai', 'Mumbai', 'Mumbai', 'Maharashtra', '400012', 19.0022, 72.8424, 'verified', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001', NOW(), '24x7 Emergency Service', TRUE),
  ('cccccccc-cccc-4ccc-8ccc-cccccccc0003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0009', 'Jaipur Lifecare Blood Storage Unit (Demo Pending)', 'Private Licensed Blood Centre', 'RJ-DEMO-BB-2026-003', 'Suresh Patel', '01412560003', 'centre.jaipur@demo.bloodsetu.in', 'Tonk Road Medical Hub, Jaipur', 'Jaipur', 'Jaipur', 'Rajasthan', '302001', 26.9124, 75.7873, 'pending', NULL, NULL, '08:00 AM - 10:00 PM', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.hospitals (id, admin_user_id, hospital_name, hospital_type, registration_number, contact_person, official_phone, official_email, full_address, city, district, state, pincode, latitude, longitude, has_blood_storage_unit, linked_blood_bank_id, verification_status, verified_by, verified_at, is_demo_data)
VALUES
  ('dddddddd-dddd-4ddd-8ddd-dddddddd0001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0010', 'Apex Trauma & General Hospital (Demo)', 'Multi-Specialty Private Hospital', 'DL-DEMO-HOSP-2026-01', 'Dr. Neha Kapoor', '01126590099', 'hospital@demo.bloodsetu.in', 'Ring Road Medical Corridor, New Delhi', 'New Delhi', 'New Delhi', 'Delhi', '110029', 28.569, 77.215, TRUE, 'cccccccc-cccc-4ccc-8ccc-cccccccc0001', 'verified', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001', NOW(), TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.blood_inventory (id, blood_bank_id, blood_group, component_id, available_units, collection_date, expiry_date, processing_status, availability_status, confirmation_type, last_confirmed_at, updated_by, is_demo_data)
VALUES
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeee0001', 'cccccccc-cccc-4ccc-8ccc-cccccccc0001', 'O+', '11111111-1111-4111-8111-111111111102', 14, '2026-12-01', '2027-01-12', 'tested_ready', 'available', 'verified_realtime_update', NOW() - INTERVAL '25 minutes', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007', TRUE),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeee0002', 'cccccccc-cccc-4ccc-8ccc-cccccccc0001', 'A+', '11111111-1111-4111-8111-111111111101', 8, '2026-12-03', '2027-01-07', 'tested_ready', 'available', 'verified_realtime_update', NOW() - INTERVAL '25 minutes', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007', TRUE),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeee0003', 'cccccccc-cccc-4ccc-8ccc-cccccccc0001', 'A-', '11111111-1111-4111-8111-111111111102', 2, '2026-11-28', '2027-01-09', 'tested_ready', 'low_stock', 'reported', NOW() - INTERVAL '36 hours', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007', TRUE),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeee0004', 'cccccccc-cccc-4ccc-8ccc-cccccccc0001', 'B+', '11111111-1111-4111-8111-111111111103', 6, '2026-12-14', '2026-12-19', 'tested_ready', 'available', 'verified_realtime_update', NOW() - INTERVAL '25 minutes', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007', TRUE),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeee0005', 'cccccccc-cccc-4ccc-8ccc-cccccccc0002', 'B+', '11111111-1111-4111-8111-111111111102', 11, '2026-12-02', '2027-01-13', 'tested_ready', 'available', 'verified_realtime_update', NOW() - INTERVAL '25 minutes', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0008', TRUE),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeee0006', 'cccccccc-cccc-4ccc-8ccc-cccccccc0002', 'O-', '11111111-1111-4111-8111-111111111104', 4, '2026-11-15', '2027-11-15', 'tested_ready', 'available', 'reported', NOW() - INTERVAL '36 hours', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0008', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.processing_charges (blood_bank_id, component_id, applicable_charge_inr, last_verified_date, verified_by)
VALUES
  ('cccccccc-cccc-4ccc-8ccc-cccccccc0001', '11111111-1111-4111-8111-111111111101', 1100, '2026-12-01', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccc0001', '11111111-1111-4111-8111-111111111102', 1100, '2026-12-01', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccc0001', '11111111-1111-4111-8111-111111111103', 400, '2026-12-01', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccc0001', '11111111-1111-4111-8111-111111111104', 400, '2026-12-01', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0007'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccc0002', '11111111-1111-4111-8111-111111111101', 1050, '2026-12-01', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0008'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccc0002', '11111111-1111-4111-8111-111111111102', 1050, '2026-12-01', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0008')
ON CONFLICT (blood_bank_id, component_id) DO NOTHING;

INSERT INTO public.emergency_requests (id, request_code, requester_user_id, patient_name, blood_group, component_id, units_required, units_fulfilled, urgency_level, hospital_name, hospital_id, assigned_blood_bank_id, city, district, state, pincode, approx_lat, approx_lng, current_search_radius_km, escalation_stage, status, medical_notes, attendant_contact_masked, is_demo_data)
VALUES
  ('ffffffff-ffff-4fff-8fff-ffffffff0001', 'BS-REQ-2026-1001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0002', 'Aarav Verma (Demo Case)', 'O+', '11111111-1111-4111-8111-111111111102', 2, 0, 'urgent', 'Apex Trauma & General Hospital (Demo)', 'dddddddd-dddd-4ddd-8ddd-dddddddd0001', 'cccccccc-cccc-4ccc-8ccc-cccccccc0001', 'New Delhi', 'New Delhi', 'Delhi', '110029', 28.569, 77.215, 5, 1, 'Donors Notified', 'Pre-operative transfusion standby. Final cross-match at hospital blood bank.', '98XXXXXX01', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.donor_responses (request_id, donor_id, notification_radius_km, response_status)
VALUES
  ('ffffffff-ffff-4fff-8fff-ffffffff0001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0001', 5, 'pending')
ON CONFLICT (request_id, donor_id) DO NOTHING;

INSERT INTO public.blood_donation_camps (id, title, organizer_blood_bank_id, organizer_name, venue, city, district, state, pincode, camp_date, start_time, end_time, contact_phone, is_verified, is_demo_data)
VALUES
  ('99999999-9999-4999-8999-999999990001', 'Winter Voluntary Blood Donation Drive (Demo)', 'cccccccc-cccc-4ccc-8ccc-cccccccc0001', 'Delhi Central Voluntary Blood Centre (Demo)', 'AIIMS Community Hall, Ansari Nagar', 'New Delhi', 'New Delhi', 'Delhi', '110029', '2026-12-22', '09:30 AM', '04:30 PM', '01126590001', TRUE, TRUE),
  ('99999999-9999-4999-8999-999999990002', 'Parel Citizen Blood Donation Camp (Demo)', 'cccccccc-cccc-4ccc-8ccc-cccccccc0002', 'Mumbai Metropolitan Regional Blood Centre (Demo)', 'KEM Civic Auditorium, Parel', 'Mumbai', 'Mumbai', 'Maharashtra', '400012', '2026-12-27', '10:00 AM', '05:00 PM', '02224130002', TRUE, TRUE)
ON CONFLICT (id) DO NOTHING;
