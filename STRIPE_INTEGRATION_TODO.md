# Stripe integration — Checkout Studio

## Values to Replace

No placeholder Stripe Price IDs or payment modes were introduced in this change. The existing subscription plans are **Plus ($10/month)** and **Plus Pro ($20/month)**. The server validates each configured Price ID against its intended amount, US-dollar currency, monthly interval, and active status.

**Files containing checkout configuration (no sample placeholders introduced):**
- [Billing endpoint](supabase/functions/stripe-billing/index.ts)
- [Stripe configuration and Price ID lookups](supabase/functions/_shared/stripe-billing.ts)

| Field | Current Value | What to Set |
|---|---|---|
| mode | `subscription` | Retain: both products are recurring subscriptions |
| line_items[].price | Real Stripe Price ID from `prices()`, selected by tier | Verify both live IDs and configure distinct sandbox Price IDs in the respective Supabase environment |
| STRIPE_BILLING_MODE | Environment variable | Authorized merchant sets `test` or `live` matching the deployment and keys |
| STRIPE_SECRET_KEY | Server-only environment variable | Set in Supabase secrets, **never** use `VITE_` or commit it |
| STRIPE_PUBLISHABLE_KEY | Server-side environment variable returned to authorized checkout client | Ensure key mode matches server secret key |
| STRIPE_WEBHOOK_SECRET | Server-only environment variable | Use the signing secret for the correct webhook endpoint and mode |
| STRIPE_APP_ORIGIN | Environment variable | Set to the deployment's exact origin; production is `https://clarifyhealth.co` |

## Configured Parameters

The Checkout Session call matches the latest Studio field intents. Removed the previously configured `saved_payment_method_options: {payment_method_save:"enabled"}` because it is now unset. Customer mapping, the validated tier Price ID, idempotency, and current security checks are preserved.

**Files containing these parameters:**
- [Checkout Session endpoint](supabase/functions/stripe-billing/index.ts)

| Parameter | Value |
|---|---|
| ui_mode | `form` |
| mode | `subscription` (existing real product configuration) |
| line_items | Validated tier Price ID, quantity `1` |
| billing_address_collection | `required` |
| phone_number_collection | `{enabled:false}` |
| automatic_tax | `{enabled:true}` |
| payment_method_collection | `always` |
| submit_type | `auto` |
| name_collection | `{individual:{enabled:true,optional:true}}` |
| integration_identifier | `custom_embedded_web_0001` |
| customer | Existing authenticated customer mapping (retained) |
| customer_update | `{address:"auto"}` (retained for billing address updates) |

Removed `saved_payment_method_options` (previous value above); no other parameter conflicts identified.

## Client-side Setup

**Files:**
- [Stripe.js direct script include](index.html)
- [Expanded embedded checkout form](src/pages/CheckoutPage.tsx)
- [Checkout return/verification page](src/pages/CheckoutReturnPage.tsx)

The client already loads Stripe.js directly from `https://js.stripe.com/dahlia/stripe.js`, initializes `initCheckoutFormSdk` with the authenticated endpoint's client secret and publishable key, creates an expanded form, mounts it in `#checkout-form`, and wires the confirm event. The existing API endpoint returns JSON with `client_secret` and `publishableKey`, not a redirect. The checkout is connected to Supabase Edge Functions instead of an invented Express endpoint.

Checkout Studio appearance: `theme: stripe`, `labels: floating`, `inputs: condensed`; Noto Sans font, 16px base, 4px radius/spacing, `#ffffff` background, `#0570de` primary, `#df1b41` danger, `#00c853` success and `#30313d` text.

**Change in this branch:** Stripe.js initialization can retry if loading previously failed, avoiding a cached rejected Promise. All existing auth, subscription, payment-form confirmation and return logic is preserved.

## Project Structure / How It Works

No new endpoints, auth middleware, payment providers, database tables, or source files were introduced. Existing flow: logged-in user selects a verified recurring plan → Supabase `stripe-billing` Edge Function validates the user, catalog and customer, and creates or reuses a Checkout Session → client renders Stripe-hosted embedded form → Stripe confirms and invokes the configured webhook → existing server-side entitlement reconciliation grants access only for eligible paid subscriptions.

The server uses Stripe's API version `2026-11-18.endive` and Stripe server SDK `npm:stripe@23.2.0`. **Confirm that this installed Deno SDK and the target Stripe account support `ui_mode: "form"` with this API version** before deploying; do not downgrade or swap SDK versions independently.

## Testing and Remaining Steps

1. Have the authorized adult Stripe merchant representative check the Stripe account, Tax registrations and product classification. Automatic tax requires the appropriate registration and configuration; enabling the flag alone does not complete tax setup.
2. Configure and verify Supabase project secrets for the appropriate test/live environment: `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_BILLING_MODE`, `STRIPE_PLUS_PRICE_ID`, `STRIPE_PLUS_PRO_PRICE_ID`, `STRIPE_APP_ORIGIN`. Keep private keys server-side. Vite browser-facing environment variables must use `VITE_`, but this implementation returns only the publishable key from the authenticated server endpoint.
3. Verify required database tables, webhook signature validation, and Edge Function deployments in an isolated **test** Supabase project with Stripe test-mode credentials. Do not connect Stripe test payments to the live medical-user database.
4. In Stripe test mode, use Stripe's published test cards (for example `4242 4242 4242 4242` with a future expiry and any valid CVC) and Stripe's documented declined-card and authentication scenarios. Never use real card data for testing.
5. Test Plus and Plus Pro, payment failures, SCA authentication, automatic tax billing addresses, double-submit and idempotency, canceled and retried sessions, webhooks, renewals, cancellations, invoice history, old Whop subscribers and entitlement gating.
6. Verify any incompatible previously open Checkout Sessions are handled without creating duplicate subscriptions. Ensure the Checkout Form SDK works in Safari and that Apple Pay eligibility, domain registration, and browser requirements are met.
7. Review fulfillment, refund and customer-support processes, invoice/order tracking, subscriber privacy, and account-deletion workflows before merchant-approved live activation. Do not rely solely on the browser success state to grant paid access.

No live transactions were initiated, and no payment credentials were read or modified. The latest configuration is committed to main; verify the frontend deployment and test the updated Edge Function in sandbox. The instructions here are the single source of truth for remaining setup.

Resources: https://support.stripe.com and https://docs.stripe.com/mcp
