//# allFunctionsCalledOnLoad
// montaje.js · Extensión para La Malkevnia unificada: el planetario del puente
// Sigue malkevnia-unificada/CONTRATO.md (secciones 2, 4, 5 y 7).
//
//   - Un proyector en el puente, a babor de la mesa de navegación, con el sistema en marcha: los
//     planetas, sus lunas y la nave en órbita, calculados de verdad. No toca la mesa ni las consolas.
//   - Al usarlo se abre a pantalla completa (modo 'orbitas') el mismo sistema en el mismo instante:
//     elegir destino, viajar, cambiar el ritmo del tiempo y ver eclipses. Al volver, el proyector sigue
//     donde lo dejaste, y si hay un viaje en marcha se ve llegar desde el puente.
//   - Enlace directo: #orbitas y #orbitas-<cuerpo> (id o nombre).
//   - Orden del ordenador, para cuando la conozca: planetario [cuerpo], orbitas, eclipses.
//
// Deja montado M.orbitas = { sim, abrir(cuerpo?), cerrar(), maqueta, planetario, dispose() }.

import { createSystem, diasDesdeFecha } from './orbitas.js';
import { planetarium, ritmoDeViaje } from './planetario.js';
import { sistemaDeHoy } from './hoja-conocida.js';

const MODO = 'orbitas', CALMA = 0.05; // días por segundo en el puente
const ORDENES = new Set(['planetario', 'orbitas', 'órbitas', 'orbita', 'órbita', 'eclipses']);
const llano = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[\s_]+/g, '-');

export default async function montar(M) {
  const { sistema, escala } = sistemaDeHoy();   // el de la escala del día, el mismo que dice MALK-OS
  const sim = createSystem(sistema, { t0: diasDesdeFecha(), escalaTiempo: CALMA, nave: { alrededorDe: escala } });
  const buscar = (txt) => { const q = llano(txt); return q ? sim.cuerpos.find((c) => !c.virtual && !c.destruido && c.tipo !== 'troyano' && (llano(c.id) === q || llano(c.nombre) === q)) ?? null : null; };
  let abierto = null, vista = null, cerrarModo = null, maqueta = null;

  function abrir(destino) {
    const id = buscar(destino)?.id ?? null;
    if (vista) { if (id) vista.seleccionar(id); return abierto; }
    if (abierto) return abierto;
    const op = { alSalir: () => cerrarModo?.(), calidad: M.calidad?.() ?? 'media', destino: id, arrancar: false };
    const fin = () => {
      vista?.dispose(); vista = null; cerrarModo = null; sim.setPausa(false);
      if (sim.nave.estadoViaje === 'aparcada') sim.setEscalaTiempo(CALMA);
    };
    if (M.modos?.entrar) {
      abierto = Promise.resolve(M.modos.entrar(MODO, {
        lienzo: false, botonSalir: false, salirConEsc: false, ambiente: 'espacio', idDestino: id,
        crear: async ({ contenedor, salir, calidad }) => {
          let ya = false; cerrarModo = () => { if (!ya) { ya = true; salir(); } };
          vista = planetarium(contenedor, sim, { ...op, calidad: calidad ?? op.calidad }); await vista.preparar();
          return { rendimientoPropio: true, scene: vista.scene, camera: vista.camera, renderer: vista.renderer, composer: vista.composer, planetario: vista, start: vista.start, stop: vista.stop, dispose: fin };
        },
      })).catch((e) => console.warn('[orbitas]', e)).finally(() => { if (vista) fin(); abierto = null; avisar(); });
      return abierto;
    }
    // Sin la capa unificada (la nave suelta o una página de pruebas)
    const capa = document.createElement('div'); capa.style.cssText = 'position:fixed;inset:0;z-index:30'; document.body.appendChild(capa);
    M.suspend?.(); M.setAway?.(true); M.setMode?.(MODO, id);
    abierto = new Promise((listo) => { cerrarModo = () => { fin(); capa.remove(); M.setAway?.(false); M.setMode?.('nave', M.lastRoom?.id ?? null); M.resume?.(); abierto = null; listo(); avisar(); }; });
    vista = planetarium(capa, sim, op); vista.start();
    return abierto;
  }
  const avisar = () => { const p = sim.nave.plan; if (p && sim.nave.estadoViaje !== 'aparcada') M.hud?.toast?.(`Rumbo a ${sim.cuerpo(p.destino).nombre}. Puedes ver el viaje en el planetario del puente.`); };

  /* ---------------- En el puente ---------------- */
  let reg = null;
  if (M.THREE && M.rooms?.puente && M.registerModule) reg = await M.registerModule('puente', { mount: (ctx) => { maqueta = proyector(ctx, M, sim, abrir, () => !!vista); }, unmount: () => maqueta?.dispose() }, { replace: false });

  const bajas = [sim.on('llegada', (d) => { if (!vista) M.hud?.toast?.(`Hemos llegado a ${sim.cuerpo(d.destino).nombre}`); })];
  const oir = (ev, f) => { const off = M.bus?.on?.(ev, (e) => f(e?.detail ?? e ?? {})); if (typeof off === 'function') bajas.push(off); };
  oir('command', (d) => { if (ORDENES.has(String(d.name ?? '').toLowerCase())) abrir(Array.isArray(d.args) ? d.args.join(' ') : d.args); });
  oir('destino', (d) => { if (d.modo === MODO) abrir(d.id); });

  const api = {
    sim, abrir, cerrar: () => cerrarModo?.(), get maqueta() { return maqueta; }, get planetario() { return vista; },
    dispose() { cerrarModo?.(); bajas.forEach((f) => f()); reg?.unmount?.(); sim.dispose?.(); if (M.orbitas === api) delete M.orbitas; },
  };
  M.orbitas = api;
  return api;
}

/** El mueble: pie, plato y la maqueta flotando encima. */
function proyector(ctx, M, sim, abrir, ocupado) {
  const { THREE } = M, r = ctx.room, res = [], quien = globalThis.__nave?.interact ?? [];
  const libre = (p) => p.x > r.x0 + 1.5 && p.x < r.x1 - 1.5 && p.z > r.z0 + 1.5 && p.z < r.z1 - 1.5 && !quien.some((i) => Math.hypot(i.x - p.x, i.z - p.z) < 2.2);
  const p = [{ x: r.cx + 0.6, z: r.cz - 5.6 }, { x: r.cx + 0.6, z: r.cz + 6 }, { x: r.cx - 3.4, z: r.cz - 6.4 }].find(libre) ?? { x: r.cx + 0.6, z: r.cz - 5.6 };
  const g = new THREE.Group(); g.name = 'planetario-puente'; g.position.set(p.x, 0, p.z); ctx.group.add(g);
  const pieza = (geo, mat, y) => { res.push(geo); const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
  const propio = (m) => { res.push(m); return m; }, luz = (c, k = 1) => propio(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false }));
  const metal = M.materiales?.metal ?? propio(new THREE.MeshStandardMaterial({ color: 0x3b3260, roughness: 0.45, metalness: 0.7 })), oscuro = M.materiales?.dark ?? propio(new THREE.MeshStandardMaterial({ color: 0x18122b, roughness: 0.6, metalness: 0.5 }));
  const acento = luz(0xb59bff, 1.15), azul = luz(0x7fd6ff, 0.9);
  pieza(new THREE.CylinderGeometry(0.4, 0.5, 0.1, 48), metal, 0.05); pieza(new THREE.TorusGeometry(0.42, 0.01, 8, 72), acento, 0.105).rotation.x = Math.PI / 2;
  pieza(new THREE.CylinderGeometry(0.15, 0.27, 0.6, 40), oscuro, 0.4);
  for (let k = 0; k < 3; k++) { const a = (k * 2 * Math.PI) / 3, t = pieza(new THREE.BoxGeometry(0.014, 0.4, 0.014), azul, 0.42); t.position.x = Math.cos(a) * 0.217; t.position.z = Math.sin(a) * 0.217; t.rotation.set(Math.sin(a) * -0.2, 0, Math.cos(a) * 0.2); }
  pieza(new THREE.CylinderGeometry(0.62, 0.3, 0.17, 64), metal, 0.785); pieza(new THREE.CylinderGeometry(0.6, 0.6, 0.012, 64), oscuro, 0.876);
  for (const [R, m] of [[0.6, acento], [0.34, azul]]) pieza(new THREE.TorusGeometry(R, 0.007, 8, 96), m, 0.884).rotation.x = Math.PI / 2;

  // La maqueta se inclina hacia la puerta, que es por donde se llega
  const holo = new THREE.Group(); holo.position.y = 1.5; holo.rotation.y = Math.atan2(r.x0 + 1 - p.x, r.cz - p.z); g.add(holo);
  const maqueta = planetarium(holo, sim, { calidad: M.calidad?.() ?? 'media' });

  ctx.addCollider(p.x - 0.5, p.z - 0.5, p.x + 0.5, p.z + 0.5);
  ctx.addInteract({ x: p.x, z: p.z, r: 1.9, label: 'Planetario · elegir destino', run: () => abrir() });
  let viajando = false;
  ctx.onFrame((t, dt) => {
    if (ocupado()) return; // a pantalla completa manda la otra vista
    const w = ritmoDeViaje(sim); if (w) { sim.setEscalaTiempo(w); viajando = true; } else if (viajando) { viajando = false; sim.setEscalaTiempo(CALMA); }
    const d = Math.min(dt || 0.016, 0.1); sim.step(d);
    if (M.visibilidad?.ve && !M.visibilidad.ve('puente')) return;
    maqueta.update(d);
  });
  return { ...maqueta, x: p.x, z: p.z, dispose() { maqueta.dispose(); res.forEach((x) => x.dispose()); g.removeFromParent(); } };
}
