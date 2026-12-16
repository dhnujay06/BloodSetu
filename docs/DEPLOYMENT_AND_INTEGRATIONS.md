# BloodSetu Deployment & External Integrations Guide

## 1. Environment Variables (`.env.example`)

Never expose private keys (`SUPABASE_SERVICE_ROLE_KEY`, `BLOODSETU_SESSION_SECRET`, `SMS_API_KEY`, `RESEND_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `WHATSAPP_ACCESS_TOKEN`, `ERAKTKOSH_API_KEY`) using the `NEXT_PUBLIC_` prefix.

### Required for Production
- `BLOODSETU_SESSION_SECRET`: 32+ character cryptographic secret for HTTP-only session JWT signing.
- `NEXT_PUBLIC_SUPABASE_URL`: Your Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase anon public key.
- `SUPABASE_SERVICE_ROLE_KEY`: Server-only Supabase service role key.

### Optional External Integrations
1. **Google Maps (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`):** Enables interactive Google Maps tiles alongside the built-in proximity radar and Google Maps Directions links.
2. **SMS OTP (`SMS_PROVIDER`):** Supports `msg91`, `twilio`, `webhook`, or `unconfigured`. When `unconfigured`, OTP challenges are stored hashed in `otp_challenges` and surfaced only in non-production development mode (`NODE_ENV !== "production"`).
3. **Email (`EMAIL_PROVIDER`):** Supports `resend` (`RESEND_API_KEY`, `EMAIL_FROM`). Falls back safely to in-app inbox with `delivery_status = 'requires_configuration'`.
4. **Firebase Cloud Messaging (`NEXT_PUBLIC_FIREBASE_*` + `FIREBASE_SERVICE_ACCOUNT_JSON`):** Enables browser push notifications.
5. **WhatsApp Business API (`WHATSAPP_API_ENABLED=true`):** Uses Meta Graph API (`WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`).
6. **e-RaktKosh / Government Registry (`ERAKTKOSH_API_ENABLED=true`):** Only enabled when official API authorization, base URL, and API key are configured. Never scrapes restricted portals.

## 2. Backup & Recovery Strategy
- **Supabase PostgreSQL:** Enable Point-in-Time Recovery (PITR) and automated daily backups in Supabase dashboard.
- **Local SQLite (`data/bloodsetu.db`):** Back up via `sqlite3 data/bloodsetu.db ".backup 'backup-YYYYMMDD.db'"` before schema updates.

## 3. Production Deployment (Vercel / Node.js)
1. Provision Supabase PostgreSQL and run migrations `001`, `002`, `003`.
2. Configure all environment variables in your hosting platform.
3. Run `npm run build` and `npm start` (or deploy directly to Vercel).
