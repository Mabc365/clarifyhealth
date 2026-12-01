import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Moon, Sun } from "lucide-react";
import PageMeta from "@/components/PageMeta";
import AppLaunch,{AppPreviewImage} from "@/components/AppLaunch";

const screens=[
  {id:"home",title:"Your day, at a glance.",label:"Home",description:"A daily overview of recorded sleep, recovery, activity and recent changes."},
  {id:"health",title:"A clearer view of your health.",label:"Health",description:"Explore recorded measurements and body systems together."},
  {id:"trends",title:"Look beyond one reading.",label:"Trends",description:"View patterns and compare measurements across time."},
  {id:"clarify",title:"Understand what it means.",label:"Clarify",description:"Explore plain-language questions about sleep, recovery and recorded measurements."},
  {id:"timeline",title:"Your health, in sequence.",label:"Timeline",description:"Review recorded events and measurements in a chronological timeline."},
  {id:"profile",title:"Make it your own.",label:"Profile",description:"Review connected devices, measurement preferences and app appearance."},
] as const;

export default function MobileAppPage(){
  const [theme,setTheme]=useState<"light"|"dark">("light");
  return <main className="bg-background pt-32">
    <PageMeta title="Clarify Health for iPhone | December 11, 2026" description="Explore Clarify Health's upcoming iPhone app, launching December 11, 2026." canonical="/app"/>
    <AppLaunch detail/>
    <section className="mx-auto max-w-[1180px] px-6 py-16 md:py-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><p className="micro-label text-accent">01 / Inside the app</p><h2 className="mt-4 max-w-[750px] text-[34px] font-medium leading-tight md:text-[52px]">Designed to make health information easier to understand.</h2></div>
        <div className="inline-flex border border-border p-1" role="group" aria-label="Screenshot appearance">
          {(["light","dark"] as const).map(mode=><button type="button" key={mode} onClick={()=>setTheme(mode)} aria-pressed={theme===mode} className={`inline-flex items-center gap-2 px-4 py-2 text-sm ${theme===mode?"bg-primary text-primary-foreground":"text-muted-foreground"}`}>{mode==="light"?<Sun className="h-4 w-4"/>:<Moon className="h-4 w-4"/>}{mode==="light"?"Light":"Dark"}</button>)}
        </div>
      </div>
      <div className="mt-10 grid border-l border-t border-border sm:grid-cols-2 lg:grid-cols-3">
        {screens.map((s,i)=><article key={s.id} className="border-b border-r border-border p-6 md:p-8">
          <p className="micro-label text-accent">0{i+1} / {s.label}</p>
          <div className="mt-6 flex justify-center bg-secondary/50 p-5"><AppPreviewImage key={`${s.id}-${theme}`} name={`${s.id}-${theme}`} alt={`Clarify Health ${s.label} screen in ${theme} appearance. Synthetic demo data.`} className="w-full max-w-[235px] rounded-[22px] object-contain shadow-lg"/></div>
          <h3 className="mt-6 text-[23px] font-medium leading-tight">{s.title}</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{s.description}</p>
        </article>)}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Screenshots show synthetic demo data. The final release may differ.</p>
    </section>
    <section className="border-t border-border bg-primary px-6 py-16 text-primary-foreground md:py-24">
      <div className="mx-auto max-w-[1180px]"><p className="micro-label text-primary-foreground/75">02 / December 11, 2026</p><h2 className="mt-5 max-w-[780px] text-4xl font-medium leading-tight md:text-6xl">Clarity, wherever you go.</h2><p className="mt-5 max-w-[520px] text-sm leading-relaxed text-primary-foreground/80">The iPhone app is an educational health companion, not a diagnostic tool or a substitute for medical care. Official download information will be posted when available.</p><Link to="/tools" className="mt-7 inline-flex items-center gap-2 underline underline-offset-4">Explore our web tools <ArrowUpRight className="h-4 w-4"/></Link></div>
    </section>
  </main>;
}
