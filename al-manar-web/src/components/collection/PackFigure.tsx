import type { CSSProperties } from "react";
import type { Locale } from "@/i18n/config";
import { packImage, packLabel, packName, packScale, type CollectionProduct, type Pack } from "@/data/collection";

/**
 * One pack standing on the stage floor at its relative scale. The image is the supplied square PNG
 * (as a WebP copy), never cropped: it is sized so the visible pack is `scale` of the stage's tallest
 * pack, and shifted so the pack's own base sits on the floor line. Geometry runs on container units
 * of the nearest `.pk-stage`.
 */
export function PackFigure({ product, pack, locale, size = "small", priority = false, className = "", sizes, scale }: {
  product: CollectionProduct; pack: Pack; locale: Locale; size?: "small" | "large"; priority?: boolean; className?: string; sizes?: string; scale?: number;
}) {
  const img = packImage(pack);
  const style = {
    "--s": scale ?? packScale(pack), "--bx": pack.box.x, "--by": pack.box.y, "--bw": pack.box.w, "--bh": pack.box.h,
  } as CSSProperties;
  const alt = locale === "ar"
    ? `عبوة ${packName(product, pack, "ar")} — ${packLabel(pack, "ar")}`
    : `${packName(product, pack, "en")} pack — ${packLabel(pack, "en")}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static export, pre-sized WebP copies
    <img
      className={`pk-fig ${className}`}
      style={style}
      src={size === "large" ? img.large : img.small}
      srcSet={size === "large" ? `${img.small} 480w, ${img.large} 1200w` : undefined}
      sizes={size === "large" ? sizes ?? "(max-width: 900px) 90vw, 46vw" : undefined}
      width={size === "large" ? 1200 : 480}
      height={size === "large" ? 1200 : 480}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      draggable={false}
    />
  );
}
