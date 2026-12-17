/**
 * Runs in the head, before first paint: marks the page when the live 3D will run, so the still picture is never
 * shown first and then swapped (which read as the pails flickering out and back in). Same test as canRun3D.
 */
export const hero3dScript = `(function(){try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;var n=navigator.connection;if(n&&n.saveData)return;var c=document.createElement('canvas');if(c.getContext('webgl2')||c.getContext('webgl'))document.documentElement.setAttribute('data-hero3d','')}catch(e){}})();`;
