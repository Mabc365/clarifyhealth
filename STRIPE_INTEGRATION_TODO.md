# Stripe integration — Checkout Studio embedded form (0002)

## Values to Replace

No new `sample_only` placeholders were inserted. Clarify Health already sells two real **recurring** plans, **Plus ($10/month)** and **Plus Pro ($20/month)**. Retain `mode: "subscription"` and the existing dynamically resolved, validated Price IDs; do **not** replace them with `price_...`.

**Files containing the existing values (not placeholders):**
- [Checkout Session creation and price selection](supabase/functions/stripe-billing/index.ts)
- [Stripe credentials, Price ID lookup and API version](supabase/functions/_shared/stripe-billing.ts)
- [Checkout confirmation return destination](src/pages/CheckoutPage.tsx)

| Field | Current value | What to set / verify |
|---|---|---|
| `mode` | `subscription` | Keep; both products renew monthly |
| `line_items[].price` | `prices()[body.tier]` (validated monthly Price ID) | Supply the correct real Price IDs through `STRIPE_PLUS_PRICE_ID` and `STRIPE_PLUS_PRO_PRICE_ID` in test mode, and verify live Price IDs separately |
| `return_url` | Confirmation-time `returnUrl: window.location.origin + "/checkout/return"` | Keep the existing confirmation-time return URL; **do not add** a Session `return_url` |
| `STRIPE_SECRET_KEY` | Supabase server secret | Configure a valid server-side key for the selected mode |
| `STRIPE_PUBLISHABLE_KEY` | Supabase server setting returned to the authenticated checkout UI | Configure the matching publishable key |
| `STRIPE_WEBHOOK_SECRET` | Supabase server secret | Configure signing secret for this deployment's webhook endpoint |
| `STRIPE_BILLING_MODE` | Supabase server setting | `test` in sandbox; `live` only for authorized deployment |
| `STRIPE_APP_ORIGIN` | Supabase server setting | Exact checkout website origin; production `https://clarifyhealth.co` |

No `.env` key file was created or committed. Existing secrets are intentionally managed through Supabase, and no server secret should be prefixed `VITE_`. If a Vite build ever needs a browser-readable environment variable it must use `VITE_`; this implementation instead receives the publishable key from the authenticated Edge Function.

## Configured Parameters

**File containing Checkout Session parameters:**
- [Supabase Stripe billing endpoint](supabase/functions/stripe-billing/index.ts)

| Parameter | Value |
|---|---|
| `ui_mode` | `"form"` |
| `mode` | `"subscription"` — preserved |
| `line_items` | `[{price, quantity: 1}]` — preserved |
| `customer` | `a.customer_id` — preserved |
| `billing_address_collection` | `"required"` |
| `customer_update` | `{address:"auto"}` — preserved |
| `phone_number_collection` | `{enabled:false}` |
| `automatic_tax` | `{enabled:true}` |
| `payment_method_collection` | `"always"`, since this is subscription mode |
| `submit_type` | `"auto"` |
| `integration_identifier` | `"custom_embedded_web_0002"` |

**Removed from the prior Checkout Session call:**
- `name_collection: {individual:{enabled:true,optional:true}}` — removed because the new Checkout Studio configuration leaves name collection unset.

**Unchanged:** `customer`, `mode`, `line_items`, `customer_update`, idempotency key, catalog checks, customer association, and subscription safeguards. There were no Session `success_url` or `cancel_url` values to remove; the return destination is supplied by `actions.confirm`. There is no `discounts` / `allow_promotion_codes` conflict in the inspected Session call.

## Client-side Configuration

**Files:**
- [Directly hosted Stripe.js script](index.html) — already loads `https://js.stripe.com/dahlia/stripe.js`
- [Embedded Checkout Form](src/pages/CheckoutPage.tsx) — updated Studio appearance
- [Checkout return and reconciliation](src/pages/CheckoutReturnPage.tsx) — preserved

The Checkout Form SDK remains inside the current React page. It uses the authenticated Supabase Edge Function's `client_secret` and `publishableKey` JSON response, initializes `initCheckoutFormSdk`, creates and mounts the expanded Stripe-hosted form in `#checkout-form`, and confirms with the previously working `returnUrl`.

Appearance overrides the Studio defaults at the user's request to match Clarify Health:

| Appearance property | Value |
|---|---|
| `theme` | `stripe` |
| `labels` | `auto` |
| `inputs` | `condensed` |
| `borderRadius` | `8px` |
| `colorBackground` | `#F6F5F3` |
| `colorDanger` | `#B42318` |
| `colorPrimary` | `#0F383E` |
| `colorSuccess` | `#237A57` |
| `colorText` | `#0E1515` |
| `fontFamily` | `Arial, Helvetica, sans-serif` |
| `fontSizeBase` | `16px` |
| `spacingUnit` | `4px` |

The **Stripe-hosted iframe** is controlled by these Stripe appearance settings; changing unrelated website CSS will not automatically style its contents. Use a system sans-serif stack to avoid the observed serif fallback. Exact custom font loading remains unverified; validate the rendered appearance in staging.

## Setup / Next Steps

1. **Use an authorized adult Stripe merchant representative** to review account ownership, required disclosures, tax registrations and live activation. Do not initiate real payments before this review.
2. Configure `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_BILLING_MODE`, `STRIPE_PLUS_PRICE_ID`, `STRIPE_PLUS_PRO_PRICE_ID`, `STRIPE_APP_ORIGIN` as Supabase environment secrets/settings. Keep test/live keys, prices, and webhook endpoints matched; never commit secrets.
3. Confirm both Prices are **active USD monthly recurring** prices for exactly $10 and $20. The existing server validates all these properties.
4. Deploy the changed **`stripe-billing` Supabase Edge Function** and frontend build to an isolated staging environment; this GitHub branch alone does not deploy either. Verify existing `stripe-webhook` and billing data schema are deployed there too.
5. Stripe's existing server SDK is `npm:stripe@23.2.0` with API version `2026-11-18.endive`, newer than the specified `2026-03-25.dahlia`. The direct Dahlia Stripe.js URL is already used. Check account/API support for `ui_mode:"form"` in a test account before release. No preview header or legacy beta flags were added.
6. Test with official Stripe **test mode** cards only, e.g. `4242 4242 4242 4242` (future expiry, valid CVC), plus Stripe's test declined-payment and authentication cases. Do not use live cards or patient data for testing.
7. Validate both plans, tax/address handling, Safari and eligible Apple Pay availability, retries, duplicate clicks, subscription renewals, cancellation, invoices, webhooks, account deletion, and existing Whop subscriber transitions. Stripe Tax being enabled does **not** establish a tax registration by itself.
8. Confirm webhook signature verification and successful subscription/invoice reconciliation before granting paid-feature access. Review refunds, support, invoices/order tracking, and entitlement gating. No checkout page response alone should grant access.

**Project structure:** No new server routes, tables, dependencies, auth middleware, or infrastructure were introduced. Changed files are the existing Checkout Session function and Checkout Page, plus this TODO file. The existing workflow remains: authenticated user picks Plus/Plus Pro → Edge Function checks the catalog and creates/reuses a Checkout Session → site mounts Stripe's embedded form → user confirms → Stripe handles the payment and sends signed webhook events → server reconciles the paid subscription and unlocks eligible tools.

**Resources:** https://support.stripe.com · https://docs.stripe.com/mcp · https://docs.stripe.com/testing

This document is the **single source of truth for remaining setup**. The pull request is code-only; no Stripe Dashboard configuration, Supabase secrets, deployments, or payment transactions were performed.
