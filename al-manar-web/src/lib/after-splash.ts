/**
 * Heavy start-up work (a WebGL renderer: the first one starts the GPU process, which can take a second)
 * waits until the splash has gone and the page has a quiet moment, so it never holds the splash up.
 * Returns a cancel function.
 */
export function afterSplash(run: () => void): () => void {
  const d = document.documentElement;
  let idle = 0, timer = 0;
  const go = () => {
    const ric = window.requestIdleCallback;
    if (ric) idle = ric(run, { timeout: 500 }); else timer = window.setTimeout(run, 120);
  };
  if (!d.hasAttribute("data-splash")) { go(); return () => { if (idle) cancelIdleCallback(idle); clearTimeout(timer); }; }
  const mo = new MutationObserver(() => { if (!d.hasAttribute("data-splash")) { mo.disconnect(); timer = window.setTimeout(go, 150); } });
  mo.observe(d, { attributes: true, attributeFilter: ["data-splash"] });
  return () => { mo.disconnect(); clearTimeout(timer); if (idle) cancelIdleCallback(idle); };
}
