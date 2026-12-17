"use client";

import Link from "next/link";
import type { ComponentProps, MouseEvent } from "react";
import { launch } from "./flight";
import { modalHost, openProduct, productOf } from "../product-modal";

/**
 * A link to a product that sends the pack flying. Where the product popup is mounted, the product opens
 * in it on the same page; otherwise the link goes to the product page. The pack is the lit image inside
 * the nearest [data-fly-root] (or inside the link). Modified clicks (new tab, etc.) are left alone.
 */
export function FlyLink({ pack, onClick, ...props }: ComponentProps<typeof Link> & { pack: string }) {
  const fly = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const root = e.currentTarget.closest("[data-fly-root]") ?? e.currentTarget;
    launch(root.querySelector<HTMLImageElement>("img.pk-fig.is-on"), pack);
    const target = typeof props.href === "string" ? productOf(props.href) : null;
    if (target && modalHost.active()) {
      e.preventDefault();
      openProduct(target.slug, target.v);
    }
  };
  return <Link {...props} onClick={fly} />;
}
