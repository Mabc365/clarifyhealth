// Temporary privacy hold. No input is forwarded, persisted or charged.
export default async function handler(req:any,res:any){
  res.setHeader("Cache-Control","no-store");
  return res.status(req.method==="POST"?503:405).json({error:"FEATURE_PAUSED",message:"AI tools are temporarily unavailable during privacy infrastructure review."});
}
