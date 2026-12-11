# LUXORA — Testing Documentation

## Running the Automated Test Suite

LUXORA uses Node.js's built-in test runner (`node --test`) and `node:assert/strict` with zero heavy external test frameworks.

Run all tests from `D:\Luxora`:

```bash
npm test
```

## Test Coverage by Module

1. **Authentication & Config (`tests/auth.test.js`)**
   - `/api/health` readiness response
   - `/api/config` secret isolation (never exposes `service_role` or `AI_API_KEY`)
   - `401` enforcement on missing/malformed `Authorization` Bearer tokens
   - Local `/vendor/supabase.js` bundle, `/reset-password`, and manual Google OAuth Sign In modal on `/`
2. **Profiles & RBAC (`tests/profileRbac.test.js`)**
   - Blocks public `admin` role escalation (`403 ForbiddenError`)
   - Validates `buyer` / `seller` role selection, name, phone, and city inputs
   - Enforces `requireCompletedProfile` and `requireRole`
   - Maps missing schema errors (`PGRST205`) cleanly to `503 DatabaseSchemaError`
3. **Buyer Exploration (`tests/buyerExplore.test.js`)**
   - Multi-criteria query filter parsing (`city`, `locality`, `type`, `category`, `budget`, `area`, `4+ BHK`, `sort`)
   - Invalid filter `400` responses and Buyer-only `401` guards
4. **Seller Listings (`tests/sellerListings.test.js`)**
   - Sale vs. Rent pricing validation, automatic `0 BHK` for Commercial/Plot-Land
   - Cross-seller ownership enforcement (`403 ForbiddenError`)
   - Seller route `401` guards
5. **Media Upload & Property Details (`tests/mediaDetails.test.js`)**
   - JPEG/PNG/WebP MIME validation, 5 MB file limit, 10-image per-property limit
   - Seller image endpoint `401` guards and `/property-details` page check
6. **Favourites & Comparison (`tests/favouritesCompare.test.js`)**
   - Comparison ID deduplication & 1–4 max limit, price-per-sq.ft & highlight calculation
   - Buyer-only `/api/favourites` `401` guards
7. **Enquiries & Notifications (`tests/enquiriesNotifications.test.js`)**
   - Enquiry message, phone, status, and Seller reply validation
   - Authenticated guards on `/api/enquiries` and `/api/notifications`
8. **Admin Moderation (`tests/adminDashboard.test.js`)**
   - Listing status & report status validation, self-deactivation block, report reason validation
   - Admin endpoint `401` guards
9. **AI Integration (`tests/aiIntegration.test.js`)**
   - Natural-language search parsing, statistical price insights calculation, non-appraisal disclaimer
   - Honest `503 AIConfigRequired` when `AI_API_KEY` is unset
10. **End-to-End RBAC, Error Handling & 18-Page Suite (`tests/e2eFlows.test.js`)**
    - HTTP `200` verification for all 18+ application pages
    - Malformed JSON (`400`) & invalid UUID (`400`) handling
    - Authenticated cross-role isolation (`Buyer`, `Seller`, `Admin`, `Incomplete`, `Disabled`) and Seller/Buyer/Admin API flows
11. **Production Security Hardening (`tests/securityHardening.test.js`)**
    - `X-Powered-By` disabled, Helmet CSP & security headers, HTTP localhost compatibility
    - `/api` & `/api/ai` rate-limit headers, `gzip` response compression
    - Branded HTML `404` page vs. JSON `404` API handling, zero inline `<script>` tags
