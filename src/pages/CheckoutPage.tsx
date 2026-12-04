import { useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import PageMeta from "@/components/PageMeta";
import { useAuth } from "@/hooks/useAuth";

const PLANS = {
  tier1: { name: "Plus", price: "$10/mo", uses: "25 AI uses per month" },
  tier2: { name: "Plus Pro", price: "$20/mo", uses: "50 AI uses per month" },
} as const;

type Tier = keyof typeof PLANS;

const appearance = {
  theme: "stripe", labels: "auto", inputs: "condensed",
  variables: { borderRadius:"8px",colorBackground:"#F6F5F3",colorDanger:"#B42318",
    colorPrimary:"#0F383E",colorSuccess:"#237A57",colorText:"#0E1515",
    fontFamily:"Arial, Helvetica, sans-serif",fontSizeBase:"16px",spacingUnit:"4px" }
} as const;

type FormResult = {type:"success";session?:{status?:string}} | {type:"error";error?:{message?:string}};
type CheckoutForm = {mount:(node:HTMLElement)=>void;destroy:()=>void;on:(event:"confirm",handler:(event:unknown)=>void)=>void};
type FormSdk = {createForm:(options:{layout:"expanded"})=>CheckoutForm;loadActions:()=>Promise<
  {type:"success";actions:{confirm:(options:{formConfirmEvent:unknown;returnUrl:string;redirect:"if_required"})=>Promise<FormResult>}} |
  {type:"error";error?:{message?:string}}>};
type StripeFactory = (key:string)=>{initCheckoutFormSdk:(options:{clientSecret:string;appearance:typeof appearance})=>FormSdk};
let stripeLoader:Promise<StripeFactory>|undefined;
function loadStripeJs():Promise<StripeFactory>{
  const getStripe=()=>(window as Window & {Stripe?:StripeFactory}).Stripe;
  const existing=getStripe();
  if(existing)return Promise.resolve(existing);
  if(!stripeLoader) stripeLoader=new Promise((resolve,reject)=>{
    const script=document.querySelector<HTMLScriptElement>('script[src="https://js.stripe.com/dahlia/stripe.js"]');
    if(!script){reject(new Error("Stripe.js script is missing"));return;}
    script.addEventListener("load",()=>{const stripe=getStripe();if(stripe)resolve(stripe);else reject(new Error("Stripe failed to load"));},{once:true});
    script.addEventListener("error",()=>reject(new Error("Stripe failed to load")),{once:true});
    const stripe=getStripe();if(stripe)resolve(stripe);
  }).catch((error)=>{stripeLoader=undefined;throw error;});
  return stripeLoader;
}
const CheckoutPage = () => {
  const [params] = useSearchParams();
  const initial: Tier = params.get("plan") === "tier2" ? "tier2" : "tier1";
  const [tier, setTier] = useState<Tier>(initial);
  const { user, loading } = useAuth();
  const [busy,setBusy]=useState(false);
  const [embedded,setEmbedded]=useState<{clientSecret:string;publishableKey:string}|null>(null);
  const [checkoutError,setCheckoutError]=useState("");
  const mount=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!embedded)return;
    let disposed=false;
    let form:CheckoutForm|undefined;
    let confirming=false;
    const mountForm=async()=>{
      const factory=await loadStripeJs();
      if(disposed||!mount.current)return;
      const sdk=factory(embedded.publishableKey).initCheckoutFormSdk({clientSecret:embedded.clientSecret,appearance});
      form=sdk.createForm({layout:"expanded"});
      const loaded=sdk.loadActions();
      form.on("confirm",async(event)=>{
        if(disposed||confirming)return;
        confirming=true;
        setCheckoutError("");
        try {
          const result=await loaded;
          if(result.type!=="success")throw new Error("Payment form unavailable");
          const confirmed=await result.actions.confirm({formConfirmEvent:event,returnUrl:window.location.origin+"/checkout/return",redirect:"if_required"});
          if(confirmed.type==="error"){if(!disposed)setCheckoutError(confirmed.error?.message??"Payment could not be confirmed.");return;}
          if(!disposed)window.location.assign("/checkout/return");
        } catch {if(!disposed)setCheckoutError("Payment could not be confirmed. Check your plan before retrying.");}
        finally {confirming=false;}
      });
      form.mount(mount.current);
      const result=await loaded;
      if(result.type!=="success")throw new Error("Payment form unavailable");
    };
    mountForm().catch(()=>{if(!disposed){setEmbedded(null);setCheckoutError("The secure payment form could not load. Please retry.");}});
    return()=>{disposed=true;form?.destroy();};
  },[embedded]);
  const checkout=async()=>{
    setBusy(true);
    setCheckoutError("");
    try {
      const {data,error}=await supabase.functions.invoke("stripe-billing",{body:{action:"checkout",tier}});
      if(error || !data?.client_secret || !data?.publishableKey) {
        const result=await (error as {context?:Response})?.context?.json().catch(()=>null);
        if(["LEGACY_ACTIVE","EXISTING_SUBSCRIPTION"].includes(result?.error)) { toast.error("Manage your current plan before starting another subscription."); return; }
        if(result?.error==="CHECKOUT_ALREADY_OPEN"){toast.error("You already have an open checkout. Complete or let it expire before changing plans.");return;}
        const diagnostics:Record<string,string>={
          BILLING_MODE_MISSING:"Billing mode is not configured.",
          SECRET_KEY_MISSING:"Stripe secret key is missing.",
          SECRET_KEY_MODE_MISMATCH:"Stripe secret key does not match the billing mode.",
          WEBHOOK_SECRET_MISSING:"Stripe webhook signing secret is missing.",
          PUBLISHABLE_KEY_MISSING_OR_MISMATCHED:"Stripe publishable key is missing or does not match billing mode.",
          TEST_DATABASE_REQUIRED:"Test payments require an isolated test database.",
          STRIPE_AUTHENTICATION_FAILED:"Stripe rejected the server credentials.",
          STRIPE_PERMISSION_DENIED:"Stripe denied a required API permission.",
          STRIPE_REQUEST_REJECTED:"Stripe rejected the checkout request.",
          CATALOG_MISMATCH:"Stripe plan configuration does not match the selected plan.",
          NOT_CONFIGURED:"The selected plan is not configured."
        };
        if(result?.error && diagnostics[result.error]){
          setCheckoutError(diagnostics[result.error]);return;
        }
        throw new Error("Checkout unavailable");
      }
      setEmbedded({clientSecret:data.client_secret,publishableKey:data.publishableKey});
    } catch {setCheckoutError("Payment setup is not available yet. Please try again later.");}
    finally {setBusy(false);}
  };

  return (
    <>
      <PageMeta title="Upgrade to Plus | Clarify Health" description="Unlock AI-powered health tools with a Plus subscription." canonical="/checkout" />
      <main className="pt-32 pb-24 px-6">
        <div className="mx-auto max-w-[820px]">
          <p className="micro-label text-accent">Clarify Health Plus</p>
          <h1 className="mt-3 text-[36px] font-medium leading-tight text-foreground">
            Upgrade to Plus
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Plus unlocks the AI-powered tools: the wellness plan generator and
            doctor visit notes with recording transcription and simplification.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Choose a plan">
            {(Object.keys(PLANS) as Tier[]).map((key) => {
              const p = PLANS[key];
              const active = key === tier;
              return (
                <button
                  key={key}
                  role="radio"
                  aria-checked={active}
                  disabled={busy||!!embedded}
                  onClick={() => setTier(key)}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    active
                      ? "border-accent bg-accent/5"
                      : "border-border bg-background hover:border-foreground/30"
                  }`}
                >
                  <span className="block text-[15px] font-semibold text-foreground">{p.name}</span>
                  <span className="mt-1 block text-[20px] font-medium text-foreground">{p.price}</span>
                  <span className="mt-1 block text-[12px] text-muted-foreground">{p.uses}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-8">
            {loading ? null : !user ? (
              <p className="rounded-lg border border-border p-5 text-[14px] text-foreground">
                Please <Link to="/login" className="text-primary underline underline-offset-4">log in</Link> or{" "}
                <Link to="/signup" className="text-primary underline underline-offset-4">create an account</Link> first. Your subscription will be linked to your account.
              </p>
            ) : (
            <>
            {embedded ? <div id="checkout-form" ref={mount} className="min-h-[360px] w-full" aria-label="Secure Stripe payment form" /> : <button type="button" onClick={checkout} disabled={busy} className="w-full rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-50">{busy?"Loading secure payment…":"Continue to payment"}</button>}
            {checkoutError && <p role="alert" className="mt-3 text-sm text-muted-foreground">{checkoutError}</p>}
            <p className="mt-3 text-sm text-muted-foreground">Monthly automatic renewal. Cancel before the next billing date. <Link className="underline" to="/legal/terms">Subscription and refund terms</Link>.</p>
            <Link to="/manage-plan" className="mt-3 block text-sm underline">Already subscribed? Manage your plan</Link>
            </>
            )}
          </div>

          <p className="mt-6 text-[12px] leading-relaxed text-muted-foreground">
            Payments are processed securely by Stripe. Cancel anytime. Clarify
            Health is an educational project and does not provide medical
            advice — always talk to your doctor about your health.
          </p>
          <p className="mt-4 text-[13px]">
            <Link to="/tools" className="text-primary underline underline-offset-4">
              Back to tools
            </Link>
          </p>
        </div>
      </main>
    </>
  );
};

export default CheckoutPage;
