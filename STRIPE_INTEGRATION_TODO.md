# Stripe integration — Checkout Studio

## Values to replace
No placeholder price IDs or subscription modes were introduced. Existing server-controlled tier prices are retained ($10 and $20 per month). Sandbox prices must be distinct from the live catalog.

## Configured parameters
- [Checkout Session endpoint](supabase/functions/stripe-billing/index.ts)
- [Checkout form](src/pages/CheckoutPage.tsx)
- [Stripe.js script](index.html)

| Parameter | Value |
|---|---|
| ui_mode | form |
| mode | subscription (existing) |
| line_items | existing server-verified tier price, quantity 1 |
| billing_address_collection | required |
| phone_number_collection.enabled | false |
| automatic_tax.enabled | true |
| payment_method_collection | always |
| submit_type | auto |
| name_collection.individual | enabled, optional |
| saved_payment_method_options.payment_method_save | enabled |
| integration_identifier | custom_embedded_web_0001 |
| customer | existing authenticated customer mapping (required for security and subscription reconciliation) |

Appearance: Inter, white background, deep teal primary, coral danger, green success, near-black text, 4px radius and spacing unit, 16px base font; expanded embedded form.

## Setup and verification
This is a review branch, not a live payment activation. Existing API version 2026-11-18.endive is later than Dahlia; confirm actual SDK/runtime support and account access to Checkout Form before deployment. Stripe.js is loaded directly from the Dahlia CDN. The client secret and public key are returned by the existing authenticated endpoint. No private key should be included in the repository or browser. Preserve server-side mode, key, webhook-signature and customer-ownership safeguards. Test in an isolated Supabase and Stripe sandbox with synthetic accounts; confirm the two sandbox price IDs, return flow, cancellation, renewals, invoice history, webhook replay, and duplicate session prevention. Existing open sessions from the prior UI cannot be reused by the new form. No real transactions have been initiated. 

Stripe Tax settings are active, but the connected live catalog had zero registrations at review. Stripe Tax collects no tax in a state or country until you add a registration there. The authorized merchant representative must review tax obligations, registrations, and product tax classification; no tax or live financial settings were changed. Validate that billing addresses are saved as needed by the form and automatic tax before release. 

An authorized adult merchant representative must approve and configure credentials, webhook endpoint and billing portal, review privacy and payment terms, and approve live activation after testing. No credentials were inspected or exported. Do not merge as a substitute for sandbox verification.
 
Resources: https://support.stripe.com and https://docs.stripe.com/mcp
