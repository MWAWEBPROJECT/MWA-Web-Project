# Email notifications — setup

**Status: wired via Gmail API + Google Cloud Secret Manager (`GMAIL_OAUTH_*`).** Which emails go to whom is defined in `docs/NOTIFICATIONS.md`. Until the Secret Manager secrets exist, `sendMail()` logs a warning and returns `{ sent: false, reason: 'not-configured' }`. It never throws, so bookings and admin decisions always succeed.

Legacy `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `EMAIL_FROM` secret bindings and SMTP transporter code have been removed.

## Google Workspace Service Mailbox (`MWA_MAILBOX_ADDRESS`)

Outbound booking emails use the same Google Cloud Secret Manager OAuth credentials as the Website Enquiries and Niaz workers, defaulting to the existing working mailbox (`admin@muhammadiwelfare.org.au`) for zero-downtime migration and overridable anytime via `MWA_MAILBOX_ADDRESS` (e.g., when cutting over to a dedicated `enquiries@` service mailbox):

1. Provision the Gmail OAuth client and offline refresh token for the dedicated service mailbox (see `Website/ENQUIRIES.md`).
2. Set the 3 Cloud Functions secrets in Secret Manager (each command prompts for the value — never commit secrets to Git):

```powershell
firebase functions:secrets:set GMAIL_OAUTH_CLIENT_ID     --project project-7a4fb531-414f-4ade-88e
firebase functions:secrets:set GMAIL_OAUTH_CLIENT_SECRET --project project-7a4fb531-414f-4ade-88e
firebase functions:secrets:set GMAIL_OAUTH_REFRESH_TOKEN --project project-7a4fb531-414f-4ade-88e
```

3. Redeploy mail-sending functions: `firebase deploy --only functions --project project-7a4fb531-414f-4ade-88e`.
   The scheduled functions (`sendBookingReminders`, `sendPendingDigest`, `bookingSubmissionRetry`, `retryHijriRecovery`) use Cloud Scheduler, which requires the Blaze plan.

Gmail sends up to about 2,000 messages a day on Workspace, which is ample here.
Replies go to `Events@muhammadiwelfare.org.au` (`DEFAULT_REPLY_TO` in `functions/mailer.js`). Short-lived OAuth access tokens (~1 hour) are cached strictly in-memory per Cloud Function instance and never written to Firestore.

## Verifying

Submit a test booking, then check `firebase functions:log` for `[email] Booking Gmail delivery unavailable` or `[email] Booking Gmail delivery outcome requires review`. Admin copies should arrive at `Events@` with `admin@` in CC.
