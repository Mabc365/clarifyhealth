# Account data lifecycle — review and rollout

This change is not a HIPAA certification. Use only synthetic accounts in testing. Do not deploy to the legacy Lovable project. Confirm the intended Supabase project and deployment configuration before deploying the Edge Function. Deploy the function and compatible frontend together; the function now requires a confirmation body.

## Data inventory and proposed retention

- Account profile, visit notes, transcripts, generated summaries, wellness plans, recordings: retained while user chooses to keep them; remove on confirmed deletion unless a documented legal obligation applies.
- AI usage and subscription status: remove account-owned rows after billing review, subject to legal retention obligations. Retain necessary billing records separately with restricted access.
- Payment processor records, backups, vendor logs, email delivery records, support requests and privacy requests: determine and document actual provider retention, legal requirements, and deletion procedures. Do not promise immediate erasure from backups or vendors.
- Audio files are not included in the JSON export. Offer an authenticated privacy request process for audio and other records. Establish response deadlines under applicable law.
- Do not impose automatic deletion schedules before legal and operational review.

## Deployment gates

1. Confirm live schema, grants, row-level security, auth foreign keys, storage folder layout and deployed function version. The legacy Supabase config points to a different project.
2. Test account export including more than 100 records, query errors, account ownership and downloads containing no credentials or signed URLs.
3. Test missing/invalid JWT, missing confirmation, user A versus user B, empty storage, more than 100 recordings and nested legacy folders.
4. Simulate list/remove/database/auth failures; ensure no false success. Partial deletion can occur and is retryable while auth remains intact.
5. Test active, canceled and legacy billing accounts. All accounts with a Stripe customer mapping or Whop membership continue to require support review; cancellation is not automated. Resolve billing and retained records before allowing deletion.
6. Test concurrent upload, new checkout, and other-session writes during deletion. A durable deletion-state lock and policy integration are not included; resolve this race before claiming comprehensive deletion guarantees.
7. Verify session invalidation and expiry of already-issued JWTs; server-side hard deletion alone does not guarantee immediate JWT invalidation. Check storage access and RLS after deletion.
8. Test mobile compatibility with confirmation body and coordinate rollout. No mobile code changed here.
9. Reconcile legacy orphans, support/email/newsletter records, backups and provider data separately.

No production records were deleted or tested by this PR. No database migration or deployment is included.
