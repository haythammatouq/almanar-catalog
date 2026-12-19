/** Runs in the head, before first paint: marks the page as scripted, so script-only blocks never flash without JS. */
export const jsScript = `document.documentElement.setAttribute('data-js','')`;
