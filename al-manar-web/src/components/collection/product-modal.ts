/**
 * The product popup's state lives in the URL (?p=slug&v=pack), so a view inside the page is still a
 * shareable link. Opening pushes a history entry (Back closes the popup); closing pops it, or clears the
 * two parameters when the page was opened on such a link. Links to product pages turn into the popup
 * only while a <ProductModal /> is mounted (hosts > 0); without JS they stay ordinary links.
 */
const EVENT = "am:query"; // the event useQuery() listens to
let hosts = 0;

export const modalHost = {
  add() { hosts++; },
  remove() { hosts--; },
  active: () => hosts > 0,
};

const PRODUCT = /^\/(?:ar|en)\/products\/([^/?#]+)(?:\?v=([^&#]+))?$/;
const NOT_PRODUCTS = new Set(["brands", "warehouse", "print"]);

/** The product and pack a catalog link points to, or null for any other link. */
export function productOf(href: string): { slug: string; v: string | null } | null {
  const m = PRODUCT.exec(href);
  if (!m || NOT_PRODUCTS.has(m[1])) return null;
  return { slug: decodeURIComponent(m[1]), v: m[2] ? decodeURIComponent(m[2]) : null };
}

export function openProduct(slug: string, v: string | null = null) {
  const params = new URLSearchParams(window.location.search);
  const already = params.has("p");
  params.set("p", slug);
  if (v) params.set("v", v); else params.delete("v");
  const url = `${window.location.pathname}?${params}${window.location.hash}`;
  // A product opened from inside the popup (a related product) replaces it: one Back still closes.
  if (already) window.history.replaceState(window.history.state, "", url);
  else window.history.pushState({ ...(window.history.state ?? {}), amModal: true }, "", url);
  window.dispatchEvent(new Event(EVENT));
}

/** A brand's popup (?b=brand-id): every product of the brand. A product opened from it stacks on top, so Back returns to the brand. */
export function openBrand(id: string) {
  const params = new URLSearchParams(window.location.search);
  params.delete("p"); params.delete("v");
  params.set("b", id);
  window.history.pushState({ ...(window.history.state ?? {}), amModal: true }, "", `${window.location.pathname}?${params}${window.location.hash}`);
  window.dispatchEvent(new Event(EVENT));
}

export function closeProduct() {
  if ((window.history.state as { amModal?: boolean } | null)?.amModal) { window.history.back(); return; }
  const params = new URLSearchParams(window.location.search);
  // the top layer goes: the product, then the brand under it
  if (params.has("p")) { params.delete("p"); params.delete("v"); } else params.delete("b");
  const qs = params.toString();
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
  window.dispatchEvent(new Event(EVENT));
}
