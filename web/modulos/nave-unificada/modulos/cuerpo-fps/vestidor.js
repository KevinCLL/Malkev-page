//# allFunctionsCalledOnLoad
// vestidor.js · Espejo de cuerpo entero con su mando, para cambiarse de traje. Lo usa montaje.js en el pasillo.
// Todo cuelga de un grupo: el espejo mira a +Z local y el mando queda a la izquierda de quien se mira.
import * as THREE from 'three';

const ANCHO = 1.3, ALTO = 2.02, BASE = 0.14;

function rotulo(w, h, pintar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { t, pintar(...a) { g.clearRect(0, 0, w, h); pintar(g, ...a); t.needsUpdate = true; } };
}

/** Silueta del traje para la pantalla del mando. */
function silueta(g, x, y, k, traje, color) {
  const f = (...p) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(x + a * k, y + b * k) : g.moveTo(x + a * k, y + b * k))); g.closePath(); g.fill(); };
  g.fillStyle = color;
  if (traje === 'espacial') { g.beginPath(); g.arc(x, y - 42 * k, 17 * k, 0, 7); g.fill(); g.fillStyle = '#0d0920'; g.beginPath(); g.ellipse(x, y - 41 * k, 11 * k, 9 * k, 0, 0, 7); g.fill(); g.fillStyle = color; }
  else { g.beginPath(); g.arc(x, y - 40 * k, 11 * k, 0, 7); g.fill(); f([-14, -48], [14, -48], [11, -58], [-11, -58]); }
  const e = traje === 'espacial' ? 4 : 0;
  f([-20 - e, -24], [20 + e, -24], [17 + e, 18], [-17 - e, 18]);
  for (const s of [-1, 1]) { f([s * (22 + e), -23], [s * (31 + 2 * e), -18], [s * (30 + 2 * e), 16], [s * (22 + e), 16]); f([s * 3, 20], [s * (16 + e), 20], [s * (15 + e), 62], [s * 4, 62]); }
}

/**
 * @param {object} cuerpo  lo que devuelve init() de cuerpo-fps.js
 * @param {{ calidad?: 'alta'|'media'|'baja', distancia?: number }} [op]
 */
export async function crearVestidor(cuerpo, op = {}) {
  const grupo = new THREE.Group(); grupo.name = 'vestidor';
  const propios = [], mat = m => (propios.push(m), m), geo = g => (propios.push(g), g);
  const metal = mat(new THREE.MeshStandardMaterial({ color: 0x2a2148, roughness: 0.5, metalness: 0.55 }));
  let espejo = null, vez = 0;
  async function ponerEspejo(calidad) {
    const n = ++vez, nuevo = await cuerpo.crearEspejo({ ancho: ANCHO, alto: ALTO, distancia: calidad === 'baja' ? 3.6 : op.distancia ?? 6, calidad });
    if (n !== vez) { nuevo.userData.dispose(); return; }
    espejo?.userData.dispose(); espejo = nuevo;
    espejo.position.set(0, BASE + ALTO / 2, 0.03); grupo.add(espejo);
  }
  await ponerEspejo(op.calidad);

  // mando: caja en la pared, pantalla con el traje que toca y un botón
  const mando = new THREE.Group(); mando.position.set(-ANCHO / 2 - 0.3, 1.26, 0); grupo.add(mando);
  const caja = new THREE.Mesh(geo(new THREE.BoxGeometry(0.27, 0.4, 0.06)), metal); caja.position.z = 0.03; mando.add(caja);
  const pantalla = rotulo(216, 256, (g, traje, brillo) => {
    g.fillStyle = '#0d0920'; g.fillRect(0, 0, 216, 256);
    g.strokeStyle = 'rgba(181,155,255,.45)'; g.lineWidth = 3; g.strokeRect(5, 5, 206, 246);
    silueta(g, 108, 116, 1.42, traje, brillo);
    g.fillStyle = '#efe9ff'; g.textAlign = 'center'; g.font = '700 25px Orbitron, "Exo 2", sans-serif'; g.fillText('VESTIDOR', 108, 237, 190);
  });
  const mP = mat(new THREE.MeshBasicMaterial({ map: pantalla.t }));
  const cristal = new THREE.Mesh(geo(new THREE.PlaneGeometry(0.216, 0.256)), mP); cristal.position.set(0, 0.052, 0.0615); mando.add(cristal);
  const mB = mat(new THREE.MeshBasicMaterial({ color: 0x8fe3ff })), claro = new THREE.Color(0x8fe3ff), apagado = new THREE.Color(0x4d6fb0);
  const boton = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.031, 0.034, 0.02, 18).rotateX(Math.PI / 2)), mB); boton.position.set(0, -0.135, 0.066); mando.add(boton);
  const aro = new THREE.Mesh(geo(new THREE.TorusGeometry(0.043, 0.005, 6, 24)), metal); aro.position.set(0, -0.135, 0.062); mando.add(aro);

  let pulsado = 0, t = 0;
  const api = {
    grupo, boton,
    get espejo() { return espejo; },
    /** traje: el que te pondrías al pulsar. */
    pintar(traje) { pantalla.pintar(traje, traje === 'espacial' ? '#d9d0f2' : '#8f7bff'); },
    pulsar() { pulsado = 1; },
    calidad: ponerEspejo,
    update(dt, cerca) {
      t += dt; pulsado = Math.max(0, pulsado - dt * 3.5);
      boton.position.z = 0.066 - 0.011 * pulsado;
      mB.color.lerpColors(apagado, claro, cerca ? 0.75 + 0.25 * Math.sin(t * 4) : 0.35).multiplyScalar(1 + pulsado);
    },
    dispose() { vez++; espejo?.userData.dispose(); espejo = null; grupo.removeFromParent(); pantalla.t.dispose(); for (const x of propios) x.dispose(); },
  };
  return api;
}
