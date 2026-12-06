# Supabase access hardening — review checklist

This folder is review-only, not an automatically executed migration. Apply through the approved migration workflow after staging verification and explicit production approval.

- Keep owner-scoped policies for profiles, visit notes, wellness plans, subscriptions and usage. Keep public editorial content public. Keep recordings private.
- Restrict the usage accounting RPC to trusted backend callers; both reviewed server call sites authenticate the caller first. Confirm all deployed legacy and mobile clients use compatible server routes before rollout.
- Keep stripe billing accounts inaccessible to browser roles; no client policies are intended.
- Review the pg_net extension's dependencies before relocating it. Enable leaked-password protection if supported by the current plan.
- Inventory grants and verify no client bundle contains a privileged key. Do not publish secrets or use real medical data in tests.

## Staging acceptance tests
Use two newly created synthetic accounts A and B, a signed-out client and a service-role test client in an isolated project. Verify each owner can read/update/delete only their own permitted records; attempt cross-account CRUD and owner reassignment and assert no change. Test private recording upload/download/list/delete and signed URLs with synthetic files. Test public articles and glossary, premium gating, Stripe entitlement updates, and both AI server routes. Verify direct RPC access is denied for anonymous and signed-in clients, service calls succeed, invalid inputs fail, and concurrent usage never exceeds limits. Re-run security advisors. Do not use production records.

## Read-only post-change checks
```sql
SELECT has_function_privilege('anon','public.consume_ai_use(uuid,text)','EXECUTE') AS anon_exec,
       has_function_privilege('authenticated','public.consume_ai_use(uuid,text)','EXECUTE') AS authenticated_exec,
       has_function_privilege('service_role','public.consume_ai_use(uuid,text)','EXECUTE') AS service_exec;
SELECT id, public FROM storage.buckets WHERE id = 'recordings';
```
Expected: false, false, true; recordings remains private. Metadata checks do not replace behavioral tests.

## Scope
This proposal is not HIPAA certification. Vendor agreements, retention, incident response, privacy rights, and legal applicability require separate review. No production data changes are authorized by merging this PR.
