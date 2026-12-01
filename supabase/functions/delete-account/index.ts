import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Do not orphan a recurring billing account. Resolve it before deleting the user.
    const {data:billingAccount,error:billingError}=await admin.from("stripe_billing_accounts").select("customer_id").eq("user_id",userId).maybeSingle();
    const {data:legacy,error:legacyError}=await admin.from("subscriptions").select("whop_membership_id,status").eq("user_id",userId).maybeSingle();
    if(billingError||legacyError||billingAccount||legacy?.whop_membership_id){
      return new Response(JSON.stringify({error:"Please contact billing support to resolve your subscription before deleting your account."}),{status:409,headers:{...corsHeaders,"Content-Type":"application/json"}});
    }
    // Best-effort delete recordings in storage under this user's folder.
    try {
      const { data: files } = await admin.storage.from("recordings").list(userId);
      if (files && files.length) {
        await admin.storage
          .from("recordings")
          .remove(files.map((f) => `${userId}/${f.name}`));
      }
    } catch { /* noop */ }

    // Delete user-owned rows.
    await admin.from("visit_notes").delete().eq("user_id", userId);
    await admin.from("wellness_plans").delete().eq("user_id", userId);
    await admin.from("profiles").delete().eq("user_id", userId);

    // Finally, delete the auth user.
    const { error: delErr } = await admin.auth.admin.deleteUser(userId);
    if (delErr) {
      return new Response(JSON.stringify({ error: "Could not delete user" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
