// Retired generic email relay: no request body is read or forwarded.
Deno.serve((req) => new Response(req.method === "OPTIONS" ? null : JSON.stringify({error:"Email relay retired"}), {
  status:req.method === "OPTIONS" ? 204 : 410,
  headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Content-Type":"application/json"},
}));
