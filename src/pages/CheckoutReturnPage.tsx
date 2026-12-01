import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageMeta from "@/components/PageMeta";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";

const CheckoutReturnPage = () => {
  const { user, loading } = useAuth();
  const [synced, setSynced] = useState<"pending" | "ok" | "failed">("pending");

  useEffect(() => {
    if (!user) return;
    supabase.functions.invoke("stripe-billing", {body:{action:"verify"}})
      .then(({ data, error }) => setSynced(!error && data?.synced ? "ok" : "failed"))
      .catch(() => setSynced("failed"));
  }, [user]);

  return (
    <>
      <PageMeta title="Welcome to Plus | Clarify Health" description="Confirm your Plus subscription." canonical="/checkout/return" />
      <main className="pt-32 pb-24 px-6">
        <div className="mx-auto max-w-[520px] text-center">
          <p className="micro-label text-accent">Clarify Health Plus</p>
          <h1 className="mt-3 text-[36px] font-medium leading-tight text-foreground">
            {synced === "ok" ? "You’re all set" : "Checking your subscription"}
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            {synced === "ok" ? "Your subscription is active. Your AI-powered tools are ready to use." : synced === "pending" ? "We are checking your payment." : "We have not confirmed an active paid subscription yet. Check your dashboard or contact support."}
          </p>
          <div className="mt-10">
            <Link
              to="/dashboard"
              className="inline-block rounded-full bg-primary px-8 py-3 text-[14px] font-medium text-primary-foreground"
            >
              Open your dashboard
            </Link>
          </div>
        </div>
      </main>
    </>
  );
};

export default CheckoutReturnPage;