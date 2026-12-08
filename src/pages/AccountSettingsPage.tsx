import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, Download, Trash2, KeyRound, Mail, UserRound } from "lucide-react";
import PageMeta from "@/components/PageMeta";

const AccountSettingsPage = () => {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate("/login");
    if (user) {
      setEmail(user.email ?? "");
      supabase.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle().then(({ data }) => {
        setDisplayName(data?.display_name ?? user.user_metadata?.display_name ?? "");
      });
    }
  }, [user, loading, navigate]);

  if (loading || !user) {
    return <main className="pt-32 px-6 text-sm text-muted-foreground">Loading…</main>;
  }

  const updateEmail = async () => {
    setBusy("email");
    const { error } = await supabase.auth.updateUser({ email });
    setBusy(null);
    if (error) toast({ title: "Could not update email", description: error.message, variant: "destructive" });
    else toast({ title: "Check your inbox", description: "Confirm the change from the link we sent." });
  };

  const updateProfile = async () => {
    setBusy("profile");
    const cleanName = displayName.trim() || null;
    const [{ error }, { error: authError }] = await Promise.all([
      supabase.from("profiles").upsert({ user_id: user.id, display_name: cleanName }, { onConflict: "user_id" }),
      supabase.auth.updateUser({ data: { display_name: cleanName } }),
    ]);
    setBusy(null);
    if (error || authError) toast({ title: "Could not update profile", description: error?.message ?? authError?.message, variant: "destructive" });
    else toast({ title: "Profile updated" });
  };

  const updatePassword = async () => {
    if (password.length < 6) {
      toast({ title: "Password too short", description: "Use at least 6 characters.", variant: "destructive" });
      return;
    }
    setBusy("password");
    if (!currentPassword) {
      toast({ title: "Enter your current password", variant: "destructive" });
      return;
    }
    const { error } = await supabase.auth.updateUser({ password, current_password: currentPassword });
    setBusy(null);
    if (error) toast({ title: "Could not update password", description: error.message, variant: "destructive" });
    else { setCurrentPassword(""); setPassword(""); toast({ title: "Password updated" }); }
  };

  const downloadMyData = async () => {
    setBusy("download");
    try {
      // Explicit pagination avoids silently truncating exports at the API row limit.
      async function rows(table: "profiles" | "visit_notes" | "wellness_plans" | "ai_usage" | "subscriptions", columns = "*", order = "id") {
        const all: unknown[] = [];
        for (let offset = 0; offset < 100000; offset += 100) {
          const { data, error } = await supabase.from(table).select(columns).eq("user_id", user.id)
            .order(order, { ascending: true }).range(offset, offset + 99);
          if (error || !data) throw new Error("Export incomplete");
          all.push(...data);
          if (data.length < 100) return all;
        }
        throw new Error("Export exceeds self-service limit");
      }
      const [profile, notes, wellness, usage, subscription] = await Promise.all([
        rows("profiles"), rows("visit_notes"), rows("wellness_plans"),
        rows("ai_usage"), rows("subscriptions", "tier,status,updated_at", "user_id"),
      ]);
      const payload = {
        exported_at: new Date().toISOString(),
        account: { id: user.id, email: user.email, created_at: user.created_at },
        profile, visit_notes: notes, wellness_plans: wellness, ai_usage: usage, subscription,
        export_scope: "Account data and saved notes; audio files, payment records and other privacy requests are handled separately.",
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      try {
        const a = document.createElement("a");
        a.href = url;
        a.download = "clarify-health-export-" + Date.now() + ".json";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
      toast({ title: "Export downloaded", description: "Keep this file private; it may contain medical information." });
    } catch {
      toast({ title: "Export failed", description: "No complete export was produced. Please retry or contact privacy support.", variant: "destructive" });
    } finally { setBusy(null); }
  };

  const deleteAccount = async () => {
    const confirmation = window.prompt("Type DELETE to permanently remove your account, visit notes, recordings and wellness plans. Download your data first if needed. Certain billing, legal and backup records may remain. This cannot be undone.");
    if (confirmation !== "DELETE") return;
    setBusy("delete");
    try {
      const { data, error } = await supabase.functions.invoke("delete-account", { body: { confirm: "DELETE" } });
      if (error) {
        const status = (error as { context?: Response }).context?.status;
        if (status === 409) {
          toast({ title: "Account deletion needs review", description: "Contact support to resolve billing or other deletion blockers. Your account has not been reported deleted.", variant: "destructive" });
          return;
        }
        throw error;
      }
      if (data?.ok !== true) throw new Error("Deletion not confirmed");
      await signOut();
      toast({ title: "Account deleted" });
      navigate("/");
    } catch {
      toast({ title: "Deletion not confirmed", description: "Please retry or contact privacy support. Some data may already have been removed.", variant: "destructive" });
    } finally { setBusy(null); }
  };

  return (
    <>
      <PageMeta title="Account Settings | Clarify Health" description="Manage your account, export your data, or delete your account." canonical="/account" />
      <main className="pt-32 pb-24 px-6">
        <div className="mx-auto max-w-[640px]">
          <h1 className="text-[36px] font-semibold text-foreground">
            Account Settings
          </h1>
          <p className="mt-2 text-[14px] text-muted-foreground">
            Signed in as <span className="text-foreground">{user.email}</span>
          </p>

          <section className="mt-10 border-t border-border pt-8 space-y-3">
            <h2 className="text-[18px] font-semibold text-foreground flex items-center gap-2"><UserRound className="h-4 w-4" /> Profile</h2>
            <Label htmlFor="display-name" className="text-[13px]">Display name</Label>
            <Input id="display-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="name" />
            <Button onClick={updateProfile} disabled={busy === "profile"}>Save profile</Button>
          </section>

          <section className="mt-10 border-t border-border pt-8 space-y-3">
            <h2 className="text-[18px] font-semibold text-foreground flex items-center gap-2"><Mail className="h-4 w-4" /> Email</h2>
            <Label htmlFor="email" className="text-[13px]">Email address</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button onClick={updateEmail} disabled={busy === "email" || email === user.email}>
              Update email
            </Button>
          </section>

          <section className="mt-10 border-t border-border pt-8 space-y-3">
            <h2 className="text-[18px] font-semibold text-foreground flex items-center gap-2"><KeyRound className="h-4 w-4" /> Password</h2>
            <Label htmlFor="current-pw" className="text-[13px]">Current password</Label>
            <Input id="current-pw" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
            <Label htmlFor="pw" className="text-[13px]">New password</Label>
            <Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete="new-password" />
            <Button onClick={updatePassword} disabled={busy === "password" || !password || !currentPassword}>
              Update password
            </Button>
          </section>

          <section className="mt-10 border-t border-border pt-8 space-y-3">
            <h2 className="text-[18px] font-semibold text-foreground flex items-center gap-2"><CreditCard className="h-4 w-4" /> AI plan</h2>
            <p className="text-[14px] text-muted-foreground">Manage your monthly AI allowance through Clarify Health Plus.</p>
            <Button asChild variant="outline"><Link to="/manage-plan">Manage plan</Link></Button>
          </section>

          <section className="mt-10 border-t border-border pt-8 space-y-3">
            <h2 className="text-[18px] font-semibold text-foreground flex items-center gap-2"><Download className="h-4 w-4" /> Download my data</h2>
            <p className="text-[14px] text-muted-foreground">
              Export your profile, visit notes, wellness plans, AI usage and subscription status as JSON. This file may contain sensitive information. Audio files and other records are not included; contact privacy support for a broader request.
            </p>
            <Button variant="outline" onClick={downloadMyData} disabled={busy !== null}>
              {busy === "download" ? "Preparing…" : "Download JSON"}
            </Button>
          </section>

          <section className="mt-10 border-t border-border pt-8 space-y-3">
            <h2 className="text-[18px] font-semibold text-destructive flex items-center gap-2"><Trash2 className="h-4 w-4" /> Delete my account</h2>
            <p className="text-[14px] text-muted-foreground">
              Request permanent deletion of your account, profile, visit notes, recordings and wellness plans. Billing accounts require support review first. Some legally required records and backups may remain. This cannot be undone.
            </p>
            <Button variant="destructive" onClick={deleteAccount} disabled={busy !== null}>
              {busy === "delete" ? "Deleting…" : "Delete account"}
            </Button>
          </section>

          <p className="mt-12 text-[12px] text-muted-foreground">
            For privacy requests, see our{" "}
            <Link to="/legal/privacy" className="text-primary hover:underline">Privacy Policy</Link>.
          </p>
        </div>
      </main>
    </>
  );
};

export default AccountSettingsPage;
