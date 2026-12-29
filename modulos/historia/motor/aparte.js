// aparte.js · Cuentas largas en otro hilo, para que estén hechas cuando hagan falta: las de un sitio, mientras dura el viaje.
//   const cuentas = aparte(new URL('./umbra/cuentas.js', import.meta.url), () => import('./umbra/cuentas.js'));
//   cuentas.pide('lejos', 1024)              empieza ya, sin esperar. Al cargar el fichero del sitio, que es cuando arranca el viaje
//   await cuentas.da('lejos', 1024)          lo pedido antes o, si no se pidió, lo pide ahora. Se da una vez y no se guarda
// El módulo tiene que ser solo de números: ni three ni página. Sus funciones pueden tardar (async) y lo que devuelven, listas de números y objetos sencillos, viaja sin copiarse.
// Si no hay otro hilo, o se cae, o se calla, lo hace la página con el mismo módulo, y sale lo mismo. Entonces cada función recibe además, al final, `cuentas.respiro`: con él suelta la página de vez en cuando.
export function aparte(url, enPagina, { paciencia = 20000, caduca = 240000, abre = () => new Worker(new URL('./aparte-hilo.js', import.meta.url), { type: 'module' }) } = {}) {
  const hechas = new Map(), esperan = new Map(); let hilo = null, roto = false, n = 0;
  const cierra = () => { hilo?.terminate(); hilo = null; }, falla = () => { roto = true; cierra(); for (const f of esperan.values()) f(null); esperan.clear(); };
  function manda(nombre, args) {
    if (roto) return Promise.resolve(null);
    try { if (!hilo) { hilo = abre(); hilo.onmessage = ({ data: { id, r, mal } }) => { const f = esperan.get(id); esperan.delete(id); if (mal) console.warn('[aparte]', String(url).split('/').slice(-2).join('/'), mal); f?.(mal ? null : { r }); if (!esperan.size) cierra(); }; hilo.onerror = hilo.onmessageerror = e => { e.preventDefault?.(); falla(); }; } const id = ++n; return new Promise(ok => { esperan.set(id, ok); hilo.postMessage({ id, url: String(url), nombre, args }); }); } catch { falla(); return Promise.resolve(null); }
  }
  const clave = (nombre, args) => nombre + JSON.stringify(args), A = {
    respiro: null,
    pide(nombre, ...args) { const k = clave(nombre, args); if (!hechas.has(k)) hechas.set(k, { p: manda(nombre, args), reloj: setTimeout(() => hechas.delete(k), caduca) }); return A; },   // si al final no se llega al sitio, no se queda en memoria
    async da(nombre, ...args) { const k = clave(nombre, args), hecha = hechas.get(k), p = hecha ? hecha.p : manda(nombre, args); clearTimeout(hecha?.reloj); hechas.delete(k); let reloj; const r = await Promise.race([p, new Promise(ok => { reloj = setTimeout(() => { falla(); ok(null); }, paciencia); })]); clearTimeout(reloj); return r ? r.r : (await enPagina())[nombre](...args, ...(A.respiro ? [A.respiro] : [])); },
    olvida() { for (const h of hechas.values()) clearTimeout(h.reloj); hechas.clear(); if (esperan.size) falla(); roto = false; },
  }; return A;
}
