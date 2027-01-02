# Customer authentication deployment

1. In the Cloudflare D1 arthouse-db console apply backend/migrations/0003_auth.sql before merging/deploying this branch. It uses only CREATE IF NOT EXISTS and does not alter existing customer or invitation tables. If the Dashboard SQL console does not accept multiple statements, run each CREATE statement separately. Verify auth_otp, auth_rate_limits, google_identities and customer_profiles exist.
2. Production runtime secrets: AUTH_SECRET (fresh 32 random bytes as 64 hex characters), GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, RESEND_API_KEY. Never place these values in GitHub or build variables. EMAIL_FROM and APP_ORIGIN are non-secret vars in wrangler.jsonc.
3. Confirm Resend domain mail.projectarthouse.com is Verified and key has sending access. Google OAuth web client must authorize the exact APP_ORIGIN + /api/auth/google/callback. Use Google's basic openid/email/profile scopes.
4. Merge and wait for Cloudflare deployment. Open /account/ on APP_ORIGIN. Test email OTP, wrong/expired/reused codes, Google sign-in, profile saving and sign-out. If Google is in test mode, use an authorized test account where necessary. Google accounts using third-party email addresses that Google is not authoritative for must use email OTP.
5. Keep checkout disabled until server-side payment integration and entitlement tests pass. No orders or invitations are created by this phase.

Local tests (Node.js 22.13+ with node:sqlite): node backend/tests/auth.test.mjs. Tests simulate Google and Resend; they do not call live provider APIs.

Security: OTP uses HMAC with AUTH_SECRET, expires in ten minutes and is single use; resend and verification limits use D1. Global OTP send limit is 75 per UTC day, reserving some of the Resend free daily quota. Session cookies are HttpOnly, Secure, SameSite=Lax and the database stores only token hashes. Google authorization code uses PKCE, signed state and nonce; the ID token signature and claims are checked. Customer WhatsApp number is self-reported, not verified; no WhatsApp notification is sent at this stage. Auth is intentionally constrained to APP_ORIGIN. When migrating domains, update APP_ORIGIN, Google redirect URI/origin and Resend domain/sender if changing the sender. Existing cookies will not transfer across domains.

For production launch, review consent screen, privacy notice, customer data retention, monitoring and abuse/rate limits. Rotate AUTH_SECRET if disclosed; rotation invalidates active OTP challenges and OAuth state.
