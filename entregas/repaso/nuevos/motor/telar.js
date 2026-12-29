// telar.js · Quien teje las texturas finas de detalle.js: otro hilo, de una en una, desde que se enciende el motor. Así ningún sitio espera por ellas al abrirse.
//   const telar = telarDe(lado); await telar.pide(['piedra', 'chapa'], respiro) → Map(tipo → Uint8Array)      telar.acaba()
//   adelantaTelar(lado)     empieza antes de que haya motor, mientras se lee la portada; el primer motor que pida ese lado se queda con lo hecho
// Lo que corre prisa y nadie ha empezado lo teje la página, a la vez que el otro hilo hace lo suyo. Si no hay otro hilo (o se cae, o se calla), lo teje todo la página, como antes. Sale lo mismo, byte a byte: pruebas/telar.mjs.
import { TIPOS, capa } from './detalle.js';

/** Las maneras de abrir el otro hilo, por orden: con su fichero y, si la política de la página no lo deja, con el texto de detalle.js dentro de la dirección. */
const HILOS = [
  () => new Worker(new URL('./telar-hilo.js', import.meta.url), { type: 'module' }),
  async () => new Worker('data:text/javascript,' + encodeURIComponent(await (await fetch(new URL('./detalle.js', import.meta.url))).text() + '\nonmessage = ({ data: { tipo, lado } }) => { const c = capa(tipo, lado); postMessage({ tipo, capa: c }, [c.buffer]); };'), { type: 'module' }),
];

export function crearTelar(lado, { orden = TIPOS, hilos = HILOS, paciencia = 4000 } = {}) {
  const hechas = new Map(), dadas = new Set(), cola = [...orden]; let hilo = null, en = null, avisa = null, fin = false, intento = 0;
  const suena = () => { const f = avisa; avisa = null; f?.(); }, cierra = () => { hilo?.terminate(); hilo = null; if (en) cola.unshift(en); en = null; suena(); };
  const sigue = () => { en = cola.shift() ?? null; if (en) hilo.postMessage({ tipo: en, lado }); else cierra(); };
  async function abre() {
    const como = hilos[intento++]; if (!como || fin || !cola.length) return;
    try {
      const h = await como(); if (fin) return h.terminate(); let alguna = false; hilo = h; h.onmessage = ({ data }) => { alguna = true; hechas.set(data.tipo, data.capa); en = null; sigue(); suena(); };
      h.onerror = h.onmessageerror = e => { e.preventDefault?.(); if (hilo !== h) return; cierra(); if (!alguna) abre(); }; sigue();
    } catch { hilo = null; en = null; return abre(); }
  }
  abre();
  return {
    lado, acaba() { fin = true; cola.length = 0; en = null; cierra(); },
    async pide(tipos, respiro = async () => {}) {
      const mias = new Set(tipos), falta = () => tipos.filter(t => !dadas.has(t) && !hechas.has(t)); cola.sort((a, b) => mias.has(b) - mias.has(a));   // lo que corre prisa, delante
      for (;;) {
        const f = falta(); if (!f.length) break; const libre = f.findLast(t => t !== en);
        if (libre) { const i = cola.indexOf(libre); if (i >= 0) cola.splice(i, 1); hechas.set(libre, capa(libre, lado)); await respiro(); continue; }
        const espero = en; let reloj; await new Promise(ok => { avisa = ok; reloj = setTimeout(() => { if (en === espero) cierra(); else ok(); }, paciencia); }); clearTimeout(reloj);   // si el otro hilo se queda callado, se le quita el encargo
      }
      const m = new Map(); for (const [t, c] of hechas) { m.set(t, c); dadas.add(t); } hechas.clear(); return m;   // de paso, también las que ya estén aunque no se pidan: subirlas a la tarjeta cuesta igual una que todas
    },
  };
}
let previo = null;
export const adelantaTelar = lado => { if (previo?.lado === lado) return; previo?.acaba(); previo = crearTelar(lado); };
export const telarDe = lado => { const t = previo?.lado === lado ? previo : crearTelar(lado); if (t !== previo) previo?.acaba(); previo = null; return t; };
