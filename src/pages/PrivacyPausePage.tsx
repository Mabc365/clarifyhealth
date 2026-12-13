import { Link } from "react-router-dom";
export default function PrivacyPausePage(){
  return <main className="page-shell">
    <header className="page-intro"><h1>Temporarily unavailable</h1><p>Personalized AI tools and new memberships are paused while we review our privacy infrastructure. Please do not submit personal medical information.</p></header>
    <div className="flex flex-wrap gap-4 text-sm"><Link className="underline" to="/topics">Browse health articles</Link><Link className="underline" to="/glossary">Medical glossary</Link><Link className="underline" to="/account">Account and data export</Link><Link className="underline" to="/manage-plan">Manage or cancel membership</Link><Link className="underline" to="/contact">Billing and privacy questions</Link></div>
  </main>;
}
