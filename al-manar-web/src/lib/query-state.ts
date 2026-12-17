"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * URL query parameters as React state, without a router round trip: works in the static export and
 * keeps deep links (?brand=…, ?v=…) shareable. Updates use history.replaceState, so the page never
 * reloads and Back still leaves the page. The server snapshot is empty (defaults on first paint).
 */
const EVENT = "am:query";
const subscribe = (cb: () => void) => {
  window.addEventListener("popstate", cb);
  window.addEventListener(EVENT, cb);
  return () => { window.removeEventListener("popstate", cb); window.removeEventListener(EVENT, cb); };
};

export function useQuery() {
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => "");
  const set = useCallback((patch: Record<string, string | null | undefined>) => {
    const params = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") params.delete(k); else params.set(k, v);
    }
    const qs = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [new URLSearchParams(search), set] as const;
}
