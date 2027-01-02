# Razorpay test checkout deployment

This change is **test only**. It refuses live keys. The checkout requests table records test mode so these transactions must not be treated as real sales.

1. In the Cloudflare Worker production runtime, add RAZORPAY_KEY_ID (rzp_test_...), RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET (64 hex characters) as secrets. Do not commit any credential.
2. Before merging, apply backend/migrations/0004_checkout.sql in arthouse-db. The two CREATE TABLE IF NOT EXISTS statements are safe to retry. Do not drop any existing tables.
3. Merge and verify the production Workers build. Sign in, complete your profile and add templates with hosting options.
4. In Razorpay **Test Mode**, open Account & Settings > Webhooks and add https://projectarthouse.nirajkumarsahu138.workers.dev/api/payments/webhook (the URL must match APP_ORIGIN). Set the same webhook secret as the Worker, subscribe to payment.captured and payment.failed.
5. Confirm automatic payment capture in the test account. Run successful and failed test payments through the checkout. Check captured payment, paid order, correct amount, hosting metadata and payment event record. An authorized payment is not sufficient to mark order paid.
6. Checkout does not yet generate invitations, process refunds, send notifications or deliver links. Do not switch to live mode until separate live records, policy pages, refund/reconciliation handling, fulfillment, abuse protection and real provider/browser testing are complete.

Local test: node backend/tests/checkout.test.mjs (Node 22+ with node:sqlite; mocked Razorpay gateway and D1).
