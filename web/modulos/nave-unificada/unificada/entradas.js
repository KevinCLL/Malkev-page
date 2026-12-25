// Las entradas del blog (posts.json, casi 1 MB). Al arrancar las piden la bitácora y el ordenador de a bordo: se bajan y se leen una sola vez.
let pedidas;
export const entradas = () => pedidas ??= fetch(new URL('../modulos/bitacora/posts.json', import.meta.url))
  .then(r => { if (!r.ok) throw new Error(`No se pudo cargar la bitácora (${r.status})`); return r.json(); })
  .catch(e => { pedidas = null; throw e; });
