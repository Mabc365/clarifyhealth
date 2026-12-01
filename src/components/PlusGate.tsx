import { Link } from "react-router-dom";
import { ArrowUpRight, LockKeyhole } from "lucide-react";

export default function PlusGate({signedIn,error=false,children}:{signedIn:boolean;error?:boolean;children?:React.ReactNode}) {
  return <section className="my-6 border border-border bg-secondary/30 p-6 md:p-9">
    <LockKeyhole className="h-5 w-5 text-primary" aria-hidden="true" />
    <p className="micro-label mt-5 text-accent">Clarify Health Plus</p>
    <h2 className="mt-3 text-2xl font-medium text-foreground">{error?"Unable to verify your plan":"A Plus membership is required"}</h2>
    <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">{error?"Refresh to check your access again.":children??"Explore Plus and Plus Pro to access this tool."}</p>
    <Link to={error?"/manage-plan":signedIn?"/plus":"/login"} className="mt-5 inline-flex items-center gap-2 bg-primary px-5 py-3 text-sm font-medium text-primary-foreground">{error?"Check your plan":signedIn?"Explore Plus":"Sign in"} <ArrowUpRight className="h-4 w-4"/></Link>
    {!signedIn && <Link to="/plus" className="ml-4 text-sm text-primary underline">Compare plans</Link>}
  </section>;
}
