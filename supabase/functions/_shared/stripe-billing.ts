import Stripe from "npm:stripe@23.2.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
export const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("STRIPE_APP_ORIGIN") ?? "https://clarifyhealth.co",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
export const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {status,headers:{...cors,"Content-Type":"application/json"}});
export class BillingConfigError extends Error {
  constructor(public code:string){super(code);this.name="BillingConfigError";}
}
export function billing() {
  const key = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
  const mode = Deno.env.get("STRIPE_BILLING_MODE");
  const isLive = /^[sr]k_live_/.test(key);
  const isTest = /^[sr]k_test_/.test(key);
  // Live activation is a separate merchant-controlled, reviewed operation.
  if(mode !== "live" && mode !== "test") throw new BillingConfigError("BILLING_MODE_MISSING");
  if(!key) throw new BillingConfigError("SECRET_KEY_MISSING");
  if(mode==="live"?!isLive:!isTest) throw new BillingConfigError("SECRET_KEY_MODE_MISMATCH");
  if (mode === "test" && Deno.env.get("SUPABASE_URL")?.includes("tdpoayxdmwjwoooybpxn")) throw new BillingConfigError("TEST_DATABASE_REQUIRED");
  if (!Deno.env.get("STRIPE_WEBHOOK_SECRET")) throw new BillingConfigError("WEBHOOK_SECRET_MISSING");
  return new Stripe(key, {apiVersion:"2026-11-18.endive",httpClient:Stripe.createFetchHttpClient()});
}
export function db() {
  return createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
}
export async function authenticated(req:Request) {
  const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const {data,error}=await db().auth.getUser(token);
  return error ? null : data.user;
}
export const prices=()=>({tier1:Deno.env.get("STRIPE_PLUS_PRICE_ID") ?? (Deno.env.get("STRIPE_BILLING_MODE")==="live"?"price_1Uhh2qAUX98xpV6P2251Ysh3":undefined),tier2:Deno.env.get("STRIPE_PLUS_PRO_PRICE_ID") ?? (Deno.env.get("STRIPE_BILLING_MODE")==="live"?"price_1Uhh4pAUX98xpV6Pe0dXFtsL":undefined)});
export function publishableKey() {
 const key=Deno.env.get("STRIPE_PUBLISHABLE_KEY")??"";
 const prefix=Deno.env.get("STRIPE_BILLING_MODE")==="live"?"pk_live_":"pk_test_";
 if(!key.startsWith(prefix)) throw new BillingConfigError("PUBLISHABLE_KEY_MISSING_OR_MISMATCHED");
 return key;
}
export function site() {
  const origin=Deno.env.get("STRIPE_APP_ORIGIN") ?? "https://clarifyhealth.co";
  if (!origin) throw new Error("Missing app origin");
  const u=new URL(origin);
  if(u.origin!==origin || (u.protocol!=="https:" && !["localhost","127.0.0.1"].includes(u.hostname))) throw new Error("Invalid app origin");
  return origin;
}
export async function account(userId:string) {
  const {data,error}=await db().from("stripe_billing_accounts").select("*").eq("user_id",userId).maybeSingle();
  if(error) throw error;
  return data;
}
export async function legacyActive(userId:string) {
  const {data,error}=await db().from("subscriptions").select("whop_membership_id,status").eq("user_id",userId).maybeSingle();
  if(error) throw error;
  return Boolean(data?.whop_membership_id && data.status==="active");
}
export async function syncCustomer(stripe:Stripe,customerId:string,risk=false) {
  const observed=new Date().toISOString();
  const admin=db();
  const {data:a,error}=await admin.from("stripe_billing_accounts").select("user_id,risk_hold").eq("customer_id",customerId).maybeSingle();
  if(error) throw error;
  if(!a) return false;
  if(risk) {
    const {error:e}=await admin.rpc("stripe_sync_entitlement",{p_user:a.user_id,p_customer:customerId,p_subscription:null,p_tier:"free",p_status:"inactive",p_observed_at:observed,p_risk:true});
    if(e) throw e;
    return false;
  }
  const list=await stripe.subscriptions.list({customer:customerId,status:"all",limit:100,expand:["data.latest_invoice"]});
  if(list.has_more) throw new Error("Manual reconciliation required");
  const eligible=list.data.filter(s=>s.status==="active" && s.items.data.length===1 && s.items.data[0].quantity===1);
  if(eligible.length>1) throw new Error("Duplicate subscriptions require review");
  const s=eligible[0];
  const id=s?.items.data[0].price.id;
  const p=prices();
  const tier=id && id===p.tier1?"tier1":id && id===p.tier2?"tier2":"free";
  const invoice=s?.latest_invoice;
  const paid=!!s && typeof invoice==="object" && invoice!==null && invoice.status==="paid" && tier!=="free";
  const {error:e}=await admin.rpc("stripe_sync_entitlement",{p_user:a.user_id,p_customer:customerId,p_subscription:s?.id??null,p_tier:tier,p_status:paid?"active":"inactive",p_observed_at:observed,p_risk:false});
  if(e) throw e;
  return paid && !a.risk_hold;
}
