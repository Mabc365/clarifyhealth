import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import PageMeta from "@/components/PageMeta";
import { LockKeyhole } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePlusAccess } from "@/hooks/usePlusAccess";

const TOOLS = [
  { to: "/translate", title: "Jargon translator", desc: "Paste medical text and get a clear translation." },
  { to: "/glossary", title: "Glossary", desc: "Common medical terms, defined in plain English." },
  { to: "/find-a-doctor", title: "Find a doctor", desc: "Search a public directory for the right specialist." },
  { to: "/wellness-plan", title: "Wellness plan", desc: "A simple, personalized plan for everyday health.", paid: true },
  { to: "/my-notes", title: "Doctor visit notes", desc: "Save notes or upload a recording to simplify it.", paid: true },
];

const ToolsPage = () => {
  const {user,loading}=useAuth();
  const access=usePlusAccess(user?.id,loading);
  return (
    <main className="page-shell">
      <PageMeta title="Tools | Clarify Health" description="Tools to help you understand health information." canonical="/tools" />
      <header className="page-intro">
        <p className="micro-label text-accent">Clarify Health tools</p>
        <h1>Tools for understanding what your health information means.</h1>
        <p>Small, focused tools for medical language, doctors, and appointments.</p>
      </header>
      <ul className="directory-grid" aria-label="Health tools">
        {TOOLS.map((tool, index) => (
          <li key={tool.to}>
            <Link to={tool.paid && !access.paid ? "/plus" : tool.to} className="group flex min-h-[230px] flex-col justify-between p-6 md:p-7">
              <div className="flex items-start justify-between gap-4">
                {tool.paid ? (
                  <span className="micro-label flex items-center gap-2 text-accent">{!access.paid && <LockKeyhole className="h-3.5 w-3.5"/>}Plus · {access.paid?"Included":"From $10/mo"}</span>
                ) : (
                  <span className="micro-label text-accent">{`Tool ${String(index + 1).padStart(2, "0")}`}</span>
                )}
                <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-accent" />
              </div>
              <div><h2 className="text-[24px] font-medium leading-tight text-foreground">{tool.title}</h2><p className="mt-3 text-[14px] leading-[1.6] text-muted-foreground">{tool.desc}</p></div>
            </Link>
          </li>
        ))}
      </ul>
      <section className="mt-10 border border-border p-7 md:p-9"><p className="micro-label text-accent">Clarify Health Plus</p><h2 className="mt-3 text-2xl font-medium">More ways to understand your health.</h2><p className="mt-3 text-sm text-muted-foreground">Compare both memberships, starting at $10 a month.</p><Link to="/plus" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-primary underline">Explore memberships <ArrowUpRight className="h-4 w-4"/></Link></section>
    </main>
  );
};

export default ToolsPage;
