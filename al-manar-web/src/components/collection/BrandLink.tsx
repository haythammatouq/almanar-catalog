"use client";

import type { ReactNode } from "react";
import { modalHost, openBrand } from "./product-modal";

/** A link to a brand's page that, with the popup mounted, opens the brand's popup on this page instead. */
export function BrandLink({ id, href, className, style, children }: { id: string; href: string; className?: string; style?: React.CSSProperties; children: ReactNode }) {
  return (
    <a href={href} className={className} style={style}
      onClick={(e) => { if (!modalHost.active() || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openBrand(id); }}>
      {children}
    </a>
  );
}
