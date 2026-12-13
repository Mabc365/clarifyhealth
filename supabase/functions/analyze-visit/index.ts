// Temporarily disabled: do not read or forward request contents.
Deno.serve((req) => new Response(req.method==="OPTIONS"?null:JSON.stringify({error:"FEATURE_PAUSED"}),{
 status:req.method==="OPTIONS"?204:503,
 headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Content-Type":"application/json"}
}));
