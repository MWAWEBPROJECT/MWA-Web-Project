# Contact & Enquiries

Open Admin Console → Contact & Enquiries, or https://refreshed.muhammadiwelfare.org.au/enquiries/.

## Dedicated service mailbox & Secret Manager setup

Gmail OAuth credentials are stored exclusively in **Google Cloud Secret Manager** and bound only to background mail workers (`enquiriesMailWorker`, `niazNotificationWorker`, `donationSandboxWorker`, and mail-sending Calendar functions) — never to `websiteCmsApi`, never uploaded through the browser, and never stored in Firestore.

1. **Service mailbox address (`MWA_MAILBOX_ADDRESS`):** Defaults to the existing working mailbox (`admin@muhammadiwelfare.org.au`) for zero-downtime migration to Secret Manager. When ready to cut over to a dedicated service mailbox (e.g., `enquiries@muhammadiwelfare.org.au`), provision the mailbox in Google Workspace, rotate `GMAIL_OAUTH_REFRESH_TOKEN` using that mailbox, and set the `MWA_MAILBOX_ADDRESS` environment variable on the mail functions — no code changes required.
2. **Create/configure the Gmail OAuth client** in a Google Cloud project owned by MWA’s Workspace organisation with the Gmail API enabled and an **Internal** audience (so refresh tokens do not expire after 7 days; keep the existing Firebase sign-in audience unchanged). Request only:
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.send`
3. **Obtain an offline refresh token** for the configured service mailbox (`MWA_MAILBOX_ADDRESS`, defaulting to `admin@muhammadiwelfare.org.au`) using Google OAuth 2.0 (e.g., via an authorised operator flow with `access_type=offline&prompt=consent`). Never commit client JSON or tokens to Git or paste them into chat.
4. **Store the 3 secrets in Google Cloud Secret Manager** using Firebase CLI:

   ```powershell
   firebase functions:secrets:set GMAIL_OAUTH_CLIENT_ID     --project project-7a4fb531-414f-4ade-88e
   firebase functions:secrets:set GMAIL_OAUTH_CLIENT_SECRET --project project-7a4fb531-414f-4ade-88e
   firebase functions:secrets:set GMAIL_OAUTH_REFRESH_TOKEN --project project-7a4fb531-414f-4ade-88e
   ```

5. **Deploy the mail worker functions** and verify the Mailbox tab in `/enquiries/` reports `Connected` for the configured mailbox.
6. **One-time Firestore legacy credential scrub (after Secret Manager rollout):**
   Delete the legacy plaintext fields (`clientId`, `clientSecret`, `refreshToken`, `accessToken`, `expiresAt`) from `_enquiryPrivate/mailbox` in Firestore, leaving only non-secret sync metadata (`connected`, `mailbox`, `historyId`, `lastSyncedAt`, `lastError`).
7. **End-to-end verification:** Submit a genuine enquiry using an address you control. Verify notification at `info@muhammadiwelfare.org.au`, reply from the dashboard, verify the received sender matches the configured mailbox, and reply from your test address. Confirm the reply appears and `info@` receives another notification. Test Resolve (a subsequent visitor reply reopens) and Spam (a subsequent reply is suppressed). Mail processing runs approximately every two minutes.

References: [Google OAuth token lifetime](https://developers.google.com/identity/protocols/oauth2), [restricted scope verification and exceptions](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification).

## Behaviour and boundaries

- Public webform submissions are stored before notification delivery; a reference is returned. Submission retries use the same request ID to avoid duplicates. Honeypot and hashed-IP rate limiting (5 per 15 minutes) apply; public submissions have no admin privileges.
- Every dashboard API call checks a verified Firebase token, users role, Admin Team allowlist (owner exception), and the existing password-login policy. Direct Firestore client access to enquiry, queue, credentials, mapping and state collections is denied, even to an admin browser. The Admin SDK supplies authorised responses.
- Messages support customer text, emailed admin replies and internal notes. Actions include assign/unassign self, statuses, read indicators, search over loaded records, pagination, retry and audit entries in the Enquiries module. Version checks reject stale modifications. Only one reply per thread may await delivery at a time.
- Team notifications go to `info@muhammadiwelfare.org.au`; replies go from the dedicated service mailbox (`enquiries@muhammadiwelfare.org.au` by default) with `Reply-To` set to the same address. Notification emails include an authenticated dashboard button. Customer reply association uses Gmail thread IDs and RFC reply references, not subject-only matching.
- Resolved enquiries reopen on customer replies. Spam suppresses notifications and queued mail; admins can restore it. Wrong-sender or failed-authentication messages appear for manual review without notifying `info@`. Automatic replies and messages sent by the service mailbox (or legacy admin address) are ignored to prevent loops.
- The worker uses Gmail history plus recovery scans of already-linked threads. It does not import unrelated mailbox messages. On startup/reconnection, the worker verifies that the authenticated Gmail profile matches `MWA_MAILBOX_ADDRESS` (default `enquiries@muhammadiwelfare.org.au`) before syncing or sending.
- OAuth client credentials and refresh tokens live strictly in Google Cloud Secret Manager (`GMAIL_OAUTH_*`). Short-lived (~1 hour) access tokens are cached strictly in-memory per Cloud Function instance and are never written to Firestore. In-app OAuth JSON uploads and `/api/enquiries/oauth/callback` are permanently retired (`410 Gone`).
- Email queue writes are atomic with messages/audit. Worker leases and deterministic RFC Message-IDs support retry reconciliation. Gmail success means accepted for sending, not confirmed delivery to the recipient. Bounces/delivery receipts are not parsed. A rare ambiguous send is shown as uncertain and may need a Gmail check before manual retry; exactly-once external delivery is not guaranteed.
- Attachments are not uploaded or downloaded by the module. Incoming filenames are listed; files remain in Gmail. HTML is converted to text, with original extracted text retained (up to 50,000 characters).
- Search and filters apply to loaded threads; load older records to extend the search. Replies sync around every two minutes and the open dashboard refreshes every 30 seconds. Failed team notifications can be retried by the Super Admin; failed replies by listed admins.
- Enquiries, messages and audit records are retained until an operational retention policy is introduced. Expired rate-limit buckets and legacy OAuth state records are cleaned up by the worker.

## Verification

Run the Node core tests with `node --test functions/enquiries.test.js functions/enquiries-oauth.test.js functions/enquiries-origin.test.js`. Transaction tests require `FIRESTORE_EMULATOR_HOST`; never point them at production. Use the `demo-mwa-enquiries` project in a fresh Firestore emulator loaded with the calendar Firestore rules, then also run `node --test website/enquiries-rules.test.mjs`.

## Enquiry list and conversation selection

The conversation pane only displays the selected enquiry while it appears in the filtered list. Status filters, search and refreshed status changes clear a selection that no longer matches. An empty list shows an empty conversation state; returning to a broader filter does not automatically reopen a previous thread. Drafts hidden by filtering are retained in memory for this page session and restored when that enquiry is selected again (not saved across a page reload). Notification deep links start in All enquiries and include the linked thread even when it is older than the first loaded page.
