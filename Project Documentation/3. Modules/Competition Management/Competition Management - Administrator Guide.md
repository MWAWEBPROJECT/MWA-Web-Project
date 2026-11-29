# Competition Management — administrator guide

Status: draft foundation only, 29 November 2026. This module is under development and has **not** been deployed. It does not accept public entries, payments or votes, and cannot publish results or send notifications.

## Draft configuration workflow

An administrator with the Competition Management module grant opens Admin Console → Competition Management. The current workspace lists drafts, creates a draft, edits common settings, duplicates an existing configuration, and saves a reusable template. Saving a draft does not make it public. A revision conflict means another administrator saved first; reopen the latest draft before applying changes.

To load the initial logo configuration, use **Import draft configuration** and select `Website/functions/fixtures/logo-design-2026-2027.draft.json`. Review the configuration, then choose **Create draft**. Import loads the file locally; it does not write to Firebase until Create draft is selected. The imported file has no public URL or launch effect. Configuration data must still be reviewed for accuracy and approved by MWA before any later publish action is enabled.

The current editor exposes general information, schedule, eligibility, categories, registration/submission field definitions, AI/fee settings, judging criteria, voting configuration, workflow stages, prizes and winner deliverables. Some advanced requirements, such as category-specific judging and fee overrides, question banks, file format enforcement, guardian proof and winner agreements, are not yet editable or operational. Do not use the workspace for an actual competition until the remaining lifecycle is built and tested.

## Logo draft review items

- Confirm the actual launch and registration/submission opening dates; only the proposed announcement, submission closing and winner target dates are in the draft file.
- Confirm whether the proposed 28 February 2027 winner announcement should be tied to Laylatul Qadr A’maal; the draft does not assume these dates coincide.
- Approve exact public terms, privacy/retention wording, guardian consent, AI disclosure, conflict rules, judges, EC endorsement and copyright assignment with the appropriate MWA decision makers.
- Approve private file storage, preview and moderation policy before any submission window opens.
- Confirm the prize funding and Treasurer workflow before activation.

## Access and current limits

The new `competitions` permission is not in the legacy admin grant list. A Super Admin will have module access when deployed; other administrators need an explicit grant through Admin Team. Competition-specific judge and coordinator grants do not exist yet. The public site and MWA Khadim have no competition data source at this stage.
