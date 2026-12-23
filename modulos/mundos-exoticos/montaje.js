// montaje.js · Extensión de los mundos exóticos para La Malkevnia unificada
// Contrato: /mnt/project-files/malkevnia-unificada/CONTRATO.md  (export default async function montar(M))
//
// Qué hace al montarse:
//   1. Publica la API en M.exoticos (generatePlanet, planetSpec, EXOTIC_TYPES, REGISTRO_EXOTICOS… + abrir/cerrar).
//   2. Si el generador de planetas v2 está disponible (M.planetasProcedurales.registerPlanetTypes o
//      globalThis.PlanetasProcedurales.registerPlanetTypes), registra los tipos exóticos para que cualquier
//      semilla del universo pueda caer en uno (~35 % del total).
//   3. Añade el modo a pantalla completa «cartografia» (atlas de mundos exóticos) con su propio renderer,
//      que se libera al salir. Se abre con M.exoticos.abrir({ semilla, tipo }) o con los comandos del
//      ordenador de a bordo: atlas, cartografia, exoticos (admite una semilla: «atlas k3x9q2»).
// No crea AudioContext ni captura teclas mientras el modo está cerrado.

import * as API from './mundos-exoticos.js';
import { crearVisor } from './visor.js';

const COMANDOS = new Set(['atlas', 'cartografia', 'cartografía', 'exoticos', 'exóticos', 'mundos']);

export default async function montar(M) {
  let visor = null;
  let previo = null;
  const offs = [];

  function emitir(evento, detalle) {
    if (M.bus?.emit) M.bus.emit(evento, detalle);
    else window.dispatchEvent(new CustomEvent('malkevnia:' + evento, { detail: detalle }));
  }

  function abrir({ semilla, tipo } = {}) {
    if (visor) { if (semilla) visor.mostrar(semilla, tipo); return visor; }
    previo = M.modos?.actual ?? 'nave';
    M.suspend?.();
    M.movil?.setEnabled?.(false);
    emitir('mode', { mode: 'cartografia', id: semilla || null, prev: previo });
    M.audio?.ambiente?.('espacio');
    visor = crearVisor(document.body, {
      modo: 'nave',
      calidad: M.calidad?.() || 'alta',
      semilla: semilla || API.randomSeed(),
      tipo: tipo || undefined,
      alCerrar: cerrar,
      onMundo: (meta) => emitir('scan', { seed: meta.seed, name: meta.nombre, type: meta.tipo, exotico: true }),
    });
    return visor;
  }

  function cerrar() {
    if (!visor) return;
    visor.dispose();
    visor = null;
    emitir('mode', { mode: 'nave', id: null, prev: 'cartografia' });
    M.movil?.setEnabled?.(true);
    M.resume?.();
  }

  // 1. API pública
  M.exoticos = { ...API, abrir, cerrar, get abierto() { return !!visor; } };

  // 2. Registro en el generador de planetas (si ya existe o cuando aparezca)
  let registrado = false;
  function intentarRegistro() {
    if (registrado) return true;
    const reg = M.planetasProcedurales?.registerPlanetTypes || globalThis.PlanetasProcedurales?.registerPlanetTypes;
    if (typeof reg !== 'function') return false;
    try { reg(API.REGISTRO_EXOTICOS); registrado = true; } catch (e) { console.warn('[mundos-exoticos] no se pudo registrar en planetas.js:', e); }
    return registrado;
  }
  if (!intentarRegistro()) {
    for (const ev of ['modules', 'loaded']) {
      const fn = () => intentarRegistro();
      window.addEventListener('malkevnia:' + ev, fn);
      offs.push(() => window.removeEventListener('malkevnia:' + ev, fn));
    }
  }

  // 3. Comandos del ordenador de a bordo
  const alComando = (e) => {
    const { name, args } = e.detail || {};
    if (!name || !COMANDOS.has(String(name).toLowerCase())) return;
    const a = Array.isArray(args) ? args : String(args || '').split(/\s+/).filter(Boolean);
    const sem = a[0];
    const tipo = a.find(x => API.EXOTIC_TYPES[x]);
    abrir({ semilla: sem && !API.EXOTIC_TYPES[sem] ? sem : undefined, tipo });
  };
  window.addEventListener('malkevnia:command', alComando);
  offs.push(() => window.removeEventListener('malkevnia:command', alComando));

  // Ajustes en el menú de pausa: acceso directo al atlas
  if (M.pausa?.seccion) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Abrir el atlas de mundos exóticos';
    b.addEventListener('click', () => abrir());
    M.pausa.seccion('Cartografía de lo imposible', b);
  }

  return {
    dispose() {
      cerrar();
      for (const f of offs) f();
      if (M.exoticos?.abrir === abrir) delete M.exoticos;
    },
  };
}
