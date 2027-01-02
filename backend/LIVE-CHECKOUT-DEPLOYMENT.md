# Live checkout: deployment checklist

This PR does not switch on real payments. With no CHECKOUT_MODE secret, the
existing test checkout remains active. The workers.dev host stays in test mode
even after the branded host switches. Never replace the original test credentials.

1. Confirm the database has a recoverable backup and existing checkout_requests
   rows. Apply **only** backend/migrations/0006_live_checkout.sql to production
   D1 before changing CHECKOUT_MODE. If older migrations were applied manually
   rather than tracked by Wrangler, execute only this file with
   `npx wrangler d1 execute arthouse-db --remote --file=backend/migrations/0006_live_checkout.sql`.
   Do not run it twice. Confirm counts by mode and foreign key integrity.
2. On the activated Razorpay **Live Mode** dashboard generate separate keys.
   Enable automatic capture. Keep existing test settings.
3. In Cloudflare Workers & Pages > projectarthouse > Settings > Runtime
   variables and secrets > Production, add each as an encrypted Secret:
   RAZORPAY_LIVE_KEY_ID, RAZORPAY_LIVE_KEY_SECRET,
   RAZORPAY_LIVE_WEBHOOK_SECRET (generate an independent random 64-character
   hexadecimal secret with openssl rand -hex 32).
   Also set CHECKOUT_LIVE_PILOT_EMAIL to the owner's verified sign-in email.
   Never commit credentials or paste them in chat.
4. Add the live webhook at
   https://www.projectarthouse.com/api/payments/live-webhook
   with the same live webhook secret and events payment.captured,
   payment.failed and refund.processed. Keep the original test webhook.
5. After deploying the code and applying the migration, add the secret
   CHECKOUT_MODE with value live. Only the owner configured in
   CHECKOUT_LIVE_PILOT_EMAIL can start real checkouts until pilot ends.
   Confirm the main site's checkout says real payment and workers.dev says test.
6. Complete a small real purchase using your own account: check captured status
   in Razorpay, D1 order mode live and payment captured, edit and publish,
   test the public invitation in a signed-out browser, and check expiry,
   return to dashboard and open invitation. Separately verify existing test
   links continue to work. Refund your pilot purchase if desired; a fully
   refunded order is no longer accessible; partial refunds retain access and
   should be handled manually if a product-level refund is needed.
7. Before making checkout public, confirm contact details, terms, privacy,
   pricing/hosting, cancellation/refund policies, bank settlement and tax
   invoice obligations. Only then remove CHECKOUT_LIVE_PILOT_EMAIL.
8. Rollback: change CHECKOUT_MODE to test. Do not remove live credentials or
   the live webhook; outstanding payments and refunds must still be reconciled.
   Do not undo the migration or delete live orders.

Local regression checks:
node backend/tests/checkout.test.mjs
node backend/tests/editor.test.mjs
node --test backend/tests/origin.test.mjs

No live payment was made by these tests. Automatic invitation email/QR delivery
is not included in this change.
