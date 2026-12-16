-- ==============================================================================
-- BloodSetu Clearly-Labelled Demo Seed Data (PostgreSQL)
-- All demo records have is_demo_data = TRUE so the UI transparently labels them.
-- ==============================================================================

INSERT INTO public.blood_components (id, code, name, name_hi, description, typical_shelf_life_days, is_standard)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'WHOLE_BLOOD', 'Whole Blood', 'संपूर्ण रक्त (Whole Blood)', 'Unseparated blood collected from a voluntary donor with anticoagulant.', 35, TRUE),
  ('11111111-1111-4111-8111-111111111102', 'PRBC', 'Packed Red Blood Cells (PRBC)', 'पैक्ड रेड ब्लड सेल्स (PRBC)', 'Concentrated red blood cells used for anemia, trauma, and surgical blood loss.', 42, TRUE),
  ('11111111-1111-4111-8111-111111111103', 'PLATELETS', 'Platelets (RDP / SDP)', 'प्लेटलेट्स (Platelets)', 'Platelet concentrate used in thrombocytopenia, dengue, and oncology care.', 5, TRUE),
  ('11111111-1111-4111-8111-111111111104', 'FFP', 'Fresh Frozen Plasma (FFP)', 'फ्रेश फ्रोजन प्लाज्मा (FFP)', 'Plasma separated and frozen within 6-8 hours for clotting factor replacement.', 365, TRUE),
  ('11111111-1111-4111-8111-111111111105', 'CRYOPRECIPITATE', 'Cryoprecipitate', 'क्रायोप्रेसिपिटेट', 'Rich in Factor VIII, fibrinogen, and von Willebrand factor.', 365, TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('escalation_radii_km', '[5, 10, 25, 50]'::jsonb, 'Configurable escalation stages in KM for emergency donor alerts'),
  ('escalation_interval_minutes', '15'::jsonb, 'Minutes before auto-expanding emergency alert radius'),
  ('stock_stale_hours', '24'::jsonb, 'Hours after which reported blood stock is flagged as outdated'),
  ('operational_districts', '{"mode": "all_india_with_priority", "priority_districts": ["New Delhi", "Mumbai", "Bengaluru Urban", "Hyderabad", "Chennai", "Pune", "Jaipur", "Lucknow", "Ahmedabad", "Kolkata"]}'::jsonb, 'Operational districts managed by Super Admin'),
  ('compliance_notices', '{"disclaimer": "BloodSetu is an emergency blood availability and donor connection platform. It does not certify donor eligibility, perform cross-matching, or sell blood. All transfusions must occur through licensed blood centres under NBTC/Drugs & Cosmetics Rules."}'::jsonb, 'Mandatory medical and legal disclaimers')
ON CONFLICT (key) DO NOTHING;
