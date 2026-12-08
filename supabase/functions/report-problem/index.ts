import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    if(req.method !== "POST") return json({error:"Method not allowed"},405);
    const { article_slug, problem_type, description, reporter_email } = await req.json();
    if(typeof article_slug !== "string" || article_slug.length > 200 || !["Factual error","Outdated info","Unclear language","Broken link","Other"].includes(problem_type) || (reporter_email != null && (typeof reporter_email !== "string" || reporter_email.length > 255))) return json({error:"Invalid fields"},400);
    if (!article_slug || !problem_type || !description) {
      return json({ error: "Missing fields" }, 400);
    }
    if (typeof description !== "string" || description.length > 2000) {
      return json({ error: "Description too long" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { error: dbError } = await supabase.from("problem_reports").insert({
      article_slug, problem_type, description, reporter_email: reporter_email || null,
    });
    if (dbError) return json({error:"Report could not be saved"},503);

    return json({ success: true }, 200);
  } catch (e) {
    console.error('Report request failed');
    return json({ error: "Server error" }, 500);
  }
});

function json(payload: unknown, status: number) {
  return new Response(JSON.stringify(payload), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}