//# allFunctionsCalledOnLoad
// montaje.js · Extensión para La Malkevnia unificada: Cartografía estelar
// Sigue /mnt/project-files/malkevnia-unificada/CONTRATO.md (secciones 2, 5 y 7).
//
//   - Modo a pantalla completa 'sistema' con M.modos.entrar: la capa hace el fundido, para el render
//     de la nave, gestiona Esc y móvil, cambia el audio a 'espacio' y emite `mode` y `modeready`
//     (con `instancia` = { scene, camera, renderer, sistema, cargar, enfocar }). El visor trae su propio
//     «⟵ Volver a la nave», así que pide botonSalir: false. Sin capa unificada lo hace a mano.
//   - Renderer propio que se libera al salir (renderer.dispose + forceContextLoss, en visor.dispose).
//   - Consola «Cartografía estelar» en el puente: la consola delantera de estribor (la más cercana a la
//     esquina +X +Z) gana un sistema binario holográfico encima y una interacción. No añade colisiones
//     ni mobiliario. Si ya hay algo usable en ese punto, busca otro hueco libre del puente o no se pone.
//   - Enlace profundo: #modo=sistema&semilla=<texto>, o en corto #sistema-<semilla> (el visor de Artifacts
//     solo deja pasar hashes sin «=»), abre la cartografía al embarcar.
//
// Qué deja montado:
//   M.sistemasEstelares.abrir(semilla?) → Promise que se resuelve al volver a la nave
//   M.sistemasEstelares.cerrar()
//   M.sistemasEstelares.generateSystem / buildSystem / createBackdrop  (para otros modos)
//   M.sistemasEstelares.consola  → { x, z, quitar() } o null
// Y escucha `command` con `sistema <semilla>` (también `cartografia`, `carta`, `estrellas`) para cuando
// el ordenador de a bordo conozca esas órdenes (hoy solo emite `command` con las suyas).

import { crearVisor } from './visor.js';
import { generateSystem, buildSystem, createBackdrop } from './sistemas-estelares.js';

const MODO = 'sistema';
const COMANDOS = new Set(['sistema', 'cartografia', 'cartografía', 'carta', 'estrellas']);
const PORTADA = 'crisol';   // la primera vez se llega al agujero negro, como en la demo; después, al último sistema visitado

export default async function montar(M) {
  let visor = null;          // visor vivo (mientras dura el modo)
  let abierto = null;        // promesa del modo en curso (se resuelve al volver a la nave)
  let salirModo = null;      // cómo pedir la salida (capa unificada o a mano)
  let saliendo = false;      // ya se ha pedido la salida
  let ultimo = PORTADA;      // semilla con la que se abre si no se pide otra
  let destino = null;        // la que se está abriendo: si se pide otra antes de que haya visor, manda la última
  // La promesa del modo no se cumple hasta que la nave ha vuelto a abrir la cortina, 0,6 s después de que el modo ya sea otro
  const yendose = () => !!abierto && (saliendo || (!!visor && !!M?.modos?.entrar && M.modos.actual !== MODO));

  const limpia = (semilla) => (semilla != null && String(semilla).trim() ? String(semilla).trim().slice(0, 80) : undefined);

  // Lo que ven los demás módulos en `modeready` (fenómenos, civilizaciones…) y en M.modos.instancia
  const instancia = {
    rendimientoPropio: true,   // el visor ya baja y sube su resolución solo
    get scene() { return visor?.scene ?? null; },
    get camera() { return visor?.camera ?? null; },
    get renderer() { return visor?.renderer ?? null; },
    get sistema() { return visor?.sistema ?? null; },
    cargar: (s) => visor?.cargar(String(s)),
    enfocar: (id) => visor?.enfocar(id) ?? false,
    start: () => visor?.start(),
    stop: () => visor?.stop(),
  };

  function abrir(semilla) {
    const pedida = limpia(semilla);
    if (yendose()) return abierto.then(() => abrir(semilla));   // un enlace de la web a otro sistema (Malkevnia.ir) sale de este y pide el nuevo en el acto
    if (visor) { if (pedida && pedida !== visor.sistema?.spec.seed) visor.cargar(pedida); return abierto ?? Promise.resolve(); }
    if (abierto) { destino = pedida ?? destino; return abierto; }   // ya entrando (fundido en curso)
    const fin = () => { ultimo = visor?.sistema?.spec.seed ?? ultimo; visor?.dispose(); visor = null; salirModo = null; saliendo = true; };
    saliendo = false; destino = pedida ?? ultimo;

    if (M?.modos?.entrar) {
      abierto = Promise.resolve(M.modos.entrar(MODO, {
        lienzo: false,             // el visor crea su propio canvas dentro de `contenedor`
        botonSalir: false,         // el visor ya trae «⟵ Volver a la nave»
        salirConEsc: false,        // el visor gestiona Esc: primero cierra la ficha abierta, después sale
        ambiente: 'espacio',
        idDestino: destino,
        crear: async ({ contenedor, salir, calidad }) => {
          salirModo = () => { if (!saliendo) { saliendo = true; salir(); } };
          // La cortina de la nave tarda 0,35 s en echarse y esto empieza a los 0,11: mientras se ve, el sistema se monta a ratos, sin parar la página.
          // Si se viene por un enlace, la pantalla ya está en negro (mk-negro) y va de golpe
          const aPlazos = document.documentElement.classList.contains('mk-negro') ? 1 : 240;
          const este = visor = crearVisor({ contenedor, semilla: destino, calidad: calidad ?? M.calidad?.() ?? 'media', alSalir: salirModo, aPlazos, cortina: true });
          // La cortina se abre con el sistema ya pintado, como en los demás viajes. Si tarda, sale la pantalla de carga de la nave
          try { await este.montado; await este.visto; } catch (e) { este.dispose(); throw e; }
          return Object.assign(Object.create(instancia), { dispose: () => { if (visor === este) fin(); else este.dispose(); } });
        },
      })).catch((e) => { console.warn('[sistemas-estelares]', e); }).finally(() => { fin(); abierto = null; });
      return abierto;
    }

    // A mano: nave sin capa unificada (o página de pruebas)
    const capa = document.createElement('div');
    capa.className = 'mkv-capa-sistema';
    Object.assign(capa.style, { position: 'fixed', inset: '0', zIndex: '30' });
    document.body.appendChild(capa);
    M?.suspend?.(); M?.setAway?.(true);
    abierto = new Promise((resolver) => {
      salirModo = () => {
        if (!visor) return;
        fin(); capa.remove();
        M?.setAway?.(false);
        if (M?.setMode) M.setMode('nave', M.lastRoom?.id ?? null); else M?.bus?.emit?.('mode', { mode: 'nave', id: null, prev: MODO });
        M?.resume?.();
        abierto = null; resolver();
      };
    });
    visor = crearVisor({ contenedor: capa, semilla: destino, calidad: M?.calidad?.() ?? 'media', alSalir: () => salirModo?.() });
    const id = visor.sistema?.spec.seed ?? destino;
    if (M?.setMode) M.setMode(MODO, id); else M?.bus?.emit?.('mode', { mode: MODO, id, prev: 'nave' });
    M?.audio?.ambiente?.('espacio');
    M?.bus?.emit?.('modeready', { mode: MODO, id, instancia });
    return abierto;
  }

  function cerrar() { salirModo?.(); }

  /* ---------- Orden del ordenador de a bordo ---------- */
  const offComando = M?.bus?.on?.('command', (e) => {
    const d = e?.detail ?? e ?? {};
    if (!COMANDOS.has(String(d.name ?? '').toLowerCase())) return;
    const args = Array.isArray(d.args) ? d.args : String(d.args ?? '').split(/\s+/).filter(Boolean);
    abrir(args.join('-') || undefined);
  });

  /* ---------- Enlace profundo: #modo=sistema&semilla=… o, en corto, #sistema y #sistema-<semilla> ---------- */
  // La capa unificada emite `destino` { modo, id } al embarcar. Sin ella, se lee el enlace aquí mismo.
  let offEnlace = null, atendido = false, semillaEnlace;
  const offDestino = M?.bus?.on?.('destino', (e) => {
    const d = e?.detail ?? e ?? {};
    if (d.modo !== MODO) return;
    atendido = true;
    const s = limpia(d.id);   // la capa pasa el enlace corto a minúsculas; la semilla tal y como se escribió es la buena
    abrir(s && semillaEnlace && semillaEnlace.toLowerCase() === s.toLowerCase() ? semillaEnlace : s);
  });
  try {
    const h = decodeURIComponent(location.hash.replace(/^#/, ''));
    const q = new URLSearchParams(h), corto = /^sistema(?:-(.+))?$/i.exec(h.trim());
    if (q.get('modo') === MODO || corto) {
      const s = semillaEnlace = limpia(corto ? corto[1] : q.get('semilla') || q.get('id'));
      const ir = () => setTimeout(() => { if (!atendido) abrir(s); }, 700);
      if (M?.bus?.once) offEnlace = M.bus.once('start', ir);
      else { addEventListener('malkevnia:start', ir, { once: true }); offEnlace = () => removeEventListener('malkevnia:start', ir); }
    }
  } catch (e) { /* sin enlace */ }

  /* ---------- Consola en el puente ---------- */
  let consola = null;
  try { consola = await montarConsola(M, () => abrir()); } catch (e) { console.warn('[sistemas-estelares] consola del puente', e); }

  const api = {
    abrir, cerrar, generateSystem, buildSystem, createBackdrop, consola,
    get abierto() { return !!visor; },
    get visor() { return visor; },
  };
  if (M) M.sistemasEstelares = api;

  return {
    dispose() {
      if (typeof offComando === 'function') offComando();
      if (typeof offEnlace === 'function') offEnlace();
      if (typeof offDestino === 'function') offDestino();
      consola?.quitar();
      cerrar();
      if (M && M.sistemasEstelares === api) delete M.sistemasEstelares;
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Consola del puente: holograma de un sistema binario + interacción  */
/* ------------------------------------------------------------------ */
async function montarConsola(M, abrir) {
  const THREE = M?.THREE, r = M?.rooms?.puente;
  if (!THREE || !r || typeof M.registerModule !== 'function') return null;
  const ocupado = (x, z) => (globalThis.__nave?.interact || []).some((it) => Math.hypot(it.x - x, it.z - z) < Math.max(1.6, (it.r || 1.5) * 0.85));
  // 1) Consola delantera de estribor de la nave v4 (x1 − 2,3 · cz + 4,4); 2) junto al ventanal +Z; 3) junto al ventanal −Z
  const huecos = [
    { x: r.x1 - 2.3, z: r.cz + 4.4, usar: { x: r.x1 - 3.2, z: r.cz + 4.4 }, y: 1.62 },
    { x: r.cx - 0.5, z: r.z1 - 1.6, usar: { x: r.cx - 0.5, z: r.z1 - 2.6 }, y: 1.35, peana: true },
    { x: r.cx - 2.5, z: r.z0 + 1.6, usar: { x: r.cx - 2.5, z: r.z0 + 2.6 }, y: 1.35, peana: true },
  ];
  const h = huecos.find((p) => !ocupado(p.usar.x, p.usar.z));
  if (!h) return null;

  let reg = null;
  const holo = new THREE.Group();
  const geos = [], mats = [];
  const mat = (color, opacity = 1) => { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); mats.push(m); return m; };
  const geo = (g) => (geos.push(g), g);

  // Dos estrellas que giran alrededor de su baricentro, un planeta circumbinario con su luna, y anillos de órbita
  const A = new THREE.Mesh(geo(new THREE.SphereGeometry(0.075, 20, 14)), mat(0xffd9a0, 1));
  const B = new THREE.Mesh(geo(new THREE.SphereGeometry(0.05, 16, 12)), mat(0x9fc4ff, 1));
  const halo = (c, s) => { const m = new THREE.Mesh(geo(new THREE.SphereGeometry(s, 16, 12)), mat(c, 0.22)); return m; };
  A.add(halo(0xffb46a, 0.13)); B.add(halo(0x7fb0ff, 0.09));
  const P = new THREE.Mesh(geo(new THREE.SphereGeometry(0.032, 14, 10)), mat(0x9ff0c8, 0.95));
  const L = new THREE.Mesh(geo(new THREE.SphereGeometry(0.012, 8, 6)), mat(0xe4d6ff, 0.9));
  const anillo = (rad, c, o) => { const m = new THREE.Mesh(geo(new THREE.TorusGeometry(rad, 0.0035, 4, 96)), mat(c, o)); m.rotation.x = Math.PI / 2; return m; };
  const plano = new THREE.Group(); plano.rotation.x = 0.42; plano.rotation.z = 0.18;
  plano.add(A, B, P, anillo(0.1, 0xb69cff, 0.35), anillo(0.36, 0xb69cff, 0.42), anillo(0.52, 0x6ff0c0, 0.14));
  P.add(L);
  // Disco de polvo tenue
  const disco = new THREE.Mesh(geo(new THREE.RingGeometry(0.44, 0.6, 64)), mat(0x8a6cff, 0.07)); disco.rotation.x = -Math.PI / 2; plano.add(disco);
  holo.add(plano);
  // Haz del proyector
  const haz = new THREE.Mesh(geo(new THREE.ConeGeometry(0.5, 0.55, 32, 1, true)), mat(0x9b7bff, 0.06)); haz.position.y = -0.3; haz.rotation.x = Math.PI; holo.add(haz);

  reg = await M.registerModule('puente', {
    mount(ctx) {
      holo.position.set(h.x, h.y, h.z);
      ctx.group.add(holo);
      if (h.peana) {
        const pm = M.materiales?.metal || new THREE.MeshStandardMaterial({ color: 0x2a2148, metalness: 0.6, roughness: 0.4 });
        const peana = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.28, 0.36, 0.95, 28)), pm); if (!M.materiales?.metal) mats.push(pm);
        peana.position.set(h.x, 0.475, h.z); ctx.group.add(peana);
        const tapa = new THREE.Mesh(geo(new THREE.CircleGeometry(0.27, 32)), mat(0x9b7bff, 0.5)); tapa.rotation.x = -Math.PI / 2; tapa.position.set(h.x, 0.955, h.z); ctx.group.add(tapa);
        ctx.addCollider(h.x - 0.38, h.z - 0.38, h.x + 0.38, h.z + 0.38);
      }
      ctx.addInteract({ x: h.usar.x, z: h.usar.z, r: 1.45, label: 'Cartografía estelar · explorar sistemas', run: () => abrir() });
      ctx.onFrame((t) => {
        const w = t * 0.9;
        A.position.set(Math.cos(w) * 0.04, 0, Math.sin(w) * 0.04);
        B.position.set(-Math.cos(w) * 0.06, 0, -Math.sin(w) * 0.06);
        const wp = t * 0.22;
        P.position.set(Math.cos(wp) * 0.36, 0, Math.sin(wp) * 0.36);
        L.position.set(Math.cos(t * 1.7) * 0.06, 0, Math.sin(t * 1.7) * 0.06);
        holo.rotation.y = t * 0.08;
        holo.position.y = h.y + Math.sin(t * 1.1) * 0.02;
      });
    },
  }, { replace: false });

  return {
    x: h.usar.x, z: h.usar.z,
    quitar() {
      reg?.unmount?.(); reg = null;
      geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose());
    },
  };
}
