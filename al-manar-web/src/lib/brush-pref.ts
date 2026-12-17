/**
 * The brush cursor is the visitor's choice: off by default, on with a colour they pick.
 * Kept in localStorage ("am-brush": the colour, or absent for off); "am:brush" tells listeners.
 */
const KEY = "am-brush";
const EVENT = "am:brush";

export const brushColours = ["#E9A23B", "#C8553D", "#1F8A84", "#3B55C4", "#7E8A3A", "#F3EDE3"];

export function getBrush(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
export function setBrush(colour: string | null) {
  try { if (colour) localStorage.setItem(KEY, colour); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT));
}
export function onBrush(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}
