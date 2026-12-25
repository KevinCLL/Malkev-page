// Lo que se hace a ratos perdidos (requestIdleCallback) espera a `__soltarRatos()`: es lo que pasa en un ordenador que no da abasto.
(() => {
  const pedir = window.requestIdleCallback; if (!pedir) return; const espera = []; let suelto = false;
  window.requestIdleCallback = (f, o) => { if (suelto) return pedir.call(window, f, o); espera.push([f, o]); return 0; };
  window.__soltarRatos = () => { suelto = true; for (const [f, o] of espera.splice(0)) pedir.call(window, f, o); };
})();
