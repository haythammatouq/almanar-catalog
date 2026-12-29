"use client";

import { useSyncExternalStore } from "react";

/**
 * Light (daylight, the default) and dark (obsidian) modes on html[data-theme].
 * The server renders data-theme="light"; themeBootScript runs in <head> before first
 * paint and applies a saved choice, so the page never flashes the wrong mode.
 */
export type Mode = "dark" | "light";
const KEY = "am-theme";
const EVENT = "am-theme";

const read = (): Mode => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

export function useTheme(): Mode {
  return useSyncExternalStore(subscribe, read, () => "light");
}

export function setTheme(mode: Mode) {
  const apply = () => {
    document.documentElement.dataset.theme = mode;
    try { localStorage.setItem(KEY, mode); } catch { /* private mode: the choice lasts for this page only */ }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "light" ? "#F3EEE6" : "#0B0A09");
    window.dispatchEvent(new Event(EVENT));
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !reduce) doc.startViewTransition(apply);
  else apply();
}
