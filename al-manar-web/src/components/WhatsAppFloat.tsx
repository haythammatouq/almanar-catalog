"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { messages, whatsappUrl } from "@/lib/whatsapp";

export function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" width="20" height="20">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.2-.6-.4Z" />
    </svg>
  );
}

/**
 * Floating WhatsApp action. It steps aside wherever it could cover content or
 * duplicate an action: over the hero, the contact section and the footer
 * (elements marked data-wa-hide), and while a dialog is open.
 */
export function WhatsAppFloat({ locale }: { locale: Locale }) {
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const visible = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      setHidden(visible.size > 0 || document.documentElement.hasAttribute("data-dialog"));
    }, { threshold: 0.15 });
    const watch = () => document.querySelectorAll("[data-wa-hide]").forEach((el) => io.observe(el));
    watch();
    const mo = new MutationObserver(() => setHidden(visible.size > 0 || document.documentElement.hasAttribute("data-dialog")));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-dialog"] });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);

  return (
    <a
      className={`wa-float${hidden ? " is-hidden" : ""}`}
      href={whatsappUrl(messages.general[locale])}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ui.contact.whatsapp[locale]}
      tabIndex={hidden ? -1 : undefined}
      aria-hidden={hidden ? true : undefined}
    >
      <WaIcon />
    </a>
  );
}
