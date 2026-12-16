"use client";

import dynamic from "next/dynamic";

/**
 * Loads the Design Studio on the client only. The layout renders this only in development
 * (or a preview build with NEXT_PUBLIC_AM_STUDIO=1), so public production bundles never include it.
 */
const DesignStudio = dynamic(() => import("./DesignStudio").then((m) => m.DesignStudio), { ssr: false });

export function StudioLoader() {
  return <DesignStudio />;
}

/** Applies saved studio tokens before first paint (development / preview only). */
export const studioBootScript = `(function(){try{var s=JSON.parse(localStorage.getItem('am-studio')||'null');if(!s||s.v!==2||typeof s.css!=='string')return;var el=document.createElement('style');el.id='am-studio-css';el.textContent=s.css;document.head.appendChild(el)}catch(e){}})();`;
