"use client";

import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { HeroLink } from "@/content/hero";
import { useQuery } from "@/lib/query-state";
import { BrandLink } from "../collection/BrandLink";

/**
 * A link from the first page into the rest of it: a section, the catalog filtered to one category, or a brand's
 * popup. Without JS every one is still a plain link to the right section.
 */
export function HeroGo({ to, locale: l, className, children }: { to: HeroLink; locale: Locale; className?: string; children?: ReactNode }) {
  const [, setQuery] = useQuery();
  const inner = children ?? to.text[l];
  if (to.brand) return <BrandLink id={to.brand} href="#products" className={className}>{inner}</BrandLink>;
  if (to.category) return (
    <a href="#browse" className={className} onClick={() => setQuery({ cat: to.category, q: null, brand: null, size: null })}>{inner}</a>
  );
  return <a href={`#${to.section}`} className={className}>{inner}</a>;
}
