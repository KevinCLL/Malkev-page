// nave.js · lo que el módulo sabe de la nave: su plano, qué material lleva cada cosa y cómo leer las puertas.
// Lo usan montaje.js (capa unificada) y la sala de demostración; el resto del módulo no conoce la nave.
import * as THREE from 'three';
import { crearPlano } from './plano.js';
import { materiales } from './materiales.js';
import { mediaTextura } from './sondas.js';
import { quitarParche, tieneParche } from './parches.js';

export const SOL_NAVE = { dir: new THREE.Vector3(0.85, 0.22, 0.48), color: 0xffe9d2, intensidad: 5.5 };
// qué receta le toca a cada material compartido de la nave (M.materiales)
const VESTUARIO = { wall: 'pared', floor: 'suelo', ceil: 'techo', metal: 'cepillado', dark: 'pintura', fabric: 'terciopelo', wood: 'lacado', kallax: 'laminado' };
const luma = c => c.r * .2126 + c.g * .7152 + c.b * .0722;

export function planoNave(M, scene = M.scene) {
  const plano = crearPlano({ grid: M.grid, S: M.tile || 1.5, H: 3, salas: Object.values(M.rooms).map(r => ({ id: r.id, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 })) });
  const hojas = []; scene.traverse(o => { if (o.isMesh && (o.userData.s === 1 || o.userData.s === -1) && o.geometry?.parameters?.height > 2) hojas.push(o); });
  for (const p of plano.puertas) p.hojas = hojas.filter(h => Math.hypot(h.position.x - p.cx, h.position.z - p.cz) < 3);
  return plano;
}
/** Abertura de cada puerta leída de la posición de sus hojas (así vale quien quiera que las mueva). */
export function leerPuertas(plano) {
  const S = plano.S;
  return ps => { for (const p of ps) { const h = p.hojas?.[0]; if (h) p.abierta = Math.max(0, Math.min(1, (Math.hypot(h.position.x - p.cx, h.position.z - p.cz) - S / 2) / (S * .92))); } };
}

/**
 * Viste la nave con la biblioteca de materiales. Devuelve { espejo, estructura(), sinRebote, actualizar(hdr), revisar(), deshacer() }.
 */
export function vestirNave(M, { scene = M.scene } = {}) {
  const mats = M.materiales, deshacer = [], suelos = [], vistos = new WeakSet();
  const obra = new Set([mats.wall, mats.floor, mats.ceil]);
  for (const k in VESTUARIO) if (mats[k]) deshacer.push(materiales.mejorar(mats[k], VESTUARIO[k]));
  if (mats.floor) { mats.floor.userData.ilumEspejo = true; deshacer.push(() => { delete mats.floor.userData.ilumEspejo; }); }

  // cristales: el MeshBasic casi invisible pasa a ser vidrio que refleja la sala sobre las estrellas
  const vidrio = materiales.cristal({ tipo: 'ventana' });
  // difusores: cada lámpara lleva el suyo, y brilla lo que alumbra
  const paneles = [];
  for (const e of M.luces || []) {
    if (!e.panel) continue;
    const m = materiales.panelLuz({ intensidad: 1 }), orig = e.panel.material, f0 = e.factor || 1;
    e.panel.material = m; paneles.push({ e, m, base: e.luz.intensity / f0 || 1 });
    // al devolver el difusor original se le pasa lo que M.atenuar haya pedido mientras tanto
    deshacer.push(() => { e.panel.material = orig; orig.color?.multiplyScalar((e.factor || 1) / f0); m.dispose(); });
  }

  // materiales sueltos de los módulos: se respetan color, brillo y texturas; sólo se les da micro-relieve,
  // y ningún color baja de un 3 % de albedo (el carbón ronda el 4 %): más oscuro no existe y se come la luz
  function detallar(m) {
    if (!m || vistos.has(m)) return; vistos.add(m);
    // copia de un material ya vestido (m.clone() se lleva los colores pero no el parche)
    if (m.isMeshStandardMaterial && m.userData.ilumTipo && m.userData.ilumOpc && !tieneParche(m, 'mapeo')) { materiales.texturizar(m, m.userData.ilumTipo, m.userData.ilumOpc); deshacer.push(() => quitar(m)); return; }
    if (!m.isMeshStandardMaterial || obra.has(m) || m.userData.ilumTipo || m.userData.ilumIgnorar || m.userData.ilumCristal || Object.values(mats).includes(m)) return;
    const antes = { color: m.color.clone(), roughness: m.roughness, metalness: m.metalness };
    const conMapa = m.map || m.normalMap || m.roughnessMap || m.metalnessMap || m.alphaMap || m.vertexColors;
    if (!m.map && !m.transparent) { const l = luma(m.color); if (l < .03) m.color.lerp(new THREE.Color(.034, .028, .055), Math.min(1, (.03 - l) / .03 * .8)); }
    if (!conMapa && !m.transparent && !m.isMeshPhysicalMaterial) {
      if (m.metalness >= .45) materiales.texturizar(m, 'cepillado', { normal: .7 });
      else materiales.texturizar(m, 'laminado', { normal: .8 });
      deshacer.push(() => { quitar(m); Object.assign(m, { roughness: antes.roughness, metalness: antes.metalness }); });
    }
    deshacer.push(() => { m.color.copy(antes.color); m.needsUpdate = true; });
  }
  function quitar(m) { quitarParche(m, 'mapeo'); delete m.userData.ilumTipo; delete m.userData.ilumOpc; }

  function revisar() {
    scene.traverse(o => {
      if (!o.isMesh) return;
      if (o.material === mats.glass) { o.material = vidrio; o.renderOrder = o.renderOrder || 2; deshacer.push(() => { o.material = mats.glass; }); }
      if (o.material === mats.floor && !suelos.includes(o)) suelos.push(o);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) detallar(m);
    });
  }
  revisar();

  const col = new THREE.Color();
  return {
    suelos, obra,
    sinRebote: o => obra.has(o.material),
    /** Albedos de la obra para el rebote de luz. */
    estructura() {
      const a = m => { const f = 1 - .75 * m.metalness; return [m.color.r * f, m.color.g * f, m.color.b * f]; };
      const w = mats.wall, k = 12 * .012 * w.emissiveIntensity;       // la franja ocupa 18 mm de los 25 cm de su vóxel
      return { muro: a(w), suelo: a(mats.floor), techo: a(mats.ceil), franja: { y0: .7, y1: .88, color: [.42 * k, .31 * k, .85 * k] } };
    },
    /** Cada frame: los difusores siguen a su luz (atenuaciones incluidas). */
    actualizar(hdr) {
      for (const p of paneles) {
        const l = p.e.luz, r = Math.max(0, l.intensity / p.base) * (l.visible ? 1 : 0);
        p.m.emissive.copy(col.copy(l.color)); p.m.emissiveIntensity = (hdr ? 5.5 : 2.2) * r;
      }
    },
    revisar,
    deshacer() { for (const f of deshacer.splice(0).reverse()) { try { f(); } catch (e) { console.warn('[iluminación] deshacer', e); } } vidrio.dispose(); },
  };
}
export { mediaTextura };
