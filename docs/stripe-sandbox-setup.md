# Sandbox implementation — review required
This branch only accepts Stripe sandbox credentials; it is deliberately not production deployable. Use an isolated Supabase development database. Do not apply the draft SQL to production or point sandbox Stripe at live user data.
The draft schema is docs/stripe-sandbox-schema.sql. Supabase CLI was unavailable in the agent environment, so generate a tracked migration before deployment. Catalog: two separate products at USD $10 and $20 recurring monthly. No live Stripe objects created. Server secrets: STRIPE_SECRET_KEY (sandbox restricted key), STRIPE_WEBHOOK_SECRET, STRIPE_PLUS_PRICE_ID, STRIPE_PLUS_PRO_PRICE_ID, STRIPE_APP_ORIGIN. Do not commit keys. Adult merchant representative must verify live account and payout details, tax registrations, refund terms, and authorize any live cutover.
Customer Portal requires sandbox dashboard configuration. Cancellation at period end; enable invoices and payment method updates; leave plan changes off until proration and entitlement tests pass. Risk events currently put the account on manual review; release workflow is not implemented. Legacy Whop endpoints and dependencies remain while migration is pending; legacy webhooks must be guarded against late writes before cutover. Checkout session recovery, concurrent webhooks, account deletion after cancellation, and event-level audit/idempotency require additional review and tests. No real subscriptions, refunds, or transfers should be made.

## Catalog verified 2026-11-30
The following are existing **live-mode** prices, verified against the connected Stripe catalog; do not use them in sandbox tests.

| Tier | Product | Live price ID | Recurring price |
|---|---|---|---|
| tier1 | Clarify Health Plus | price_1Uhh2qAUX98xpV6P2251Ysh3 | USD 10/month |
| tier2 | Clarify Health Plus Pro | price_1Uhh4pAUX98xpV6Pe0dXFtsL | USD 20/month |

Both are active with exclusive tax behavior. Do not enable tax collection until the applicable registrations and tax treatment are verified.

## Deployment blocker discovered
The website client in src/lib/supabase.ts points to the connected Clarify Health Supabase project (tdpoayxdmwjwoooybpxn), while supabase/config.toml specifies dojcuaoydegwqrzldtmp. Do not deploy from this configuration. The connected project currently has the legacy Whop functions and no Stripe functions. Use a separate test project with synthetic users; verify all frontend clients, environment configuration and database schema before deploying. The live catalog is not a sandbox. The Stripe connector currently exposes only the live account.
