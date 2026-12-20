import { useEffect, useState } from "react";
import { parsePartnerSnapshot, type PartnerSnapshot } from "./partner-feed";
import { merchantFeedBase } from "./merchant-intake";

const base = merchantFeedBase(import.meta.env.VITE_PARTNER_FEED_URL, window.location.href);
const endpoint = base ? base + "/snapshot" : null;
export function usePartnerFeed(enabled = true) {
  const [snapshot, setSnapshot] = useState<PartnerSnapshot | null>(null);
  const [status, setStatus] = useState<"disabled" | "loading" | "ready" | "unavailable">(endpoint && enabled ? "loading" : "disabled");
  useEffect(() => {
    if (!endpoint || !enabled) return;
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (busy) return;
      busy = true;
      try {
        const response = await fetch(endpoint!, { signal: controller.signal, cache: "no-store", credentials: "omit" });
        if (!response.ok) throw new Error("feed unavailable");
        const data = parsePartnerSnapshot(await response.json());
        if (!controller.signal.aborted) { setSnapshot(data); setStatus("ready"); }
      } catch {
        if (!controller.signal.aborted) { setSnapshot(null); setStatus("unavailable"); }
      } finally { busy = false; }
    }
    void refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [enabled]);
  return { snapshot, status };
}
