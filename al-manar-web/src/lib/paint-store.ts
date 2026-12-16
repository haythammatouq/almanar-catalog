"use client";

import { useSyncExternalStore } from "react";
import { colorById, type PaletteColor } from "@/content/palette";

/**
 * The visitor's chosen colour, shared by every colour surface on the page (the light wall,
 * the pour, both pickers): choose it once, see it everywhere. In memory only.
 */
export const DEFAULT_PAINT = "earth-06"; // terracotta
let current = DEFAULT_PAINT;
const subs = new Set<() => void>();

export function setPaint(id: string) {
  if (id === current || !colorById(id)) return;
  current = id;
  subs.forEach((f) => f());
}

export function getPaint(): PaletteColor {
  return colorById(current)!;
}

export function subscribePaint(cb: () => void) {
  subs.add(cb);
  return () => { subs.delete(cb); };
}

export function usePaint(): PaletteColor {
  const id = useSyncExternalStore(subscribePaint, () => current, () => DEFAULT_PAINT);
  return colorById(id)!;
}
