// esclusa.js · Sala de la esclusa por dentro (paseo espacial y nave navegable).
// buildAirlockRoom(layout, { paredes, luces, calidad }) → { object, interactPoint, colliders, setState, setPressure, update, dispose }
// buildSensorModule({ estado: 'nuevo' | 'roto' }) → modelo del módulo de sensores MS-4 (lo usan la estantería de repuestos y tareas.js)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PALETA = { perla: 0xe9e6ef, grafito: 0x2e2c38, violeta: 0x7a4fd0, violetaOscuro: 0x5d34a8, lila: 0xb89cf0, cian: 0x7fe3ff, ambar: 0xffc27a, rosa: 0xff6ad5 };
const FUENTE_TITULO = 'Orbitron, "Segoe UI", system-ui, sans-serif';
const FUENTE_MONO = '"JetBrains Mono", "DejaVu Sans Mono", monospace';

// ---------- recursos propios (para liberar todo en dispose) ----------
export function crearKit(calidad = 'alta') {
  const geos = new Set(), mats = new Set(), texs = new Set();
  const mitad = calidad === 'baja';
  const kit = {
    geo(g) { geos.add(g); return g; },
    mat(m) { mats.add(m); return m; },
    tex(t) { texs.add(t); return t; },
    olvidarGeo(g) { geos.delete(g); },
    canvas(w, h, draw, { srgb = true, repeat = null, aniso = 4 } = {}) {
      const k = mitad ? 0.5 : 1;
      const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(w * k)); c.height = Math.max(8, Math.round(h * k));
      const g = c.getContext('2d'); g.scale(k, k); draw(g, w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso;
      if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
      texs.add(t); return t;
    },
    dispose() { geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); texs.forEach(t => t.dispose()); geos.clear(); mats.clear(); texs.clear(); },
  };
  return kit;
}

// Materiales de interior en el paseo: sin la luz del sol (la sala está dentro del casco) y reflejos del cielo atenuados.
function deInterior(m) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>',
      THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0'));
  };
  m.customProgramCacheKey = () => 'esclusa-interior';
  m.envMapIntensity = 0.3;
  return m;
}

// Fusiona por material las mallas estáticas de un grupo (menos llamadas de dibujo). Deja intactas las marcadas userData.dinamico.
function fusionar(root, kit) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const porMat = new Map(), quitar = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.dinamico) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (p.userData.dinamico) return;
    if (Array.isArray(o.material)) return;
    const lista = porMat.get(o.material) || []; lista.push(o); porMat.set(o.material, lista); quitar.push(o);
  });
  const m = new THREE.Matrix4();
  for (const [mat, mallas] of porMat) {
    if (mallas.length < 2) { const i = quitar.indexOf(mallas[0]); quitar.splice(i, 1); continue; }
    const geos = mallas.map(o => {
      m.multiplyMatrices(inv, o.matrixWorld);
      let g = o.geometry.clone(); g.applyMatrix4(m);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      return g;
    });
    const todasIdx = geos.every(g => g.index);
    const listas = todasIdx ? geos : geos.map(g => (g.index ? g.toNonIndexed() : g));
    const mg = mergeGeometries(listas, false);
    geos.forEach(g => g.dispose()); if (!todasIdx) listas.forEach(g => g.dispose());
    if (!mg) { mallas.forEach(o => quitar.splice(quitar.indexOf(o), 1)); continue; }
    kit.geo(mg);
    const mesh = new THREE.Mesh(mg, mat); mesh.name = 'fusion'; mesh.matrixAutoUpdate = false;
    mesh.castShadow = mallas.some(o => o.castShadow); mesh.receiveShadow = mallas.some(o => o.receiveShadow);
    root.add(mesh);
  }
  for (const o of quitar) { o.parent.remove(o); }
  // geometrías originales que ya no usa nadie
  const usadas = new Set(); root.traverse(o => { if (o.geometry) usadas.add(o.geometry); });
  for (const o of quitar) if (!usadas.has(o.geometry)) { o.geometry.dispose(); kit.olvidarGeo(o.geometry); }
}

// ---------- texturas ----------
function texCartel(kit, titulo, sub, color, w = 1024, h = 256) {
  const hex = '#' + new THREE.Color(color).getHexString();
  return kit.canvas(w, h, g => {
    g.fillStyle = 'rgba(10,6,22,.92)'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 28); g.fill();
    g.strokeStyle = hex; g.lineWidth = 5; g.stroke();
    g.fillStyle = hex; g.fillRect(40, h / 2 - 50, 10, 100);
    g.fillStyle = '#f2ecff'; g.font = `700 ${sub ? 78 : 92}px ${FUENTE_TITULO}`; g.textBaseline = 'middle';
    g.fillText(titulo.toUpperCase(), 80, sub ? h / 2 - 26 : h / 2, w - 120);
    if (sub) { g.fillStyle = hex; g.font = `400 40px ${FUENTE_MONO}`; g.fillText(sub, 82, h / 2 + 52, w - 120); }
  });
}
// letras de plantilla pintadas (con desgaste)
function texPlantilla(kit, texto, { color = '#ffc27a', w = 1024, h = 192, size = 120, fondo = null, borde = false } = {}) {
  let s = 1234 + texto.length * 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return kit.canvas(w, h, g => {
    if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, w, h); }
    g.fillStyle = color; g.strokeStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = size; g.font = `800 ${fs}px ${FUENTE_TITULO}`;
    while (g.measureText(texto).width > w * 0.92 && fs > 20) { fs -= 4; g.font = `800 ${fs}px ${FUENTE_TITULO}`; }
    g.fillText(texto, w / 2, h / 2 + 4);
    if (borde) { g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); }
    // puentes de plantilla y desgaste
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 6; i++) g.fillRect(rnd() * w, 0, 4, h);
    for (let i = 0; i < 260; i++) { g.globalAlpha = 0.3 + rnd() * 0.7; g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * 3.2, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  });
}
function texRayas(kit, w = 512, h = 96) {
  return kit.canvas(w, h, g => {
    g.fillStyle = '#16121f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8b04a';
    for (let x = -h; x < w + h; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 32 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 400; i++) { g.globalAlpha = Math.random() * 0.5; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 1 + Math.random() * 2); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }, { repeat: [1, 1] });
}

// ---------- módulo de sensores MS-4 (0,5 × 0,35 × 0,35 m) ----------
// Marco local: origen en el centro de la cara trasera; +Z = frente (normal del zócalo), +Y = arriba, X = ancho (0,5 m).
export function buildSensorModule({ estado = 'nuevo', calidad = 'alta', interior = false } = {}) {
  const kit = crearKit(calidad);
  const roto = estado === 'roto';
  const W = 0.5, Hm = 0.35, D = 0.35;
  const g = new THREE.Group(); g.name = roto ? 'ModuloSensoresAveriado' : 'ModuloSensores';
  const tune = m => (interior ? deInterior(m) : m);
  const hollin = roto ? kit.canvas(256, 256, (c, w, h) => {
    c.fillStyle = '#b9b3c4'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = w * (0.55 + Math.random() * 0.5), y = h * Math.random() * 0.6, r = 20 + Math.random() * 90;
      const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(18,10,14,.85)'); gr.addColorStop(1, 'rgba(18,10,14,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    }
    const gr = c.createRadialGradient(w * .85, h * .2, 0, w * .85, h * .2, w * .5); gr.addColorStop(0, 'rgba(70,40,120,.45)'); gr.addColorStop(1, 'rgba(70,40,120,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  }) : null;
  const mPerla = kit.mat(tune(new THREE.MeshStandardMaterial({ color: roto ? 0xc9c3d2 : PALETA.perla, map: hollin, roughness: roto ? 0.8 : 0.36, metalness: 0.15 })));
  const mGraf = kit.mat(tune(new THREE.MeshStandardMaterial({ color: roto ? 0x1d1b24 : PALETA.grafito, roughness: 0.5, metalness: 0.6 })));
  const mViol = kit.mat(tune(new THREE.MeshStandardMaterial({ color: roto ? 0x3c2a5c : PALETA.violeta, roughness: 0.4, metalness: 0.3, emissive: PALETA.violeta, emissiveIntensity: roto ? 0 : 0.35 })));
  const mOro = kit.mat(tune(new THREE.MeshStandardMaterial({ color: 0xd8b070, roughness: 0.25, metalness: 1 })));
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(kit.geo(geo), mat); m.position.set(x, y, z); parent.add(m); return m; };
  // cuerpo y tapas
  add(new RoundedBoxGeometry(W - 0.1, Hm, D, 3, 0.025), mPerla, 0, 0, D / 2);
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.06, Hm + 0.012, D + 0.012, 2, 0.012), mGraf, s * (W / 2 - 0.03), 0, D / 2);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.018, Hm + 0.006, D + 0.006), mViol, s * 0.13, 0, D / 2);
  // bridas traseras con los cuatro pernos
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.07, 0.3, 0.02), mGraf, s * (W / 2 + 0.03), 0, 0.01);
  // asas
  for (const s of [-1, 1]) {
    for (const y of [-0.085, 0.085]) { const st = add(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8), mGraf, s * 0.17, y, D + 0.025); st.rotation.x = Math.PI / 2; }
    add(new THREE.CylinderGeometry(0.011, 0.011, 0.19, 10), mGraf, s * 0.17, 0, D + 0.05);
  }
  // conector trasero con pines
  add(new THREE.BoxGeometry(0.17, 0.1, 0.03), mGraf, 0, -0.06, -0.012);
  {
    const pins = [];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const p = new THREE.CylinderGeometry(0.0055, 0.0055, 0.035, 6); p.rotateX(Math.PI / 2); p.translate(-0.06 + i * 0.03, -0.075 + j * 0.03, -0.04); pins.push(p); }
    const mg = mergeGeometries(pins); pins.forEach(p => p.dispose()); add(mg, mOro, 0, 0, 0);
  }
  // etiqueta frontal
  const etiqueta = kit.canvas(512, 192, (c, w, h) => {
    c.fillStyle = '#1a1626'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 18); c.fill();
    c.strokeStyle = '#b89cf0'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#7a4fd0'; c.fillRect(22, 26, 10, h - 52);
    c.fillStyle = '#f2ecff'; c.font = `700 40px ${FUENTE_TITULO}`; c.textBaseline = 'middle'; c.fillText('MÓDULO DE SENSORES', 50, 58, w - 70);
    c.fillStyle = '#b89cf0'; c.font = `700 54px ${FUENTE_TITULO}`; c.fillText('MS-4', 50, 118);
    c.fillStyle = '#9d94b8'; c.font = `400 22px ${FUENTE_MONO}`; c.fillText('LA MALKEVNIA · N.º 0471', 200, 122, w - 220);
    c.fillStyle = '#d8d0ee'; for (let i = 0; i < 34; i++) { const bw = 1 + ((i * 7) % 4); c.fillRect(200 + i * 8, 140, bw, 26); }
    if (roto) {
      for (let i = 0; i < 14; i++) { const x = w * (0.45 + Math.random() * 0.6), y = h * Math.random(); const gr = c.createRadialGradient(x, y, 0, x, y, 60 + Math.random() * 80); gr.addColorStop(0, 'rgba(8,4,8,.95)'); gr.addColorStop(1, 'rgba(8,4,8,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }
    }
  });
  const mEtiq = kit.mat(tune(new THREE.MeshStandardMaterial({ map: etiqueta, roughness: 0.6, metalness: 0.1, emissive: 0xffffff, emissiveMap: etiqueta, emissiveIntensity: roto ? 0.05 : 0.35 })));
  add(new THREE.PlaneGeometry(0.26, 0.0975), mEtiq, 0, 0.045, D + 0.0015);
  // LEDs de estado
  const leds = [0, 1, 2].map(i => {
    const m = kit.mat(new THREE.MeshBasicMaterial({ color: 0x050308 }));
    add(new THREE.BoxGeometry(0.022, 0.012, 0.006), m, -0.05 + i * 0.05, -0.09, D + 0.002);
    return m;
  });
  // escáner giratorio (arriba)
  const escaner = new THREE.Group(); escaner.position.set(0.12, Hm / 2, D * 0.55); g.add(escaner);
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.03, 16), mGraf, 0, 0.015, 0, escaner);
  const cabeza = new THREE.Group(); cabeza.position.y = 0.03; escaner.add(cabeza);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), mGraf, 0, 0.025, 0, cabeza);
  const plato = add(new THREE.CylinderGeometry(0.055, 0.03, 0.018, 20, 1, true), mPerla, 0, 0.06, 0.012, cabeza); plato.rotation.x = 1.1;
  const mLente = kit.mat(new THREE.MeshBasicMaterial({ color: roto ? 0x060408 : 0x0b1a22 }));
  add(new THREE.SphereGeometry(0.012, 10, 8), mLente, 0, 0.062, 0.022, cabeza);
  if (roto) { cabeza.rotation.z = 0.55; cabeza.rotation.y = 0.8; }
  // pernos (cabeza hexagonal + vástago); salen hacia +Z al desatornillar
  const pernos = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const b = new THREE.Group(); b.position.set(sx * (W / 2 + 0.03), sy * 0.1, 0.02); g.add(b);
    const cab = add(new THREE.CylinderGeometry(0.016, 0.016, 0.013, 6), mGraf, 0, 0, 0.0065, b); cab.rotation.x = Math.PI / 2;
    const ar = add(new THREE.CylinderGeometry(0.019, 0.019, 0.003, 14), mViol, 0, 0, 0.0015, b); ar.rotation.x = Math.PI / 2;
    const va = add(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8), mGraf, 0, 0, -0.025, b); va.rotation.x = Math.PI / 2;
    b.userData.base = b.position.clone(); pernos.push(b);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = !interior; });
  // punto quemado (de aquí salen las chispas del averiado)
  const quemado = new THREE.Object3D(); quemado.position.set(0.16, Hm / 2 - 0.02, D * 0.75); g.add(quemado);

  const C_VERDE = new THREE.Color(0.35, 2.6, 0.9), C_ROJO = new THREE.Color(3.2, 0.25, 0.3), C_AMBAR = new THREE.Color(1.6, 0.9, 0.25), C_APAG = new THREE.Color(0.02, 0.012, 0.03), C_CIAN = new THREE.Color(0.5, 2.6, 3.2);
  let modoLeds = roto ? 'averia' : 'espera', giro = 0, girando = false;
  const api = {
    object: g, pernos, escaner: cabeza, quemado, roto,
    setLeds(m) { modoLeds = m; },
    setScanner(b) { girando = b; mLente.color.copy(b ? C_CIAN : (roto ? C_APAG : new THREE.Color(0x0b1a22))); },
    update(dt, t) {
      for (let i = 0; i < 3; i++) {
        const c = leds[i].color;
        if (modoLeds === 'ok') c.copy(C_VERDE).multiplyScalar(0.85 + 0.15 * Math.sin(t * 2 + i));
        else if (modoLeds === 'espera') c.copy(i === 0 ? C_AMBAR : C_APAG).multiplyScalar(i === 0 ? 0.6 + 0.4 * (Math.sin(t * 2.2) > 0 ? 1 : 0.2) : 1);
        else if (modoLeds === 'averia') { const f = (Math.sin(t * 23) + Math.sin(t * 37.3) + Math.sin(t * 5.1)) > 0.6 ? 1 : 0.08; c.copy(i === 1 ? C_ROJO : C_APAG).multiplyScalar(i === 1 ? f : 1); }
        else c.copy(C_APAG);
      }
      if (girando) { giro += dt * 2.4; cabeza.rotation.y = giro; }
    },
    dispose() { g.parent?.remove(g); kit.dispose(); },
  };
  api.update(0, 0);
  return api;
}

// ---------- traje EVA colgado (mira a +Z local) ----------
function trajeColgado(kit, M) {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(kit.geo(geo), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  add(new RoundedBoxGeometry(0.5, 0.56, 0.36, 3, 0.12), M.traje, 0, 1.36, 0);                // torso rígido
  add(new RoundedBoxGeometry(0.46, 0.64, 0.24, 3, 0.07), M.traje, 0, 1.38, -0.27);           // mochila
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.03, 0.5, 0.2), M.grafito, s * 0.235, 1.38, -0.27);
  add(new THREE.BoxGeometry(0.22, 0.13, 0.07), M.grafito, 0, 1.24, 0.2);                       // caja de control del pecho
  add(new THREE.BoxGeometry(0.15, 0.022, 0.01), M.ledCian, 0, 1.27, 0.237);
  add(new THREE.CylinderGeometry(0.205, 0.215, 0.07, 24), M.lila, 0, 1.06, 0);                 // cintura lila
  add(new THREE.CapsuleGeometry(0.19, 0.12, 4, 16), M.traje, 0, 0.94, 0);                      // cadera
  add(new THREE.TorusGeometry(0.15, 0.03, 10, 28), M.violeta, 0, 1.66, 0, Math.PI / 2);        // anillo del cuello
  add(new THREE.SphereGeometry(0.2, 28, 20), M.traje, 0, 1.84, -0.01);                         // casco
  const vis = add(new THREE.SphereGeometry(0.172, 28, 18, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.2, Math.PI * 0.46), M.visor, 0, 1.84, 0.02);
  vis.scale.set(1, 1, 1.08);
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.11, 18, 14), M.traje, s * 0.29, 1.53, 0);                   // hombro
    add(new THREE.CapsuleGeometry(0.075, 0.24, 4, 12), M.traje, s * 0.32, 1.32, 0.01, 0, 0, s * 0.1);
    add(new THREE.CylinderGeometry(0.083, 0.083, 0.04, 16), M.lila, s * 0.323, 1.36, 0.01, 0, 0, s * 0.1);
    add(new THREE.CapsuleGeometry(0.068, 0.22, 4, 12), M.traje, s * 0.35, 1.06, 0.04, -0.12, 0, s * 0.05);
    add(new THREE.CylinderGeometry(0.075, 0.07, 0.05, 16), M.violeta, s * 0.355, 0.92, 0.05, -0.12, 0, 0);
    add(new RoundedBoxGeometry(0.09, 0.14, 0.11, 2, 0.035), M.grafito, s * 0.355, 0.83, 0.06);  // guante
    add(new THREE.CapsuleGeometry(0.095, 0.3, 4, 12), M.traje, s * 0.11, 0.66, 0.0);             // muslo
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16), M.lila, s * 0.11, 0.6, 0);
    add(new THREE.CapsuleGeometry(0.085, 0.28, 4, 12), M.traje, s * 0.11, 0.33, 0.01);
    add(new RoundedBoxGeometry(0.13, 0.12, 0.24, 2, 0.04), M.grafito, s * 0.11, 0.12, 0.04);    // bota
  }
  // percha
  add(new THREE.BoxGeometry(0.62, 0.035, 0.05), M.grafito, 0, 1.62, -0.18);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), M.grafito, 0, 1.86, -0.24);
  return g;
}

function soldador(kit, M) {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(kit.geo(geo), mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  add(new RoundedBoxGeometry(0.08, 0.17, 0.1, 2, 0.02), M.perla, 0, 0.02, 0);
  add(new THREE.CylinderGeometry(0.026, 0.03, 0.15, 12), M.grafito, 0, 0.17, -0.01);
  add(new THREE.CylinderGeometry(0.043, 0.043, 0.02, 16), M.violeta, 0, -0.07, 0);
  add(new THREE.CylinderGeometry(0.012, 0.03, 0.12, 12), M.cobre, 0, -0.14, 0);
  add(new THREE.BoxGeometry(0.03, 0.01, 0.004), M.ledCian, 0, 0.06, 0.051);
  return g;
}

// ---------- la sala ----------
export function buildAirlockRoom(layout, opts = {}) {
  const paredes = opts.paredes ?? true, luces = opts.luces ?? true, calidad = opts.calidad || 'alta';
  const trajes = opts.trajes ?? (paredes ? 1 : 2);   // en el paseo, el traje 01 lo lleva puesto el capitán
  const kit = crearKit(calidad);
  const H = layout?.ship?.height ?? 3, S = layout?.tile ?? 1.5;
  const Wn = (layout?.ship?.z ?? 0) + (layout?.ship?.depth ?? 24);
  const sala = (layout?.rooms || []).find(r => r.id === 'esclusa') || { x: 43.5, z: 15, width: 9, depth: 7.5 };
  const hatch = (layout?.hatches || []).find(h => (h.room || 'esclusa') === 'esclusa') || { x: 48, z: 22.5, facing: '+z', width: 2, height: 2.3 };
  const puerta = (layout?.doors || []).find(d => d.between?.includes('esclusa') && d.between?.includes('pasillo'))
    || (layout?.doors || []).find(d => d.between?.includes('esclusa')) || { x: 46.5, z: 13.5, width: 3, depth: 1.5 };
  const x0 = sala.x, x1 = sala.x + sala.width, z0 = sala.z, z1 = sala.z + sala.depth, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const hx = hatch.x, hw = hatch.width ?? 2, hh = hatch.height ?? 2.3;
  const DOOR_H = 2.3;
  const pX0 = puerta.x, pX1 = puerta.x + puerta.width, pCx = (pX0 + pX1) / 2;

  const object = new THREE.Group(); object.name = 'SalaEsclusa';
  const estatico = new THREE.Group(); estatico.name = 'esclusa-estatico'; object.add(estatico);
  const dinamico = new THREE.Group(); dinamico.name = 'esclusa-dinamico'; dinamico.userData.dinamico = true; object.add(dinamico);
  const tune = m => (paredes ? deInterior(m) : m);
  const std = o => kit.mat(tune(new THREE.MeshStandardMaterial(o)));
  const glow = (c, i = 1) => kit.mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), toneMapped: false }));

  // --- texturas del interior (mismo estilo que la nave) ---
  const wallMap = kit.canvas(256, 512, (g, w, h) => {
    g.fillStyle = '#2a2244'; g.fillRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, 'rgba(255,255,255,.05)'); grd.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#151027'; g.lineWidth = 4;
    [[6, 6, w - 12, 150], [6, 166, w - 12, 210], [6, 386, w - 12, 120]].forEach(r => g.strokeRect(...r));
    g.fillStyle = '#3a3060'; g.fillRect(16, 180, w - 32, 6);
    g.fillStyle = '#1b1530'; g.fillRect(0, 380, w, 4);
    g.fillStyle = '#4a3f78'; for (const [x, y] of [[16, 16], [w - 16, 16], [16, 140], [w - 16, 140]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  }, { repeat: [1, 1] });
  const wallEmis = kit.canvas(256, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6b4fd8'; g.fillRect(0, 376, w, 3);
    g.fillStyle = '#8a74ff'; g.fillRect(28, 60, 6, 40); g.fillRect(40, 60, 6, 40);
  }, { repeat: [1, 1] });
  const pisada = gris => (g, w, h) => {
    g.fillStyle = gris ? '#000' : '#1c1731'; g.fillRect(0, 0, w, h);
    for (let y = 0, r = 0; y < h; y += 22, r++) for (let x = (r % 2) * 11; x < w; x += 22) {
      g.save(); g.translate(x + 6, y + 6); g.rotate((r + Math.floor(x / 22)) % 2 ? 0.8 : -0.8);
      g.fillStyle = gris ? '#bbb' : '#2c2548'; g.beginPath(); g.roundRect(-7, -2.2, 14, 4.4, 2.2); g.fill();
      if (!gris) { g.fillStyle = 'rgba(190,170,255,.10)'; g.fillRect(-6, -2, 12, 1.2); }
      g.restore();
    }
    g.fillStyle = gris ? '#555' : '#0c0918'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h); g.fillRect(w / 2 - 2, 0, 4, h); g.fillRect(0, h / 2 - 2, w, 4);
    for (const [x, y] of [[14, 14], [w / 2 + 14, 14], [14, h / 2 + 14], [w / 2 + 14, h / 2 + 14], [w / 2 - 14, h / 2 - 14], [w - 14, h - 14], [w - 14, h / 2 - 14], [w / 2 - 14, h - 14]]) {
      g.fillStyle = gris ? '#888' : '#3d3466'; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill();
    }
  };
  const floorMap = kit.canvas(512, 512, pisada(false), { repeat: [1, 1] });
  const floorBump = kit.canvas(512, 512, pisada(true), { repeat: [1, 1], srgb: false });
  const ceilMap = kit.canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#1d1736'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#0c0a18'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
    g.strokeStyle = '#2e2654'; g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48);
    g.fillStyle = '#120e24'; for (let i = 0; i < 6; i++) g.fillRect(52 + i * 26, 122, 14, 5);
  }, { repeat: [1, 1] });
  const ribMap = kit.canvas(128, 256, (g, w, h) => {
    g.fillStyle = '#231d3a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = '#16122a'; g.fillRect(0, y, w, 6); g.fillStyle = '#3a3160'; g.fillRect(0, y + 6, w, 2); }
  }, { repeat: [1, 1] });

  const M = {
    wall: std({ map: wallMap, emissiveMap: wallEmis, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.75, metalness: 0.35 }),
    floor: std({ map: floorMap, bumpMap: floorBump, bumpScale: 2.2, roughness: 0.5, metalness: 0.55 }),
    ceil: std({ map: ceilMap, roughness: 0.9, metalness: 0.2, emissive: 0x1a1433, emissiveIntensity: 1 }),
    rib: std({ map: ribMap, roughness: 0.55, metalness: 0.6 }),
    metal: std({ color: 0x3b3260, roughness: 0.45, metalness: 0.7 }),
    dark: std({ color: 0x18122b, roughness: 0.6, metalness: 0.5 }),
    grafito: std({ color: PALETA.grafito, roughness: 0.5, metalness: 0.55 }),
    perla: std({ color: PALETA.perla, roughness: 0.4, metalness: 0.12 }),
    traje: std({ color: 0xf1eef6, roughness: 0.78, metalness: 0.02 }),
    lila: std({ color: PALETA.lila, roughness: 0.55, metalness: 0.1, emissive: PALETA.lila, emissiveIntensity: 0.12 }),
    violeta: std({ color: PALETA.violeta, roughness: 0.4, metalness: 0.3, emissive: PALETA.violeta, emissiveIntensity: 0.25 }),
    visor: std({ color: 0x6a4cc0, roughness: 0.08, metalness: 1, emissive: 0x2a1458, emissiveIntensity: 0.9 }),
    tela: std({ color: 0x4b2d7a, roughness: 0.95 }),
    cobre: std({ color: 0xc08a5a, roughness: 0.3, metalness: 1 }),
    ambarRiel: std({ color: PALETA.ambar, roughness: 0.4, metalness: 0.3, emissive: PALETA.ambar, emissiveIntensity: 0.12 }),
    ledCian: glow(PALETA.cian, 2.2),
    ledVerde: glow(0x6affc8, 2.0),
    ledAmbar: glow(PALETA.ambar, 2.0),
    ledRojo: glow(0xff5a6a, 2.2),
  };
  // materiales que cambian con el estado (no se fusionan con otros: se tiñen en update)
  const mPanelTecho = kit.mat(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  const mTira = kit.mat(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  const mListo = kit.mat(new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }));
  const mSello = kit.mat(new THREE.MeshBasicMaterial({ color: 0xff5a6a, toneMapped: false }));

  const add = (geo, mat, x, y, z, parent = estatico) => { const m = new THREE.Mesh(kit.geo(geo), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const caja = (w, h, d, x, y, z, mat, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, parent);
  const plano = (w, h, mat, x, y, z, ry = 0, rx = 0, parent = estatico) => { const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z, parent); m.rotation.set(rx, ry, 0); return m; };
  const decal = (tex, w, h, x, y, z, ry = 0, rx = 0, { brillo = 0, op = 1 } = {}) => {
    const m = std({ map: tex, transparent: true, opacity: op, roughness: 0.75, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: brillo ? 0xffffff : 0x000000, emissiveMap: brillo ? tex : null, emissiveIntensity: brillo });
    return plano(w, h, m, x, y, z, ry, rx);
  };
  const colliders = [];
  const col = (ax, az, bx, bz) => colliders.push([Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)]);

  // ================= estructura (solo en el paseo) =================
  if (paredes) {
    const rect = (cara, a0, a1, y0, y1) => {
      const g = new THREE.PlaneGeometry(Math.abs(a1 - a0), y1 - y0), m = new THREE.Matrix4(), ac = (a0 + a1) / 2, yc = (y0 + y1) / 2;
      if (cara === '-z') m.makeTranslation(ac, yc, z0);
      else if (cara === '+z') m.makeRotationY(Math.PI).setPosition(ac, yc, z1);
      else if (cara === '-x') m.makeRotationY(Math.PI / 2).setPosition(x0, yc, ac);
      else m.makeRotationY(-Math.PI / 2).setPosition(x1, yc, ac);
      g.applyMatrix4(m);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const a = cara.endsWith('z') ? p.getX(i) - x0 : p.getZ(i) - z0; uv.setXY(i, a / S, p.getY(i) / H); }
      return g;
    };
    const muros = [
      rect('-z', x0, pX0, 0, H), rect('-z', pX1, x1, 0, H), rect('-z', pX0, pX1, DOOR_H, H),
      rect('+z', x0, hx - hw / 2, 0, H), rect('+z', hx + hw / 2, x1, 0, H), rect('+z', hx - hw / 2, hx + hw / 2, hh, H),
      rect('-x', z0, z1, 0, H), rect('+x', z0, z1, 0, H),
    ];
    const mg = mergeGeometries(muros); muros.forEach(g => g.dispose());
    add(mg, M.wall, 0, 0, 0);
    // suelo y techo (UV en metros: 3 m por textura, como la nave)
    const suelo = plano(x1 - x0, z1 - z0, M.floor, cx, 0, cz, 0, -Math.PI / 2);
    const techo = plano(x1 - x0, z1 - z0, M.ceil, cx, H, cz, 0, Math.PI / 2);
    for (const m of [suelo, techo]) { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 3, uv.getY(i) * (z1 - z0) / 3); }
    // túnel de la compuerta (forro interior del hueco, hasta casi la piel exterior)
    const tz0 = z1, tz1 = Wn - 0.16, tl = tz1 - tz0, tc = (tz0 + tz1) / 2, e = 0.025;
    const lado = s => { const m = plano(tl, hh, M.rib, hx + s * (hw / 2 - e), hh / 2, tc, -s * Math.PI / 2); const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * tl / 1.2, uv.getY(i) * hh / 2.4); };
    lado(-1); lado(1);
    plano(hw - 2 * e, tl, M.rib, hx, hh - e, tc, 0, Math.PI / 2);
    const sueloT = plano(hw - 2 * e, tl, M.floor, hx, 0.012, tc, 0, -Math.PI / 2);
    { const uv = sueloT.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * hw / 3, uv.getY(i) * tl / 3); }
    // guías luminosas del túnel (cian «listo» en vacío)
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.03, 0.03, tl - 0.1), mListo, hx + s * (hw / 2 - e - 0.03), 0.03, tc);
      add(new THREE.BoxGeometry(0.03, 0.03, tl - 0.1), mListo, hx + s * (hw / 2 - e - 0.03), hh - e - 0.03, tc);
    }
    // cuadernas del túnel
    for (const z of [tz0 + 0.35, tz1 - 0.3]) {
      for (const s of [-1, 1]) caja(0.06, hh, 0.1, hx + s * (hw / 2 - e - 0.03), 0, z, M.metal);
      caja(hw - 2 * e, 0.06, 0.1, hx, hh - e - 0.06, z, M.metal);
    }
    // puerta interior sellada (estilo de las puertas de la nave)
    const pw = pX1 - pX0;
    const mPuerta = std({ color: 0x4a3f78, roughness: 0.4, metalness: 0.7, emissive: 0xdfe6ff, emissiveIntensity: 0.06 });
    for (const s of [-1, 1]) {
      caja(pw / 2 - 0.01, DOOR_H, 0.1, pCx + s * (pw / 4 + 0.005), 0, z0 + 0.03, mPuerta);
      caja(0.06, 1.6, 0.03, pCx + s * 0.09, 0.35, z0 + 0.09, glow(0xdfe6ff, 1.0));
    }
    for (const s of [-1, 1]) caja(0.06, DOOR_H, 0.06, pCx + s * (pw / 2 - 0.03), 0, z0 + 0.03, glow(0xdfe6ff, 0.9));
    caja(pw, 0.06, 0.06, pCx, DOOR_H, z0 + 0.03, glow(0xdfe6ff, 0.9));
    // barra de sellado roja y su cartel
    caja(pw * 0.86, 0.09, 0.06, pCx, 1.18, z0 + 0.14, mSello);
    decal(texPlantilla(kit, 'SELLADA DURANTE EL PASEO', { color: '#ff8a96', w: 1024, h: 128, size: 80 }), 1.9, 0.24, pCx, 1.42, z0 + 0.135, 0, 0, { brillo: 0.6 });
    const cartel = new THREE.Mesh(kit.geo(new THREE.PlaneGeometry(2.2, 0.55)), kit.mat(new THREE.MeshBasicMaterial({ map: texCartel(kit, 'Pasillo central', 'Puerta interior · sellada', 0xa48bff), transparent: true, toneMapped: false })));
    cartel.position.set(pCx, (DOOR_H + H) / 2, z0 + 0.01); estatico.add(cartel);
    // paneles de luz del techo
    for (const s of [-1, 1]) {
      caja(2.6, 0.06, 0.8, cx + s * 2.2, H - 0.06, cz, M.dark);
      add(new THREE.BoxGeometry(2.4, 0.02, 0.6), mPanelTecho, cx + s * 2.2, H - 0.065, cz);
    }
    add(new THREE.BoxGeometry(0.5, 0.02, 0.5), mPanelTecho, hx, H - 0.02, z1 - 0.9);
    // pasamanos ámbar para flotar por la sala
    for (const [xa, za, xb, zb] of [[x0 + 0.09, z0 + 0.8, x0 + 0.09, z1 - 0.8], [x1 - 0.09, z0 + 0.8, x1 - 0.09, z1 - 0.8]]) {
      const len = Math.hypot(xb - xa, zb - za);
      for (const y of [2.45]) { const r = add(new THREE.CylinderGeometry(0.022, 0.022, len, 10), M.ambarRiel, (xa + xb) / 2, y, (za + zb) / 2); r.rotation.x = Math.PI / 2; }
      for (let k = 0; k <= 3; k++) { const z = za + (zb - za) * k / 3; caja(0.1, 0.03, 0.03, xa + (xa < cx ? -0.04 : 0.04), 2.435, z, M.grafito); }
    }
    for (const s of [-1, 1]) { const r = add(new THREE.CylinderGeometry(0.022, 0.022, 1.6, 10), M.ambarRiel, hx + s * (hw / 2 + 0.32), 1.25, z1 - 0.09); }
  }

  // ================= marco interior de la compuerta (las dos versiones) =================
  {
    const fz = z1 - 0.05;
    for (const s of [-1, 1]) {
      caja(0.16, hh + 0.16, 0.1, hx + s * (hw / 2 + 0.08), 0, fz, M.grafito);
      caja(0.035, hh, 0.02, hx + s * (hw / 2 + 0.08), 0.04, fz - 0.06, mTira);
    }
    caja(hw + 0.32, 0.16, 0.1, hx, hh, fz, M.grafito);
    caja(hw + 0.1, 0.035, 0.02, hx, hh + 0.06, fz - 0.06, mTira);
    // rayas de peligro en el suelo y plantilla
    plano(hw + 0.8, 0.5, std({ map: texRayas(kit), roughness: 0.8, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 }), hx, 0.004, z1 - 0.3, 0, -Math.PI / 2);
    decal(texPlantilla(kit, 'ZONA DE CICLO', { color: '#ffc27a', w: 1024, h: 160, size: 110 }), 2.4, 0.375, hx, 0.005, z1 - 1.0, Math.PI, -Math.PI / 2, { op: 0.85 });
    decal(texPlantilla(kit, 'COMPUERTA EXTERIOR · PELIGRO: VACÍO', { color: '#ffc27a', w: 1536, h: 128, size: 82 }), 2.6, 0.22, hx, hh + 0.36, z1 - 0.01, Math.PI, 0, { brillo: 0.25 });
    decal(texPlantilla(kit, 'ESCLUSA 1 · ESTRIBOR', { color: '#b89cf0', w: 1024, h: 128, size: 90 }), 2.4, 0.3, x1 - 0.01, 2.62, cz + 1.2, -Math.PI / 2, 0, { brillo: 0.3 });
  }

  // ================= taquilla de trajes (pared −X) =================
  const tqZ = z0 + 2.75, tqW = 2.3;
  {
    const fx = x0 + 0.02, d = 0.66;
    caja(d, 0.1, tqW, fx + d / 2, 0, tqZ, M.dark);                                  // zócalo
    caja(0.04, 2.4, tqW, fx + 0.02, 0, tqZ, M.dark);                                 // fondo
    for (const s of [-1, 0, 1]) caja(d, 2.4, 0.05, fx + d / 2, 0, tqZ + s * (tqW / 2 - 0.025), s === 0 ? M.grafito : M.perla);
    caja(d + 0.04, 0.32, tqW + 0.04, fx + d / 2, 2.4, tqZ, M.grafito);              // cabecero
    decal(texPlantilla(kit, 'TRAJES EVA', { color: '#e9e6ef', w: 1024, h: 160, size: 112 }), 1.3, 0.2, fx + d + 0.025, 2.56, tqZ, Math.PI / 2, 0, { brillo: 0.5 });
    for (const [k, s] of [[0, -1], [1, 1]]) {
      const bz = tqZ + s * (tqW / 4);
      add(new THREE.BoxGeometry(0.02, 2.1, 0.02), M.violeta, fx + 0.045, 1.2, bz - 0.5);
      add(new THREE.BoxGeometry(0.02, 2.1, 0.02), M.violeta, fx + 0.045, 1.2, bz + 0.5);
      add(new THREE.BoxGeometry(0.02, 0.02, 1.0), M.violeta, fx + 0.045, 2.25, bz);
      const r = add(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 10), M.grafito, fx + 0.32, 2.15, bz); r.rotation.x = Math.PI / 2;
      const enUso = k < 2 - trajes;
      decal(texPlantilla(kit, enUso ? '01 · EN USO' : '0' + (k + 1) + ' · LISTO', { color: enUso ? '#ffc27a' : '#7fe3ff', w: 512, h: 128, size: 70 }), 0.5, 0.125, fx + d + 0.025, 2.33, bz, Math.PI / 2, 0, { brillo: 1.4 });
      add(new THREE.SphereGeometry(0.02, 10, 8), enUso ? M.ledAmbar : M.ledVerde, fx + d + 0.01, 2.33, bz + 0.33);
      if (!enUso) { const t = trajeColgado(kit, M); t.position.set(fx + 0.36, 0.22, bz); t.rotation.y = Math.PI / 2; estatico.add(t); }
      else { const pr = add(new THREE.BoxGeometry(0.05, 0.035, 0.62), M.grafito, fx + 0.2, 1.84, bz); }
    }
    col(x0, tqZ - tqW / 2, x0 + d + 0.05, tqZ + tqW / 2);
  }
  const interactPoint = new THREE.Vector3(x0 + 1.5, 0, tqZ);

  // ================= banco (pared −X, junto a la compuerta) =================
  {
    const bz0 = tqZ + tqW / 2 + 0.45, bz1 = z1 - 0.55, bl = bz1 - bz0, bc = (bz0 + bz1) / 2;
    caja(0.46, 0.08, bl, x0 + 0.27, 0.38, bc, M.grafito);
    caja(0.42, 0.08, bl - 0.06, x0 + 0.27, 0.46, bc, M.tela);
    caja(0.07, 0.5, bl - 0.1, x0 + 0.06, 0.6, bc, M.tela);
    for (const s of [-1, 1]) caja(0.06, 0.38, 0.06, x0 + 0.42, 0, bc + s * (bl / 2 - 0.12), M.metal);
    add(new THREE.BoxGeometry(0.02, 0.02, bl - 0.2), M.violeta, x0 + 0.495, 0.42, bc);
    col(x0, bz0, x0 + 0.5, bz1);
    // casco de repuesto y guantes sobre el banco
    add(new THREE.SphereGeometry(0.17, 24, 18), M.traje, x0 + 0.27, 0.66, bc + 0.35);
    const v = add(new THREE.SphereGeometry(0.148, 24, 16, -Math.PI * 0.4, Math.PI * 0.8, Math.PI * 0.22, Math.PI * 0.44), M.visor, x0 + 0.27, 0.66, bc + 0.35); v.rotation.y = Math.PI / 2;
    add(new RoundedBoxGeometry(0.1, 0.06, 0.16, 2, 0.025), M.grafito, x0 + 0.24, 0.53, bc - 0.3);
  }

  // ================= repuestos (pared +X) =================
  const repuestos = [];
  {
    const rz = z0 + 1.55, rw = 1.5, fx = x1 - 0.02, d = 0.56;
    for (const s of [-1, 1]) caja(d, 1.9, 0.05, fx - d / 2, 0, rz + s * (rw / 2 - 0.025), M.grafito);
    for (const y of [0.1, 0.78, 1.46]) caja(d, 0.04, rw, fx - d / 2, y, rz, M.metal);
    caja(0.03, 1.9, rw, fx - 0.015, 0, rz, M.dark);
    for (const y of [0.14, 0.82, 1.5]) add(new THREE.BoxGeometry(0.012, 0.012, rw - 0.12), M.violeta, fx - d + 0.006, y, rz);
    decal(texPlantilla(kit, 'REPUESTOS · MÓDULOS MS-4', { color: '#b89cf0', w: 1024, h: 128, size: 76 }), 1.4, 0.175, fx - 0.035, 2.06, rz, -Math.PI / 2, 0, { brillo: 0.45 });
    for (const y of [0.14, 0.82]) {
      const m = buildSensorModule({ estado: 'nuevo', calidad, interior: paredes });
      m.object.position.set(fx - 0.06, y + 0.175 + 0.0, rz); m.object.rotation.y = -Math.PI / 2;
      m.setLeds('espera'); dinamico.add(m.object); repuestos.push(m);
    }
    col(fx - d, rz - rw / 2, x1, rz + rw / 2);
  }

  // ================= herramientas (pared +X) =================
  {
    const hz = z0 + 3.95, rw = 1.5, fx = x1 - 0.03;
    const peg = kit.canvas(256, 256, (g, w, h) => {
      g.fillStyle = '#272236'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#121019'; for (let y = 12; y < h; y += 21) for (let x = 12; x < w; x += 21) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }
    }, { repeat: [3, 2] });
    caja(0.03, 1.1, rw, fx, 0.95, hz, std({ map: peg, roughness: 0.7, metalness: 0.4 }));
    for (const y of [0.95, 2.05]) add(new THREE.BoxGeometry(0.02, 0.02, rw), M.violeta, fx - 0.02, y, hz);
    decal(texPlantilla(kit, 'HERRAMIENTAS', { color: '#e9e6ef', w: 1024, h: 128, size: 92 }), 1.2, 0.15, fx - 0.02, 2.2, hz, -Math.PI / 2, 0, { brillo: 0.45 });
    const enUso = paredes ? 1 : 0;
    for (let i = 0; i < 3; i++) {
      const z = hz - 0.45 + i * 0.45;
      caja(0.1, 0.05, 0.12, fx - 0.06, 1.62, z, M.grafito);
      if (i < enUso) { decal(texPlantilla(kit, 'EN USO', { color: '#ffc27a', w: 512, h: 128, size: 80 }), 0.3, 0.075, fx - 0.02, 1.45, z, -Math.PI / 2, 0, { brillo: 1 }); continue; }
      const s = soldador(kit, M); s.position.set(fx - 0.09, 1.5, z); s.rotation.y = -Math.PI / 2; estatico.add(s);
    }
    // llaves
    for (let i = 0; i < 4; i++) { const k = add(new THREE.BoxGeometry(0.02, 0.24 - i * 0.03, 0.035), M.metal, fx - 0.03, 1.2, hz + 0.25 + i * 0.09 - 0.65); }
    col(fx - 0.2, hz - rw / 2, x1, hz + rw / 2);
  }

  // ================= panel de control de presión (pared +Z, a un lado de la compuerta) =================
  const panelX = hx - hw / 2 - 0.95;
  const pantalla = { canvas: null, tex: null, dirty: true, ultimo: '', t: 0 };
  {
    const pz = z1 - 0.02;
    add(new RoundedBoxGeometry(1.25, 1.3, 0.14, 3, 0.03), M.grafito, panelX, 1.45, pz - 0.07);
    add(new THREE.BoxGeometry(1.08, 0.68, 0.02), M.dark, panelX, 1.66, pz - 0.145);
    const c = document.createElement('canvas'); const k = calidad === 'baja' ? 0.5 : 1;
    c.width = 640 * k; c.height = 384 * k; pantalla.canvas = c;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; kit.tex(t); pantalla.tex = t;
    const pm = kit.mat(new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: new THREE.Color(1.25, 1.25, 1.25) }));
    const scr = add(new THREE.PlaneGeometry(1.0, 0.6), pm, panelX, 1.66, pz - 0.16); scr.rotation.y = Math.PI;
    // botonera y válvula manual
    const bots = [M.ledAmbar, M.ledCian, M.ledRojo, M.ledVerde];
    bots.forEach((m, i) => { const b = add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), m, panelX - 0.33 + i * 0.16, 1.13, pz - 0.15); b.rotation.x = Math.PI / 2; });
    const rueda = add(new THREE.TorusGeometry(0.11, 0.014, 8, 28), M.ambarRiel, panelX + 0.38, 1.0, pz - 0.17);
    for (let i = 0; i < 3; i++) { const r = add(new THREE.BoxGeometry(0.22, 0.014, 0.014), M.ambarRiel, panelX + 0.38, 1.0, pz - 0.17); r.rotation.z = i * Math.PI / 3; }
    decal(texPlantilla(kit, 'VÁLVULA MANUAL', { color: '#ffc27a', w: 512, h: 96, size: 54 }), 0.3, 0.056, panelX + 0.38, 0.84, pz - 0.145, Math.PI, 0, { brillo: 0.6 });
    col(panelX - 0.62, z1 - 0.2, panelX + 0.62, z1);
  }

  // ================= carrete del cable de seguridad (al otro lado de la compuerta) =================
  const reelX = hx + hw / 2 + 0.78;
  let tambor;
  {
    const pz = z1 - 0.02;
    add(new RoundedBoxGeometry(0.86, 1.0, 0.42, 3, 0.04), M.grafito, reelX, 1.25, pz - 0.21);
    add(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 40), M.perla, reelX, 1.3, pz - 0.425).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.3, 0.018, 8, 40), M.violeta, reelX, 1.3, pz - 0.44);
    // tambor visible tras el ojo de buey
    const cableTex = kit.canvas(256, 64, (g, w, h) => { for (let x = 0; x < w; x += 8) { g.fillStyle = (x / 8) % 2 ? '#b89cf0' : '#ffc27a'; g.fillRect(x, 0, 8, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 6, 0, 2, h); } }, { repeat: [6, 1] });
    tambor = new THREE.Group(); tambor.position.set(reelX, 1.3, pz - 0.44); dinamico.add(tambor);
    const mt = new THREE.Mesh(kit.geo(new THREE.CylinderGeometry(0.22, 0.22, 0.012, 32)), std({ map: cableTex, roughness: 0.6, metalness: 0.1 }));
    mt.rotation.x = Math.PI / 2; tambor.add(mt);
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(kit.geo(new THREE.BoxGeometry(0.4, 0.03, 0.02)), M.grafito); r.rotation.z = i * Math.PI / 4; r.position.z = -0.012; tambor.add(r); }
    const cristal = kit.mat(new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false }));
    add(new THREE.CircleGeometry(0.29, 40), cristal, reelX, 1.3, pz - 0.447).rotation.y = Math.PI;
    decal(texPlantilla(kit, 'CABLE DE SEGURIDAD · 90 m', { color: '#ffc27a', w: 1024, h: 128, size: 70 }), 0.8, 0.1, reelX, 0.86, pz - 0.425, Math.PI, 0, { brillo: 0.6 });
    // cable: del carrete a la polea del marco y por el techo del túnel
    const pts = [new THREE.Vector3(reelX - 0.36, 1.66, pz - 0.2), new THREE.Vector3(reelX - 0.5, 2.05, pz - 0.14), new THREE.Vector3(hx + hw / 2 - 0.12, hh - 0.12, pz - 0.1)];
    if (paredes) pts.push(new THREE.Vector3(hx + hw / 2 - 0.12, hh - 0.14, z1 + 0.5), new THREE.Vector3(hx + hw / 2 - 0.12, hh - 0.14, Wn - 0.25));
    const curva = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    add(new THREE.TubeGeometry(curva, 48, 0.012, 6, false), std({ color: PALETA.ambar, roughness: 0.5, metalness: 0.2, emissive: PALETA.ambar, emissiveIntensity: 0.15 }), 0, 0, 0);
    add(new THREE.TorusGeometry(0.06, 0.016, 8, 20), M.metal, hx + hw / 2 - 0.12, hh - 0.12, pz - 0.1);
    col(reelX - 0.45, z1 - 0.45, reelX + 0.45, z1);
  }

  // ================= balizas giratorias ámbar =================
  const balizas = [];
  const texHaz = kit.canvas(128, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const gv = g.createLinearGradient(0, 0, 0, h); gv.addColorStop(0, 'rgba(0,0,0,1)'); gv.addColorStop(0.5, 'rgba(0,0,0,0)'); gv.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = gv; g.fillRect(0, 0, w, h);
  });
  const mHaz = kit.mat(new THREE.MeshBasicMaterial({ map: texHaz, color: new THREE.Color(PALETA.ambar).multiplyScalar(1.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const mCupula = kit.mat(new THREE.MeshStandardMaterial({ color: 0xffb04a, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.75, emissive: 0xff9a2a, emissiveIntensity: 0.05 }));
  const mBombilla = kit.mat(new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }));
  const geoHaz = kit.geo(new THREE.PlaneGeometry(0.9, 0.26)); geoHaz.translate(0.47, 0, 0);
  const sitios = [[hx - hw / 2 - 0.35, hh + 0.36, z1 - 0.12], [hx + hw / 2 + 0.35, hh + 0.36, z1 - 0.12]];
  if (paredes) sitios.push([pCx - (pX1 - pX0) / 2 - 0.4, 2.55, z0 + 0.12]);
  for (const [bx, by, bz] of sitios) {
    const b = new THREE.Group(); b.position.set(bx, by, bz); dinamico.add(b);
    const base = new THREE.Mesh(kit.geo(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 20)), M.grafito); base.position.y = -0.07; b.add(base);
    const brazo = new THREE.Mesh(kit.geo(new THREE.BoxGeometry(0.05, 0.03, 0.14)), M.grafito); brazo.position.set(0, -0.08, bz > cz ? 0.07 : -0.07); b.add(brazo);
    const cup = new THREE.Mesh(kit.geo(new THREE.SphereGeometry(0.07, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), mCupula); cup.position.y = -0.045; cup.scale.y = 1.5; b.add(cup);
    const bomb = new THREE.Mesh(kit.geo(new THREE.SphereGeometry(0.025, 10, 8)), mBombilla); bomb.position.y = -0.01; b.add(bomb);
    const rotor = new THREE.Group(); rotor.position.y = -0.01; b.add(rotor);
    for (const a of [0, Math.PI]) { const hz = new THREE.Mesh(geoHaz, mHaz); hz.rotation.y = a; rotor.add(hz); const hz2 = new THREE.Mesh(geoHaz, mHaz); hz2.rotation.set(Math.PI / 2, a, 0); rotor.add(hz2); }
    rotor.visible = false; balizas.push({ rotor, fase: Math.random() * 6 });
  }

  // ================= luces =================
  const lucesSala = [];
  if (luces) {
    for (const s of [-1, 1]) {
      const l = new THREE.PointLight(0xffffff, 10, 8.5, 1.6); l.position.set(cx + s * 2.2, H - 0.4, cz + (s < 0 ? -0.3 : 0.6)); dinamico.add(l); lucesSala.push(l);
    }
  }

  if (paredes) estatico.traverse(o => { if (o.isMesh) { o.receiveShadow = false; o.castShadow = false; } });
  else estatico.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.userData.sala = 'esclusa'; } });
  fusionar(estatico, kit);

  // ================= estado =================
  const EST = {
    presurizada: { luz: new THREE.Color(0xece6ff), int: 11, panel: new THREE.Color(0.95, 0.92, 1.0).multiplyScalar(1.7), tira: new THREE.Color(PALETA.lila).multiplyScalar(1.3), muro: new THREE.Color(1, 1, 1), listo: new THREE.Color(0, 0, 0) },
    ciclo: { luz: new THREE.Color(0xffa94a), int: 7, panel: new THREE.Color(1.0, 0.62, 0.25).multiplyScalar(0.9), tira: new THREE.Color(PALETA.ambar).multiplyScalar(2.6), muro: new THREE.Color(1.0, 0.62, 0.35), listo: new THREE.Color(0, 0, 0) },
    vacio: { luz: new THREE.Color(0x6a3cf0), int: 6.5, panel: new THREE.Color(0.42, 0.24, 1.0).multiplyScalar(0.75), tira: new THREE.Color(PALETA.cian).multiplyScalar(2.4), muro: new THREE.Color(0.75, 0.6, 1.2), listo: new THREE.Color(PALETA.cian).multiplyScalar(2.8) },
  };
  let estado = 'presurizada', presion = 1;
  const cur = { luz: EST.presurizada.luz.clone(), int: EST.presurizada.int, panel: EST.presurizada.panel.clone(), tira: EST.presurizada.tira.clone(), muro: EST.presurizada.muro.clone(), listo: EST.presurizada.listo.clone() };
  const tmpC = new THREE.Color();

  function dibujarPantalla() {
    const c = pantalla.canvas, g = c.getContext('2d'), k = c.width / 640, w = 640, h = 384;
    g.setTransform(k, 0, 0, k, 0, 0);
    const kpa = presion * 101.3, txt = kpa.toFixed(1).replace('.', ',');
    const col = estado === 'ciclo' ? '#ffc27a' : estado === 'vacio' ? '#c9b4ff' : '#f0ecff';
    g.fillStyle = '#07040f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(122,79,208,.16)'; g.lineWidth = 1;
    for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, h); g.stroke(); }
    for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke(); }
    g.fillStyle = '#b89cf0'; g.font = `600 24px ${FUENTE_MONO}`; g.textBaseline = 'alphabetic'; g.fillText('ESCLUSA 1 · CONTROL DE PRESIÓN', 28, 46);
    g.fillStyle = col; g.font = `700 132px ${FUENTE_TITULO}`; g.fillText(txt, 26, 192, 440);
    const tw = Math.min(440, g.measureText(txt).width);
    g.font = `600 40px ${FUENTE_TITULO}`; g.fillStyle = '#9d94b8'; g.fillText('kPa', 26 + tw + 16, 192);
    // barra
    g.fillStyle = '#1a1430'; g.fillRect(28, 222, w - 56, 22);
    g.fillStyle = col; g.fillRect(28, 222, (w - 56) * presion, 22);
    g.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 1; i < 10; i++) g.fillRect(28 + (w - 56) * i / 10, 222, 2, 22);
    // estado
    const etiqueta = estado === 'ciclo' ? 'CICLO' : estado === 'vacio' ? 'VACÍO' : 'PRESURIZADA';
    g.font = `700 38px ${FUENTE_TITULO}`; const ew = g.measureText(etiqueta).width + 44;
    g.fillStyle = estado === 'ciclo' ? 'rgba(255,194,122,.18)' : estado === 'vacio' ? 'rgba(122,79,208,.35)' : 'rgba(184,156,240,.16)';
    g.beginPath(); g.roundRect(28, 270, ew, 58, 29); g.fill(); g.strokeStyle = col; g.lineWidth = 3; g.stroke();
    g.fillStyle = col; g.fillText(etiqueta, 50, 313);
    if (estado === 'vacio') {
      g.font = `700 38px ${FUENTE_TITULO}`; const lw = g.measureText('LISTO').width + 44;
      g.fillStyle = 'rgba(127,227,255,.18)'; g.beginPath(); g.roundRect(28 + ew + 16, 270, lw, 58, 29); g.fill(); g.strokeStyle = '#7fe3ff'; g.stroke();
      g.fillStyle = '#7fe3ff'; g.fillText('LISTO', 50 + ew + 16, 313);
    }
    g.font = `400 22px ${FUENTE_MONO}`; g.fillStyle = '#9d94b8';
    g.fillText(estado === 'ciclo' ? 'Bombas de vacío en marcha' : estado === 'vacio' ? 'Puedes salir · cable enganchado' : 'O₂ 21 % · 22 °C · sin fugas', 28, 360, w - 56);
    pantalla.tex.needsUpdate = true;
  }
  dibujarPantalla();

  let vivo = true;
  const room = {
    object, interactPoint, colliders,
    get state() { return estado; },
    get pressure() { return presion; },
    setState(s) { if (!EST[s] || s === estado) return; estado = s; pantalla.dirty = true; for (const b of balizas) b.rotor.visible = s === 'ciclo'; },
    setPressure(p) { p = Math.max(0, Math.min(1, +p || 0)); if (p !== presion) { presion = p; const s = (p * 101.3).toFixed(1); if (s !== pantalla.ultimo) { pantalla.ultimo = s; pantalla.dirty = true; } } },
    update(dt = 0.016, t = 0) {
      if (!vivo) return;
      const e = EST[estado], k = 1 - Math.exp(-dt * 3.5);
      cur.luz.lerp(e.luz, k); cur.panel.lerp(e.panel, k); cur.tira.lerp(e.tira, k); cur.muro.lerp(e.muro, k); cur.listo.lerp(e.listo, k);
      cur.int += (e.int - cur.int) * k;
      const ciclo = estado === 'ciclo';
      const giro = t * 4.2, pulso = ciclo ? 0.75 + 0.25 * Math.abs(Math.sin(giro)) : 1;
      for (const l of lucesSala) { l.color.copy(cur.luz); l.intensity = cur.int * pulso; }
      mPanelTecho.color.copy(cur.panel).multiplyScalar(pulso);
      mTira.color.copy(cur.tira).multiplyScalar(ciclo ? 0.55 + 0.45 * Math.abs(Math.sin(giro)) : 1);
      mListo.color.copy(cur.listo).multiplyScalar(estado === 'vacio' ? 0.8 + 0.2 * Math.sin(t * 2.4) : 1);
      M.wall.emissive.copy(cur.muro);
      mSello.color.setRGB(2.2, 0.3, 0.38).multiplyScalar(0.55 + 0.45 * (Math.sin(t * 3) > 0 ? 1 : 0.35));
      for (const b of balizas) b.rotor.rotation.y = giro + b.fase;
      mHaz.opacity = ciclo ? 0.55 : 0;
      mBombilla.color.copy(tmpC.setRGB(4, 2.2, 0.6)).multiplyScalar(ciclo ? 1 : 0);
      mCupula.emissiveIntensity = ciclo ? 1.4 + 0.6 * Math.abs(Math.sin(giro)) : 0.05;
      if (tambor) tambor.rotation.z += dt * (estado === 'vacio' ? 0.5 : 0);
      for (const m of repuestos) m.update(dt, t);
      pantalla.t += dt;
      if (pantalla.dirty && pantalla.t > 1 / 20) { pantalla.dirty = false; pantalla.t = 0; dibujarPantalla(); }
    },
    dispose() {
      if (!vivo) return; vivo = false;
      object.parent?.remove(object);
      for (const m of repuestos) m.dispose();
      kit.dispose();
    },
  };
  room.update(10, 0);
  return room;
}
