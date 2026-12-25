//# allFunctionsCalledOnLoad
// nave.js · lo que el módulo sabe de la nave: su plano, qué material lleva cada cosa y cómo leer las puertas.
// Lo usan montaje.js (capa unificada) y la sala de demostración; el resto del módulo no conoce la nave.
import * as THREE from 'three';
import { crearPlano } from './plano.js';
import { materiales } from './materiales.js';
import { mediaTextura } from './sondas.js';
import { dosCaras, quitarParche, tieneParche } from './parches.js';
import { loSuyo } from './comun.js';

export const SOL_NAVE = { dir: new THREE.Vector3(0.85, 0.22, 0.48), color: 0xffe9d2, intensidad: 4.4 };
// qué receta le toca a cada material compartido de la nave (M.materiales)
const VESTUARIO = { wall: 'pared', floor: 'suelo', ceil: 'techo', metal: 'cepillado', dark: 'pintura', fabric: 'terciopelo', wood: 'lacado', kallax: 'laminado' };
const luma = c => c.r * .2126 + c.g * .7152 + c.b * .0722;
// un físico que no usa nada de lo suyo, salvo si acaso el brillo de una tela (`sheen`) como la que sabe hacer la receta «terciopelo»
const FISICO = ['clearcoat', 'transmission', 'iridescence', 'anisotropy', 'specularIntensityMap', 'specularColorMap', 'sheenColorMap', 'sheenRoughnessMap'];
const sencillo = (m, conMapa) => m.type === 'MeshPhysicalMaterial' && !FISICO.some(k => m[k]) && m.ior === 1.5 && m.specularIntensity === 1 && m.specularColor.getHex() === 0xffffff
  && (!m.sheen || !conMapa && !m.transparent && Math.abs(m.sheenRoughness - .45) < .06);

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
 * Viste la nave con la biblioteca de materiales. Devuelve { suelos, estructura(), sinRebote, actualizar(hdr, nivel), revisar(), deshacer() }.
 */
export function vestirNave(M, { scene = M.scene } = {}) {
  const mats = M.materiales, deshacer = [], suelos = [], vistos = new WeakSet();
  const obra = new Set([mats.wall, mats.floor, mats.ceil]);
  for (const k in VESTUARIO) if (mats[k]) deshacer.push(materiales.mejorar(mats[k], VESTUARIO[k]));
  if (mats.floor) { mats.floor.userData.ilumEspejo = true; deshacer.push(() => { delete mats.floor.userData.ilumEspejo; }); }

  // cristales: el MeshBasic casi invisible pasa a ser vidrio que refleja la sala sobre las estrellas
  const vidrio = materiales.cristal({ tipo: 'ventana', roughness: .22, side: THREE.FrontSide }), lunas = new Map(), dobles = new Map(); let conReflejo = true;
  const doble = g => { if (!dobles.has(g)) dobles.set(g, dosCaras(g)); return dobles.get(g); };
  const acristalar = (o, si) => { o.material = si ? vidrio : mats.glass; o.geometry = si ? doble(lunas.get(o)) : lunas.get(o); };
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
    // el que ya dice cómo va vestido: porque lo pide su dueño o por ser copia de otro (m.clone() se lleva lo apuntado, pero no el parche). Al deshacer
    // solo se quita el parche: lo apuntado no es de aquí, y hace falta para cuando se vuelva a encender la luz.
    if (m.isMeshStandardMaterial && m.userData.ilumTipo && m.userData.ilumOpc && !tieneParche(m, 'mapeo')) { materiales.texturizar(m, m.userData.ilumTipo, m.userData.ilumOpc); deshacer.push(() => quitarParche(m, 'mapeo')); return; }
    if (!m.isMeshStandardMaterial || obra.has(m) || m.userData.ilumTipo || m.userData.ilumIgnorar || m.userData.ilumCristal || Object.values(mats).includes(m)) return;
    const antes = { color: m.color.clone(), roughness: m.roughness, metalness: m.metalness };
    const suyo = loSuyo(m), conMapa = suyo.map || m.normalMap || m.roughnessMap || m.metalnessMap || m.alphaMap || suyo.emissiveMap || suyo.vertexColors || m.roughness < .15;
    if (!suyo.map && !m.transparent) { const l = luma(m.color); if (l < .03) m.color.lerp(new THREE.Color(.034, .028, .055), Math.min(1, (.03 - l) / .03 * .8)); }
    if (sencillo(m, conMapa)) {
      // se pinta igual como corriente, y su tela con el terciopelo de la casa: de físico pediría un sombreador entero para él solo. Al apagar la luz vuelve a ser lo que era
      const { type, defines, sheen } = m; Object.assign(m, { type: 'MeshStandardMaterial', defines: { STANDARD: '' }, sheen: 0, needsUpdate: true });
      if (sheen) materiales.texturizar(m, 'terciopelo', { terciopelo: 1 + sheen, metalVisto: m.sheenColor, normal: .8 });
      deshacer.push(() => { if (sheen) quitar(m); Object.assign(m, { type, defines, sheen }); });
    } else if (!conMapa && !m.transparent && !m.isMeshPhysicalMaterial) {
      if (m.metalness >= .45) materiales.texturizar(m, 'cepillado', { normal: .7 });
      else materiales.texturizar(m, 'laminado', { normal: .8 });
      deshacer.push(() => { quitar(m); Object.assign(m, { roughness: antes.roughness, metalness: antes.metalness }); });
    }
    deshacer.push(() => { m.color.copy(antes.color); m.needsUpdate = true; });
  }
  function quitar(m) { quitarParche(m, 'mapeo'); delete m.userData.ilumTipo; delete m.userData.ilumOpc; }

  // superficies que en la nave son un color plano y piden más: huecos de puerta, consolas del puente y visores
  const luminosos = [], porClave = new Map(), S = M.tile || 1.5;
  function encender(o) {
    const m = o.material, g = o.geometry?.parameters; if (!m.isMeshBasicMaterial || m.map || m.transparent || vistos.has(o)) return; vistos.add(o);
    const cerca = (a, b, e = .03) => Math.abs(a - b) < e; let nuevo = null;
    const de = (clave, hacer, hdr, sdr) => { let q = porClave.get(clave); if (!q) { q = hacer(); porClave.set(clave, q); if (hdr) luminosos.push({ m: q, hdr, sdr }); } return q; };
    if (!g) {
      // la capa junta las tres cajas de cada marco en una malla, con las coordenadas de la nave
      if (!o.userData.structural || o.geometry?.attributes.position?.count !== 72) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const { min: a, max: b } = o.geometry.boundingBox, eje = cerca(b.x - a.x, S + .02, .015) ? 'x' : cerca(b.z - a.z, S + .02, .015) ? 'z' : null;
      if (eje && b.y - a.y > 2 && b[eje === 'x' ? 'z' : 'x'] - a[eje === 'x' ? 'z' : 'x'] >= S * .9) nuevo = de('marco|' + o.id, () => materiales.marcoLuz({ color: m.color, eje, fondo: S + .02, centro: (a[eje] + b[eje]) / 2 }), 3.2, 1.5);
    } else if (o.geometry.type === 'BoxGeometry') {
      const eje = cerca(g.width, S + .02, .015) ? 'x' : cerca(g.depth, S + .02, .015) ? 'z' : null, fino = eje === 'x' ? g.depth : g.width;
      if (eje && (cerca(fino, .06, .01) && g.height > 2 || cerca(g.height, .06, .01) && fino >= S * .9)) nuevo = de(`marco|${eje}|${m.color.getHexString()}`, () => materiales.marcoLuz({ color: m.color, eje, fondo: S + .02 }), 3.2, 1.5);
    } else if (o.geometry.type === 'PlaneGeometry' && (cerca(g.width, 1.7) && cerca(g.height, .45) || cerca(g.width, 1.4) && cerca(g.height, .4))) {   // consolas del puente · la de la lanzadera
      nuevo = de('inst|' + o.id, () => materiales.instrumentos({ color: m.color, proporcion: g.width / g.height, semilla: (o.id * .37) % 1 }), 3.4, 1.7);
    } else if (o.geometry.type === 'SphereGeometry' && cerca(g.radius, .14, .01) && cerca(o.scale.y, .72, .02)) nuevo = de('visor', () => materiales.visor());
    if (nuevo) { o.material = nuevo; deshacer.push(() => { o.material = m; }); }
  }

  function revisar() {
    scene.traverse(o => {
      if (!o.isMesh) return;
      encender(o);
      if (o.material === mats.glass && !lunas.has(o)) { lunas.set(o, o.geometry); if (conReflejo) acristalar(o, true); o.renderOrder = o.renderOrder || 2; deshacer.push(() => acristalar(o, false)); }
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
      // algo menos saturados que lo que se ve: con varios rebotes el violeta se multiplicaría por sí mismo y todo acabaría azul
      const a = m => { const f = 1 - .75 * m.metalness, l = luma(m.color), q = k => (k + (l - k) * .4) * f; return [q(m.color.r), q(m.color.g), q(m.color.b)]; };
      const w = mats.wall, k = 12 * .012 * w.emissiveIntensity;       // la franja ocupa 18 mm de los 25 cm de su vóxel
      return { muro: a(w), suelo: a(mats.floor), techo: a(mats.ceil), franja: { y0: .7, y1: .88, color: [.42 * k, .31 * k, .85 * k] } };
    },
    /** Cada frame: los difusores siguen a su luz (atenuaciones incluidas). En bajo no hay nada que reflejar y las lunas vuelven a ser las de la nave, que cuestan mucho menos. */
    actualizar(hdr, nivel = 2) {
      if (conReflejo !== nivel > 0) { conReflejo = nivel > 0; for (const o of lunas.keys()) acristalar(o, conReflejo); }
      for (const p of paneles) {
        const l = p.e.luz, r = Math.max(0, l.intensity / p.base) * (l.visible ? 1 : 0);
        p.m.emissive.copy(col.copy(l.color)); p.m.emissiveIntensity = (hdr ? 3.8 : 2) * r;
      }
      for (const q of luminosos) q.m.emissiveIntensity = hdr ? q.hdr : q.sdr;
    },
    revisar,
    deshacer() { for (const f of deshacer.splice(0).reverse()) { try { f(); } catch (e) { console.warn('[iluminación] deshacer', e); } } for (const q of [...porClave.values(), ...dobles.values(), vidrio]) q.dispose(); },
  };
}
export { mediaTextura };
