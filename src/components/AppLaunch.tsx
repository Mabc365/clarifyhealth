import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Smartphone } from "lucide-react";

const LAUNCH = new Date("2026-12-11T00:00:00-05:00").getTime();
const remaining = () => {
  const seconds = Math.max(0, Math.ceil((LAUNCH-Date.now())/1000));
  return [Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
};
export function LaunchCountdown(){
  const [time,setTime]=useState(remaining);
  useEffect(()=>{const update=()=>setTime(remaining());update();const id=window.setInterval(update,1000);return()=>window.clearInterval(id);},[]);
  const finished=time.every(n=>n===0);
  return <div>
    <p className="micro-label text-muted-foreground">{finished?"Launch day has arrived":"Countdown to December 11, 2026"}</p>
    {!finished && <div role="timer" aria-label={`${time[0]} days, ${time[1]} hours, ${time[2]} minutes, ${time[3]} seconds remaining`} className="mt-4 grid max-w-[510px] grid-cols-4 border-y border-border">
      {time.map((n,i)=><div key={i} className="border-r border-border px-2 py-4 text-center first:pl-0 last:border-r-0 md:py-6"><p className="text-[28px] font-medium tabular-nums leading-none md:text-[43px]">{String(n).padStart(2,"0")}</p><p className="micro-label mt-3 text-muted-foreground">{["Days","Hours","Mins","Secs"][i]}</p></div>)}
    </div>}
    {finished && <p className="mt-4 text-sm text-muted-foreground">Check back for official availability and download details.</p>}
  </div>;
}

export function AppPreviewImage({name,alt,className=""}:{name:string;alt:string;className?:string}){
  const [attempt,setAttempt]=useState(0);
  const extensions=name==="homepage-screens-transparent"?["webp","png"]:["png","webp","jpg"];
  useEffect(()=>setAttempt(0),[name]);
  return attempt>=extensions.length?<div className={`flex min-h-[260px] items-center justify-center border border-border bg-background/60 p-8 text-center ${className}`}><div><Smartphone className="mx-auto h-9 w-9 text-primary"/><p className="mt-4 text-sm text-muted-foreground">App preview coming soon.</p></div></div>:<img src={`/app-previews/${name}.${extensions[attempt]}`} alt={alt} loading="lazy" decoding="async" onError={()=>setAttempt(n=>n+1)} className={className}/>;
}

function LaunchArtwork(){
  const [attempt,setAttempt]=useState(0);
  if(attempt<2)return <img src={`/app-previews/homepage-screens-transparent.${["webp","png"][attempt]}`} alt="Clarify Health Home, Health and Timeline screens." className="mx-auto w-full max-w-[610px] object-contain" decoding="async" loading="lazy" onError={()=>setAttempt(n=>n+1)}/>;
  return <div className="relative mx-auto flex w-full max-w-[610px] items-center justify-center px-2 py-7" aria-label="Clarify Health iPhone app preview">
    <AppPreviewImage name="health-light" alt="Health overview screen" className="relative z-0 w-[30%] rounded-[9%] border-[3px] border-[#25282b] shadow-lg sm:border-[5px]"/>
    <AppPreviewImage name="home-light" alt="Home and daily overview screen" className="relative z-10 -mx-[3%] w-[43%] rounded-[9%] border-[4px] border-[#25282b] shadow-2xl sm:border-[6px]"/>
    <AppPreviewImage name="timeline-dark" alt="Timeline screen in dark mode" className="relative z-0 w-[30%] rounded-[9%] border-[3px] border-[#25282b] shadow-lg sm:border-[5px]"/>
  </div>;
}

export default function AppLaunch({detail=false}:{detail?:boolean}){
  return <section className={`border-y border-border bg-secondary px-6 py-14 md:py-24 ${detail?"":"overflow-hidden"}`} aria-labelledby="app-title">
    <div className="mx-auto max-w-[1180px]">
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <p className="micro-label flex items-center gap-2 text-accent"><Smartphone className="h-4 w-4"/> iOS app / Launching December 11</p>
          {detail?<h1 id="app-title" className="mt-6 text-[42px] font-medium leading-[1.06] tracking-tight md:text-[68px]">Your health, in context.</h1>:<h2 id="app-title" className="mt-6 text-[36px] font-medium leading-[1.06] tracking-tight md:text-[58px]">Your health, in context.</h2>}
          <p className="mt-5 max-w-[470px] text-[16px] leading-relaxed text-muted-foreground">Meet Clarify Health for iPhone. See recorded sleep, activity and health trends together, understand changes, and explore health information in plain language.</p>
          <div className="mt-8"><LaunchCountdown/></div>
          {!detail&&<Link to="/app" className="primary-action mt-7 inline-flex">Explore the app <ArrowUpRight className="h-4 w-4"/></Link>}
        </div>
        <figure className="m-0"><LaunchArtwork/><figcaption className="mt-3 text-center text-xs text-muted-foreground">App preview · Synthetic demo data</figcaption></figure>
      </div>
    </div>
  </section>;
}
