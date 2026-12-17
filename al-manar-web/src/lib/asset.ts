/**
 * The path the site is served under. Empty locally and on a root domain; "/almanar-catalog" for the
 * GitHub Pages build (set by NEXT_PUBLIC_BASE_PATH in the Pages workflow). Next's <Link>, router and
 * next/image add it themselves; plain <a>, <img>, fetch/loader URLs and CSS url()s go through asset().
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (path: string) => `${BASE_PATH}${path}`;

/** Media used from CSS, exposed as custom properties so the stylesheet stays path-agnostic. */
export const cssMediaVars = `:root{--img-office:url("${asset("/media/v10/office.webp")}");--img-pour-poster:url("${asset("/media/v10/pour_poster.webp")}");--img-room:url("${asset("/media/v10/room-stand.webp")}");--img-room-sm:url("${asset("/media/v10/room-stand_1280.webp")}");--img-room-mask:url("${asset("/media/v10/room-stand_mask.webp")}")}`;
