// montaje.js · Extensión para La Malkevnia unificada: mundos exóticos
// Sigue /mnt/project-files/malkevnia-unificada/CONTRATO.md (secciones 2, 4 y 5).
//
//   1. Registra los tipos exóticos en planetas-procedurales/planetas.js: desde ese momento cualquier semilla
//      del universo (cartografía estelar incluida) puede caer en uno de ellos (~35 % de los planetas).
//   2. Modo a pantalla completa «atlas» con M.modos.entrar: la capa hace el fundido, para la nave, cambia el
//      audio a 'espacio' y emite `mode` y `modeready`. El visor trae su propio botón de volver, su Esc (primero
//      cierra lo que haya abierto y después sale) y su resolución adaptable (rendimientoPropio).
//   3. Consola en el puente: la delantera de babor (x1 − 2,3 · cz − 4,4) gana un tiovivo de mundos
//      holográficos y una interacción. No añade colisiones. Si el sitio está ocupado, busca otro o no se pone.
//   4. Órdenes del ordenador (atlas, exoticos, mundos + semilla o tipo), botón en el menú de pausa y enlace
//      directo #atlas o #atlas-<tipo>--<semilla>.
//
// Qué deja en M:  M.exoticos = { …API del módulo, abrir({ clave | tipo, semilla }) → Promise, cerrar(), abierto, visor }
// No crea AudioContext ni escucha teclas mientras el atlas está cerrado. El visor solo se descarga al abrirlo.

import * as API from './mundos-exoticos.js';

const MODO = 'atlas';
const COMANDOS = new Set(['atlas', 'exoticos', 'exóticos', 'mundos']);
// Con la cortina de la nave opaca del todo, Chrome se ahorra dibujar lo que tapa, y compila lo suyo para los paneles (el cristal esmerilado, los fundidos) justo cuando
// se abre: en Windows la imagen se para unos 100 ms. Mientras el visor los ensaya se deja un pelo menos opaca: se ve igual de negra y ya los dibuja. Con `important`,
// para ganar a html.mk-negro, que es como la deja la nave al embarcar con un destino o al ir de un sitio a otro.
const traslucir = (si) => {
  const f = document.getElementById('fade'); if (!f || !(f.style.opacity > 0.9 && getComputedStyle(f).opacity > 0.9)) return; // echada del todo: ni a medio echar, ni abriéndose porque ya nos vamos
  const antes = f.style.transition; f.style.transition = 'none'; f.style.setProperty('opacity', si ? 0.996 : 1, si ? 'important' : ''); getComputedStyle(f).opacity; f.style.transition = antes;
};
const pintado = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r); }); }); // tras el próximo fotograma

export default async function montar(M) {
  let visor = null;          // el visor vivo, mientras dura el modo
  let abierto = null;        // promesa del modo en curso (se resuelve al volver a la nave)
  let salirModo = null, seVa = false; // seVa: el visor ya se ha soltado y la nave aún no ha dado la vuelta por acabada
  const offs = [];
  const escuchar = (ev, fn, una = false) => {
    const f = (e) => fn(e?.detail ?? {});
    window.addEventListener('malkevnia:' + ev, f, { once: una });
    offs.push(() => window.removeEventListener('malkevnia:' + ev, f));
  };
  const emitir = (ev, d) => { if (M.bus?.emit) M.bus.emit(ev, d); else window.dispatchEvent(new CustomEvent('malkevnia:' + ev, { detail: d })); };

  /* ---------- 1 · Los tipos exóticos, en el generador de planetas ---------- */
  try {
    const P = M.planetasProcedurales?.registerPlanetTypes ? M.planetasProcedurales : await import('../planetas-procedurales/planetas.js');
    P.registerPlanetTypes(API.REGISTRO_EXOTICOS);
  } catch (e) { console.warn('[mundos-exoticos] los planetas del universo seguirán siendo los de siempre:', e?.message || e); }

  /* ---------- 2 · El atlas ---------- */
  // Acepta una clave («coralino--a1», «malkev», «coralino») o { tipo, semilla }.
  function leer({ clave, tipo, semilla, seed } = {}) {
    let s = semilla ?? seed ?? null, t = tipo ?? null;
    if (clave) {
      const partes = String(clave).trim().split('--');
      if (API.EXOTIC_TYPES[partes[0].toLowerCase()]) { t = partes.shift().toLowerCase(); s = partes[0] ?? null; } else s = partes[0];
    }
    if (t && !API.EXOTIC_TYPES[t]) t = null;
    return s || t ? { tipo: t || undefined, seed: s || undefined } : null;
  }

  function abrir(op = {}) {
    const destino = leer(typeof op === 'string' ? { clave: op } : op);
    if (visor) { if (destino) visor.irA({ ...destino, seed: destino.seed || API.randomSeed() }); return abierto; }
    if (abierto) return seVa ? abierto.then(() => abrir(op)) : abierto; // todavía cerrándose: se abre al acabar. O ya entrando (fundido en curso)
    seVa = false;
    // El visor se empieza a levantar ya, en una caja que aún no está en la página, mientras la pantalla se funde a negro: es más de medio segundo que
    // no se espera después. El primer mundo llega cuando se abre el telón, para que se le vea venir.
    const caja = document.createElement('div'); caja.style.cssText = 'position:absolute;inset:0';
    let previo = null, fuera = false, abrirTelon; const telon = new Promise((r) => { abrirTelon = r; });
    const viene = Promise.all([import('./visor.js'), pintado()]).then(([{ crearVisor }]) => {
      if (fuera) return null;
      previo = crearVisor(caja, { modo: 'nave', calidad: M.calidad?.() ?? 'alta', ...(destino || {}), telon: () => telon, alEnsayar: traslucir, alCerrar: () => salirModo?.() });
      return previo.listo;
    }); viene.catch(() => {}); // si falla, se entera quien lo espera, más abajo
    const crear = async (contenedor) => { contenedor.append(caja); visor = previo; await viene; visor = previo; };
    const empezar = () => setTimeout(abrirTelon, 350); // el fundido ya se está abriendo
    const fin = () => { fuera = seVa = true; previo?.dispose(); visor = previo = null; salirModo = null; };

    if (M.modos?.entrar) {
      abierto = Promise.resolve(M.modos.entrar(MODO, {
        ambiente: 'espacio', lienzo: false, botonSalir: false, salirConEsc: false, idDestino: typeof op === 'string' ? op : op.clave ?? null,
        crear: async ({ contenedor, salir }) => {
          let saliendo = false;
          salirModo = () => { if (!saliendo) { saliendo = true; salir(); } };
          await crear(contenedor); if (!contenedor.isConnected) return new Promise(() => {}); // se han arrepentido mientras cargaba: la nave ya está a otra cosa y no tiene que anunciar un modo que no se ha abierto
          return { rendimientoPropio: true, visor, start: empezar, dispose: fin };
        },
      })).catch((e) => { console.warn('[mundos-exoticos]', e); }).finally(() => { fin(); abierto = null; });
      return abierto;
    }

    // A mano: nave sin capa unificada
    const capa = document.createElement('div');
    capa.style.cssText = 'position:fixed;inset:0;z-index:30;background:#07050f';
    document.body.appendChild(capa);
    M.suspend?.(); M.movil?.setEnabled?.(false);
    if (M.setMode) M.setMode(MODO, null); else emitir('mode', { mode: MODO, id: null, prev: 'nave' });
    M.audio?.ambiente?.('espacio');
    abierto = new Promise((resolver) => {
      salirModo = () => {
        fin(); capa.remove(); abierto = null;
        if (M.setMode) M.setMode('nave', M.lastRoom?.id ?? null); else emitir('mode', { mode: 'nave', id: null, prev: MODO });
        M.movil?.setEnabled?.(true); M.resume?.(); resolver();
      };
    });
    crear(capa).then(empezar, (e) => { console.warn('[mundos-exoticos]', e); salirModo?.(); });
    return abierto;
  }
  const cerrar = () => salirModo?.();

  /* ---------- 4 · Órdenes, menú de pausa y enlace directo ---------- */
  escuchar('command', ({ name, args }) => {
    if (!COMANDOS.has(String(name ?? '').toLowerCase())) return;
    const a = (Array.isArray(args) ? args : String(args ?? '').split(/\s+/)).filter(Boolean);
    const tipo = a.find((x) => API.EXOTIC_TYPES[x]), resto = a.filter((x) => x !== tipo).join('-');
    abrir(tipo ? { tipo, semilla: resto || undefined } : resto ? { clave: resto } : {});
  });
  escuchar('destino', ({ modo, id }) => { if (modo === MODO) abrir(id ? { clave: id } : {}); });
  // El enlace directo lo lee la capa unificada, que avisa con `destino`. Leerlo también aquí abriría dos veces: en un equipo rápido el atlas ya está abierto a los 500 ms, y saltaría a otro mundo.
  if (!M.modos?.entrar) try { // en corto, sin «=», que es lo que deja pasar el visor de Artifacts
    const m = /^atlas(?:-(.+))?$/i.exec(decodeURIComponent(location.hash.replace(/^#/, '')).trim());
    if (m) escuchar('start', () => setTimeout(() => abrir(m[1] ? { clave: m[1] } : {}), 500), true);
  } catch { /* hash ilegible: sin enlace */ }
  if (M.pausa?.seccion) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn ghost'; b.textContent = 'Abrir el atlas';
    b.addEventListener('click', () => { const p = document.getElementById('pause'); if (p && !p.hidden) { p.hidden = true; emitir('pause', { paused: false }); } abrir(); });
    M.pausa.seccion('Atlas de mundos exóticos', b);
  }

  /* ---------- 3 · Consola del puente ---------- */
  let consola = null;
  try { consola = await montarConsola(M, () => abrir()); } catch (e) { console.warn('[mundos-exoticos] consola del puente:', e); }

  const { ...api } = API;
  M.exoticos = Object.defineProperties({ ...api, abrir, cerrar, consola }, {
    abierto: { get: () => !!visor, enumerable: true }, visor: { get: () => visor, enumerable: true },
  });
  const mia = M.exoticos;

  return {
    dispose() {
      cerrar(); consola?.quitar();
      for (const f of offs) f();
      if (M.exoticos === mia) delete M.exoticos;
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Consola del puente: tres mundos imposibles en un tiovivo de luz     */
/* ------------------------------------------------------------------ */
async function montarConsola(M, abrir) {
  const THREE = M.THREE, r = M.rooms?.puente;
  if (!THREE || !r || typeof M.registerModule !== 'function') return null;
  const ocupado = (x, z) => (globalThis.__nave?.interact || []).some((it) => Math.hypot(it.x - x, it.z - z) < Math.max(1.6, (it.r || 1.5) * 0.85));
  const cz = r.cz ?? (r.z0 + r.z1) / 2, cx = r.cx ?? (r.x0 + r.x1) / 2;
  const h = [
    { x: r.x1 - 2.3, z: cz - 4.4, usar: { x: r.x1 - 3.2, z: cz - 4.4 }, y: 1.62 },
    { x: r.x1 - 1.95, z: cz - 2.2, usar: { x: r.x1 - 2.9, z: cz - 2.2 }, y: 1.62 },
    { x: cx + 1.5, z: r.z0 + 0.9, usar: { x: cx + 1.5, z: r.z0 + 1.9 }, y: 1.35 },
  ].find((p) => !ocupado(p.usar.x, p.usar.z));
  if (!h) return null;

  const cosas = [], t3 = (o) => (cosas.push(o), o);
  const luz = (color, opacity) => t3(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const holo = new THREE.Group(), tiovivo = new THREE.Group();
  holo.add(tiovivo); tiovivo.scale.setScalar(1.35);
  const malla = (g, m, ...hijos) => { const o = new THREE.Mesh(t3(g), m); if (hijos.length) o.add(...hijos); return o; };
  const cristal = malla(new THREE.IcosahedronGeometry(0.1, 0), luz(0xb59bff, 0.34), new THREE.LineSegments(t3(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.1, 0))), t3(new THREE.LineBasicMaterial({ color: 0xe2d6ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))));
  const rosca = malla(new THREE.TorusGeometry(0.078, 0.034, 14, 36), luz(0x7fd6ff, 0.42), malla(new THREE.SphereGeometry(0.016, 12, 8), luz(0xfff0c8, 1)));
  rosca.rotation.x = 1.1;
  const disco = malla(new THREE.CylinderGeometry(0.105, 0.03, 0.05, 28), luz(0xff9fe0, 0.4), malla(new THREE.ConeGeometry(0.03, 0.05, 10), luz(0xffd9f2, 0.7)));
  disco.children[0].position.y = 0.05;
  const mundos = [cristal, rosca, disco];
  mundos.forEach((m, i) => { const a = i / 3 * Math.PI * 2; m.userData.a = a; tiovivo.add(m); m.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3); });
  const orbita = malla(new THREE.TorusGeometry(0.3, 0.0035, 4, 72), luz(0xb69cff, 0.4)); orbita.rotation.x = Math.PI / 2; tiovivo.add(orbita);
  const haz = malla(new THREE.ConeGeometry(0.42, 0.55, 32, 1, true), luz(0x9b7bff, 0.06)); haz.position.y = -0.32; haz.rotation.x = Math.PI; holo.add(haz);

  const reg = await M.registerModule('puente', {
    mount(ctx) {
      holo.position.set(h.x, h.y, h.z);
      ctx.group.add(holo);
      ctx.addInteract({ x: h.usar.x, z: h.usar.z, r: 1.45, label: 'Atlas de mundos exóticos', run: abrir });
      ctx.onFrame((t) => {
        tiovivo.rotation.y = t * 0.22;
        cristal.rotation.y = t * 0.7; rosca.rotation.z = t * 0.5; disco.rotation.y = -t * 0.4;
        for (const m of mundos) m.position.y = Math.sin(t * 1.2 + m.userData.a) * 0.025;
      });
    },
  }, { replace: false });
  return { x: h.usar.x, z: h.usar.z, quitar() { reg?.unmount?.(); holo.removeFromParent(); for (const o of cosas) o.dispose(); } };
}
