import Stripe from "npm:stripe@23.2.0";
import {billing,syncCustomer} from "../_shared/stripe-billing.ts";
const id=(x:unknown):string|null=>typeof x==="string"?x:x&&typeof x==="object"&&"id" in x&&typeof x.id==="string"?x.id:null;
Deno.serve(async(req)=>{
  if(req.method!=="POST") return new Response("Method not allowed",{status:405});
  let stripe:Stripe,event:Stripe.Event;
  try {
    stripe=billing();
    const secret=Deno.env.get("STRIPE_WEBHOOK_SECRET");
    if(!secret) return new Response("Not configured",{status:503});
    event=await stripe.webhooks.constructEventAsync(await req.text(),req.headers.get("stripe-signature")??"",secret,300,Stripe.createSubtleCryptoProvider());
    if(event.livemode !== (Deno.env.get("STRIPE_BILLING_MODE")==="live")) return new Response("Mode mismatch",{status:400});
  } catch { return new Response("Invalid signature or configuration",{status:400}); }
  try {
    const kind=event.type;
    const object=event.data.object as unknown as Record<string,unknown>;
    let customer:string|null=null;
    let risk=false;
    if(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","customer.subscription.created","customer.subscription.updated","customer.subscription.deleted","invoice.paid","invoice.payment_failed"].includes(kind)) {
      customer=id(object.customer);
    } else if(kind==="charge.refunded"){
      customer=id(object.customer);risk=true;
    } else if(kind==="charge.dispute.created"||kind==="radar.early_fraud_warning.created"){
      const charge=id(object.charge);
      if(charge) customer=id((await stripe.charges.retrieve(charge)).customer);
      risk=true;
    } else return new Response("Ignored",{status:200});
    if(customer) await syncCustomer(stripe,customer,risk);
    return new Response("OK",{status:200});
  } catch { return new Response("Reconciliation failed",{status:500}); }
});
