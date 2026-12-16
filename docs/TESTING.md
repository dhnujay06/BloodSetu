# BloodSetu Testing Documentation

## Automated Test Suite (`tests/bloodsetu.test.ts`)

Run all automated tests with:

```bash
npm test
```

### Covered Scenarios
1. **Registration, OTP Challenge & Rate Limiting:**
   - Patient registration with DPDP consent
   - 6-digit hashed OTP generation & verification login
   - Sliding-window rate limiting enforcement
2. **Donor Privacy Controls:**
   - Verifies public donor directory responses never include mobile numbers, emails, or exact home addresses
3. **Institutional Verification & Cross-Bank RBAC Isolation:**
   - Unverified blood banks are blocked from publishing official stock
   - Normal users are blocked from approving blood bank registrations
   - Super Admin verification unlocks inventory publishing
   - One blood bank admin cannot modify another blood bank's inventory
4. **Emergency Request Lifecycle, Escalation & Consent Chat:**
   - Creates emergency request, notifies matching opted-in donors within 5 KM
   - Escalates radius (`5 KM -> 10 KM`)
   - Donor acceptance moves request to `Donor Responded` (never prematurely `Completed`) and creates a consent-verified chat thread
   - Authorized blood bank marks request `Completed`
   - Prevents excess donors from claiming an already `Completed` request
5. **Account Deactivation & Admin Security Guards:**
   - User account deactivation revokes consent, disables donor availability, and blocks login
   - Super Admin cannot accidentally suspend their own account
