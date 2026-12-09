"use client";
import { useCallback, useEffect, useState } from "react";
import type { ApiResponse } from "@/lib/api/types";

export const SUPPORT_CHANGED = "smartdoc:support-changed";
export const notifySupportChanged = () => window.dispatchEvent(new Event(SUPPORT_CHANGED));

/** One bounded read at a time per mounted view; drafts are owned by callers. */
export function useSupportData<T>(loader: () => Promise<ApiResponse<T>>, listen = false) {
  const [data,setData] = useState<T|null>(null);
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(true);
  const [revision,setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value=>value+1),[]);
  useEffect(()=>{
    let active=true, running=false;
    async function load() {
      if(running || document.visibilityState!=="visible") return;
      running=true;setLoading(true);
      try {
        const response=await loader();
        if(!active)return;
        if(response.success && response.data!=null) {setData(response.data);setError("");}
        else {setData(null);setError(response.message || "Gagal memuat pusat bantuan.");}
      } catch {
        if(active){setData(null);setError("Gagal memuat pusat bantuan. Coba kembali.");}
      } finally {running=false;if(active)setLoading(false);}
    }
    void load();
    const onVisible=()=>{if(document.visibilityState==="visible")void load();};
    const timer=setInterval(onVisible,30_000);
    document.addEventListener("visibilitychange",onVisible);
    if(listen)window.addEventListener(SUPPORT_CHANGED,onVisible);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",onVisible);window.removeEventListener(SUPPORT_CHANGED,onVisible);};
  },[loader,revision,listen]);
  return {data,error,loading,refresh};
}
