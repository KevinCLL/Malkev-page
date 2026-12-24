/* =====================================================================
   La Malkevnia · Modo realidad virtual
   ---------------------------------------------------------------------
   WebXR (de pie y sentado) con mandos y con manos, y un visor de cartón
   (pantalla partida + giroscopio) para móviles sin casco.
   Módulo ES. Importa Three.js 0.160.0 por import map ('three'), nada más.

   const vr = init(renderer, scene, camera, { interactables, player, collide, ... });
   en el bucle (renderer.setAnimationLoop):  vr.update(dt)
   vr.onSelect(info => …)   ·   vr.enter('xr' | 'carton')   ·   vr.dispose()
   Ver README.md para la API completa y la integración en la nave.
   ===================================================================== */
import * as THREE from 'three';

const V3 = THREE.Vector3;
const LS_KEY = 'malkevnia.vr.v1';
const FONT_D = '"Orbitron","Exo 2",system-ui,sans-serif';
const FONT_B = '"Exo 2",system-ui,sans-serif';
const FONT_M = '"JetBrains Mono",ui-monospace,monospace';
// orden de dibujo: balizas < etiquetas y avisos < paneles < rayo y manos < punto del rayo < viñeta < aviso de pared
const ORDEN = { arco: 900, baliza: 1150, etiqueta: 1240, aviso: 1250, toast: 1260, panel: 1300, menu: 1310, pies: 1320, rayo: 1380, mano: 1390, muneca: 1395, retic: 1400, vineta: 2000, muro: 2100 };
const C = { void: '#07050f', text: '#e9e2ff', muted: '#a99cd6', accent: '#b59bff', glow: '#7fd6ff', warn: '#ff8fb1', line: 'rgba(170,140,255,.42)' };

/* ---------- Ajustes de confort ---------- */
export const AJUSTES_POR_DEFECTO = Object.freeze({
  postura: 'de-pie',     // 'de-pie' (escala de habitación, suelo real) | 'sentado' (altura de ojos fija)
  giro: '30',            // '30' | '45' (giro por pasos, en grados) | 'suave'
  locomocion: 'ambas',   // 'ambas' (andar con el stick + salto) | 'salto' (solo teletransporte)
  vineta: 'suave',       // 'no' | 'suave' | 'fuerte' (túnel de visión al moverte)
  velocidad: 'normal',   // 'lenta' | 'normal' | 'rapida'
  mano: 'diestra',       // 'diestra': el stick izquierdo anda y el derecho gira | 'zurda': al revés
  direccion: 'cabeza',   // 'cabeza': andas hacia donde miras | 'mando': hacia donde apunta el mando
  lente: 'si',           // visor de cartón: 'si' corrige la deformación de las lentes | 'no'
  separacion: '64',      // visor de cartón: milímetros entre los centros de las dos lentes
});
export const OPCIONES = Object.freeze({
  postura: [['de-pie', 'De pie'], ['sentado', 'Sentado']],
  giro: [['30', '30°'], ['45', '45°'], ['suave', 'Suave']],
  locomocion: [['ambas', 'Stick y salto'], ['salto', 'Solo salto']],
  vineta: [['no', 'No'], ['suave', 'Suave'], ['fuerte', 'Fuerte']],
  velocidad: [['lenta', 'Lenta'], ['normal', 'Normal'], ['rapida', 'Rápida']],
  mano: [['diestra', 'Izquierdo'], ['zurda', 'Derecho']],
  direccion: [['cabeza', 'Mirada'], ['mando', 'Mando']],
  lente: [['si', 'Sí'], ['no', 'No']],
  separacion: [['58', '58 mm'], ['61', '61 mm'], ['64', '64 mm'], ['67', '67 mm']],
});
/** Qué ajustes se enseñan en cada modo. */
export const GRUPOS = Object.freeze({ xr: ['postura', 'giro', 'locomocion', 'vineta', 'velocidad', 'mano', 'direccion'], carton: ['lente', 'separacion'] });
export const ETIQUETAS = Object.freeze({
  postura: 'Postura', giro: 'Giro', locomocion: 'Moverse', vineta: 'Viñeta',
  velocidad: 'Velocidad', mano: 'Stick para andar', direccion: 'Andas hacia',
  lente: 'Corregir lentes', separacion: 'Entre lentes',
});
const VELOCIDAD = { lenta: 1.4, normal: 2.1, rapida: 3.0 };
// viñeta: ángulo (desde el centro de la vista) donde empieza a oscurecer y ancho del degradado, a velocidad normal
const VINETA = { no: null, suave: { ini: 36, ancho: 20 }, fuerte: { ini: 25, ancho: 15 } };
const GIRO_SUAVE = THREE.MathUtils.degToRad(110);   // rad/s a tope de stick

function cargarAjustes() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch { s = {}; }
  const out = { ...AJUSTES_POR_DEFECTO };
  for (const k of Object.keys(out)) {
    if (OPCIONES[k]?.some(([v]) => v === s[k])) out[k] = s[k];
  }
  return out;
}
function guardarAjustes(s) { try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* sin almacenamiento */ } }

/* ---------- Detección ---------- */
export function esMovil() {
  return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches);
}
export const MOTIVOS = Object.freeze({
  ok: 'Casco listo.',
  inseguro: 'La realidad virtual necesita una página segura (https).',
  'sin-webxr': 'Este navegador no tiene WebXR. Abre la página en el navegador del casco (Meta Quest, Pico…) o en Chrome o Edge con un visor conectado.',
  'sin-casco': 'No se detecta ningún casco de realidad virtual.',
  bloqueado: 'Esta vista incrustada no deja usar WebXR. Abre la página por su cuenta (por ejemplo, en malkevnia.com) para entrar con el casco.',
  error: 'El navegador no ha sabido decir si hay casco.',
});
/** ¿Se puede entrar en VR aquí? → { xr, motivo, texto, carton, movil } */
export async function soporte() {
  const r = { xr: false, motivo: 'sin-webxr', texto: '', carton: true, movil: esMovil() };
  try {
    if (!window.isSecureContext) r.motivo = 'inseguro';
    else if (!navigator.xr) r.motivo = 'sin-webxr';
    else if (document.featurePolicy?.allowsFeature && !document.featurePolicy.allowsFeature('xr-spatial-tracking')) r.motivo = 'bloqueado';
    else {
      r.xr = await navigator.xr.isSessionSupported('immersive-vr');
      r.motivo = r.xr ? 'ok' : 'sin-casco';
    }
  } catch (e) { r.xr = false; r.motivo = e?.name === 'SecurityError' ? 'bloqueado' : 'error'; }
  r.texto = MOTIVOS[r.motivo];
  return r;
}

/* ---------- Dibujo en lienzo (paneles VR) ---------- */
function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
}
function envolver(g, texto, ancho) {
  const out = [], fuente = g.font;
  for (const parr of String(texto ?? '').split('\n')) {
    const tit = parr.startsWith('## '), pre = tit ? '## ' : '', palabras = (tit ? parr.slice(3) : parr).split(/\s+/).filter(Boolean);
    if (!palabras.length) { out.push(''); continue; }
    g.font = tit ? fuente.replace(/^\d+/, '700') : fuente;
    let linea = '';
    for (const p of palabras) {
      const t = linea ? linea + ' ' + p : p;
      if (g.measureText(t).width > ancho && linea) { out.push(pre + linea); linea = p; } else linea = t;
    }
    out.push(pre + linea);
  }
  g.font = fuente; return out;
}
function tarjeta(g, w, h, acento = C.accent, radio = 30) {
  g.clearRect(0, 0, w, h);
  rr(g, 3, 3, w - 6, h - 6, radio);
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, 'rgba(38,25,76,.96)'); grd.addColorStop(1, 'rgba(13,9,28,.96)');
  g.fillStyle = grd; g.fill();
  g.lineWidth = 3; g.strokeStyle = C.line; g.stroke();
  g.fillStyle = acento; g.fillRect(radio + 18, 3, 110, 5);
}
function boton(g, b, hover) {
  rr(g, b.x, b.y, b.w, b.h, b.h / 2);
  const prim = b.primario, on = b.on;
  g.fillStyle = prim ? (hover ? '#d6caff' : C.accent) : hover ? 'rgba(181,155,255,.34)' : on ? 'rgba(181,155,255,.22)' : 'rgba(255,255,255,.035)';
  g.fill();
  g.lineWidth = on || hover ? 3 : 2; g.strokeStyle = prim || on ? C.accent : hover ? '#cbbcff' : 'rgba(170,140,255,.38)'; g.stroke();
  g.fillStyle = prim ? C.void : on ? '#ffffff' : b.off ? 'rgba(169,156,214,.4)' : C.text;
  g.font = b.fuente || `600 ${Math.round(b.h * 0.4)}px ${FONT_M}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 18);
}

class Lienzo {
  constructor(wPx, hPx, wM, orden = 1000) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = wPx; this.canvas.height = hPx;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 1 });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(wM, wM * hPx / wPx), this.mat);
    this.mesh.renderOrder = orden; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.mesh.userData.lienzo = this;
    this.botones = []; this.hover = null; this.dibujar = null;
  }
  botonEn(uv) {
    const x = uv.x * this.canvas.width, y = (1 - uv.y) * this.canvas.height;
    return this.botones.find(b => !b.off && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
  }
  setHover(b) { if (b !== this.hover) { this.hover = b; this.redibujar(); } }
  redibujar() { this.dibujar?.(this.g, this.canvas.width, this.canvas.height); this.tex.needsUpdate = true; }
  dispose() { this.tex.dispose(); this.mat.dispose(); this.mesh.geometry.dispose(); }
}

/* ---------- Materiales y piezas 3D ---------- */
const colorFrag = `\n#include <colorspace_fragment>\n`;
function laserMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(C.accent) }, uAlpha: { value: 0.75 } },
    vertexShader: 'varying float vT; void main(){ vT = -position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying float vT;
      void main(){ gl_FragColor = vec4(uColor, uAlpha * mix(1.0, 0.18, clamp(vT, 0.0, 1.0))); ${colorFrag} }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}
function crearVarita() {
  const g = new THREE.Group(); g.name = 'vr-varita';
  const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, 0.105, 20, 1),
    new THREE.MeshStandardMaterial({ color: 0x4a3d80, metalness: 0.25, roughness: 0.42, emissive: 0x1c1238, transparent: true }));
  cuerpo.rotation.x = Math.PI / 2; cuerpo.position.z = 0.06;
  const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0028, 10, 44), new THREE.MeshBasicMaterial({ color: C.accent, toneMapped: false, transparent: true, opacity: 0.85 }));
  anillo.position.z = 0.014;
  const punta = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 14, 10), new THREE.MeshBasicMaterial({ color: 0xf2edff, toneMapped: false, transparent: true }));
  g.add(cuerpo, anillo, punta);
  for (const m of g.children) m.renderOrder = ORDEN.mano;
  g.userData = { anillo, punta };
  return g;
}
function crearLaser() {
  const geo = new THREE.CylinderGeometry(0.0011, 0.0022, 1, 6, 1, true);
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -0.5);   // de z=0 a z=-1
  const m = new THREE.Mesh(geo, laserMat());
  m.renderOrder = ORDEN.rayo; m.frustumCulled = false; m.name = 'vr-laser';
  return m;
}
function crearRetic() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, depthTest: false, depthWrite: false, transparent: true });
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.0075, 0.012, 28), mat);
  const punto = new THREE.Mesh(new THREE.CircleGeometry(0.0032, 16), mat);
  const progMat = new THREE.ShaderMaterial({
    uniforms: { uP: { value: 0 }, uColor: { value: new THREE.Color(C.glow) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uP; uniform vec3 uColor; varying vec2 vP;
      void main(){ float a = atan(vP.x, vP.y) / 6.2831853 + 0.5; if (a > uP) discard; gl_FragColor = vec4(uColor, 0.95); ${colorFrag} }`,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const prog = new THREE.Mesh(new THREE.RingGeometry(0.015, 0.0215, 48), progMat);
  const fondo = new THREE.Mesh(new THREE.RingGeometry(0.0135, 0.023, 48), new THREE.MeshBasicMaterial({ color: 0x0b0718, toneMapped: false, depthTest: false, depthWrite: false, transparent: true, opacity: 0.72 }));
  const espera = new THREE.Group(); espera.add(fondo, prog); espera.visible = false;
  for (const m of [fondo, aro, punto, prog]) { m.renderOrder = ORDEN.retic + (m === prog ? 1 : 0); m.frustumCulled = false; }
  g.add(aro, punto, espera); g.visible = false;
  g.userData = { mat, prog, espera };
  return g;
}
function crearVineta() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uInner: { value: 3 }, uFeather: { value: 0.35 }, uStr: { value: 0 }, uFade: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uInner, uFeather, uStr, uFade; varying vec2 vP;
      void main(){ float r = length(vP); float v = smoothstep(uInner, uInner + uFeather, r) * uStr;
        gl_FragColor = vec4(0.012, 0.008, 0.03, max(v, uFade)); }`,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), mat);   // a 1 m de los ojos: cubre ±78°
  m.position.z = -1; m.renderOrder = ORDEN.vineta; m.frustumCulled = false; m.visible = false; m.name = 'vr-vineta';
  return m;
}
function crearMarcador() {
  const g = new THREE.Group(); g.name = 'vr-salto';
  const mat = new THREE.MeshBasicMaterial({ color: C.glow, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false });
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.3, 56), mat); aro.rotation.x = -Math.PI / 2;
  const disco = new THREE.Mesh(new THREE.CircleGeometry(0.2, 48), new THREE.MeshBasicMaterial({ color: C.glow, toneMapped: false, transparent: true, opacity: 0.18, depthWrite: false }));
  disco.rotation.x = -Math.PI / 2;
  const flecha = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 3), mat); flecha.rotation.x = -Math.PI / 2; flecha.position.set(0, 0.01, -0.38);
  g.add(aro, disco, flecha); g.position.y = 0.012; g.visible = false;
  for (const m of [aro, disco, flecha]) m.renderOrder = ORDEN.arco;
  g.userData = { mat, disco: disco.material, flecha };
  return g;
}

// guante holográfico: esferas en las articulaciones y cilindros entre ellas, con borde luminoso
function guanteMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uBase: { value: new THREE.Color(0x6a55b8) }, uRim: { value: new THREE.Color(0xa9dcff) } },
    vertexShader: `varying vec3 vN, vV;
      #include <common>
      void main(){
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        vN = normalize(transformedNormal); vV = -mvPosition.xyz;
      }`,
    fragmentShader: `uniform vec3 uBase, uRim; varying vec3 vN, vV;
      void main(){ vec3 n = normalize(vN), v = normalize(vV); float f = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.4);
        gl_FragColor = vec4(uBase * (0.62 + 0.38 * n.y) + uRim * f * 0.85, 1.0); ${colorFrag} }`,
    toneMapped: false, transparent: true,
  });
}
// baliza: marca flotante de las cosas que se usan por cercanía y no tienen objeto al que apuntar
function crearBaliza() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: C.glow, toneMapped: false, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  const nucleo = new THREE.Mesh(new THREE.OctahedronGeometry(0.034), mat);
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.066, 0.076, 40), mat);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(0.066, 32), new THREE.MeshBasicMaterial({ color: C.accent, toneMapped: false, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  for (const m of [halo, aro, nucleo]) { m.renderOrder = ORDEN.baliza; m.frustumCulled = false; g.add(m); }
  g.visible = false; g.name = 'vr-baliza';
  g.userData = { mat, halo: halo.material, nucleo, aro, item: null, alfa: 0, hover: 0, orden: 0 };
  return g;
}

/* ---------- Visor de cartón: orientación del móvil ---------- */
const _zee = new V3(0, 0, 1), _eul = new THREE.Euler(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
function orientacionAQuat(out, alpha, beta, gamma, orient) {
  _eul.set(beta, alpha, -gamma, 'YXZ');
  out.setFromEuler(_eul);
  out.multiply(_q1);                                // la cámara mira por detrás del móvil
  out.multiply(_q0.setFromAxisAngle(_zee, -orient)); // vertical / horizontal
  return out;
}
const yawDe = q => { const f = new V3(0, 0, -1).applyQuaternion(q); return Math.atan2(-f.x, -f.z); };
const angNorm = a => Math.atan2(Math.sin(a), Math.cos(a));
const rad = THREE.MathUtils.degToRad;

/* =====================================================================
   init
   ===================================================================== */
export function init(renderer, scene, camera, opciones = {}) {
  const o = opciones;
  const EYE = o.eyeHeight ?? 1.65;
  const WALL_H = o.wallHeight ?? 3;
  const FLOOR_Y = o.floorY ?? 0;
  const ajustes = cargarAjustes();
  if (o.ajustes) Object.assign(ajustes, o.ajustes);
  const oyentes = { enter: new Set(), exit: new Set(), select: new Set(), change: new Set(), teleport: new Set(), panel: new Set(), block: new Set(), slow: new Set() };
  const emit = (ev, d) => { for (const f of oyentes[ev] || []) { try { f(d); } catch (e) { console.error('[vr]', e); } } };
  const sonido = tipo => { try { o.sonido?.(tipo); } catch { /* opcional */ } };

  renderer.xr.enabled = true;
  if (o.escala) renderer.xr.setFramebufferScaleFactor(o.escala);
  renderer.xr.setFoveation?.(o.foveation ?? 1);

  /* --- colisiones --- */
  const cols = o.colliders || [];
  const RAD = o.radio ?? 0.28;
  const enCols = (x, z) => {
    for (const [x0, z0, x1, z1] of cols) {
      const qx = Math.max(x0, Math.min(x, x1)), qz = Math.max(z0, Math.min(z, z1));
      if ((qx - x) ** 2 + (qz - z) ** 2 < RAD * RAD) return true;
    }
    if (o.bounds) { const b = o.bounds; if (x < b.x0 + RAD || x > b.x1 - RAD || z < b.z0 + RAD || z > b.z1 - RAD) return true; }
    return false;
  };
  const blocked = (x, z) => { try { return o.collide ? !!o.collide(x, z) : enCols(x, z); } catch { return false; } };
  const wallAt = (x, z) => { try { return o.wall ? !!o.wall(x, z) : blocked(x, z); } catch { return false; } };
  const floorOk = (x, z) => { try { return o.floor ? !!o.floor(x, z) && !blocked(x, z) : !blocked(x, z); } catch { return false; } };
  const items = () => (typeof o.interactables === 'function' ? o.interactables() : o.interactables) || [];
  const leerOjos = () => { try { const y = o.ojos?.(); return Number.isFinite(y) ? y : null; } catch { return null; } };
  const puedeMoverse = () => { try { return o.puedeMoverse ? !!o.puedeMoverse() : true; } catch { return true; } };

  /* --- escena VR --- */
  const rig = new THREE.Group(); rig.name = 'vr-rig';
  const raiz = new THREE.Group(); raiz.name = 'vr-mundo';
  for (const g of [rig, raiz]) { g.userData.structural = true; g.userData.module = true; g.userData.vr = true; }
  const vineta = crearVineta();
  const marcador = crearMarcador();
  const arcoN = 44;
  const arco = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: C.glow, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false }), arcoN);
  arco.frustumCulled = false; arco.count = 0; arco.renderOrder = ORDEN.arco; arco.visible = false;
  arco.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const miradaRetic = crearRetic();
  const balizas = o.balizas === false ? [] : Array.from({ length: 10 }, crearBaliza);
  raiz.add(marcador, arco, miradaRetic, ...balizas);

  /* --- paneles --- */
  const panel = new Lienzo(1024, 680, 1.0, ORDEN.panel);
  const lector = new Lienzo(1024, 1240, 1.0, ORDEN.panel);     // textos largos y listas de botones
  const menu = new Lienzo(1024, 1060, 0.84, ORDEN.menu);
  const aviso = new Lienzo(1024, 136, 0.56, ORDEN.aviso);
  const toast = new Lienzo(1024, 184, 0.72, ORDEN.toast);
  const etiqueta = new Lienzo(1024, 128, 0.66, ORDEN.etiqueta);
  const muneca = new Lienzo(480, 160, 0.13, ORDEN.muneca); muneca.mat.depthTest = true;   // por delante de tu muñeca y por detrás del dedo que la toca
  const pies = new Lienzo(640, 168, 0.5, ORDEN.pies);
  const muro = new Lienzo(768, 176, 0.62, ORDEN.muro);
  const LIENZOS = [panel, lector, menu, aviso, toast, etiqueta, muneca, pies, muro];
  for (const l of LIENZOS) raiz.add(l.mesh);

  /* --- estado --- */
  let modo = null;                 // null | 'xr' | 'carton'
  let sesion = null, refTipo = 'local-floor';
  let alturaRig = 0, calibrar = 0;           // lo que sube el rig sobre el suelo y segundos que quedan midiéndolo
  let ojosPrev, ojosMeta = null;             // altura de ojos pedida (null: manda el suelo real)
  let soloMirada = false, sinMandosT = 0;    // casco sin mandos ni manos: se apunta con la cabeza
  let punteroTransitorio = false;            // cascos que solo dan puntero mientras pellizcas (Vision Pro)
  let bloqueoAviso = 0;
  let ultimaMano = null;           // último mando con el que se ha pulsado algo
  let colocar = null;              // {x,z,yaw}: colocar el rig en el primer frame con pose
  let t = 0, bloqueoMov = 0;       // segundos sin locomoción (tras cerrar un panel con el gatillo, p. ej.)
  let fundido = null;              // { fase, t, fn }
  let fadeVal = 0, vinVal = 0, paredVal = 0;
  let movimiento = 0, giroAct = 0; // para la viñeta
  let panelAbierto = null;         // { datos, pagina, paginas, onClose }
  let menuAbierto = false;
  let avisoItem = null, hoverPrevio = new Map();
  const head = new V3(), headQ = new THREE.Quaternion(), headLocal = new V3(0, EYE, 0), headLocalQ = new THREE.Quaternion();
  let headYaw = 0, headPitch = 0, headOk = false;
  const ultimoSync = { x: NaN, z: NaN, yaw: NaN };
  // En VR se dibuja con esta cámara, colgada del rig. La de la página se queda donde estaba en la escena y lleva la
  // pose real de la cabeza en coordenadas del mundo: es lo que esperan los demás módulos cuando la consultan.
  const camVR = new THREE.PerspectiveCamera(camera.fov || 70, camera.aspect || 1, camera.near, camera.far); camVR.name = 'vr-camara';
  const prevCam = { pos: new V3(), quat: new THREE.Quaternion() };
  const ray = new THREE.Raycaster();
  const _v = new V3(), _v2 = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new V3(1, 1, 1);

  /* --- mandos y manos --- */
  const ctls = [0, 1, 2, 3].map(i => {   // 0 y 1: mandos o manos; 2 y 3: punteros que aparecen al pellizcar
    const c = {
      i, ray: renderer.xr.getController(i), grip: renderer.xr.getControllerGrip(i), hand: renderer.xr.getHand(i),
      src: null, mano: 'none', esMano: false, varita: crearVarita(), laser: crearLaser(), retic: crearRetic(),
      hover: null, pulsando: null, agarre: null, arco: false, arcoDestino: null, armado: true, prev: {}, manoMesh: null,
      ultimaPos: new V3(), vel: new V3(), origen: new V3(), dir: new V3(),
    };
    c.ray.add(c.varita, c.laser);
    c.varita.visible = c.laser.visible = false;
    rig.add(c.ray, c.grip, c.hand);
    raiz.add(c.retic);
    c.ray.addEventListener('connected', e => conectar(c, e.data));
    c.ray.addEventListener('disconnected', () => desconectar(c));
    c.ray.addEventListener('selectstart', () => pulsar(c, 'select'));
    c.ray.addEventListener('selectend', () => soltar(c, 'select'));
    c.ray.addEventListener('squeezestart', () => pulsar(c, 'squeeze'));
    c.ray.addEventListener('squeezeend', () => soltar(c, 'squeeze'));
    return c;
  });
  const JUNTAS = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
    'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip',
    'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip',
    'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip',
    'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip'];
  // pares de articulaciones que se unen con un tubo: dedos, palma y nudillos
  const HUESOS = (() => {
    const p = [];
    for (const d of ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']) p.push(['wrist', d + '-metacarpal'], [d + '-metacarpal', d + '-phalanx-proximal'], [d + '-phalanx-proximal', d + '-phalanx-intermediate'], [d + '-phalanx-intermediate', d + '-phalanx-distal'], [d + '-phalanx-distal', d + '-tip']);
    p.push(['wrist', 'thumb-metacarpal'], ['thumb-metacarpal', 'thumb-phalanx-proximal'], ['thumb-phalanx-proximal', 'thumb-phalanx-distal'], ['thumb-phalanx-distal', 'thumb-tip']);
    for (const f of ['-metacarpal', '-phalanx-proximal']) p.push(['index-finger' + f, 'middle-finger' + f], ['middle-finger' + f, 'ring-finger' + f], ['ring-finger' + f, 'pinky-finger' + f]);
    p.push(['wrist', 'index-finger-phalanx-proximal'], ['wrist', 'pinky-finger-phalanx-proximal'], ['thumb-phalanx-proximal', 'index-finger-metacarpal'], ['index-finger-metacarpal', 'pinky-finger-phalanx-proximal'], ['pinky-finger-metacarpal', 'index-finger-phalanx-proximal']);
    return p;
  })();
  function conectar(c, src) {
    c.src = src; c.mano = src.handedness || 'none'; c.esMano = !!src.hand;
    const puntero = src.targetRayMode === 'tracked-pointer';
    if (src.targetRayMode === 'transient-pointer') punteroTransitorio = true;
    c.varita.visible = puntero && !c.esMano;
    c.laser.visible = puntero;
    c.prev = {}; c.armado = true;
    if (c.esMano && !c.manoMesh) {
      const mat = guanteMat(), tubo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); tubo.rotateX(Math.PI / 2);
      c.manoMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), mat, JUNTAS.length);
      c.huesos = new THREE.InstancedMesh(tubo, mat, HUESOS.length);
      for (const m of [c.manoMesh, c.huesos]) { m.frustumCulled = false; m.renderOrder = ORDEN.mano; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; c.hand.add(m); }
    }
    if (c.manoMesh) c.manoMesh.visible = c.huesos.visible = c.esMano;
  }
  function desconectar(c) {
    soltarAgarre(c); c.src = null; c.mano = 'none'; c.esMano = false; c.hover = null; c.pulsando = null; c.arco = false;
    c.varita.visible = c.laser.visible = c.retic.visible = false;
    if (c.manoMesh) c.manoMesh.visible = c.huesos.visible = false;
  }
  const pulso = (c, fuerza = 0.25, ms = 18) => { try { c.src?.gamepad?.hapticActuators?.[0]?.pulse?.(fuerza, ms); } catch { /* sin vibración */ } };

  /* =================== Paneles =================== */
  // distancia libre delante de los ojos: un panel no se mete en la pared si estás pegado a ella
  function distLibre(max, yaw = headYaw) {
    for (let d = 0.35; d < max + 0.1; d += 0.07) if (wallAt(head.x - Math.sin(yaw) * d, head.z - Math.cos(yaw) * d)) return Math.max(0.55, d - 0.12);
    return max;
  }
  function colocarDelante(l, dist, dy, seguir = 1, lado = 0) {
    const yaw = headYaw, sn = Math.sin(yaw), cs = Math.cos(yaw);
    const tx = head.x - sn * dist + cs * lado, tz = head.z - cs * dist - sn * lado, ty = head.y + dy;
    if (seguir >= 1 || !l.mesh.visible) l.mesh.position.set(tx, ty, tz);
    else l.mesh.position.lerp(_v.set(tx, ty, tz), seguir);
    l.mesh.lookAt(head.x, l.mesh.position.y, head.z);
  }
  function colocarPanel() {
    const p = panelAbierto; if (!p) return;
    const s = p.sitio || {}, lec = p.lienzo === lector, d = s.dist ?? distLibre(lec ? 1.2 : 1.25);
    colocarDelante(p.lienzo, d, s.dy ?? (lec ? -0.1 : -0.08), 1, (s.lado ?? 0) * lupa());
    p.lienzo.mesh.scale.setScalar((s.escala ?? 1) * lupa() * d / 1.25);
    if (s.inclina) p.lienzo.mesh.rotateX(-s.inclina);   // recostado, como un atril
  }
  const lupa = () => (modo === 'carton' ? 1.25 : 1);   // un móvil tiene menos detalle por grado que un casco: textos más grandes
  const colocarMenu = () => { const d = distLibre(1.1); colocarDelante(menu, d, -0.12); menu.mesh.scale.setScalar(lupa() * d / 1.1); };

  // Panel principal (equivalente a showPanel de la nave). Dos tamaños: normal y de lectura.
  const PIE = 112, BH = 72, LINEA = 42, UTIL = 904, NAV = 188;   // UTIL: ancho aprovechable; NAV: botones de pasar página
  function medirPanel(p) {   // reparte título, texto y botones y pagina el texto
    const l = p.lienzo, g = l.g, W = l.canvas.width, H = l.canvas.height;
    g.font = `700 46px ${FONT_D}`; g.letterSpacing = '0px';
    const ancho = (texto, f, min) => { g.font = f; return Math.max(min, Math.ceil(g.measureText(texto).width) + 52); };
    p.wc = ancho(p.cierre, `600 ${Math.round(BH * 0.4)}px ${FONT_M}`, 200);
    if (p.formato === 'botonera') { p.titulo = []; p.paginas = [[]]; p.pagina = 0; p.reparto = 'rejilla'; p.cols = 3; p.rejillaY = 122; return; }
    p.titulo = envolver(g, p.datos.titulo, W - 120).slice(0, 2);
    g.font = `400 30px ${FONT_B}`;
    let lineas = envolver(g, p.datos.texto, W - 120); while (lineas.length && !lineas[lineas.length - 1]) lineas.pop();
    p.y0 = 142 + p.titulo.length * 54 + 14; p.cols = 2;
    p.anchos = p.botones.map(e => ancho(e.label, `600 25px ${FONT_M}`, 150));
    // los botones van junto al de cerrar si caben; si no, en una fila propia, y si son muchos en una rejilla de dos columnas
    const suma = p.anchos.reduce((a, b) => a + b + 14, 0), libre = UTIL - p.wc;
    const paginar = () => {
      const filas = p.reparto === 'rejilla' ? Math.ceil(p.botones.length / 2) : p.reparto === 'fila' ? 1 : 0;
      p.rejillaY = H - PIE - 22 - filas * (BH + 14);
      const caben = Math.max(1, Math.floor((p.rejillaY - p.y0 - 6) / LINEA));
      p.paginas = [];
      for (let i = 0; i < Math.max(1, lineas.length); i += caben) { while (i && !lineas[i] && i < lineas.length - 1) i++; p.paginas.push(lineas.slice(i, i + caben)); }
    };
    p.reparto = p.botones.length > 4 || suma > UTIL ? 'rejilla' : suma <= libre ? 'linea' : 'fila';
    paginar();
    if (p.reparto === 'linea' && p.paginas.length > 1 && suma + NAV * 2 + 28 > libre) { p.reparto = suma ? 'fila' : 'linea'; paginar(); }
    p.pagina = THREE.MathUtils.clamp(p.pagina, 0, p.paginas.length - 1);
  }
  function dibujarPanel(l) {
    return (g, w, h) => {
      const p = panelAbierto; if (!p || p.lienzo !== l) return;
      tarjeta(g, w, h);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillStyle = C.muted; g.font = `600 24px ${FONT_M}`; g.letterSpacing = '5px';
      g.fillText(String(p.formato === 'botonera' ? p.datos.titulo : p.datos.eb || '').toUpperCase(), 60, 82, w - 220); g.letterSpacing = '0px';
      g.fillStyle = C.text; g.font = `700 46px ${FONT_D}`;
      p.titulo.forEach((t, i) => g.fillText(t, 60, 142 + i * 54, w - 120));
      g.fillStyle = '#cfc4f2'; g.font = `400 30px ${FONT_B}`;
      (p.paginas[p.pagina] || []).forEach((t, i) => {
        const tit = t.startsWith('## '); g.fillStyle = tit ? C.text : '#cfc4f2'; g.font = `${tit ? 700 : 400} 30px ${FONT_B}`;
        g.fillText(tit ? t.slice(3) : t, 60, p.y0 + 30 + i * LINEA, w - 120);
      });
      if (p.paginas.length > 1) { g.fillStyle = C.muted; g.font = `500 22px ${FONT_M}`; g.textAlign = 'right'; g.fillText(`${p.pagina + 1} / ${p.paginas.length}`, w - 60, 82); }
      for (const b of l.botones) boton(g, b, l.hover === b);
    };
  }
  panel.dibujar = dibujarPanel(panel); lector.dibujar = dibujarPanel(lector);
  function abrirPanel(eb, titulo, texto, extra = {}) {
    if (!modo) return false;
    cerrarMenu(true);
    if (panelAbierto) panelAbierto.lienzo.mesh.visible = false;
    const botones = (extra.buttons || []).slice(0, 14);
    const l = extra.formato !== 'botonera' && (extra.formato === 'lectura' || botones.length > 4 || String(texto || '').length > 900) ? lector : panel;
    panelAbierto = { datos: { eb, titulo, texto }, lienzo: l, formato: extra.formato || null, titulo: [], paginas: [], pagina: 0, botones, sitio: extra.sitio || null, cierre: extra.cierre || 'CERRAR', onClose: extra.onClose || null };
    medirPanel(panelAbierto); montarBotonesPanel();
    l.hover = null; l.redibujar(); l.mesh.visible = false;
    colocarPanel(); l.mesh.visible = true;
    sonido('abrir'); emit('panel', { open: true, eb, titulo });
    return true;
  }
  /** Cambia el contenido del panel abierto sin moverlo de sitio. */
  function actualizarPanel(eb, titulo, texto, extra = {}) {
    const p = panelAbierto; if (!p) return abrirPanel(eb, titulo, texto, extra);
    const igual = p.datos.titulo === titulo;
    p.datos = { eb, titulo, texto }; if (extra.buttons) p.botones = extra.buttons.slice(0, 14);
    if (extra.onClose) p.onClose = extra.onClose; if (extra.cierre) p.cierre = extra.cierre;
    if (!igual) p.pagina = 0;
    const l = p.formato !== 'botonera' && (p.botones.length > 4 || String(texto || '').length > 900 || extra.formato === 'lectura') ? lector : p.lienzo;
    if (l !== p.lienzo) { p.lienzo.mesh.visible = false; p.lienzo = l; colocarPanel(); l.mesh.visible = true; }
    medirPanel(p); montarBotonesPanel(); p.lienzo.redibujar();
    return true;
  }
  function montarBotonesPanel() {
    const p = panelAbierto, H = p.lienzo.canvas.height, by = H - PIE, bs = [];
    let x = 60;
    if (p.paginas.length > 1) {
      bs.push({ id: 'prev', label: '‹ Página', x, y: by, w: NAV, h: BH, fuente: `600 25px ${FONT_M}`, off: p.pagina === 0 }); x += NAV + 14;
      bs.push({ id: 'next', label: 'Página ›', x, y: by, w: NAV, h: BH, fuente: `600 25px ${FONT_M}`, off: p.pagina >= p.paginas.length - 1 }); x += NAV + 14;
    }
    if (p.reparto === 'rejilla') {
      const ancho = (UTIL + 14) / p.cols - 14, alto = p.cols === 3 ? 84 : BH;
      p.botones.forEach((e, i) => bs.push({ id: 'x' + i, label: e.label, x: 60 + (i % p.cols) * (ancho + 14), y: p.rejillaY + Math.floor(i / p.cols) * (alto + 14), w: ancho, h: alto, extra: e, fuente: `600 ${p.cols === 3 ? 28 : 25}px ${FONT_M}` }));
    } else {
      const fila = p.reparto === 'fila'; if (fila) x = 60;
      p.botones.forEach((e, i) => { bs.push({ id: 'x' + i, label: e.label, x, y: fila ? p.rejillaY + 8 : by, w: p.anchos[i], h: BH, extra: e, fuente: `600 25px ${FONT_M}` }); x += p.anchos[i] + 14; });
    }
    bs.push({ id: 'cerrar', label: p.cierre, x: 60 + UTIL - p.wc, y: by, w: p.wc, h: BH, primario: true });
    p.lienzo.botones = bs;
  }
  function cerrarPanel(desdeUsuario = true) {
    if (!panelAbierto) return;
    const p = panelAbierto; panelAbierto = null; p.lienzo.mesh.visible = false;
    if (desdeUsuario) { try { p.onClose?.(); } catch (e) { console.error(e); } sonido('cerrar'); }
    emit('panel', { open: false });
  }
  function pulsarPanel(b) {
    const p = panelAbierto; if (!p) return;
    if (b.id === 'cerrar') { cerrarPanel(true); bloqueoMov = 0.25; return; }
    if (b.id === 'prev' || b.id === 'next') { p.pagina = THREE.MathUtils.clamp(p.pagina + (b.id === 'next' ? 1 : -1), 0, p.paginas.length - 1); montarBotonesPanel(); p.lienzo.redibujar(); sonido('click'); return; }
    if (b.extra) { sonido('click'); try { b.extra.run?.(); } catch (e) { console.error(e); } }
  }

  // Menú: ajustes de confort y, si la página da destinos, «Ir a»
  let pestana = 'confort', destinos = [];
  const leerDestinos = () => { try { return ((typeof o.destinos === 'function' ? o.destinos() : o.destinos) || []).slice(0, 14); } catch { return []; } };
  menu.dibujar = (g, w, h) => {
    tarjeta(g, w, h, C.glow);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = C.muted; g.font = `600 24px ${FONT_M}`; g.letterSpacing = '5px'; g.fillText('REALIDAD VIRTUAL', 60, 80); g.letterSpacing = '0px';
    g.fillStyle = C.text; g.font = `700 44px ${FONT_D}`; g.fillText(pestana === 'ir' ? 'Ir a otro sitio' : modo === 'carton' ? 'Visor de cartón' : 'Ajustes de confort', 60, 136);
    if (pestana === 'confort') { g.font = `500 27px ${FONT_B}`; for (const [k, y] of filasMenu) { g.fillStyle = C.muted; g.fillText(ETIQUETAS[k], 60, y + 44); } }
    if (pestana === 'confort' && modo === 'carton') { g.fillStyle = '#cfc4f2'; g.font = `400 29px ${FONT_B}`; envolver(g, 'Si ves doble, cambia la distancia entre lentes hasta que las dos imágenes se junten. Mira hacia tus pies cuando quieras volver aquí o salir.', w - 120).forEach((l, i) => g.fillText(l, 60, 430 + i * 42)); }
    for (const b of menu.botones) { b.on = b.clave ? String(ajustes[b.clave]) === b.valor : b.tab ? b.tab === pestana : false; boton(g, b, menu.hover === b); }
  };
  const filasMenu = [];
  function montarMenu() {
    const bs = [], claves = GRUPOS[modo] || GRUPOS.xr, PY = 902;
    destinos = leerDestinos(); if (!destinos.length) pestana = 'confort';
    if (destinos.length) bs.push({ id: 'tab:confort', tab: 'confort', label: 'Ajustes', x: 600, y: 46, w: 176, h: 60 }, { id: 'tab:ir', tab: 'ir', label: 'Ir a…', x: 788, y: 46, w: 176, h: 60 });
    filasMenu.length = 0;
    if (pestana === 'ir') destinos.forEach((d, i) => bs.push({ id: 'ir:' + i, destino: d, label: d.label, x: 60 + (i % 2) * 459, y: 184 + Math.floor(i / 2) * 96, w: 445, h: 78, fuente: `600 27px ${FONT_M}` }));
    else {
      let y = 176;
      for (const k of claves) {
        filasMenu.push([k, y]);
        const ops = OPCIONES[k], x0 = 360, ancho = 1024 - 60 - x0, gap = 12, bw = (ancho - gap * (ops.length - 1)) / ops.length;
        ops.forEach(([v, label], i) => bs.push({ id: k + ':' + v, clave: k, valor: v, label, x: x0 + i * (bw + gap), y, w: bw, h: 68 }));
        y += 100;
      }
    }
    bs.push({ id: 'salir', label: 'SALIR DE VR', x: 60, y: PY, w: 290, h: 78 });
    if (modo === 'xr' && ajustes.postura === 'sentado') bs.push({ id: 'altura', label: 'MEDIR ALTURA', x: 366, y: PY, w: 320, h: 78 });
    bs.push({ id: 'cerrar', label: 'CERRAR', x: 1024 - 60 - 240, y: PY, w: 240, h: 78, primario: true });
    menu.botones = bs;
  }
  function abrirMenu(tab) {
    if (!modo) return;
    if (tab) pestana = tab;
    montarMenu();
    menuAbierto = true; menu.hover = null; menu.redibujar();
    colocarMenu(); menu.mesh.visible = true; sonido('abrir');
  }
  function cerrarMenu(silencio = false) { if (!menuAbierto) return; menuAbierto = false; menu.mesh.visible = false; if (!silencio) sonido('cerrar'); }
  function pulsarMenu(b) {
    if (b.id === 'cerrar') { cerrarMenu(); bloqueoMov = 0.25; return; }
    if (b.id === 'salir') { cerrarMenu(true); salir(); return; }
    if (b.id === 'altura') { recentrar(); sonido('click'); return; }
    if (b.tab) { pestana = b.tab; montarMenu(); menu.redibujar(); sonido('click'); return; }
    if (b.destino) {
      const d = b.destino; cerrarMenu(true); sonido('salto'); bloqueoMov = 0.25;
      if (typeof d.run === 'function') { try { d.run(d); } catch (e) { console.error(e); } }
      else if (Number.isFinite(d.x) && Number.isFinite(d.z)) { parpadeo(() => { moverCabezaA(d.x, d.z, d.yaw); emit('teleport', { x: d.x, z: d.z, id: d.id }); }); }
      return;
    }
    if (b.clave) { set({ [b.clave]: b.valor }); sonido('click'); }
  }

  // Aviso de proximidad: "Ⓐ Usar · etiqueta"
  aviso.dibujar = (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const it = avisoItem; if (!it) return;
    g.font = `600 36px ${FONT_M}`;
    const label = avisoTexto, hueco = it.pista ? 80 : 170;   // `pista`: solo informa, no hay botón que pulsar
    const tw = Math.min(w - hueco, g.measureText(label).width);
    const pw = tw + hueco, x = (w - pw) / 2;
    rr(g, x, 8, pw, h - 16, (h - 16) / 2); g.fillStyle = 'rgba(18,12,36,.9)'; g.fill(); g.lineWidth = 3; g.strokeStyle = it.pista ? C.line : C.accent; g.stroke();
    if (it.pista) { g.fillStyle = C.text; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, h / 2 + 2, tw); return; }
    const cx = x + 62, cy = h / 2;
    g.beginPath(); g.arc(cx, cy, 30, 0, Math.PI * 2); g.fillStyle = 'rgba(127,214,255,.16)'; g.fill(); g.strokeStyle = C.glow; g.lineWidth = 3; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.glow;
    if (modo === 'carton' || soloMirada) { g.beginPath(); g.arc(cx, cy, 7, 0, Math.PI * 2); g.fill(); }                       // toque en la pantalla
    else if (manosActivas()) { for (const dx of [-8, 8]) { g.beginPath(); g.arc(cx + dx, cy, 8, 0, Math.PI * 2); g.fill(); } }   // pellizco
    else { g.font = `700 32px ${FONT_M}`; g.fillText(ultimaMano?.mano === 'left' ? 'X' : 'A', cx, cy + 2); }
    g.fillStyle = C.text; g.font = `600 36px ${FONT_M}`; g.textAlign = 'left'; g.fillText(label, x + 112, cy + 2, tw);
  };
  // Toast (aviso breve arriba)
  let toastDatos = null, toastT = 0;
  toast.dibujar = (g, w, h) => {
    g.clearRect(0, 0, w, h); const d = toastDatos; if (!d) return;
    rr(g, 6, 6, w - 12, h - 12, 26); g.fillStyle = 'rgba(18,12,36,.88)'; g.fill(); g.lineWidth = 2; g.strokeStyle = C.line; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (d.sub) { g.fillStyle = C.muted; g.font = `600 27px ${FONT_M}`; g.letterSpacing = '4px'; g.fillText(String(d.sub).toUpperCase(), w / 2, 64, w - 80); g.letterSpacing = '0px'; }
    g.fillStyle = C.text; g.font = `700 46px ${FONT_D}`; g.fillText(d.texto, w / 2, d.sub ? 128 : 108, w - 80);
  };
  // Etiqueta flotante sobre lo que apunta el rayo
  let etiquetaItem = null, etiquetaTexto = '', avisoTexto = '';
  etiqueta.dibujar = (g, w, h) => {
    g.clearRect(0, 0, w, h); const it = etiquetaItem; if (!it) return;
    g.font = `600 44px ${FONT_M}`;
    const label = etiquetaTexto; const tw = Math.min(w - 60, g.measureText(label).width), pw = tw + 60, x = (w - pw) / 2;
    rr(g, x, 10, pw, h - 20, (h - 20) / 2); g.fillStyle = 'rgba(18,12,36,.9)'; g.fill(); g.lineWidth = 3; g.strokeStyle = C.glow; g.stroke();
    g.fillStyle = C.text; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, h / 2 + 2, tw);
  };
  // Botonera de la muñeca (con manos): girar a la izquierda, ajustes, girar a la derecha.
  // Los iconos se dibujan: no todos los navegadores de casco traen esos caracteres.
  const icono = {
    giro: (g, cx, cy, s) => { g.beginPath(); g.arc(cx, cy, 30, -0.5 * Math.PI - s * 0.35, 1.05 * Math.PI * s - 0.5 * Math.PI, s < 0); g.stroke(); const px = cx + 0, py = cy - 30; g.beginPath(); g.moveTo(px + s * -26, py); g.lineTo(px + s * 2, py - 16); g.lineTo(px + s * 2, py + 16); g.closePath(); g.fill(); },
    ajustes: (g, cx, cy) => { [[-22, 12], [0, -12], [22, 6]].forEach(([dy, dx]) => { g.beginPath(); g.moveTo(cx - 32, cy + dy); g.lineTo(cx + 32, cy + dy); g.stroke(); g.beginPath(); g.arc(cx + dx, cy + dy, 9, 0, Math.PI * 2); g.fill(); }); },
  };
  muneca.botones = [
    { id: 'izq', label: '', x: 14, y: 14, w: 140, h: 132 },
    { id: 'menu', label: '', x: 170, y: 14, w: 140, h: 132 },
    { id: 'der', label: '', x: 326, y: 14, w: 140, h: 132 },
  ];
  muneca.dibujar = (g, w, h) => {
    g.clearRect(0, 0, w, h); rr(g, 2, 2, w - 4, h - 4, 28); g.fillStyle = 'rgba(18,12,36,.9)'; g.fill();
    for (const b of muneca.botones) {
      rr(g, b.x, b.y, b.w, b.h, 26); const hv = muneca.hover === b;
      g.fillStyle = hv ? 'rgba(181,155,255,.4)' : 'rgba(255,255,255,.05)'; g.fill(); g.lineWidth = hv ? 5 : 3; g.strokeStyle = hv ? '#cbbcff' : 'rgba(170,140,255,.45)'; g.stroke();
      g.strokeStyle = g.fillStyle = hv ? '#ffffff' : C.glow; g.lineWidth = 7; g.lineCap = 'round';
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (b.id === 'menu') icono.ajustes(g, cx, cy); else icono.giro(g, cx, cy, b.id === 'izq' ? 1 : -1);
    }
  };
  muneca.redibujar();
  // Al apuntar con la cabeza no hay botones: mirando hacia tus pies salen los ajustes y la salida
  pies.botones = [{ id: 'menu', label: 'Ajustes', x: 24, y: 28, w: 288, h: 112, fuente: `600 38px ${FONT_M}` }, { id: 'salir', label: 'Salir', x: 328, y: 28, w: 288, h: 112, fuente: `600 38px ${FONT_M}` }];
  pies.dibujar = (g, w, h) => { g.clearRect(0, 0, w, h); rr(g, 3, 3, w - 6, h - 6, 40); g.fillStyle = 'rgba(18,12,36,.9)'; g.fill(); g.lineWidth = 3; g.strokeStyle = C.line; g.stroke(); for (const b of pies.botones) boton(g, b, pies.hover === b); };
  pies.redibujar();
  function actualizarPies(conMirada) {
    const antes = pies.mesh.visible, ver = conMirada && !panelAbierto && !menuAbierto && headPitch < (antes ? -0.6 : -0.82);
    if (ver && !antes) { const sn = Math.sin(headYaw), cs = Math.cos(headYaw); pies.mesh.position.set(head.x - sn * 0.42, head.y - 0.84, head.z - cs * 0.42); }
    pies.mesh.visible = ver; if (ver) pies.mesh.lookAt(head);
  }
  // Aviso de pared: sale por encima del fundido cuando la cabeza se mete en un muro
  muro.dibujar = (g, w, h) => {
    g.clearRect(0, 0, w, h); rr(g, 6, 6, w - 12, h - 12, 30); g.fillStyle = 'rgba(18,12,36,.92)'; g.fill(); g.lineWidth = 3; g.strokeStyle = C.warn; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = C.text; g.font = `700 40px ${FONT_D}`; g.fillText('Hay una pared', w / 2, 80, w - 60);
    g.fillStyle = C.muted; g.font = `500 30px ${FONT_B}`; g.fillText('Da un paso atrás para volver a ver la sala', w / 2, 130, w - 60);
  };
  function pulsarMuneca(b) {
    if (b.id === 'menu') { menuAbierto ? cerrarMenu() : abrirMenu(); return; }
    girar(b.id === 'izq' ? +rad(ajustes.giro === '45' ? 45 : 30) : -rad(ajustes.giro === '45' ? 45 : 30));
  }
  const manosActivas = () => ctls.some(c => c.src && c.esMano);

  /* =================== Cabeza y rig =================== */
  function leerCabeza() {
    if (modo === 'xr') {
      const cams = renderer.xr.getCamera().cameras;
      if (!cams.length) return false;
      headLocal.set(0, 0, 0); for (const c of cams) headLocal.add(c.position); headLocal.divideScalar(cams.length);
      headLocalQ.copy(cams[0].quaternion); if (cams.length > 1) headLocalQ.slerp(cams[1].quaternion, 0.5);   // hay cascos con las pantallas giradas
      if (!Number.isFinite(headLocal.x)) return false;
      camVR.position.copy(headLocal); camVR.quaternion.copy(headLocalQ);
      return true;
    }
    if (modo !== 'carton') return false;
    headLocal.set(0, EYE, 0); headLocalQ.copy(carton.quat);
    camVR.position.copy(headLocal); camVR.quaternion.copy(headLocalQ);
    return true;
  }
  // De pie manda el suelo real de tu habitación. Sentado, en una butaca o si el casco no sabe
  // dónde está el suelo, se mide a qué altura tienes la cabeza y se suma lo que falte.
  function actualizarAltura(dt) {
    const pedida = leerOjos() ?? (modo === 'carton' || ajustes.postura === 'sentado' || refTipo === 'local' ? EYE : null);
    if (pedida !== ojosPrev) {
      const primera = ojosPrev === undefined || !headOk;
      ojosPrev = pedida;
      const aplicar = () => { ojosMeta = pedida; calibrar = 0.4; };
      if (primera) aplicar();
      else if (pedida !== null && ojosMeta !== null && Math.abs(pedida - ojosMeta) < 0.12) { alturaRig += pedida - ojosMeta; ojosMeta = pedida; }
      else parpadeo(aplicar);
    }
    if (ojosMeta === null) alturaRig = 0;
    else if (calibrar > 0) { calibrar -= dt; alturaRig = ojosMeta - headLocal.y; }
    rig.position.y = FLOOR_Y + alturaRig;
  }
  /** Vuelve a medir la altura de los ojos (sentado o en una butaca). */
  function recentrar() {
    if (!modo) return;
    if (ojosMeta === null) { mostrarToast('De pie manda tu suelo real', 'Altura'); return; }
    calibrar = 0.35; mostrarToast('Altura medida', 'Mantente erguido un momento');
  }
  function calcularCabeza() {
    rig.updateMatrixWorld(true);
    head.copy(headLocal).applyMatrix4(rig.matrixWorld);
    headQ.copy(rig.quaternion).multiply(headLocalQ);
    const f = _v.set(0, 0, -1).applyQuaternion(headQ);
    // mirando casi en vertical el rumbo sale de la coronilla, no de la nariz
    if (Math.abs(f.y) > 0.985) { const s = -Math.sign(f.y); f.set(0, 1, 0).applyQuaternion(headQ); headYaw = Math.atan2(-f.x * s, -f.z * s); headPitch = -s * Math.PI / 2 * 0.98; }
    else { headYaw = Math.atan2(-f.x, -f.z); headPitch = Math.asin(THREE.MathUtils.clamp(f.y, -1, 1)); }
    headOk = true;
  }
  const _uno = new V3(1, 1, 1), _mc = new THREE.Matrix4(), _mp = new THREE.Matrix4();
  function posarCamara() {   // la cámara de la página, donde está la cabeza
    if (camera.parent) { camera.parent.updateWorldMatrix(true, false); _mc.compose(head, headQ, _uno).premultiply(_mp.copy(camera.parent.matrixWorld).invert()).decompose(camera.position, camera.quaternion, _v); }
    else { camera.position.copy(head); camera.quaternion.copy(headQ); }
    camera.updateMatrixWorld();
  }
  function colocarRig(x, z, yaw) {
    rig.rotation.set(0, (yaw ?? 0) - yawDe(headLocalQ), 0);
    rig.position.set(0, FLOOR_Y + alturaRig, 0);
    rig.updateMatrixWorld(true);
    _v2.copy(headLocal).applyMatrix4(rig.matrixWorld);
    rig.position.x += x - _v2.x; rig.position.z += z - _v2.z;
    calcularCabeza();
  }
  function girar(a, silencio = false) {   // gira el rig alrededor de la cabeza
    if (!a) return;
    const dx = rig.position.x - head.x, dz = rig.position.z - head.z, cs = Math.cos(a), sn = Math.sin(a);
    rig.position.x = head.x + dx * cs + dz * sn;
    rig.position.z = head.z - dx * sn + dz * cs;
    rig.rotation.y += a;
    calcularCabeza();
    colocarPanel(); if (menuAbierto) colocarMenu();
    if (!silencio) sonido('giro');
  }
  function moverCabezaA(x, z, yaw) {
    if (yaw !== undefined && yaw !== null) girar(angNorm(yaw - headYaw), true);
    rig.position.x += x - head.x; rig.position.z += z - head.z;
    calcularCabeza();
    colocarPanel(); if (menuAbierto) colocarMenu();
  }
  function moverCon(dx, dz) {   // mueve con deslizamiento contra paredes
    const stuck = blocked(head.x, head.z);
    let mx = 0, mz = 0;
    if (stuck || !blocked(head.x + dx, head.z)) mx = dx;
    if (stuck || !blocked(head.x + mx, head.z + dz)) mz = dz;
    rig.position.x += mx; rig.position.z += mz;
    if (mx || mz) calcularCabeza();
    return Math.hypot(mx, mz);
  }
  const T_CERRAR = 0.08, T_ABRIR = 0.2;
  // Fundido corto a negro para saltar sin mareo; si ya se está cerrando, se juntan los dos.
  // `hasta(dt)`: sigue en negro mientras devuelva true (2,5 s como mucho), para lo que mueve la cámara poco a poco.
  function parpadeo(fn, { hasta = null } = {}) {
    if (fundido?.fase === 'out') { const a = fundido.fn; fundido.fn = () => { try { a?.(); } finally { fn?.(); } }; fundido.hasta = hasta || fundido.hasta; return; }
    fundido = { fase: 'out', t: T_CERRAR * fadeVal, fn, hasta: hasta || fundido?.hasta || null, negro: fundido?.negro || 0 };
  }
  function saltarA(x, z, giro = 0) {   // teletransporte con parpadeo; `giro` mantiene de frente lo que mirabas
    parpadeo(() => { girar(giro, true); moverCabezaA(x, z); emit('teleport', { x, z }); });
    sonido('salto');
  }
  // sentado en una butaca (u otro bloqueo de la página): no se anda, y la página se entera del intento
  function parado() {
    if (puedeMoverse()) return false;
    if (t > bloqueoAviso) { bloqueoAviso = t + 0.8; emit('block', { t }); }
    return true;
  }
  function lineaLibre(x0, z0, x1, z1, margen = 0) {   // ¿hay pared entre dos puntos del plano?
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz), hasta = d - margen;
    for (let q = 0.15; q < hasta; q += 0.16) if (wallAt(x0 + dx / d * q, z0 + dz / d * q)) return false;
    return true;
  }

  /* =================== Entrada: pulsaciones =================== */
  function pulsar(c, tipo) {
    if (modo !== 'xr') return;
    const h = c.hover;
    c.pulsando = { tipo, t: 0, objetivo: h, largo: false };
    if (c.src?.targetRayMode === 'gaze') return;
    if (tipo === 'select') ultimaMano = c;
    if (h?.tipo === 'item' && h.item.grab && !c.agarre) agarrar(c, h.item);
    if (tipo === 'select') { c.varita.userData.anillo.material.color.set(C.glow); pulso(c, 0.3, 14); }
  }
  function soltar(c, tipo) {
    if (modo !== 'xr') return;
    const p = c.pulsando, rayo = c.src?.targetRayMode; c.pulsando = null;
    if (tipo === 'select') c.varita.userData.anillo.material.color.set(C.accent);
    if (c.agarre && c.agarre.via === tipo) { soltarAgarre(c); return; }
    if (!p || p.tipo !== tipo || c.agarre) return;
    if (c.arco && c.esMano) { terminarArco(c); return; }
    if (tipo !== 'select') return;
    if (rayo === 'gaze') { toqueMirada(); return; }
    const h = c.hover;
    if (h?.tipo === 'ui') return h.dedo ? undefined : clickUI(h);
    if (p.largo || panelAbierto || menuAbierto) return;
    if (h?.tipo === 'item') return usarHit(h, 'rayo', c);
    if (captura) return;
    if (rayo === 'transient-pointer') { const s = sueloRayo(c.origen, c.dir); if (s?.ok && !parado()) { saltarA(s.p.x, s.p.z); return; } }
    const cerca = masCercano();
    if (cerca) seleccionar(cerca, 'cerca', c);
  }
  // Un objeto se usa desde donde estés. Una baliza lejana primero te lleva a su lado.
  function usarHit(h, via, c = null) {
    if (h.lejos) acercarse(h.item, c); else seleccionar(h.item, via, c, h.punto);
  }
  const estaLejos = it => Math.hypot(head.x - it.x, head.z - it.z) >= (it.r ?? 1.5);
  function acercarse(it, c = null) {
    if (parado()) return;
    const r = it.r ?? 1.5, base = Math.atan2(head.x - it.x, head.z - it.z);
    for (const da of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, Math.PI]) for (const q of [0.62, 0.8, 0.45, 0.93]) {
      const d = Math.min(r * q, 1.5), x = it.x + Math.sin(base + da) * d, z = it.z + Math.cos(base + da) * d;
      if (!floorOk(x, z) || !lineaLibre(x, z, it.x, it.z, 0.4)) continue;
      if (c) pulso(c, 0.35, 20);
      saltarA(x, z, angNorm(da)); return;
    }
    seleccionar(it, 'lejos', c);   // no hay hueco al lado: se usa desde aquí
  }
  function clickUI(h) {
    if (!h.boton) return;   // se apunta al panel, pero a ningún botón
    sonido('click');
    if (h.lienzo === panel || h.lienzo === lector) pulsarPanel(h.boton);
    else if (h.lienzo === menu) pulsarMenu(h.boton);
    else if (h.lienzo === muneca) pulsarMuneca(h.boton);
    else if (h.lienzo === pies) { if (h.boton.id === 'salir') salir(); else abrirMenu(); }
  }
  function seleccionar(item, via, c = null, punto = null) {
    const info = { item, via, mano: c?.mano ?? null, punto, label: item.label };
    let seguir = true;
    for (const f of oyentes.select) { try { if (f(info) === false) seguir = false; } catch (e) { console.error('[vr]', e); } }
    if (c) pulso(c, 0.5, 30);
    sonido('usar');
    if (seguir && typeof item.run === 'function') { try { item.run(info); } catch (e) { console.error('[vr] run', e); } }
    bloqueoMov = Math.max(bloqueoMov, 0.15);
  }
  function masCercano() {
    let best = null, bd = 1e9;
    for (const it of items()) {
      if (!it || it.x === undefined || it.z === undefined || it.disabled) continue;
      const d = Math.hypot(head.x - it.x, head.z - it.z);
      if (d < (it.r ?? 1.5) && d < bd) { bd = d; best = it; }
    }
    return best;
  }

  /* =================== Agarrar =================== */
  function agarrar(c, item) {
    const obj = item.object; if (!obj) return;
    for (const otro of ctls) if (otro !== c && otro.agarre?.item === item) soltarAgarre(otro, true);
    const destino = !c.esMano && c.grip.visible ? c.grip : c.ray;
    c.agarre = { item, obj, padre: obj.parent, via: c.pulsando?.tipo || 'squeeze', destino };
    destino.attach(obj);
    c.ultimaPos.setFromMatrixPosition(obj.matrixWorld); c.vel.set(0, 0, 0);
    pulso(c, 0.4, 24); sonido('coger');
    try { item.onGrab?.(obj, c.mano); } catch (e) { console.error(e); }
  }
  function soltarAgarre(c, silencio = false) {
    const a = c.agarre; if (!a) return;
    c.agarre = null;
    (a.padre || scene).attach(a.obj);
    if (!silencio) { pulso(c, 0.2, 12); sonido('soltar'); }
    try { a.item.onRelease?.(a.obj, c.vel.clone(), c.mano); } catch (e) { console.error(e); }
  }

  /* =================== Rayos =================== */
  function objetivoRayo(origen, dir, incluirItems = true) {
    ray.set(origen, dir); ray.far = 14;
    const ui = [];
    if (panelAbierto) ui.push(panelAbierto.lienzo.mesh);
    if (menuAbierto) ui.push(menu.mesh);
    if (muneca.mesh.visible) ui.push(muneca.mesh);
    if (pies.mesh.visible) ui.push(pies.mesh);
    if (ui.length) {
      const hits = ray.intersectObjects(ui, false);
      if (hits.length) { const hh = hits[0], l = hh.object.userData.lienzo; return { tipo: 'ui', lienzo: l, boton: hh.uv ? l.botonEn(hh.uv) : null, punto: hh.point, dist: hh.distance, normal: _v2.set(0, 0, 1).applyQuaternion(hh.object.quaternion).clone() }; }
      if (panelAbierto || menuAbierto) return null;
    }
    if (!incluirItems) return null;
    const bal = rayoBalizas(origen, dir);
    const lista = [], mapa = new Map();
    for (const it of items()) if (it?.object && !it.disabled && it.object.visible !== false) { lista.push(it.object); mapa.set(it.object, it); }
    if (!lista.length) return bal;
    const hits = ray.intersectObjects(lista, true);
    for (const hh of hits) {
      let ob = hh.object, it = null;
      while (ob && !(it = mapa.get(ob))) ob = ob.parent;
      if (!it) continue;
      if (bal && bal.dist < hh.distance) return bal;
      if (it.maxDist && hh.distance > it.maxDist) return bal;
      if (ocluido(origen, dir, hh.distance)) return bal;
      const normal = hh.face ? hh.face.normal.clone().transformDirection(hh.object.matrixWorld) : dir.clone().negate();
      return { tipo: 'item', item: it, punto: hh.point.clone(), dist: hh.distance, normal };
    }
    return bal;
  }
  /* Balizas: lo que en la nave se usa con «E» por cercanía ({x,z,r,label,run}, sin objeto) lleva en VR
     una marca flotante a la que se puede apuntar. Se eligen las más cercanas con paso libre. */
  let balizasT = 0;
  function elegirBalizas() {
    const cand = [];
    for (const it of items()) {
      if (!it || it.object || it.disabled || it.baliza === false || !Number.isFinite(it.x) || !Number.isFinite(it.z)) continue;
      const d = Math.hypot(it.x - head.x, it.z - head.z);
      if (d < 6.5) cand.push([d, it]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    const elegidas = new Set();
    for (const [, it] of cand) { if (elegidas.size >= balizas.length) break; if (lineaLibre(head.x, head.z, it.x, it.z, 0.45)) elegidas.add(it); }
    for (const b of balizas) { const u = b.userData; if (!u.item) continue; u.fuera = !elegidas.has(u.item); elegidas.delete(u.item); }
    for (const it of elegidas) { const b = balizas.find(k => !k.userData.item); if (!b) break; Object.assign(b.userData, { item: it, alfa: 0, hover: 0, fuera: false }); }
  }
  function actualizarBalizas(dt, apuntado, ocultas) {
    if (!balizas.length) return;
    if ((balizasT -= dt) <= 0) { balizasT = 0.25; elegirBalizas(); }
    for (const b of balizas) {
      const u = b.userData, it = u.item; if (!it) { b.visible = false; continue; }
      b.position.set(it.x, FLOOR_Y + (it.y ?? 1.15), it.z);
      const d = b.position.distanceTo(head), hv = apuntado?.baliza === b;
      const meta = u.fuera || ocultas || (it.baliza === 'lejos' && !estaLejos(it)) ? 0 : THREE.MathUtils.clamp((6.6 - d) / 1.6, 0, 1) * THREE.MathUtils.clamp((d - 0.35) / 0.3, 0, 1);
      u.alfa += (meta - u.alfa) * Math.min(1, dt * 7); u.hover += ((hv ? 1 : 0) - u.hover) * Math.min(1, dt * 12);
      if (u.fuera && u.alfa < 0.02) { u.item = null; b.visible = false; continue; }
      b.visible = u.alfa > 0.02;
      u.mat.opacity = u.alfa * (0.55 + 0.45 * u.hover); u.halo.opacity = u.alfa * (0.1 + 0.3 * u.hover);
      u.nucleo.rotation.y = t * 0.9; u.aro.scale.setScalar(1 + 0.25 * u.hover + 0.03 * Math.sin(t * 2.4 + it.x));
      b.scale.setScalar(THREE.MathUtils.clamp(d * 0.42, 0.7, 1.7)); b.lookAt(head);
    }
  }
  function rayoBalizas(origen, dir) {
    let mejor = null, sep = 1e9;
    for (const b of balizas) {
      const u = b.userData; if (!u.item || u.fuera || u.alfa < 0.3) continue;
      _v.copy(b.position).sub(origen); const s = _v.dot(dir); if (s < 0.15) continue;
      const q = Math.sqrt(Math.max(0, _v.lengthSq() - s * s));
      if (q < Math.max(0.1, s * 0.045) && q / s < sep) { sep = q / s; mejor = { b, s }; }
    }
    if (!mejor) return null;
    const it = mejor.b.userData.item;
    return { tipo: 'item', item: it, baliza: mejor.b, lejos: estaLejos(it), punto: mejor.b.position.clone(), dist: mejor.s, normal: dir.clone().negate() };
  }
  // Lo que encuentra la propia página con ese rayo (estanterías, paneles curvos…): opción `apuntar`
  function golpeExterno(origen, dir) {
    if (panelAbierto || menuAbierto || !o.apuntar) return null;
    let h = null; try { h = o.apuntar(origen, dir); } catch { return null; }
    if (!h?.item || !(h.dist > 0) || h.dist > (h.item.maxDist ?? 8) || ocluido(origen, dir, h.dist)) return null;
    return { tipo: 'item', externo: true, item: h.item, punto: origen.clone().addScaledVector(dir, h.dist), dist: h.dist, normal: h.normal?.clone() || dir.clone().negate() };
  }
  const manoPuntero = () => (modo === 'xr' && !soloMirada ? (ultimaMano?.src ? ultimaMano : ctls.find(k => k.src && k.mano === 'right') || ctls.find(k => k.src)) : null);
  function ocluido(origen, dir, dist) {   // ¿hay una pared entre el rayo y el objeto?
    for (let s = 0.3; s < dist - 0.6; s += 0.25) {
      const x = origen.x + dir.x * s, y = origen.y + dir.y * s, z = origen.z + dir.z * s;
      if (y < WALL_H && y > FLOOR_Y && wallAt(x, z)) return true;
    }
    return false;
  }
  function ponerRetic(r, hit, dist) {
    r.visible = true;
    r.position.copy(hit.punto).addScaledVector(hit.normal, 0.004);
    r.lookAt(_v.copy(r.position).add(hit.normal));
    r.scale.setScalar(Math.max(0.6, dist * 0.9));
    r.userData.mat.color.set(hit.tipo === 'ui' ? (hit.boton ? C.glow : '#ffffff') : C.glow);
  }
  function hoverItem(c, it) {
    const prev = hoverPrevio.get(c);
    if (prev === it) return;
    if (prev) { try { prev.onHover?.(false); } catch { /* opcional */ } }
    hoverPrevio.set(c, it);
    if (it) { try { it.onHover?.(true); } catch { /* opcional */ } pulso(c, 0.12, 8); sonido('hover'); }
  }

  /* =================== Arco de teletransporte =================== */
  const ARCO_V = 7.2, G = 9.8, ARCO_DT = 0.04;
  const _o = new V3(), _p = new V3(), _pp = new V3();
  function calcArco(origen, dir) {
    const pts = []; let fin = null, pared = false;
    _pp.copy(origen);
    for (let i = 1; i <= arcoN; i++) {
      const tt = i * ARCO_DT;
      _p.set(origen.x + dir.x * ARCO_V * tt, origen.y + dir.y * ARCO_V * tt - 0.5 * G * tt * tt, origen.z + dir.z * ARCO_V * tt);
      if (_p.y <= FLOOR_Y) { const k = (_pp.y - FLOOR_Y) / Math.max(1e-6, _pp.y - _p.y); _p.lerpVectors(_pp, _p, k); _p.y = FLOOR_Y; fin = _p.clone(); pts.push(fin); break; }
      if (_p.y < WALL_H && wallAt(_p.x, _p.z) && i > 2) { pared = true; pts.push(_p.clone()); break; }
      pts.push(_p.clone()); _pp.copy(_p);
    }
    const valido = !!fin && !pared && Math.hypot(fin.x - head.x, fin.z - head.z) < 15 && floorOk(fin.x, fin.z);
    return { pts, fin, valido };
  }
  function dibujarArco(res) {
    const n = Math.min(arcoN, res.pts.length);
    for (let i = 0; i < n; i++) {
      const s = 0.65 + 0.35 * Math.sin(t * 9 - i * 0.7);
      _m.compose(res.pts[i], _q.identity(), _s.setScalar(s * (0.6 + 0.4 * i / n)));
      arco.setMatrixAt(i, _m);
    }
    arco.count = n; arco.instanceMatrix.needsUpdate = true; arco.visible = n > 0;
    const col = res.valido ? C.glow : C.warn;
    arco.material.color.set(col);
    if (res.fin) {
      marcador.visible = true; marcador.position.set(res.fin.x, FLOOR_Y + 0.012, res.fin.z);
      marcador.rotation.y = headYaw; marcador.userData.mat.color.set(col); marcador.userData.disco.color.set(col);
      marcador.userData.flecha.visible = res.valido;
      marcador.scale.setScalar(1 + 0.06 * Math.sin(t * 6));
    } else marcador.visible = false;
  }
  function ocultarArco() { arco.visible = false; arco.count = 0; marcador.visible = false; }
  function terminarArco(c) {
    const d = c.arcoDestino; c.arco = false; c.arcoDestino = null; ocultarArco();
    if (d) saltarA(d.x, d.z); else sonido('error');
  }

  /* =================== Visor de cartón =================== */
  const carton = {
    quat: new THREE.Quaternion(), sensor: false, yawArr: 0, pitchArr: 0, drag: null,
    rt: null, dom: [], oyentes: [], enStereo: false, candado: null,
  };
  // Geometría del visor Cardboard V2: pantalla a 39,3 mm de la lente y deformación k1, k2. El tamaño real de la
  // pantalla no lo da ningún navegador: un píxel CSS de móvil mide 1/155 de pulgada, con un error de un 6 %.
  const LENTE = { dist: 39.3, k1: 0.34, k2: 0.55, tan: Math.tan(rad(50)), ojos: 0.063 };
  const distorsion = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uPant: { value: new THREE.Vector4() }, uK: { value: new THREE.Vector2(LENTE.k1, LENTE.k2) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec4 uPant; uniform vec2 uK; varying vec2 vUv;
      void main(){
        float der = step(0.5, vUv.x);
        vec2 p = vec2((vUv.x - 0.5) * uPant.x + mix(uPant.z, -uPant.z, der), (vUv.y - 0.5) * uPant.y);   // tangentes desde el centro de la lente
        float r2 = dot(p, p);
        vec2 d = p * (1.0 + uK.x * r2 + uK.y * r2 * r2) / uPant.w;
        vec2 q = clamp(d, -1.0, 1.0);
        float borde = 1.0 - smoothstep(0.72, 1.0, dot(d * d, d * d));
        gl_FragColor = vec4(texture2D(tDiffuse, vec2((q.x * 0.5 + 0.5 + der) * 0.5, q.y * 0.5 + 0.5)).rgb * borde, 1.0);
      }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  const distEscena = new THREE.Scene();
  const distQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), distorsion); distQuad.frustumCulled = false; distEscena.add(distQuad);
  const distCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const _sz = new THREE.Vector2(), _mOjo = new THREE.Matrix4();
  const camOjo = [-1, 1].map(lado => {
    const c = new THREE.PerspectiveCamera(100, 1); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; c.layers.enable(lado < 0 ? 1 : 2);
    c.preparar = (cam, izq, der, alto) => {   // campo de visión en tangentes a cada lado del eje de la lente
      const n = c.near = cam.near; c.far = cam.far;
      c.projectionMatrix.makePerspective(-izq * n, der * n, alto * n, -alto * n, n, cam.far); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      c.matrixWorld.copy(cam.matrixWorld).multiply(_mOjo.makeTranslation(lado * LENTE.ojos / 2, 0, 0)); c.matrixWorldInverse.copy(c.matrixWorld).invert();
      return c;
    };
    return c;
  });
  function renderCarton(s, cam) {
    const r0 = dib.render0 || renderer.render;
    carton.enStereo = true;
    try {
      renderer.getSize(_sz); const w = _sz.x, h = _sz.y, mm = 25.4 / (o.pxPorPulgada ?? 155) / LENTE.dist;
      const ancho = w * mm, alto = h * mm, medio = Number(ajustes.separacion) / 2 / LENTE.dist;   // en tangentes
      cam.updateWorldMatrix(true, false);
      if (ajustes.lente === 'si') {
        const pr = renderer.getPixelRatio(), W = Math.floor(w * pr / 2) * 2, H = Math.floor(h * pr);
        if (!carton.rt || carton.rt.width !== W || carton.rt.height !== H) {
          carton.rt?.dispose();
          // se dibuja como en pantalla (mismo tono y sRGB, 8 bits) para que los colores no cambien al pasar por la lente
          carton.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8', generateMipmaps: false });
          carton.rt.isXRRenderTarget = true;
        }
        const rt = carton.rt; rt.scissorTest = true;
        camOjo.forEach((c, i) => { rt.viewport.set(i * W / 2, 0, W / 2, H); rt.scissor.copy(rt.viewport); renderer.setRenderTarget(rt); r0.call(renderer, s, c.preparar(cam, LENTE.tan, LENTE.tan, LENTE.tan)); });
        renderer.setRenderTarget(null);
        distorsion.uniforms.tDiffuse.value = rt.texture; distorsion.uniforms.uPant.value.set(ancho, alto, medio, LENTE.tan);
        r0.call(renderer, distEscena, distCam);
      } else {
        renderer.setScissorTest(true);
        camOjo.forEach((c, i) => {
          const fuera = ancho / 2 - medio;   // de la lente al borde exterior; hacia dentro, hasta la línea central
          renderer.setScissor(i * w / 2, 0, w / 2, h); renderer.setViewport(i * w / 2, 0, w / 2, h);
          r0.call(renderer, s, c.preparar(cam, i ? medio : fuera, i ? fuera : medio, alto / 2));
        });
        renderer.setScissorTest(false); renderer.setScissor(0, 0, w, h); renderer.setViewport(0, 0, w, h);
      }
    } finally { carton.enStereo = false; }
  }
  function onOrient(e) {
    if (e.alpha === null && e.beta === null) return;
    const orient = THREE.MathUtils.degToRad((screen.orientation?.angle ?? window.orientation ?? 0) || 0);
    orientacionAQuat(_q, rad(e.alpha || 0), rad(e.beta || 0), rad(e.gamma || 0), orient);
    if (!carton.sensor) { carton.sensor = true; colocar = colocar || { x: head.x, z: head.z, yaw: headYaw }; }
    carton.sensorQ = (carton.sensorQ || new THREE.Quaternion()).copy(_q);
  }
  function orientarCarton() {
    if (carton.sensor && carton.sensorQ) carton.quat.setFromAxisAngle(_ejeY, carton.yawArr).multiply(carton.sensorQ);
    else carton.quat.setFromEuler(_eulC.set(carton.pitchArr, carton.yawArr, 0, 'YXZ'));
  }

  /* =================== Apuntar con la cabeza =================== */
  // En el visor de cartón y en cascos sin mandos: un punto en el centro de la vista. Mirar fijo 1,6 s usa
  // lo que hay debajo; mirar fijo al suelo 2,4 s te lleva allí. Tocar la pantalla (o el botón) lo hace al momento.
  const mirada = { hit: null, objetivo: null, t: 0, suelo: null, sueloT: 0, ref: new V3() };
  const _ejeY = new V3(0, 1, 0), _eulC = new THREE.Euler(), _dirH = new V3();
  function actualizarMirada(dt, modal) {
    _dirH.set(0, 0, -1).applyQuaternion(headQ);
    const hit = mirada.hit = objetivoRayo(head, _dirH) || golpeExterno(head, _dirH);
    const suelo = mirada.suelo = hit || modal ? null : sueloRayo(head, _dirH);
    const r = miradaRetic, u = r.userData.prog.material.uniforms.uP;
    r.visible = true;
    if (hit) { ponerRetic(r, hit, hit.dist); r.scale.multiplyScalar(1.45); }
    else if (suelo) { r.position.copy(suelo.p).y += 0.012; r.lookAt(r.position.x, r.position.y + 1, r.position.z); r.scale.setScalar(Math.max(1.4, suelo.d * 1.2)); r.userData.mat.color.set(suelo.ok ? C.glow : C.warn); }
    else { r.position.copy(head).addScaledVector(_dirH, 2.5); r.lookAt(head); r.scale.setScalar(2.2); r.userData.mat.color.set('#ffffff'); }
    const obj = hit?.tipo === 'item' ? hit.item : hit?.tipo === 'ui' && hit.boton ? hit.boton : null;
    if (obj && obj === mirada.objetivo) mirada.t += dt; else { mirada.objetivo = obj; mirada.t = 0; }
    if (suelo?.ok && suelo.d > head.y * 1.2 && suelo.p.distanceTo(mirada.ref) < 0.3 && !fundido) mirada.sueloT += dt; else { mirada.sueloT = 0; if (suelo) mirada.ref.copy(suelo.p); }
    const avance = obj ? (mirada.t - 0.25) / 1.35 : (mirada.sueloT - 0.9) / 1.5;
    r.userData.espera.visible = avance > 0; u.value = THREE.MathUtils.clamp(avance, 0, 1);
    if (obj && mirada.t >= 1.6) { mirada.t = -0.9; activarMirada(hit); }
    else if (!obj && mirada.sueloT >= 2.4) { mirada.sueloT = 0; if (!parado()) saltarA(suelo.p.x, suelo.p.z); }
  }
  function sueloRayo(origen, dir) {   // punto del suelo al que apunta un rayo recto, si no hay pared por medio
    if (dir.y > -0.05) return null;
    const d = (origen.y - FLOOR_Y) / -dir.y; if (!(d > 0) || d > 12) return null;
    const p = _o.copy(origen).addScaledVector(dir, d);
    for (let q = 0.3; q < d - 0.2; q += 0.25) if (origen.y + dir.y * q < WALL_H && wallAt(origen.x + dir.x * q, origen.z + dir.z * q)) return null;
    return { p: p.clone(), d, ok: floorOk(p.x, p.z) };
  }
  function activarMirada(hit) {
    if (hit?.tipo === 'ui' && hit.boton) { clickUI(hit); return true; }
    if (hit?.tipo === 'item') { usarHit(hit, 'mirada'); return true; }
    return false;
  }
  function toqueMirada() {   // toque en la pantalla o botón del visor
    if (activarMirada(mirada.hit) || panelAbierto || menuAbierto) return;
    const s = mirada.suelo;
    if (s?.ok) { if (!parado()) saltarA(s.p.x, s.p.z); return; }
    const cerca = masCercano(); if (cerca) seleccionar(cerca, 'toque');
  }
  function engancharCarton() {
    const el = renderer.domElement;
    const on = (tgt, ev, fn, op) => { tgt.addEventListener(ev, fn, op); carton.oyentes.push(() => tgt.removeEventListener(ev, fn, op)); };
    on(window, 'deviceorientation', onOrient);
    on(el, 'pointerdown', e => { carton.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; });
    on(window, 'pointermove', e => {
      const d = carton.drag; if (!d || d.id !== e.pointerId) return;
      const k = carton.sensor ? 0.004 : 0.005;
      carton.yawArr -= (e.clientX - d.x) * k;
      if (!carton.sensor) carton.pitchArr = THREE.MathUtils.clamp(carton.pitchArr - (e.clientY - d.y) * k, -1.4, 1.4);
      d.x = e.clientX; d.y = e.clientY;
    });
    on(window, 'pointerup', e => {
      const d = carton.drag; if (!d || d.id !== e.pointerId) return; carton.drag = null;
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12 && performance.now() - d.t < 450) toqueMirada();
    });
    on(window, 'keydown', e => { if (e.code === 'Escape') salir(); });
    on(document, 'fullscreenchange', () => { if (!document.fullscreenElement && carton.pantallaCompleta) salir(); });
    on(document, 'visibilitychange', () => { if (!document.hidden) pantallaEncendida(true); });
    // botón de salir en la línea central y aviso si el móvil está en vertical
    const poner = (tag, css) => { const n = document.createElement(tag); n.style.cssText = css; n.dataset.vr = ''; document.body.appendChild(n); carton.dom.push(n); return n; };
    poner('div', 'position:fixed;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:rgba(170,140,255,.35);z-index:44;pointer-events:none');
    const vertical = poner('div', 'position:fixed;inset:0;z-index:46;display:none;place-items:center;text-align:center;padding:32px;background:rgba(7,5,15,.94);color:#e9e2ff;font:500 17px/1.5 "Exo 2",system-ui,sans-serif');
    vertical.innerHTML = '<div style="max-width:300px"><svg width="72" height="72" viewBox="0 0 72 72" fill="none" stroke="#7fd6ff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="8" y="24" width="56" height="28" rx="5"/><path d="M27 14c6-4 14-4 20 1M47 8v8h-8"/></svg><strong style="display:block;margin:14px 0 6px;font:700 21px/1.25 Orbitron,\\"Exo 2\\",system-ui,sans-serif">Pon el móvil en horizontal</strong>Así cada mitad de la pantalla queda delante de un ojo.</div>';
    const b = poner('button', 'position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:47;width:44px;height:44px;border-radius:50%;border:1px solid rgba(170,140,255,.5);background:rgba(18,12,36,.75);color:#e9e2ff;font:600 18px system-ui;cursor:pointer');
    b.type = 'button'; b.textContent = '✕'; b.setAttribute('aria-label', 'Salir del visor de cartón');
    b.addEventListener('click', ev => { ev.stopPropagation(); salir(); }); carton.boton = b;
    const mq = matchMedia('(orientation: portrait)'), ver = () => { vertical.style.display = mq.matches ? 'grid' : 'none'; };
    ver(); mq.addEventListener?.('change', ver); carton.oyentes.push(() => mq.removeEventListener?.('change', ver));
    pantallaEncendida(true);
  }
  async function pantallaEncendida(si) {   // que el móvil no se apague dentro del visor
    try { if (si) carton.candado = await navigator.wakeLock?.request('screen'); else { const c = carton.candado; carton.candado = null; await c?.release(); } } catch { /* sin permiso o sin soporte */ }
  }
  function desengancharCarton() {
    for (const f of carton.oyentes) f(); carton.oyentes = [];
    for (const n of carton.dom) n.remove(); carton.dom = []; carton.boton = null; carton.drag = null;
    pantallaEncendida(false);
  }

  /* =================== Dibujo =================== */
  // Mientras dura la VR, lo que la página pinta con su cámara sale por el casco (o partido en dos para el visor de
  // cartón), aunque lo haga con un composer o con un postprocesado propio que pinta primero en otro sitio.
  const dib = { render0: null, destino0: null, comp: [], casco: null, pendiente: null, hecho: false };
  const composers = () => { try { const c = typeof o.composer === 'function' ? o.composer() : o.composer; return [].concat(c || []).filter(k => typeof k?.render === 'function'); } catch { return []; } };
  function interceptarDibujo() {
    const render0 = dib.render0 = renderer.render, destino0 = dib.destino0 = renderer.setRenderTarget;
    const vista = s => {
      const fuera = (o.ocultar?.() || []).filter(n => n?.visible); for (const n of fuera) n.visible = false;
      try { return modo === 'carton' ? renderCarton(s, camVR) : render0.call(renderer, s, camVR); } finally { for (const n of fuera) n.visible = true; }
    };
    renderer.setRenderTarget = function (rt, ...mas) { return destino0.call(renderer, rt === null && dib.casco && sesion ? dib.casco : rt, ...mas); };
    renderer.render = function (s, c) {
      if (!modo || carton.enStereo) return render0.call(renderer, s, c);
      if (modo === 'carton' && renderer.xr.isPresenting) { renderer.xr.isPresenting = false; try { return renderer.render(s, c); } finally { renderer.xr.isPresenting = true; } }   // ver README: postprocesados que preguntan si hay casco
      const rt = renderer.getRenderTarget(), pantalla = rt === null || rt === dib.casco;
      if (c === camera || c === camVR) {
        if (pantalla) { dib.pendiente = null; dib.hecho = true; return vista(s); }
        if (s === scene) { dib.pendiente = s; return; }        // primer pase de un postprocesado: en VR no se ve
      } else if (pantalla) {                                    // su último pase: aquí va la escena
        if (dib.pendiente) { const e = dib.pendiente; dib.pendiente = null; dib.hecho = true; return vista(e); }
        if (dib.hecho || modo === 'xr') return;
      }
      if (modo !== 'xr') return render0.call(renderer, s, c);
      const era = renderer.xr.enabled; renderer.xr.enabled = false;   // texturas que se pintan aparte, con su propia cámara
      try { return render0.call(renderer, s, c); } finally { renderer.xr.enabled = era; }
    };
    dib.comp = composers().map(k => {
      const propio = Object.getOwnPropertyDescriptor(k, 'render'), pase = k.passes?.find(p => p.scene && p.camera);
      k.render = () => renderer.render(pase?.scene || scene, pase?.camera || camera);
      return () => { if (propio) Object.defineProperty(k, 'render', propio); else delete k.render; };
    });
  }
  function soltarDibujo() {
    for (const f of dib.comp) f(); dib.comp = [];
    if (dib.render0) renderer.render = dib.render0; if (dib.destino0) renderer.setRenderTarget = dib.destino0;
    dib.render0 = dib.destino0 = dib.casco = dib.pendiente = null;
  }

  /* =================== Entrar y salir =================== */
  // El visor de cartón amplía la pantalla del móvil: lleva su propia nitidez, no la que la página haya bajado para ir
  // fluida, y la página cree que hay un casco (renderer.xr.isPresenting) para que nadie cambie el tamaño del dibujo ni
  // pinte efectos de pantalla que no sirven para dos ojos.
  function tomarPantalla() {
    const poner0 = renderer.setPixelRatio, tamano0 = renderer.setSize, dpr = window.devicePixelRatio || 1;
    const sinCasco = fn => (...a) => { const era = renderer.xr.isPresenting; renderer.xr.isPresenting = false; try { return fn.apply(renderer, a); } finally { renderer.xr.isPresenting = era; } };
    const nitidez = sinCasco(poner0); let pagina = renderer.getPixelRatio();
    renderer.setSize = sinCasco(tamano0); renderer.setPixelRatio = v => { if (v) pagina = v; };
    carton.nitidezMin = Math.min(dpr, o.nitidezCarton?.[0] ?? 1.2); carton.nitidezMax = Math.max(carton.nitidezMin, Math.min(dpr, o.nitidezCarton?.[1] ?? 2));
    carton.nitidez = v => { carton.pr = v; nitidez(v); };
    renderer.xr.isPresenting = true;
    carton.nitidez(resol.escala = Math.min(carton.nitidezMax, Math.max(carton.nitidezMin, 1.6))); resol.escala /= carton.nitidezMax;
    carton.soltarPantalla = () => { carton.soltarPantalla = null; renderer.xr.isPresenting = false; renderer.setPixelRatio = poner0; renderer.setSize = tamano0; renderer.setPixelRatio(pagina); };
  }
  function capturarCamara() {
    prevCam.pos.copy(camera.position); prevCam.quat.copy(camera.quaternion);
    camVR.near = camera.near; camVR.far = camera.far; camVR.updateProjectionMatrix();
    rig.add(camVR); camVR.add(vineta);
    if (!rig.parent) scene.add(rig);
    if (!raiz.parent) scene.add(raiz);
  }
  function soltarCamara() {
    rig.remove(camVR);
    camera.position.copy(prevCam.pos); camera.quaternion.copy(prevCam.quat); camera.updateMatrixWorld();
    scene.remove(rig); scene.remove(raiz);
  }
  function inicioComun(nuevo) {
    modo = nuevo; t = 0; headOk = false; fadeVal = 1; fundido = { fase: 'in', t: 0 };
    const pl = o.player;
    colocar = { x: pl?.x ?? head.x ?? 0, z: pl?.z ?? head.z ?? 0, yaw: pl?.yaw ?? 0 };
    ojosPrev = undefined; ojosMeta = null; alturaRig = 0; calibrar = 0; ultimoSync.x = NaN;
    soloMirada = false; sinMandosT = 0; ultimaMano = null; mirada.hit = mirada.objetivo = mirada.suelo = null; mirada.t = mirada.sueloT = 0;
    resol.escala = resol.techo = 1; resol.suma = resol.n = resol.buenos = resol.malos = 0; resol.antes = 0; resol.subida = -1e9;
    captura = null; if (nuevo === 'carton') tomarPantalla();
    capturarCamara(); interceptarDibujo();
    for (const l of LIENZOS) l.mesh.visible = false;
    muneca.redibujar();
    emit('enter', { modo });
  }
  async function entrarXR() {
    if (modo) return;
    if (!navigator.xr) throw new Error(MOTIVOS['sin-webxr']);
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'] });
    // siempre con el suelo real como referencia si el casco lo da; la altura de «sentado» se mide aparte
    try { await s.requestReferenceSpace('local-floor'); refTipo = 'local-floor'; } catch { refTipo = 'local'; }
    renderer.xr.setReferenceSpaceType(refTipo);
    sesion = s;
    s.addEventListener('end', () => { sesion = null; }, { once: true });
    await renderer.xr.setSession(s);
    try { renderer.xr.getReferenceSpace()?.addEventListener?.('reset', onReset); } catch { /* opcional */ }
    try {   // 72 Hz estables valen más que 90 o 120 a tirones
      const meta = o.fps ?? 72, fr = s.supportedFrameRates && [...s.supportedFrameRates].sort((a, b) => Math.abs(a - meta) - Math.abs(b - meta))[0];
      if (fr) s.updateTargetFrameRate?.(fr)?.catch?.(() => {});
    } catch { /* opcional */ }
  }
  function onReset() { if (modo === 'xr' && headOk) { colocar = { x: head.x, z: head.z, yaw: headYaw }; if (ojosMeta !== null) calibrar = 0.4; } }
  // Resolución dinámica: si el casco no llega a su ritmo de imagen se baja el tamaño de cada vista y se vuelve a subir cuando sobra
  const resol = { activa: o.resolucionDinamica !== false, escala: 1, techo: 1, suma: 0, n: 0, buenos: 0, malos: 0, antes: 0, subida: -1e9 };
  function ajustarResolucion() {
    if (!resol.activa) return;
    const ahora = performance.now(), dtR = resol.antes ? (ahora - resol.antes) / 1000 : 0, enCasco = modo === 'xr'; resol.antes = ahora;
    if (dtR > 0 && dtR < 0.5) { resol.suma += dtR; resol.n++; }
    if (resol.suma > 0.9) {
      const media = resol.suma / resol.n, meta = enCasco ? 1 / (sesion?.frameRate || 72) : 1 / 52;   // un móvil no siempre llega a 60: con 43 se queda como está
      const min = enCasco ? 0.55 : carton.nitidezMin / carton.nitidezMax; let e = resol.escala;
      if (media > meta * 1.22) {
        if (ahora - resol.subida < 6000) resol.techo = Math.max(min, e - 0.05);   // lo último que se subió no cabe: ahí queda el techo
        if (e > min + 0.005) e = Math.max(min, e - (enCasco ? 0.1 : 0.14)); else if (++resol.malos >= 3) { resol.malos = 0; emit('slow', { fps: Math.round(1 / media), meta: Math.round(1 / meta) }); }
        resol.buenos = 0;
      } else { resol.malos = 0; if (++resol.buenos >= 6 && e < resol.techo) { e = Math.min(resol.techo, e + 0.05); resol.buenos = 2; resol.subida = ahora; } }
      if (e !== resol.escala) { resol.escala = e; if (!enCasco) carton.nitidez(carton.nitidezMax * e); }
      resol.suma = resol.n = 0;
    }
    if (enCasco) try { for (const v of renderer.xr.getFrame?.()?.getViewerPose(renderer.xr.getReferenceSpace())?.views || []) v.requestViewportScale?.(resol.escala); } catch { resol.activa = false; }
  }
  const onSesionInicio = () => inicioComun('xr');
  const onSesionFin = () => { if (modo === 'xr') finComun(); };
  renderer.xr.addEventListener('sessionstart', onSesionInicio);
  renderer.xr.addEventListener('sessionend', onSesionFin);

  async function entrarCarton() {
    if (modo) return;
    carton.sensor = false; carton.sensorQ = null; carton.yawArr = 0; carton.pitchArr = 0; carton.pantallaCompleta = false;
    // los dos se piden en el mismo gesto: pantalla completa (Android) y permiso del giroscopio (iOS)
    const el = o.contenedorCarton || document.documentElement;
    const fs = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }).then(() => { carton.pantallaCompleta = true; }).catch(() => {}) : null;
    const perm = typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission ? DeviceOrientationEvent.requestPermission().catch(() => 'denied') : null;
    inicioComun('carton');
    engancharCarton();
    await Promise.allSettled([fs, perm].filter(Boolean));
    try { await screen.orientation?.lock?.('landscape'); } catch { /* no todos los móviles dejan */ }
    setTimeout(() => { if (modo === 'carton' && !carton.sensor) mostrarToast('Arrastra para mirar', 'Sin giroscopio'); }, 1400);
  }
  function finComun() {
    const era = modo;
    soltarTodo();
    if (era === 'carton') {
      desengancharCarton();
      carton.rt?.dispose(); carton.rt = null;
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      try { screen.orientation?.unlock?.(); } catch { /* nada */ }
    }
    sincronizarJugador(true);
    modo = null; headOk = false; colocar = null; captura = null;
    soltarDibujo(); carton.soltarPantalla?.(); soltarCamara();
    emit('exit', { modo: era });
  }
  function soltarTodo() {
    for (const c of ctls) { soltarAgarre(c, true); c.hover = null; c.pulsando = null; c.arco = false; c.retic.visible = false; hoverItem(c, null); }
    ocultarArco(); cerrarMenu(true);
    if (panelAbierto) { panelAbierto.lienzo.mesh.visible = false; panelAbierto = null; }
    for (const l of LIENZOS) l.mesh.visible = false;
    miradaRetic.visible = false; vineta.visible = false; fundido = null; fadeVal = 0; paredVal = 0; toastDatos = null;
    for (const b of balizas) { b.userData.item = null; b.visible = false; }
  }
  async function entrar(tipo = 'xr', op = {}) {
    if (op.postura) set({ postura: op.postura });
    if (tipo === 'carton') return entrarCarton();
    return entrarXR();
  }
  async function salir() {
    if (modo === 'xr') { try { await (sesion || renderer.xr.getSession())?.end(); } catch { finComun(); } }
    else if (modo === 'carton') finComun();
  }

  /* =================== Jugador (nave) =================== */
  function sincronizarJugador(final = false) {
    const p = o.player; if (!p || !headOk) return;
    if (!final) cambiosExternos();   // algo usado en este mismo fotograma pudo mover al jugador (sentarse, ir a otra sala)
    p.x = head.x; p.z = head.z; p.yaw = headYaw;
    p.pitch = final ? 0 : THREE.MathUtils.clamp(headPitch, -1.45, 1.45);
    ultimoSync.x = p.x; ultimoSync.z = p.z; ultimoSync.yaw = p.yaw;
  }
  function cambiosExternos() {   // alguien (mapa, ordenador, teleport de la nave) movió al jugador
    const p = o.player; if (!p || !Number.isFinite(ultimoSync.x)) return;
    const dx = p.x - ultimoSync.x, dz = p.z - ultimoSync.z, dy = angNorm((p.yaw ?? 0) - ultimoSync.yaw);
    if (Math.abs(dx) > 1e-4 || Math.abs(dz) > 1e-4 || Math.abs(dy) > 1e-4) {
      const x = p.x, z = p.z, yaw = Math.abs(dy) > 1e-4 ? p.yaw : null;
      if (Math.hypot(dx, dz) > 0.6) parpadeo(() => moverCabezaA(x, z, yaw)); else moverCabezaA(x, z, yaw);
      ultimoSync.x = x; ultimoSync.z = z; ultimoSync.yaw = yaw ?? ultimoSync.yaw;
    }
  }

  /* =================== Bucle =================== */
  const _dirM = new V3(), _bb = new THREE.Box3();
  function update(dtIn) {
    const dt = Math.min(Math.max(dtIn || 0, 0), 0.1);
    t += dt;
    if (!modo) return;
    dib.pendiente = null; dib.hecho = false; if (modo === 'xr') dib.casco = renderer.getRenderTarget();
    if (modo === 'carton') orientarCarton();
    if (!leerCabeza()) return;
    actualizarAltura(dt); calcularCabeza();
    ajustarResolucion();
    if (colocar && (modo !== 'carton' || carton.sensor || t > 0.6)) { colocarRig(colocar.x, colocar.z, colocar.yaw); colocar = null; }
    cambiosExternos(); posarCamara();
    bloqueoMov = Math.max(0, bloqueoMov - dt);
    movimiento = 0; giroAct = 0;
    const modal = !!panelAbierto || menuAbierto;

    if (modo === 'xr') {
      const manoAnda = ajustes.mano === 'diestra' ? 'left' : 'right', manoGira = manoAnda === 'left' ? 'right' : 'left', cedidos = {};
      for (const c of ctls) {
        if (!c.src) continue;
        if (c.pulsando) {
          c.pulsando.t += dt;
          if (c.esMano && c.pulsando.tipo === 'select' && !c.pulsando.objetivo && !c.agarre && c.pulsando.t > 0.35 && !modal && !c.pulsando.largo && !punteroTransitorio) { c.pulsando.largo = true; c.arco = !parado(); }
        }
        const gp = c.src.gamepad;
        if (!gp || c.esMano) continue;
        const ax = gp.axes || [], b = gp.buttons || [];
        let sx = ax.length >= 4 ? ax[2] : (ax[0] || 0), sy = ax.length >= 4 ? ax[3] : (ax[1] || 0);
        if (Math.abs(sx) < 0.15) sx = 0; if (Math.abs(sy) < 0.15) sy = 0;
        const btnA = !!b[4]?.pressed, btnB = !!b[5]?.pressed;
        if (captura) {   // el gatillo es del juego salvo si al apretarlo se apuntaba a un botón
          cedidos[c.mano] = { x: sx, y: sy, a: btnA, b: btnB, gatillo: pulsado(b, 0) && !c.pulsando?.objetivo, agarre: pulsado(b, 1), stick: pulsado(b, 3) };
          c.prev.a = btnA; c.prev.b = btnB; continue;
        }
        if (btnA && !c.prev.a) {   // A / X: usar lo cercano o cerrar
          if (panelAbierto) cerrarPanel(true); else if (menuAbierto) cerrarMenu();
          else { const cerca = masCercano(); if (cerca) { ultimaMano = c; seleccionar(cerca, 'cerca', c); } }
        }
        if (btnB && !c.prev.b) { if (panelAbierto) cerrarPanel(true); else menuAbierto ? cerrarMenu() : abrirMenu(); }
        c.prev.a = btnA; c.prev.b = btnB;
        if (fundido && fundido.fase === 'out') continue;
        // stick que anda
        if (c.mano === manoAnda) {
          if (ajustes.locomocion === 'ambas') {
            if ((sx || sy) && !modal && bloqueoMov <= 0 && !parado()) {
              let fx, fz;
              if (ajustes.direccion === 'mando') { _dirM.set(0, 0, -1).transformDirection(c.ray.matrixWorld); fx = _dirM.x; fz = _dirM.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; }
              else { fx = -Math.sin(headYaw); fz = -Math.cos(headYaw); }
              andar(sx, sy, fx, fz, dt);
            }
          } else gestionarArcoStick(c, sx, sy, modal);
        }
        // stick que gira (y salta)
        if (c.mano === manoGira) {
          if (ajustes.giro === 'suave') { if (sx && !c.arco) { girar(-sx * GIRO_SUAVE * dt); giroAct = Math.abs(sx); } }
          else {
            if (c.armado && Math.abs(sx) > 0.7 && Math.abs(sy) < 0.6 && !c.arco) { girar(-Math.sign(sx) * rad(ajustes.giro === '45' ? 45 : 30)); c.armado = false; pulso(c, 0.15, 10); }
            if (Math.abs(sx) < 0.3) c.armado = true;
          }
          gestionarArcoStick(c, 0, sy, modal);
        }
      }
      if (captura) ceder(cedidos, dt);
      // rayos, hover y arcos
      rig.updateMatrixWorld(true);
      for (const c of ctls) {
        const rayo = c.src?.targetRayMode;
        if (!c.src || rayo === 'gaze' || rayo === 'screen') { c.retic.visible = false; c.hover = null; continue; }
        c.origen.setFromMatrixPosition(c.ray.matrixWorld);
        c.dir.set(0, 0, -1).transformDirection(c.ray.matrixWorld);
        // en cascos con puntero transitorio las manos no apuntan: apunta la vista y el pellizco confirma
        const visible = !(c.esMano && punteroTransitorio);
        let hit = null;
        if (c.esMano && !c.arco && !c.agarre) hit = tocarConDedo(c, dt);
        if (!hit && visible && !c.agarre && !c.arco) hit = objetivoRayo(c.origen, c.dir) || (c === manoPuntero() ? golpeExterno(c.origen, c.dir) : null);
        c.hover = hit;
        hoverItem(c, hit?.tipo === 'item' ? hit.item : null);
        if (hit) { ponerRetic(c.retic, hit, hit.dist); c.laser.scale.set(1, 1, hit.dist); }
        else { c.retic.visible = false; c.laser.scale.set(1, 1, c.esMano ? 0.6 : 2.2); }
        c.laser.visible = visible && !c.arco && !hit?.dedo && rayo === 'tracked-pointer' && !(captura && !hit);
        c.laser.material.uniforms.uColor.value.set(hit ? C.glow : C.accent);
        c.laser.material.uniforms.uAlpha.value = hit ? 0.95 : (c.esMano ? 0.35 : 0.55);
        if (c.arco) {
          const res = calcArco(c.origen, c.dir);
          c.arcoDestino = res.valido ? res.fin.clone() : null;
          dibujarArco(res);
        }
        if (c.agarre) {   // velocidad del objeto agarrado (para lanzarlo)
          _v.setFromMatrixPosition(c.agarre.obj.matrixWorld);
          if (dt > 0) c.vel.copy(_v).sub(c.ultimaPos).divideScalar(dt).multiplyScalar(0.6).add(c.vel.multiplyScalar(0.4));
          c.ultimaPos.copy(_v);
        }
        if (c.manoMesh && c.esMano) actualizarMano(c);
      }
      if (!ctls.some(c => c.arco)) ocultarArco();
      actualizarMuneca();
      const conPuntero = ctls.some(c => c.src && c.src.targetRayMode !== 'gaze'), antes = soloMirada;
      sinMandosT = conPuntero ? 0 : sinMandosT + dt;
      soloMirada = !conPuntero && !punteroTransitorio && (ctls.some(c => c.src) || sinMandosT > 3);
      if (soloMirada && !antes) mostrarToast('Mira fijo lo que quieras usar', 'Sin mandos a la vista', 3600);
    }
    if (modo === 'carton') actualizarPad(dt, modal);
    const conMirada = modo === 'carton' || soloMirada;
    actualizarPies(conMirada);
    if (conMirada) actualizarMirada(dt, modal); else { miradaRetic.visible = false; mirada.hit = null; }
    // botones resaltados en los paneles
    for (const l of [panel, lector, menu, muneca, pies]) { const h = ctls.find(c => c.hover?.tipo === 'ui' && c.hover.lienzo === l)?.hover || (mirada.hit?.lienzo === l ? mirada.hit : null); l.setHover(h?.boton || null); }
    vigilarPaneles(dt);

    // aviso de proximidad y etiqueta del rayo
    const apuntado = conMirada ? (mirada.hit?.tipo === 'item' ? mirada.hit : null) : ctls.find(c => c.hover?.tipo === 'item')?.hover || null;
    const vecino = !modal && !apuntado ? masCercano() : null, cerca = vecino?.aviso === false ? null : vecino, txt = cerca ? String(cerca.label || 'Usar') : '';
    if (cerca !== avisoItem || txt !== avisoTexto) { avisoItem = cerca; avisoTexto = txt; aviso.redibujar(); }
    if (cerca) { colocarDelante(aviso, distLibre(0.9), -0.34, aviso.mesh.visible ? Math.min(1, dt * 6) : 1); aviso.mesh.scale.setScalar(lupa()); aviso.mesh.visible = true; }
    else aviso.mesh.visible = false;
    const itApunt = apuntado?.item || null, txtA = itApunt?.label ? (apuntado.lejos ? 'Acercarse · ' : '') + itApunt.label : '';
    if (itApunt !== etiquetaItem || txtA !== etiquetaTexto) { etiquetaItem = itApunt; etiquetaTexto = txtA; etiqueta.redibujar(); }
    if (txtA) {
      if (apuntado.baliza) etiqueta.mesh.position.copy(apuntado.baliza.position).y += 0.13 * apuntado.baliza.scale.x + 0.09;
      else if (!itApunt.object) etiqueta.mesh.position.copy(apuntado.punto).addScaledVector(apuntado.normal, 0.05).y += 0.1 + 0.03 * apuntado.dist;
      else { const bb = _bb.setFromObject(itApunt.object); etiqueta.mesh.position.set((bb.min.x + bb.max.x) / 2, bb.max.y + 0.14, (bb.min.z + bb.max.z) / 2); }
      etiqueta.mesh.lookAt(head.x, etiqueta.mesh.position.y, head.z);
      const d = head.distanceTo(etiqueta.mesh.position); etiqueta.mesh.scale.setScalar(lupa() * THREE.MathUtils.clamp(d / 1.6, 0.8, 3));
      etiqueta.mesh.visible = true;
    } else etiqueta.mesh.visible = false;
    actualizarBalizas(dt, apuntado, modal);

    // toast
    if (toastDatos) {
      toastT -= dt;
      const a = THREE.MathUtils.clamp(Math.min(toastT / 0.4, (toastDatos.ms / 1000 - toastT) / 0.25), 0, 1);
      toast.mat.opacity = a; colocarDelante(toast, 1.5, 0.28, toast.mesh.visible ? Math.min(1, dt * 3) : 1); toast.mesh.scale.setScalar(lupa()); toast.mesh.visible = a > 0.01;
      if (toastT <= 0) { toastDatos = null; toast.mesh.visible = false; }
    }

    // pared: si la cabeza se mete en un muro (de pie), fundido a negro
    const dentro = modo === 'xr' && wallAt(head.x, head.z);
    paredVal += ((dentro ? 0.94 : 0) - paredVal) * Math.min(1, dt * 8);
    muro.mesh.visible = paredVal > 0.5;
    if (muro.mesh.visible) { if (!muro.pintado) { muro.pintado = true; muro.redibujar(); } colocarDelante(muro, 1, 0, 1); }
    // parpadeo de teletransporte
    if (fundido) {
      fundido.t += dt;
      if (fundido.fase === 'out') { fadeVal = Math.min(1, fundido.t / T_CERRAR); if (fundido.t >= T_CERRAR) { const f = fundido; fundido = { fase: 'in', t: 0, hasta: f.hasta, negro: f.negro }; try { f.fn?.(); } catch (e) { console.error(e); } } }
      else if (fundido.hasta && (fundido.negro += dt) < 2.5 && fundido.hasta(dt)) { fundido.t = 0; fadeVal = 1; }
      else { fundido.hasta = null; fadeVal = Math.max(0, 1 - fundido.t / T_ABRIR); if (fundido.t >= T_ABRIR) fundido = null; }
    } else fadeVal = 0;
    // viñeta
    const vin = VINETA[ajustes.vineta];
    const objetivo = vin ? Math.min(1, Math.max(movimiento, giroAct)) : 0;
    vinVal += (objetivo - vinVal) * Math.min(1, dt * (objetivo > vinVal ? 7 : 3));
    const u = vineta.material.uniforms;
    u.uStr.value = vinVal > 0.001 ? 1 : 0;
    if (vin) {   // el plano está a 1 m: el radio en el plano es la tangente del ángulo
      const ini = THREE.MathUtils.lerp(75, vin.ini, vinVal), fin = ini + vin.ancho;
      u.uInner.value = Math.tan(rad(ini)); u.uFeather.value = Math.tan(rad(Math.min(fin, 85))) - u.uInner.value;
    }
    u.uFade.value = Math.max(fadeVal, paredVal);
    vineta.visible = vinVal > 0.01 || u.uFade.value > 0.01;

    sincronizarJugador(); posarCamara();
  }

  // Mando Bluetooth con el visor de cartón: stick izquierdo anda, el derecho gira y salta, A usa, B vuelve atrás o abre los ajustes
  const pad = { sel: false, atras: false, armado: true };
  function leerPad() {
    try { for (const g of navigator.getGamepads?.() || []) if (g?.connected && g.mapping === 'standard' && g.axes.length >= 2) return g; } catch { /* la página no lo permite */ }
    return null;
  }
  const quieto = v => (Math.abs(v || 0) < 0.15 ? 0 : v), pulsado = (b, i) => !!b[i]?.pressed;
  function actualizarPad(dt, modal) {
    const g = leerPad(); pad.hay = !!g; if (!g) { if (captura) ceder({}, dt); return; }
    const a = g.axes, b = g.buttons, sel = pulsado(b, 0), atras = pulsado(b, 1), x = quieto(a[0]) || pulsado(b, 15) - pulsado(b, 14), y = quieto(a[1]) || pulsado(b, 13) - pulsado(b, 12);
    const antes = { ...pad }; pad.sel = sel; pad.atras = atras;
    if (captura) { ceder({ left: { x, y, a: sel || pulsado(b, 2), b: atras || pulsado(b, 3), gatillo: pulsado(b, 7), agarre: pulsado(b, 6), stick: pulsado(b, 9) } }, dt); if (!modal) return; }
    if (sel && !antes.sel && !captura) toqueMirada();
    if (atras && !antes.atras && !captura) { if (panelAbierto) cerrarPanel(true); else menuAbierto ? cerrarMenu() : abrirMenu(); }
    if (captura || modal || (fundido && fundido.fase === 'out')) return;
    if ((x || y) && bloqueoMov <= 0 && !parado()) andar(x, y, -Math.sin(headYaw), -Math.cos(headYaw), dt);
    const gx = quieto(a[2]), gy = quieto(a[3]);
    if (pad.armado && Math.abs(gx) > 0.7) { girar(-Math.sign(gx) * rad(ajustes.giro === '45' ? 45 : 30)); pad.armado = false; }
    else if (pad.armado && gy < -0.7) { pad.armado = false; const s = mirada.suelo; if (s?.ok && !parado()) saltarA(s.p.x, s.p.z); }
    if (Math.abs(gx) < 0.3 && Math.abs(gy) < 0.3) pad.armado = true;
  }
  function andar(sx, sy, fx, fz, dt) {   // (fx, fz): hacia dónde es «adelante»
    const mag = Math.min(1, Math.hypot(sx, sy)), sp = VELOCIDAD[ajustes.velocidad] * dt;
    let mvx = (fx * -sy + -fz * sx), mvz = (fz * -sy + fx * sx);
    const l = Math.hypot(mvx, mvz) || 1; mvx = mvx / l * mag * sp; mvz = mvz / l * mag * sp;
    movimiento = Math.max(movimiento, moverCon(mvx, mvz) / Math.max(1e-6, VELOCIDAD.normal * dt));
  }
  let captura = null;   // quien recibe los mandos en vez de la locomoción: capture(fn)
  function ceder(mandos, dt) { try { captura(mandos, dt); } catch (e) { console.error('[vr] capture', e); captura = null; } }

  let fueraT = 0;
  function vigilarPaneles(dt) {   // si te das la vuelta con un panel abierto, vuelve a ponerse delante
    const l = menuAbierto ? menu : panelAbierto?.lienzo; if (!l) { fueraT = 0; return; }
    const dx = l.mesh.position.x - head.x, dz = l.mesh.position.z - head.z;
    fueraT = Math.abs(angNorm(Math.atan2(-dx, -dz) - headYaw)) > 1.15 || Math.hypot(dx, dz) > 3 ? fueraT + dt : 0;
    if (fueraT > 0.9) { fueraT = 0; menuAbierto ? colocarMenu() : colocarPanel(); }
  }
  function gestionarArcoStick(c, sx, sy, modal) {
    if (!c.arco && sy < -0.65 && Math.abs(sx) < 0.6 && !modal && !c.agarre && !parado()) { c.arco = true; pulso(c, 0.1, 8); }
    else if (c.arco && sy > -0.3) terminarArco(c);
  }
  const _mi = new THREE.Matrix4(), _vs = new V3(), _hp = new V3(), _hq = new THREE.Quaternion(), _hz = new V3(0, 0, 1), _hd = new V3();
  const radioJunta = j => Math.max(0.0055, (j.jointRadius || 0.008) * 0.92);
  function actualizarMano(c) {
    let n = 0; const js = c.hand.joints || {};
    for (const nombre of JUNTAS) {
      const j = js[nombre]; if (!j || !j.visible) continue;
      _mi.compose(j.position, j.quaternion, _vs.setScalar(radioJunta(j)));
      c.manoMesh.setMatrixAt(n++, _mi);
    }
    c.manoMesh.count = n; c.manoMesh.instanceMatrix.needsUpdate = true;
    n = 0;
    for (const [a, b] of HUESOS) {
      const ja = js[a], jb = js[b]; if (!ja?.visible || !jb?.visible) continue;
      _hd.copy(jb.position).sub(ja.position); const largo = _hd.length(); if (largo < 1e-4) continue;
      _hq.setFromUnitVectors(_hz, _hd.divideScalar(largo));
      const r = Math.min(radioJunta(ja), radioJunta(jb)) * 0.98;
      _mi.compose(_hp.copy(ja.position).add(jb.position).multiplyScalar(0.5), _hq, _vs.set(r, r, largo));
      c.huesos.setMatrixAt(n++, _mi);
    }
    c.huesos.count = n; c.huesos.instanceMatrix.needsUpdate = true;
  }
  // botonera en la muñeca izquierda cuando miras el dorso (como un reloj)
  const _a = new V3(), _b = new V3(), _n = new V3(), _w = new V3(), _f = new V3();
  function actualizarMuneca() {
    const c = ctls.find(k => k.src && k.esMano && k.mano === 'left');
    const j = c?.hand.joints;
    if (!c || !j?.wrist?.visible || !j['index-finger-metacarpal'] || !j['pinky-finger-metacarpal']) { muneca.mesh.visible = false; return; }
    j.wrist.getWorldPosition(_w); j['index-finger-metacarpal'].getWorldPosition(_a); j['pinky-finger-metacarpal'].getWorldPosition(_b);
    _a.sub(_w); _b.sub(_w);
    _n.crossVectors(_a, _b).normalize();               // mano izquierda: dorso
    _f.copy(_a).add(_b).normalize();                   // hacia los dedos
    // sale con el gesto de mirar la hora: dorso hacia la cara, brazo cruzado y la vista puesta en la muñeca
    const haciaCara = _v.copy(head).sub(_w).normalize(), mirada = _v2.set(0, 0, -1).applyQuaternion(headQ);
    const antes = muneca.mesh.visible, holgura = antes ? 0.12 : 0;
    const mira = _n.dot(haciaCara) > 0.72 - holgura && -mirada.dot(haciaCara) > 0.84 - holgura && Math.abs(_f.dot(mirada)) < 0.72 + holgura;
    muneca.mesh.visible = mira;
    if (!mira) return;
    // con el brazo cruzado los dedos quedan a tu derecha: la botonera se lee a lo largo del antebrazo
    _b.crossVectors(_n, _f).normalize(); _a.crossVectors(_b, _n).normalize();
    muneca.mesh.quaternion.setFromRotationMatrix(_m.makeBasis(_a, _b, _n));
    muneca.mesh.position.copy(_w).addScaledVector(_n, 0.05).addScaledVector(_a, -0.045);
  }
  // Con manos, los botones también se tocan con la punta del índice
  const _tp = new V3(), _tl = new V3();
  function tocarConDedo(c, dt) {
    const punta = c.hand.joints?.['index-finger-tip'];
    c.toqueT = Math.max(0, (c.toqueT || 0) - dt);
    if (!punta?.visible) return null;
    punta.getWorldPosition(_tp);
    for (const l of [muneca, menu, panel, lector]) {
      if (!l.mesh.visible || (l === muneca && c.mano === 'left')) continue;
      l.mesh.updateMatrixWorld(true);
      const q = l.mesh.worldToLocal(_tl.copy(_tp)), { width: w, height: h } = l.mesh.geometry.parameters, z = q.z * l.mesh.scale.z;
      if (Math.abs(q.x) > w / 2 || Math.abs(q.y) > h / 2 || z > 0.07 || z < -0.05) continue;
      const b = l.botonEn({ x: q.x / w + 0.5, y: q.y / h + 0.5 });
      const hit = { tipo: 'ui', lienzo: l, boton: b, dedo: true, dist: Math.max(0.01, z), punto: l.mesh.localToWorld(new V3(q.x, q.y, 0)), normal: new V3(0, 0, 1).applyQuaternion(l.mesh.quaternion) };
      if (z > 0.022) c.tocando = false;
      else if (z < 0.01 && !c.tocando && c.toqueT <= 0) { c.tocando = true; c.toqueT = 0.3; if (b) clickUI(hit); }
      return hit;
    }
    c.tocando = false; return null;
  }
  /** Distancia a lo que hay en el centro de la vista (la usa el emulador para hacer converger los mandos). */
  function distanciaVista() {
    const d = new V3(0, 0, -1).applyQuaternion(headQ), h = objetivoRayo(head, d) || golpeExterno(head, d);
    if (h) return Math.max(0.3, h.dist);
    for (let q = 0.2; q < 14; q += 0.08) { const y = head.y + d.y * q; if (y <= FLOOR_Y || y >= WALL_H || wallAt(head.x + d.x * q, head.z + d.z * q)) return Math.max(0.4, q); }
    return 14;
  }

  function mostrarToast(texto, sub = '', ms = 2600) {
    if (!modo) return;
    toastDatos = { texto, sub, ms }; toastT = ms / 1000; toast.redibujar(); toast.mat.opacity = 0;
  }

  /* =================== API pública =================== */
  function set(cambios = {}) {
    let hay = false;
    for (const [k, v] of Object.entries(cambios)) {
      const val = typeof v === 'boolean' ? (v ? 'si' : 'no') : String(v);
      if (!OPCIONES[k]?.some(([x]) => x === val) || ajustes[k] === val) continue;
      ajustes[k] = val; hay = true; if (k === 'postura') cambiarPostura();
    }
    if (!hay) return;
    guardarAjustes(ajustes);
    if (menuAbierto) menu.redibujar();
    if (avisoItem) aviso.redibujar();
    emit('change', { ...ajustes });
  }
  function cambiarPostura() {   // la altura la aplica actualizarAltura() con un parpadeo
    if (modo !== 'xr') return;
    if (menuAbierto) montarMenu();
    mostrarToast(ajustes.postura === 'sentado' ? 'Modo sentado' : 'Modo de pie', refTipo === 'local' ? 'Este casco no da la altura del suelo' : 'Postura');
  }
  const render = (s = scene, c = camera) => renderer.render(s, c);
  function teleport(x, z, yaw) {
    if (modo && headOk) { parpadeo(() => moverCabezaA(x, z, yaw)); return; }
    const p = o.player; if (p) { p.x = x; p.z = z; if (yaw !== undefined) p.yaw = yaw; }
  }
  function onSelect(fn) { oyentes.select.add(fn); return () => oyentes.select.delete(fn); }
  function on(ev, fn) { oyentes[ev]?.add(fn); return () => oyentes[ev]?.delete(fn); }
  function dispose() {
    salir();
    if (modo) finComun();
    renderer.xr.removeEventListener('sessionstart', onSesionInicio);
    renderer.xr.removeEventListener('sessionend', onSesionFin);
    for (const c of ctls) { rig.remove(c.ray, c.grip, c.hand); c.ray.remove(c.varita, c.laser); }
    scene.remove(rig); scene.remove(raiz);
    for (const l of LIENZOS) l.dispose();
    raiz.traverse(n => { n.geometry?.dispose?.(); n.material?.dispose?.(); });
    carton.rt?.dispose();
    for (const k in oyentes) oyentes[k].clear();
  }

  return {
    update, onSelect, on, dispose, render, teleport, set, enter: entrar, exit: salir,
    showPanel: abrirPanel, updatePanel: actualizarPanel, hidePanel: () => cerrarPanel(false), toast: mostrarToast,
    openMenu: abrirMenu, closeMenu: () => cerrarMenu(), recenter: recentrar, blink: parpadeo,
    /** Cede sticks y botones a fn({ left, right }, dt) mientras dure un juego; capture(null) los devuelve. */
    capture(fn) { captura = modo && typeof fn === 'function' ? fn : null; }, gazeDistance: distanciaVista,
    get active() { return modo; },
    get presenting() { return modo !== null; },
    get settings() { return { ...ajustes }; },
    get panelOpen() { return !!panelAbierto; },
    get moving() { return movimiento > 0.15; },
    get head() { return { x: head.x, y: head.y, z: head.z, yaw: headYaw, pitch: headPitch }; },
    /** Hacia dónde se apunta ahora: { origin, direction, mano } del mando en uso, o de la cabeza si no hay. */
    get pointer() {
      const c = manoPuntero();
      return c ? { origin: c.origen.clone(), direction: c.dir.clone(), mano: c.mano } : { origin: head.clone(), direction: new V3(0, 0, -1).applyQuaternion(headQ), mano: null };
    },
    get dynamicResolution() { return resol.activa; }, set dynamicResolution(v) { resol.activa = !!v; if (!v) resol.escala = 1; },
    /** ¿Hay sticks y botones? Mandos del casco o, en el visor de cartón, un mando Bluetooth. */
    get gamepad() { return modo === 'carton' ? !!leerPad() : ctls.some(c => c.src?.gamepad && !c.esMano); },
    get inputs() { return ctls.filter(c => c.src).map(c => ({ mano: c.mano, esMano: c.esMano, apunta: c.hover?.item?.label ?? (c.hover?.boton?.label || null), agarra: c.agarre?.item?.label ?? null, arco: c.arco })); },
    rig, world: raiz, controllers: ctls, soporte,
    get _interno() { return { panel, lector, menu, aviso, toast, etiqueta, muneca, pies, muro, marcador, arco, vineta, ctls, carton, balizas, mirada, miradaRetic, resol, get panelAbierto() { return panelAbierto; }, get soloMirada() { return soloMirada; }, get altura() { return { alturaRig, ojosMeta, calibrar, refTipo }; } }; },
  };
}
