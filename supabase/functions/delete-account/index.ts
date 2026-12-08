import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const PAGE = 100;
const MAX_FILES = 10000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({error:"Method not allowed"},405);
  try {
    const token = req.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return json({error:"Unauthorized"},401);
    const body = await req.json().catch(() => null);
    if (body?.confirm !== "DELETE") return json({error:"Confirmation required"},400);
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {auth:{persistSession:false,autoRefreshToken:false}});
    const {data:userData,error:userErr} = await admin.auth.getUser(token);
    if (userErr || !userData.user) return json({error:"Unauthorized"},401);
    const userId = userData.user.id;
    // Retain the existing conservative billing guard: do not orphan customers or recurring charges.
    const {data:billingAccount,error:billingError} = await admin.from("stripe_billing_accounts").select("customer_id").eq("user_id",userId).maybeSingle();
    const {data:legacy,error:legacyError} = await admin.from("subscriptions").select("whop_membership_id,status").eq("user_id",userId).maybeSingle();
    if (billingError || legacyError) return json({error:"Unable to verify billing status. Please retry."},503);
    if (billingAccount || legacy?.whop_membership_id || (legacy && !["inactive","canceled","cancelled","expired"].includes(legacy.status))) {
      return json({error:"BILLING_REVIEW_REQUIRED"},409);
    }
    // Enumerate all objects, including nested legacy folders. Never delete by a client-supplied path.
    const bucket = admin.storage.from("recordings");
    const paths:string[] = [];
    const folders = [userId];
    let visited = 0;
    while(folders.length){
      const folder = folders.pop()!;
      if (++visited > MAX_FILES) return json({error:"Deletion requires support review."},409);
      for(let offset=0;;offset+=PAGE){
        const {data:files,error} = await bucket.list(folder,{limit:PAGE,offset,sortBy:{column:"name",order:"asc"}});
        if(error || !files) return json({error:"Unable to enumerate recordings. Please retry."},503);
        for(const file of files){
          if(!file.name || file.name==="." || file.name===".." || file.name.includes("/")) return json({error:"Deletion requires support review."},409);
          const path=folder+"/"+file.name;
          if(file.id===null) folders.push(path); else paths.push(path);
          if(paths.length+folders.length>MAX_FILES) return json({error:"Deletion requires support review."},409);
        }
        if(files.length<PAGE) break;
      }
    }
    for(let i=0;i<paths.length;i+=PAGE){
      const {error} = await bucket.remove(paths.slice(i,i+PAGE));
      if(error) return json({error:"Recording deletion incomplete. Please retry or contact support."},503);
    }
    const {data:remaining,error:remainingError}=await bucket.list(userId,{limit:1});
    if(remainingError || !remaining || remaining.length) return json({error:"Recording deletion incomplete. Please retry or contact support."},503);
    // Delete account-owned rows only. Preserve billing guard and legal/security records separately.
    for(const table of ["visit_notes","wellness_plans","ai_usage","subscriptions","profiles"]){
      const {error}=await admin.from(table).delete().eq("user_id",userId);
      if(error) return json({error:"Account data deletion incomplete. Please retry or contact support."},503);
    }
    // Hard deletion removes the auth identity and its refresh sessions. Already issued JWTs may remain valid until expiry.
    const {error:delErr}=await admin.auth.admin.deleteUser(userId);
    if(delErr) return json({error:"Account deletion incomplete. Please retry or contact support."},503);
    return json({ok:true});
  } catch {
    return json({error:"Account deletion could not complete. Please retry or contact support."},500);
  }
});
