# Invitation studio (test mode)
No migration required: uses existing invitations, media, order_item_hosting and checkout_requests tables and existing DB / MEDIA bindings.
Before merge: confirm Cloudflare production uses the existing build command and run_worker_first includes /api/* and /invites/test/*. No change to Razorpay test or live keys. Only paid test orders of the two v1 designs are eligible.
After deployment:
1. Sign in and open /dashboard/. Select Edit invitation for a paid wedding or birthday test order.
2. Change names, event date/venue/times (wedding) or names/letter (birthday). Verify saved status and reload; switch mobile/desktop and replay the interactive preview.
3. Upload an optional JPEG/PNG/WebP under 5 MB. The private preview is owner-only. Publish explicitly; verify the shared test URL (incognito) and original hosting expiry.
4. Edit draft again; confirm public snapshot stays unchanged until Publish updates. Verify expiry is unchanged after republishing. Unpublish, then check public URL is unavailable; republish only before original expiry.
5. Sign in as a different test customer and verify original draft/media is not accessible.
Test links have noindex, are labelled TEST INVITATION, and don't affect legacy /invites/... routes. The preview restarts when saved values change. Original wedding film/portrait and prior client photo assets are deliberately disabled in personalised invitations; photo insertion is supported instead. Audio is disabled in personalised test invitations. Wedding map links use the customer's address instead of sample coordinates. Only the two original v1 designs are currently supported, with fixed ceremony names and birthday default reason/wish scenes. QR generation, automated email/WhatsApp delivery and video upload are future work. Test photo uploads are capped at 20 per invitation; deleting a photo from the draft does not delete previously published media.
Run: node backend/tests/editor.test.mjs (Node 22+ with node:sqlite). Live authenticated browser verification is still required.
