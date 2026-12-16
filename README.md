# BloodSetu — Every Drop Connects a Life

BloodSetu is a full-stack, India-focused blood bank availability discovery and emergency voluntary donor connection platform built with **Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase PostgreSQL (with Local SQLite fallback mode), and Lucide Icons**.

> **Medical & Legal Notice:** BloodSetu is a coordination and discovery platform. It does **not** replace emergency hospital/ambulance services, does **not** automatically certify donor medical eligibility, does **not** perform blood cross-matching, and is **never** a commercial blood marketplace.

---

## Core Architecture

- **Frontend:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, accessible UI components, English & Hindi (`EN` / `हिंदी`) language switcher, and Dark Mode.
- **Backend:** Next.js Route Handlers (`/api/...`) with Zod server-side input validation, sliding-window API rate limiting, HTTP-only signed session cookies (`jose`), `bcryptjs` password/OTP hashing, and audit logging.
- **Database (22 Normalized Tables + Operational Tables):**
  - **Supabase PostgreSQL** (`supabase/migrations/001_initial_schema.sql`, `002_rls_policies.sql`, `003_seed_demo_data.sql`) with Row Level Security (RLS), Realtime publications, and Storage buckets.
  - **Local SQLite Persistence Mode** (`data/bloodsetu.db` via Node's native `node:sqlite`) runs automatically when Supabase credentials are not yet configured so every dashboard, form, search, alert, and chat feature works locally out of the box.

---

## Role-Based Portals (45 Pages)

1. **Public Portal:** Home (`/`), About (`/about`), Find Blood (`/find-blood`), Find Blood Banks (`/blood-banks`), Find Donors & Rare Registry (`/find-donors`), Blood Donation Info (`/blood-donation-info`), How It Works (`/how-it-works`), Contact Us (`/contact`), FAQs (`/faqs`), Privacy Policy (`/privacy-policy`), Terms (`/terms`).
2. **Authentication:** Login (`/login` — Password & Mobile OTP), Register (`/register` — Patient / Donor / Blood Bank or Hospital), Verify OTP (`/verify-otp`), Forgot Password (`/forgot-password`).
3. **Patient Dashboard (`/patient`):** Overview, Create Emergency Request (`/patient/emergency-request`), My Requests (`/patient/requests`), Request Timeline Details (`/patient/requests/[id]`), Notifications (`/patient/notifications`), Profile & Grievance Reporting (`/patient/profile`).
4. **Donor Dashboard (`/donor`):** Overview, Emergency Requests Received with Accept/Reject (`/donor/requests`), Donation History (`/donor/history`), Availability & Notification Preferences (`/donor/availability`), Donor Profile & Rare Phenotypes (`/donor/profile`).
5. **Blood Bank / Hospital Dashboard (`/institution`):** Overview, Inventory Management (`/institution/inventory`), Add Stock (`/institution/inventory/add`), Update Stock (`/institution/inventory/update`), Incoming Requests (`/institution/requests`), Regulated Processing Charges (`/institution/charges`), Centre Profile (`/institution/profile`), Verification Documents (`/institution/verification`).
6. **Super Admin Dashboard (`/admin`):** Overview & Analytics (`/admin`), User Management (`/admin/users`), Donor Management (`/admin/donors`), Blood Bank Verification (`/admin/blood-banks`), Hospital Verification (`/admin/hospitals`), Inventory Monitoring (`/admin/inventory`), Emergency Request Monitoring (`/admin/requests`), Reports & CSV Exports (`/admin/reports`), Complaints (`/admin/complaints`), Platform Settings (`/admin/settings`), Audit Logs (`/admin/audit-logs`).

---

## Quick Start (Local Development)

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template
cp .env.example .env.local

# 3. Start the development server (auto-initializes data/bloodsetu.db with clearly-labelled demo data)
npm run dev
```

Open `http://localhost:3000`.

### Demo Test Credentials (Clearly Labelled Demo Data)
- **Patient:** `patient@demo.bloodsetu.in` / `BloodSetu@User1`
- **Donor:** `donor@demo.bloodsetu.in` / `BloodSetu@Donor1`
- **Verified Blood Bank Admin:** `bank@demo.bloodsetu.in` / `BloodSetu@Bank1`
- **Super Admin:** `admin@bloodsetu.in` / `BloodSetu@Admin1`

---

## Database Setup (Supabase PostgreSQL)

1. Create a Supabase project.
2. Run the SQL migrations in order in the Supabase SQL Editor:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_seed_demo_data.sql` (optional clearly-labelled demo seed)
3. Create a private Storage bucket named `institution-documents`.
4. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to `.env.local`.

---

## Testing & Verification

```bash
npm run typecheck
npm test
npm run build
```

See [docs/TESTING.md](./docs/TESTING.md) and [docs/DEPLOYMENT_AND_INTEGRATIONS.md](./docs/DEPLOYMENT_AND_INTEGRATIONS.md) for full details.
