import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function usePlusAccess(userId: string | undefined, authLoading: boolean) {
  const [state, setState] = useState<{id:string;paid:boolean;error:boolean}|null>(null);
  useEffect(() => {
    let active = true;
    setState(null);
    if (!userId || authLoading) return;
    supabase.from("subscriptions").select("tier,status").eq("user_id",userId).maybeSingle()
      .then(({data,error}) => { if(active) setState({id:userId,paid:!error && data?.status==="active" && ["tier1","tier2"].includes(data.tier),error:!!error}); }).catch(()=>{if(active)setState({id:userId,paid:false,error:true});});
    return () => { active=false; };
  },[userId,authLoading]);
  return { paid:!!userId && state?.id===userId && state.paid, loading:authLoading || (!!userId && state?.id!==userId), error:!!userId && state?.id===userId && state.error };
}
