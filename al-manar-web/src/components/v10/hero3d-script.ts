/**
 * Runs in the head, before first paint: marks the page when the live 3D will run, so the still picture is never
 * shown first and then swapped (which read as the pails flickering out and back in). Same test as canRun3D.
 */
export const hero3dScript = `(function(){try{var d=document.documentElement;d.setAttribute('data-js','');if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;var n=navigator.connection;if(n&&n.saveData)return;if('WebGLRenderingContext' in window)d.setAttribute('data-hero3d','')}catch(e){}})();`;
