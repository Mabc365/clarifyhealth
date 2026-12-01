import { Link } from "react-router-dom";
import { ArrowUpRight, Check } from "lucide-react";
import PageMeta from "@/components/PageMeta";
import { useAuth } from "@/hooks/useAuth";
import { usePlusAccess } from "@/hooks/usePlusAccess";

const plans = [
  {id:"tier1",name:"Plus",price:10,uses:25,description:"For occasional help understanding your health information."},
  {id:"tier2",name:"Plus Pro",price:20,uses:50,description:"More monthly AI uses for frequent appointments and ongoing questions."},
] as const;

export default function PlusPage(){
  const {user,loading}=useAuth();
  const access=usePlusAccess(user?.id,loading);
  return <main className="page-shell">
    <PageMeta title="Plus memberships | Clarify Health" description="Compare Clarify Health Plus and Plus Pro memberships." canonical="/plus"/>
    <header className="page-intro">
      <p className="micro-label text-accent">Memberships / Clarify Health Plus</p>
      <h1>Understand your health. With a little more clarity.</h1>
      <p>Personalized wellness plans and plain-language doctor visit summaries, in one place. Choose the monthly membership that fits how often you use these tools.</p>
    </header>
    <div className="grid gap-0 border-l border-t border-border md:grid-cols-2">
      {plans.map((p,i)=><section key={p.id} className="flex flex-col border-b border-r border-border p-7 md:p-10">
        <p className="micro-label text-accent">0{i+1} / {p.name}</p>
        <h2 className="mt-5 text-3xl font-medium">{p.name}</h2>
        <p className="mt-5"><span className="text-5xl font-medium tracking-tight text-primary">${p.price}</span><span className="ml-2 text-muted-foreground">/ month</span></p>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{p.description}</p>
        <ul className="my-7 space-y-4 text-sm">
          {[`${p.uses} AI uses per month`,"Personalized wellness plan generator","Doctor visit notes and AI explanations","Recording transcription and document analysis"].map(f=><li key={f} className="flex items-start gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary"/>{f}</li>)}
        </ul>
        <Link to={access.paid?"/manage-plan":`/checkout?plan=${p.id}`} className="mt-auto flex items-center justify-between bg-primary px-5 py-4 text-sm font-medium text-primary-foreground">{access.paid?"Manage membership":`Choose ${p.name}`}<ArrowUpRight className="h-4 w-4"/></Link>
      </section>)}
    </div>
    <p className="mt-5 text-sm leading-relaxed text-muted-foreground">Monthly recurring billing. Applicable taxes may be added. Cancel before your next billing date. <Link to="/legal/terms" className="underline">Subscription terms</Link>.</p>
    <section className="mt-16 border-t border-border py-8">
      <p className="micro-label text-accent">What's included</p>
      <div className="mt-7 grid gap-8 md:grid-cols-2">
        <div><h2 className="text-2xl font-medium">01 / Wellness plan</h2><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Generate a personalized educational plan based on your preferences and everyday goals.</p></div>
        <div><h2 className="text-2xl font-medium">02 / Doctor visit notes</h2><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Organize notes, recordings and documents, and simplify unfamiliar medical language.</p></div>
      </div>
    </section>
    <section className="border-t border-border py-8"><h2 className="text-2xl font-medium">Health information stays accessible.</h2><p className="mt-3 text-sm text-muted-foreground">Our educational articles and glossary remain free. Plus is not medical advice or a substitute for professional care.</p><Link to="/tools" className="mt-5 inline-block text-sm text-primary underline">Explore tools</Link></section>
  </main>;
}
