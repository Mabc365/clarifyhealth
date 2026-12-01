import {BillingConfigError,account,authenticated,billing,cors,db,json,legacyActive,prices,publishableKey,site,syncCustomer} from "../_shared/stripe-billing.ts";
Deno.serve(async(req)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(req.method!=="POST") return json({error:"METHOD"},405);
  try {
    const user=await authenticated(req);
    if(!user) return json({error:"UNAUTHORIZED"},401);
    const body=await req.json();
    const admin=db();
    let a=await account(user.id);
    // Preserve a prior paid membership without exposing another checkout provider.
    if(!a?.customer_id && await legacyActive(user.id)){
      if(body.action==="get" || body.action==="cancel"){
        const {data:legacy,error:legacyError}=await admin.from("subscriptions").select("whop_membership_id,tier,status").eq("user_id",user.id).single();
        if(legacyError || !legacy?.whop_membership_id)return json({error:"BILLING_REVIEW"},409);
        const key=Deno.env.get("WHOP_API_KEY");
        if(!key)return json({error:"CONTACT_SUPPORT"},409);
        const endpoint="https://api.whop.com/api/v1/memberships/"+encodeURIComponent(legacy.whop_membership_id);
        const headers={Authorization:"Bearer "+key,"Content-Type":"application/json"};
        const result=await fetch(body.action==="cancel"?endpoint+"/cancel":endpoint,body.action==="cancel"?{method:"POST",headers,body:JSON.stringify({cancellation_mode:"at_period_end"})}:{headers});
        if(!result.ok)return json({error:"CONTACT_SUPPORT"},409);
        const member=await result.json();
        return json({subscription:{status:legacy.status,plan:legacy.tier,cancel_at_period_end:body.action==="cancel"||!!member.cancel_at_period_end,renewal_period_end:member.renewal_period_end??member.current_period_end??null,legacy:true},invoices:[]});
      }
      if(body.action==="checkout")return json({error:"LEGACY_ACTIVE"},409);
      if(body.action==="verify")return json({synced:false});
      return json({error:"CONTACT_SUPPORT"},409);
    }
    if(body.action==="get" && !a?.customer_id) return json({subscription:null,invoices:[]});
    if(body.action==="verify" && !a?.customer_id) return json({synced:false});
    const stripe=billing();
    if(["get","cancel","resume"].includes(body.action)){
      if(!a?.customer_id) return body.action==="get"?json({subscription:null,invoices:[]}):json({error:"NO_MEMBERSHIP"},404);
      const subs=await stripe.subscriptions.list({customer:a.customer_id,status:"all",limit:100});
      if(subs.has_more) return json({error:"BILLING_REVIEW"},409);
      const current=subs.data.filter(s=>!["canceled","incomplete_expired"].includes(s.status));
      if(current.length>1) return json({error:"BILLING_REVIEW"},409);
      let sub=current[0];
      if(body.action!=="get"){
        if(!sub || !["active","past_due","trialing"].includes(sub.status)) return json({error:"NO_MEMBERSHIP"},404);
        sub=await stripe.subscriptions.update(sub.id,{cancel_at_period_end:body.action==="cancel",proration_behavior:"none"});
      }
      const p=prices();
      const item=sub?.items.data[0];
      const plan=item?.price.id===p.tier2?"tier2":item?.price.id===p.tier1?"tier1":null;
      const invoices=await stripe.invoices.list({customer:a.customer_id,limit:20});
      return json({subscription:sub?{status:sub.status,plan,cancel_at_period_end:sub.cancel_at_period_end,renewal_period_end:item?.current_period_end??null}:null,invoices:invoices.data.map(i=>({id:i.id,created_at:i.created,amount:i.amount_paid/100,currency:i.currency,status:i.status,url:i.hosted_invoice_url}))});
    }
    if(body.action==="verify"){
      if(!a?.customer_id) return json({synced:false});
      return json({synced:await syncCustomer(stripe,a.customer_id)});
    }
    if(body.action==="portal"){
      if(!a?.customer_id) return json({error:"NO_MEMBERSHIP"},404);
      const portal=await stripe.billingPortal.sessions.create({customer:a.customer_id,return_url:site()+"/manage-plan"});
      return json({url:portal.url});
    }
    if(body.action!=="checkout" || !["tier1","tier2"].includes(body.tier)) return json({error:"BAD_ACTION"},400);
    if(await legacyActive(user.id)) return json({error:"LEGACY_ACTIVE"},409);
    const pk=publishableKey();
    const price=prices()[body.tier as "tier1"|"tier2"];
    if(!price) return json({error:"NOT_CONFIGURED"},503);
    const actual=await stripe.prices.retrieve(price);
    if(!actual.active || actual.currency!=="usd" || actual.recurring?.interval!=="month" || actual.recurring.interval_count!==1 || actual.unit_amount!==(body.tier==="tier1"?1000:2000)) throw new BillingConfigError("CATALOG_MISMATCH");
    if(!a){
      const {error}=await admin.from("stripe_billing_accounts").upsert({user_id:user.id},{onConflict:"user_id",ignoreDuplicates:true});
      if(error) throw error;
      a=await account(user.id);
    }
    if(!a || a.risk_hold) return json({error:"BILLING_REVIEW"},409);
    if(!a.customer_id){
      const c=await stripe.customers.create({email:user.email},{idempotencyKey:"clarify-sandbox-customer-"+user.id});
      const {error}=await admin.from("stripe_billing_accounts").update({customer_id:c.id}).eq("user_id",user.id).is("customer_id",null);
      if(error) throw error;
      a=await account(user.id);
    }
    if(!a?.customer_id) throw new Error("Customer mapping missing");
    const subs=await stripe.subscriptions.list({customer:a.customer_id,status:"all",limit:100});
    if(subs.has_more || subs.data.some(s=>!["canceled","incomplete_expired"].includes(s.status))) return json({error:"EXISTING_SUBSCRIPTION"},409);
    if(a.checkout_session_id){
      const old=await stripe.checkout.sessions.retrieve(a.checkout_session_id);
      if(old.status==="open"){
        if(a.checkout_tier===body.tier && old.client_secret && String(old.ui_mode)==="form") return json({client_secret:old.client_secret,publishableKey:pk});
        return json({error:"CHECKOUT_ALREADY_OPEN"},409);
      }
      if(old.status==="complete" && old.subscription){
        const oldSub=await stripe.subscriptions.retrieve(typeof old.subscription==="string"?old.subscription:old.subscription.id);
        if(!["canceled","incomplete_expired"].includes(oldSub.status)) return json({error:"EXISTING_SUBSCRIPTION"},409);
      }
      const {error}=await admin.from("stripe_billing_accounts").update({checkout_key:crypto.randomUUID(),checkout_tier:null,checkout_session_id:null}).eq("user_id",user.id).eq("checkout_key",a.checkout_key);
      if(error) throw error;
      a=await account(user.id);
    }
    if(!a) throw new Error("Account missing");
    const {error:reserve}=await admin.from("stripe_billing_accounts").update({checkout_tier:body.tier}).eq("user_id",user.id).eq("checkout_key",a.checkout_key).is("checkout_tier",null);
    if(reserve) throw reserve;
    a=await account(user.id);
    if(!a || a.checkout_tier!==body.tier || !a.customer_id) return json({error:"CHECKOUT_ALREADY_OPEN"},409);
    // Stable idempotency key prevents concurrent duplicate sessions. Do not add clinical metadata.
    const session=await stripe.checkout.sessions.create({
      customer:a.customer_id,mode:"subscription",line_items:[{price,quantity:1}],
      ui_mode:"form",
      billing_address_collection:"required",
      customer_update:{address:"auto"},
      phone_number_collection:{enabled:false},
      automatic_tax:{enabled:true},
      payment_method_collection:"always",
      submit_type:"auto",
      name_collection:{individual:{enabled:true,optional:true}},
      saved_payment_method_options:{payment_method_save:"enabled"},
      integration_identifier:"custom_embedded_web_0001",
    },{idempotencyKey:"clarify-sandbox-checkout-"+a.checkout_key});
    const {error:save}=await admin.from("stripe_billing_accounts").update({checkout_session_id:session.id}).eq("user_id",user.id).eq("checkout_key",a.checkout_key);
    if(save) throw save;
    return json({client_secret:session.client_secret,publishableKey:pk});
  } catch (error) {
    const raw=error as {type?:unknown;code?:unknown;statusCode?:unknown};
    const allow=(v:unknown)=>typeof v==="string"&&/^[a-zA-Z0-9_]{1,80}$/.test(v)?v:"unknown";
    const diagnostic=error instanceof BillingConfigError?error.code:
      raw?.type==="StripeAuthenticationError"?"STRIPE_AUTHENTICATION_FAILED":
      raw?.type==="StripePermissionError"?"STRIPE_PERMISSION_DENIED":
      raw?.type==="StripeInvalidRequestError"?"STRIPE_REQUEST_REJECTED":"BILLING_UNAVAILABLE";
    // Do not log keys, customer data, request bodies, or raw Stripe errors.
    console.error("stripe-billing diagnostic",JSON.stringify({diagnostic,type:allow(raw?.type),code:allow(raw?.code),status:typeof raw?.statusCode==="number"?raw.statusCode:undefined}));
    return json({error:diagnostic},503);
  }
});
