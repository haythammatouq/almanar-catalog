"use client";

import { useSyncExternalStore } from "react";

/**
 * The inquiry pail: the packs a visitor collects to ask about in one WhatsApp message.
 * Only pack ids and counts, kept in this browser (localStorage); nothing is sent anywhere until the
 * visitor opens WhatsApp themselves and presses send there.
 */
export type PailItem = { id: string; n: number };
const KEY = "am-pail";
const EVENT = "am:pail";
const EMPTY: PailItem[] = [];
let cache: { raw: string | null; items: PailItem[] } = { raw: null, items: EMPTY };

function read(): PailItem[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (raw === cache.raw) return cache.items;
  let items: PailItem[] = EMPTY;
  try {
    const parsed = JSON.parse(raw ?? "[]");
    if (Array.isArray(parsed)) items = parsed.filter((x) => typeof x?.id === "string" && Number.isInteger(x?.n) && x.n > 0).map((x) => ({ id: x.id, n: Math.min(x.n, 999) }));
  } catch { /* ignore a broken value */ }
  cache = { raw, items };
  return items;
}

function write(items: PailItem[]) {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private mode */ }
  dispatchEvent(new Event(EVENT));
}

export const pail = {
  add(id: string) {
    const items = read();
    const hit = items.find((x) => x.id === id);
    write(hit ? items.map((x) => (x.id === id ? { ...x, n: Math.min(x.n + 1, 999) } : x)) : [...items, { id, n: 1 }]);
  },
  set(id: string, n: number) {
    write(n > 0 ? read().map((x) => (x.id === id ? { ...x, n: Math.min(n, 999) } : x)) : read().filter((x) => x.id !== id));
  },
  clear() { write([]); },
};

function subscribe(cb: () => void) {
  addEventListener(EVENT, cb);
  addEventListener("storage", cb);
  return () => { removeEventListener(EVENT, cb); removeEventListener("storage", cb); };
}

export function usePail(): PailItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
