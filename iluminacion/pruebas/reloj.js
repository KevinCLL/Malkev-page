// Se mete en la página antes que nada: los fotogramas se piden a mano (__paso) y el reloj avanza lo que se le diga, tarde lo que tarde la máquina.
(() => {
  const real = performance.now.bind(performance); let virt = null; performance.now = () => virt ?? real(); window.__real = real;
  const cola = new Map(); let id = 0; const cancela = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = f => { cola.set(++id, f); return -id; }; window.cancelAnimationFrame = i => { if (i < 0) cola.delete(-i); else cancela(i); };
  const p1 = new Uint8Array(4), alDia = () => { const g = (window.Malkevnia?.renderer || window.__demo?.renderer)?.getContext?.(); if (!g || g.isContextLost()) return; const f = g.getParameter(g.READ_FRAMEBUFFER_BINDING); g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p1); g.bindFramebuffer(g.READ_FRAMEBUFFER, f); };
  window.__virtual = v => { virt = v ? real() : null; }; window.__alDia = alDia;
  window.__paso = async (dt = 1000 / 60) => { if (virt !== null) virt += dt; const l = [...cola.values()], t = performance.now(), t0 = real(); cola.clear(); for (const f of l) try { f(t); } catch (e) { console.error('fotograma: ' + (e?.stack || e)); } alDia(); const ms = real() - t0; await new Promise(r => setTimeout(r, 0)); return ms; };
})();
