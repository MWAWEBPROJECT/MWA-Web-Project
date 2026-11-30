# Community identity and activity across MWA

Status: design requirement recorded 30 November 2026. This is not implemented or deployed.

## Purpose

Keep one community contact record for a person who books an event, offers or funds Niaz, donates, enters a competition, responds to a form, contacts MWA, volunteers, or is invited to judge. A community contact is **not** automatically an MWA member or an administrator. Membership, judging and admin access remain separate grants.

| Action | Shared identity treatment | Linked activity |
| --- | --- | --- |
| Public event booking | Save supplied name and email/mobile; attach verified contact after booking verification | Booking ID, status, date, event ID |
| Niaz EOI or sponsorship | Reuse existing sponsor by verified email or mobile when unambiguous | EOI, assignment, consent and event IDs |
| Donation | Save donor contact as provisional until verified or claimed; retain Stripe payment as separate finance record | Donation reference, fund, event, payment status, recurring schedule |
| Form or competition entry | Reuse verified submission contact; store guardian separately from the child participant | Form/competition ID, entry reference, stage |
| Judge invitation | Find contact by email; create a provisional contact if absent | Competition ID, invitation, declaration, appointment status |
| Contact enquiry | Link verified sender when possible | Enquiry thread ID and status, not message content in the activity index |
| Signed-in visit | Link the authenticated UID to its verified contact | Last signed-in time; meaningful actions, not every page view |

## Identity and matching rules

1. Give each person a stable `communityPersonId`. Keep normalized email and E.164 mobile indexes separate from the display name. A name alone is never proof of identity.
2. The person's email or mobile number is their site identifier. Before showing their history or allowing a record to be claimed, send a one-time code to that same email or mobile and verify it in the current session. A signed-in account already bound to a verified contact may use that proof. Unverified form entries and Stripe customer-supplied details are provisional, even if they match an existing address. They may aid an administrator's search but do not grant self-service access.
3. If email and mobile point to different people, stop automatic linking and send the case to authorised review. Preserve the original transaction or submission during any merge. Record every merge, split and change of verified contact in the audit log.
4. One person may have several emails or phone numbers. A reused email/mobile must remain unique to one active identity after review. Children and guardians have distinct person IDs and controlled relationships.
5. Backfill historical records in batches with a dry-run report. Do not silently merge existing Niaz sponsors, donors and form respondents by name. Preserve their source IDs and financial history.

## Access and privacy

- A person may view and correct their own contact information and permitted activity only after proving control of a linked email/mobile through a time-limited one-time code, or signing into an account already bound to that verified contact. Losing a reference number does not prevent recovery through a verified contact. Verification challenges need expiry, attempt limits and rate limits; returning records must be filtered to that person.
- Administrators see only the modules and fields their existing grants permit. The community directory is a search/selection service, not a new blanket admin permission. Finance, enquiries, child records and judge conflicts keep their own access checks.
- Judge appointment from the directory requires a competition-specific invitation and conflict declaration. Being in the directory never gives judging access. Niaz assignment likewise uses the directory without conferring membership.
- Store activity pointers and safe summaries in the shared timeline; keep private answers, enquiry messages, payment details and declarations in their source modules. Do not expose the timeline through MWA Khadim or public APIs.
- Explain this linkage in the relevant forms and retention notice. Record consent where an activity requires it. Do not identify anonymous browsing or infer a person's identity from a device or IP address.

## Proposed data shape

- `communityPeople/{personId}`: display name, contact metadata, verified auth UIDs, status, created/updated timestamps.
- `communityContactKeys/{hash}`: normalized email or mobile → one person ID, verification/provisional state, source and revision. Never use a raw email/mobile as a document ID.
- `communityPeople/{personId}/activity/{activityId}`: source module, record ID, event/competition ID if applicable, action, date and safe status. Source record remains authoritative.
- Source records gain a nullable `communityPersonId`; writes to the source and activity link are idempotent and transactionally consistent where possible.
- A reconciliation queue holds ambiguous matches and historical migration exceptions.

## Delivery sequence

1. Approve field visibility, retention and self-service scope; review existing rules and admin grants.
2. Build identity resolution, indexes, audit trail and tests; integrate one low-risk source end to end.
3. Connect bookings, Niaz, donations, forms, competitions, enquiries and volunteer/judge selection in stages. Reuse existing Niaz sponsor and donation records rather than replacing their domain data.
4. Build permission-scoped community lookup and the person's own activity view. Add guarded merge/split tools.
5. Backfill historical records with a dry-run, review ambiguous cases, then monitor duplicates and failed links.

No source module should claim that its records are globally linked until that integration and verification are complete.
