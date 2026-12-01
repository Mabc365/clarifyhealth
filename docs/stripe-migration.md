# Stripe billing migration — draft, not production-ready

## Catalog (USD, monthly)
- Clarify Health Plus: $10/month, tier1, 25 AI uses per calendar month.
- Clarify Health Plus Pro: $20/month, tier2, 50 AI uses per calendar month.
- Free access remains unchanged. No trial, annual price, or usage overage is introduced.
- Create separate Stripe Products and recurring Prices in a sandbox; store price IDs server-side. Do not create live subscriptions for customers.

## Architecture
Use Stripe-hosted Checkout (subscription mode), a server-side Customer Portal session, and signed webhook processing. Keep the authenticated Supabase user ID mapped to the Stripe customer ID, never match subscriptions by email. No health records, medical content, or AI prompts in Stripe metadata.
Store restricted Stripe credentials and webhook signing secrets in Supabase server secrets. Never commit credentials or put them in browser or iOS code.
Preserve legacy Whop records and route management to the original provider until migration is complete. Prevent starting Stripe Checkout while a Whop or Stripe subscription remains active or an open checkout session exists. Reconcile provider state before switching; do not transfer payment credentials or re-enroll users without consent.

## Required implementation before launch
- Add provider and Stripe identifiers to subscriptions via a reviewed additive migration, with unique customer/subscription mappings and service-role-only writes; preserve RLS. Add an atomic checkout reservation and webhook event processing with idempotency and ordering protection.
- Create authenticated checkout and portal functions. Server selects the price from the allowlist, validates the account, checks existing subscriptions and pending sessions, and uses a trusted site origin. Allow cancellation at period end and invoice history in portal.
- Webhook: verify raw body signature; reconcile current Stripe state for checkout.session.completed, checkout.session.async_payment_succeeded, customer.subscription.created/updated/deleted, invoice.paid, invoice.payment_failed. Handle charge.refunded, charge.dispute.created, radar.early_fraud_warning.created with appropriate review and reconciliation. Never grant paid access from a browser redirect. Return non-2xx on transient failures.
- Update CheckoutPage, CheckoutReturnPage, ManagePlanPage, DashboardPage, account deletion, and generated database types. Remove Whop UI dependencies and functions only after legacy accounts have been migrated; refresh lockfiles and run CI.
- Account deletion must prevent orphaned renewals and clearly explain cancellation.
- Stripe Customer Portal: cancellation at period end; no automatic refunds; no surprise prorations. Adult merchant representative reviews upgrade/downgrade behavior and legal terms.
- Keep iOS digital subscription purchase paths subject to Apple App Store requirements; share verified entitlements rather than assuming Stripe is universally allowed in the app.
- Configure Stripe Tax after reviewing registration obligations and applicable product category. Tax threshold monitoring is not registration or collection. Review payout/bank details and merchant eligibility with adult representative.
- Review privacy, receipts, statement descriptor, customer support, and healthcare-related Stripe eligibility. Do not transmit sensitive health data.
- Proposed refund language is in TermsPage; have an adult merchant representative/legal adviser review before publishing. Never block legally required refunds or disputes.

## Acceptance tests (sandbox only)
Unauthenticated/forged requests rejected; server price allowlist; same user repeated checkout; legacy active subscriber blocked; success redirect without payment does not grant access; delayed payment; invalid webhook signature; duplicate/out-of-order webhook; cancellation at period end; failed renewal; plan upgrade/downgrade; refund/dispute; account deletion; portal ownership isolation; quotas remain 25/50; rollback.
Do not merge/deploy until tests pass and required adult account oversight and financial settings have been verified.
