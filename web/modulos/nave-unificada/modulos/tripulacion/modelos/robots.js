//# allFunctionsCalledOnLoad
// ═════════════════════════════════════════════════════════════════════════════
//  La Malkevnia · tripulación · robots de servicio
//  · Pulcro  — robot de limpieza (~0,45 m), pantalla redonda con cara de píxeles.
//  · Tuerca  — robot de mantenimiento (~1,2 m) sobre una bola, visor cian y dos brazos.
//  Low-poly procedural: solo importa three. Contrato en ../CONTRATO.md
//  `root` tiene el origen en el suelo y mira a +Z; el motor lo mueve, aquí solo se animan sus hijos.
// ═════════════════════════════════════════════════════════════════════════════
import * as THREE from 'three';

// Paleta de la nave
const C = { lavanda: 0xb9a6ff, violeta: 0x8f7bff, purpura: 0x4b2d7a, oscuro: 0x18122b, metal: 0x3b3260, crema: 0xf4f0ea, cian: 0x7fd6ff, rosa: 0xff6ad5, ambar: 0xffc27a, menta: 0x6affc8 };
const TAU = Math.PI * 2;
const ESTADOS = ['reposo', 'andar', 'actividad', 'descanso'];
const GESTOS = ['saludo', 'susto', 'alegria', 'duda'];

// ───────────── utilidades numéricas (ninguna asigna memoria) ─────────────
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const suave = (x) => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));            // smoothstep 0..1
const amort = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));       // acercamiento exponencial
const env = (t, dur, a = 0.15, b = 0.3) => suave(t / a) * (1 - suave((t - dur + b) / b)); // envolvente de gesto
const fr = (x) => x - Math.floor(x);
const css = (c) => '#' + new THREE.Color(c).getHexString();
// pseudoaleatorio con semilla (cada instancia distinta, capturas reproducibles)
function azar(s) {
  return () => { s = (s + 0x6d2b79f5) >>> 0; let r = Math.imul(s ^ (s >>> 15), 1 | s); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
let instancias = 0;

// ───────────── recursos: geometrías compartidas (con recuento), materiales y texturas propios ─────────────
const cacheGeo = new Map();
function crearKit(calidad) {
  if (!['alta', 'media', 'baja'].includes(calidad)) calidad = 'alta';
  const f = { alta: 1, media: 0.75, baja: 0.5 }[calidad], claves = [], propios = [];
  const kit = {
    calidad, baja: calidad === 'baja',
    seg: (n) => Math.max(3, Math.round(n * f)),
    geo(clave, crear) { // compartida entre instancias de la misma calidad
      const k = calidad + ':' + clave; let e = cacheGeo.get(k);
      if (!e) cacheGeo.set(k, (e = { geo: crear(), usos: 0 }));
      e.usos++; claves.push(k); return e.geo;
    },
    propio: (r) => (propios.push(r), r),
    mat: (color, o = {}) => kit.propio(new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.55, metalness: 0.2, emissive: color, emissiveIntensity: 0.1, ...o })),
    luz(color, k = 1.4, o = {}) { // lucecita que alcanza el bloom de la nave
      const m = kit.propio(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false, ...o }));
      m.userData.base = m.color.clone(); return m;
    },
    dispose() {
      for (const k of claves) { const e = cacheGeo.get(k); if (e && --e.usos <= 0) { e.geo.dispose(); cacheGeo.delete(k); } }
      for (const r of propios) r.dispose();
      claves.length = propios.length = 0;
    },
  };
  return kit;
}

// ───────────── construcción ─────────────
function malla(geo, mat, padre, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); padre.add(m); return m;
}
function grupo(padre, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); padre.add(g); return g; }
// sólido de revolución a partir de un perfil [[radio, altura], ...]; phi0 = π/seg deja una cara plana mirando a +Z
const torno = (perfil, seg, phi0 = 0) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg, phi0);
// une geometrías ya colocadas en una sola (menos mallas)
function fusionar(geos) {
  const partes = geos.map((g) => (g.index ? g.toNonIndexed() : g)), out = new THREE.BufferGeometry();
  for (const [nom, tam] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    if (!partes.every((p) => p.attributes[nom])) continue;
    const arr = new Float32Array(partes.reduce((s, p) => s + p.attributes[nom].array.length, 0)); let o = 0;
    for (const p of partes) { arr.set(p.attributes[nom].array, o); o += p.attributes[nom].array.length; }
    out.setAttribute(nom, new THREE.BufferAttribute(arr, tam));
  }
  for (const g of new Set([...geos, ...partes])) g.dispose();
  return out;
}
function lienzo(kit, w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tex = kit.propio(new THREE.CanvasTexture(cv)); tex.colorSpace = THREE.SRGBColorSpace;
  return { cv, ctx: cv.getContext('2d'), tex, clave: -1 };
}
// sprite de píxeles: '#' = encendido
function sprite(g, filas, x, y, color) {
  g.fillStyle = color;
  for (let j = 0; j < filas.length; j++) for (let i = 0; i < filas[j].length; i++) if (filas[j][i] === '#') g.fillRect(x + i, y + j, 1, 1);
}
// rectángulo de puntas redondas centrado en (cx, cy)
function capsula(g, cx, cy, w, h) {
  const r = Math.min(w, h) / 2, x0 = cx - w / 2 + r, x1 = cx + w / 2 - r, y0 = cy - h / 2 + r, y1 = cy + h / 2 - r;
  g.beginPath(); g.arc(x1, y0, r, -Math.PI / 2, 0); g.arc(x1, y1, r, 0, Math.PI / 2); g.arc(x0, y1, r, Math.PI / 2, Math.PI); g.arc(x0, y0, r, Math.PI, Math.PI * 1.5); g.closePath(); g.fill();
}

// muelle amortiguado (antenas que hacen «boing»)
function muelle(k = 160, c = 7) {
  return { x: 0, v: 0, paso(dt, f = 0) { this.v += (f - k * this.x - c * this.v) * dt; this.x += this.v * dt; return this.x; } };
}

// partículas (chispas, polvo) con búfer fijo: sin memoria nueva por frame
function crearParticulas(kit, n, color, tam, gravedad, campana = false) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = new Float32Array(n * 3), vida = new Float32Array(n), dur = new Float32Array(n);
  const geo = kit.propio(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const punto = lienzo(kit, 32, 32), g = punto.ctx, gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const mat = kit.propio(new THREE.PointsMaterial({ size: tam, map: punto.tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const puntos = new THREE.Points(geo, mat); puntos.frustumCulled = false;
  const base = new THREE.Color(color).multiplyScalar(1.6); let cursor = 0;
  return {
    puntos,
    emitir(x, y, z, vx, vy, vz, d) {
      const i = cursor, k = i * 3; cursor = (cursor + 1) % n;
      pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; vel[k] = vx; vel[k + 1] = vy; vel[k + 2] = vz; vida[i] = dur[i] = d;
    },
    update(dt) {
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        if (vida[i] <= 0) { col[k] = col[k + 1] = col[k + 2] = 0; continue; }
        vida[i] -= dt; vel[k + 1] -= gravedad * dt;
        pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
        if (pos[k + 1] < 0.006 && vel[k + 1] < 0) { pos[k + 1] = 0.006; vel[k + 1] *= -0.35; vel[k] *= 0.6; vel[k + 2] *= 0.6; } // rebote en el suelo
        const x = Math.max(0, vida[i] / dur[i]), f = campana ? Math.sin(Math.PI * x) : x;
        col[k] = base.r * f; col[k + 1] = base.g * f; col[k + 2] = base.b * f;
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    },
  };
}

// mezcla de poses por estado: out[j] = Σ peso(estado) · tabla[estado][j]
function mezclar(out, tabla, b) {
  out.fill(0);
  for (let i = 0; i < b.claves.length; i++) { const k = b.claves[i], fila = tabla[k], wk = b.w[k]; for (let j = 0; j < out.length; j++) out[j] += wk * fila[j]; }
  return out;
}
// lleva una pose hacia otra con peso e (gestos que mandan sobre el estado)
function hacia(out, pose, e) { for (let j = 0; j < out.length; j++) out[j] += (pose[j] - out[j]) * e; }

// ───────────── base común: estados con mezcla suave, gestos, mirada, habla y parpadeo ─────────────
function crearBase(tipo, opciones, actividades, gestos) {
  const kit = crearKit(opciones.calidad);
  const root = new THREE.Group(); root.name = tipo;
  const claves = ['reposo', 'andar', ...actividades, 'descanso'], lin = {}, w = {};
  for (const k of claves) lin[k] = w[k] = +(k === 'reposo');
  const rnd = azar(++instancias * 7919 + tipo.length);
  const b = {
    kit, root, w, claves, rnd, estado: 'reposo', clave: 'reposo', nuevo: true,
    gesto: { nombre: null, t: 0, dur: 0 }, previo: { nombre: null, t: 0, dur: 0, peso: 0 },
    mira: { activa: false, punto: new THREE.Vector3(), v: new THREE.Vector3(), yaw: 0, pitch: 0 },
    ojeo: { yaw: 0, pitch: 0, prox: 1.5 }, habla: 0, silaba: 0, parpadeo: false,
  };
  let proxSilaba = 0, proxParp = 1.2 + 2 * rnd(), parp = 0;
  b.setEstado = (nombre, { variante } = {}) => {
    if (!ESTADOS.includes(nombre)) nombre = 'reposo';
    const k = nombre !== 'actividad' ? nombre : actividades.includes(variante) ? variante : b.estado === 'actividad' ? b.clave : actividades[0];
    if (k === b.clave) return;
    b.estado = nombre; b.clave = k;
    if (b.nuevo) for (const c of claves) lin[c] = w[c] = +(c === k); // antes del primer frame: sin transición
  };
  b.lanzar = (nombre) => {
    const dur = gestos[nombre] || 0;
    if (!dur) return 0;
    if (b.gesto.nombre) { Object.assign(b.previo, b.gesto); b.previo.peso = 1; } // el anterior se desvanece
    b.gesto.nombre = nombre; b.gesto.t = 0; b.gesto.dur = dur;
    return dur;
  };
  b.mirar = (p) => { b.mira.activa = !!p; if (p) b.mira.punto.copy(p); };
  // ángulos (en el espacio del root) hacia el punto mirado desde un pivote a altura h
  b.apuntar = (h) => {
    const v = b.mira.v.copy(b.mira.punto); root.updateWorldMatrix(true, false); root.worldToLocal(v);
    b.mira.yaw = Math.atan2(v.x, v.z); b.mira.pitch = Math.atan2(v.y - h, Math.hypot(v.x, v.z));
  };
  b.avanzar = (dt, hablando) => {
    // pesos: rampa de 0,3 s, suavizada y normalizada
    let s = 0;
    for (let i = 0; i < claves.length; i++) { const k = claves[i]; lin[k] = clamp(lin[k] + (k === b.clave ? dt : -dt) / 0.3, 0, 1); s += w[k] = suave(lin[k]); }
    for (let i = 0; i < claves.length; i++) w[claves[i]] /= s || 1;
    const g = b.gesto, p = b.previo;
    if (g.nombre && (g.t += dt) >= g.dur) g.nombre = null;
    if (p.nombre && ((p.t += dt) >= p.dur || (p.peso -= dt / 0.25) <= 0)) p.nombre = null;
    // habla: sílabas al azar mientras se escribe el bocadillo
    b.habla = amort(b.habla, hablando ? 1 : 0, 10, dt);
    if ((proxSilaba -= dt) <= 0) { proxSilaba = 0.07 + 0.09 * rnd(); b.silaba = hablando && rnd() > 0.2 ? 0.3 + 0.7 * rnd() : 0; }
    // parpadeo (a veces doble) y vistazos alrededor
    if ((proxParp -= dt) <= 0) { parp = 0.13; proxParp = rnd() < 0.2 ? 0.3 : 2.2 + 3 * rnd(); }
    b.parpadeo = (parp -= dt) > 0;
    const o = b.ojeo;
    if ((o.prox -= dt) <= 0) { o.prox = 1.4 + 2.8 * rnd(); o.yaw = rnd() < 0.3 ? 0 : (rnd() * 2 - 1); o.pitch = (rnd() - 0.4) * 0.5; }
    b.nuevo = false;
  };
  return b;
}

// ═════════════════════════════════════════════════════════════════════════════
//  PULCRO · robot de limpieza
// ═════════════════════════════════════════════════════════════════════════════
const CARA = { normal: 0, parpadeo: 1, feliz: 2, corazones: 3, susto: 4, duda: 5, dormido: 6, habla: 7 };
const SPR = {
  ojo: ['.##.', '####', '####', '####', '####', '.##.'],
  feliz: ['..##..', '.####.', '##..##', '#....#'],
  corazon: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  dormido: ['#....#', '.####.'],
  excl: ['.##.', '####', '####', '####', '####', '.##.', '.##.', '.##.', '....', '.##.', '####', '.##.'],
  preg: ['.####.', '##..##', '##..##', '....##', '...##.', '..##..', '..##..', '......', '..##..', '..##..'],
  z: ['#####', '...#.', '..#..', '.#...', '#####'],
  pila: ['##########.', '#........#.', '#........##', '#........##', '#........#.', '##########.'],
  bocas: [['.##.'], ['.##.', '#..#', '.##.'], ['.####.', '#....#', '#....#', '.####.']],
};
// [altura, inclinación, cabeza abajo, luz]
const P_CUERPO = { reposo: [0, 0, 0, 0.55], andar: [0, 0.03, -0.03, 0.8], barrer: [0, 0.03, 0.2, 1], descanso: [-0.01, 0, 0.16, 0.18] };

export function crearPulcro(opciones = {}) {
  const acento = opciones.color ?? C.menta;
  const b = crearBase('pulcro', opciones, ['barrer'], { saludo: 1.3, susto: 1.1, alegria: 1.7, duda: 1.8 });
  const { kit, root, w } = b, S = kit.seg;

  // materiales
  const mMetal = kit.mat(C.metal, { metalness: 0.35, roughness: 0.42, emissiveIntensity: 0.15 });
  const mBanda = kit.mat(C.lavanda);
  const mCasco = kit.mat(C.crema, { emissiveIntensity: 0.06 });
  const mCupula = kit.mat(0xcfc2ff, { emissiveIntensity: 0.1 });
  const mCerda = kit.mat(0xc9b4ff, { emissiveIntensity: 0.14 });
  const mAnillo = kit.luz(acento, 1.3), mLed = kit.luz(acento, 1.5);
  const ambarLed = new THREE.Color(C.ambar).multiplyScalar(1.5);

  // halo suave de luz en el suelo (no se inclina con el cuerpo)
  const halo = lienzo(kit, 64, 64);
  { const g = halo.ctx, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const mHalo = kit.luz(acento, 1, { map: halo.tex, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending });
  malla(kit.geo('p-halo', () => new THREE.PlaneGeometry(0.66, 0.66).rotateX(-Math.PI / 2)), mHalo, root, 0, 0.004, 0).renderOrder = 1;

  // cuerpo: parachoques oscuro, banda lavanda, casco crema y anillo de luz debajo
  const cuerpo = grupo(root);
  malla(kit.geo('p-parachoques', () => torno([[0, 0.016], [0.178, 0.016], [0.2, 0.024], [0.211, 0.045], [0.206, 0.066], [0.19, 0.079], [0.17, 0.083]], S(20))), mMetal, cuerpo);
  malla(kit.geo('p-banda', () => torno([[0.18, 0.077], [0.193, 0.088], [0.195, 0.104], [0.189, 0.118]], S(20))), mBanda, cuerpo);
  malla(kit.geo('p-casco', () => torno([[0.189, 0.117], [0.175, 0.148], [0.15, 0.171], [0.112, 0.187], [0.06, 0.196], [0, 0.198]], S(20))), mCasco, cuerpo);
  malla(kit.geo('p-anillo', () => new THREE.TorusGeometry(0.186, 0.006, 4, S(28)).rotateX(Math.PI / 2)), mAnillo, cuerpo, 0, 0.014, 0);

  // cepillos laterales (giran al moverse o barrer)
  const geoCerdas = kit.geo('p-cerdas', () => fusionar([0, 1, 2, 3, 4].map((i) => new THREE.BoxGeometry(0.013, 0.004, 0.04).translate(0, 0, 0.026).rotateX(0.14).rotateY((i * TAU) / 5))));
  const geoBuje = kit.geo('p-buje', () => new THREE.CylinderGeometry(0.016, 0.019, 0.01, S(8)));
  const cepillos = [1, -1].map((l) => { const g = grupo(cuerpo, l * 0.12, 0.012, 0.136); malla(geoCerdas, mCerda, g); malla(geoBuje, mMetal, g); return g; });

  // cabeza: cúpula con pantalla redonda (inclinada hacia arriba para leerse desde la altura de los ojos)
  const cabeza = grupo(cuerpo, 0, 0.19, 0); cabeza.rotation.order = 'YXZ';
  malla(kit.geo('p-cupula', () => torno([[0.104, -0.012], [0.111, 0.018], [0.104, 0.056], [0.082, 0.088], [0.046, 0.106], [0, 0.111]], S(16))), mCupula, cabeza);
  const marco = grupo(cabeza, 0, 0.04, 0.1); marco.rotation.x = -0.45;
  malla(kit.geo('p-marco', () => new THREE.CylinderGeometry(0.066, 0.07, 0.04, S(20)).rotateX(Math.PI / 2)), mCupula, marco);
  const cara = lienzo(kit, 24, 24); cara.tex.magFilter = THREE.NearestFilter;
  const mPantalla = kit.propio(new THREE.MeshBasicMaterial({ map: cara.tex, toneMapped: false }));
  malla(kit.geo('p-pantalla', () => new THREE.CircleGeometry(0.057, S(24))), mPantalla, marco, 0, 0, 0.0205);
  // antena con LED
  const antena = grupo(cabeza, 0, 0.1, -0.035);
  malla(kit.geo('p-varilla', () => new THREE.CylinderGeometry(0.0035, 0.005, 0.14, 5).translate(0, 0.07, 0)), mMetal, antena);
  malla(kit.geo('p-led', () => new THREE.IcosahedronGeometry(0.014, 1)), mLed, antena, 0, 0.145, 0);

  const polvo = kit.baja ? null : crearParticulas(kit, 20, 0xe8fff6, 0.016, -0.12, true);
  if (polvo) root.add(polvo.puntos);

  // ── pantalla: solo se redibuja cuando cambia la expresión ──
  const hexA = css(acento);
  function pintarCara(ex, f, ox, oy) {
    const g = cara.ctx, xi = 6 + ox, xd = 14 + ox, y = 7 + oy;
    g.fillStyle = '#07111a'; g.fillRect(0, 0, 24, 24);
    g.fillStyle = '#0c1a25'; for (let j = 0; j < 24; j += 2) g.fillRect(0, j, 24, 1); // líneas de barrido
    if (ex === CARA.normal || ex === CARA.habla) { sprite(g, SPR.ojo, xi, y, hexA); sprite(g, SPR.ojo, xd, y, hexA); }
    if (ex === CARA.habla) { const s = SPR.bocas[f]; sprite(g, s, 12 - s[0].length / 2, 17 - (s.length >> 1), hexA); }
    if (ex === CARA.parpadeo) { g.fillStyle = hexA; g.fillRect(xi, y + 3, 4, 1); g.fillRect(xd, y + 3, 4, 1); }
    if (ex === CARA.feliz) { sprite(g, SPR.feliz, xi - 1, y + 1, hexA); sprite(g, SPR.feliz, xd - 1, y + 1, hexA); }
    if (ex === CARA.corazones) { sprite(g, SPR.corazon, xi - 2, y, '#ff6ad5'); sprite(g, SPR.corazon, xd - 1, y, '#ff6ad5'); }
    if (ex === CARA.susto) sprite(g, SPR.excl, 10, 5, '#ffc27a');
    if (ex === CARA.duda) sprite(g, SPR.preg, 9, 6, hexA);
    if (ex === CARA.dormido) {
      sprite(g, SPR.dormido, 5, 9, hexA); sprite(g, SPR.dormido, 13, 9, hexA);
      sprite(g, SPR.z, 16, 2 + (f & 1), '#b9a6ff');
      sprite(g, SPR.pila, 7, 14, '#ffc27a'); g.fillStyle = hexA; g.fillRect(9, 16, 2 * (1 + (f % 3)), 2);
    }
    cara.tex.needsUpdate = true;
  }
  pintarCara(CARA.normal, 0, 0, 0); // cara lista antes del primer update

  // ── animación ──
  const P = { y: 0, rx: 0, rz: 0, ry: 0, x: 0, z: 0, cp: 0, cr: 0, cy: 0 }, pc = new Float32Array(4);
  const mX = muelle(), mZ = muelle(), cab = { yaw: 0, pitch: 0 }, tmp = new THREE.Vector3();
  let reloj = 0, vS = 0, aS = 0, giro = 0, velGiro = 0, polvoAcum = 0, ojoX = 0, ojoY = 0;

  function aplicarGesto(g, peso) {
    if (!g.nombre || peso <= 0) return;
    const t = g.t, e = env(t, g.dur) * peso;
    if (g.nombre === 'saludo') { // vuelta completa sobre sí mismo
      P.ry += TAU * suave((t - 0.05) / 0.75) * peso; P.y += 0.014 * Math.sin(Math.PI * clamp(t / 0.8, 0, 1)) * peso;
    } else if (g.nombre === 'susto') { // respingo hacia atrás
      const s = t < 0.1 ? suave(t / 0.1) : 1 - suave((t - 0.25) / 0.75);
      P.z -= 0.07 * s * peso; P.rx -= 0.2 * s * peso; P.y += 0.012 * Math.sin(Math.PI * clamp(t / 0.22, 0, 1)) * peso;
    } else if (g.nombre === 'alegria') { // meneo y saltitos
      P.ry += 0.32 * Math.sin(t * 17) * e; P.y += 0.012 * Math.abs(Math.sin(t * 8.5)) * e; P.rz += 0.05 * Math.sin(t * 8.5) * e;
    } else if (g.nombre === 'duda') { // ladea el cuerpo y la cúpula
      P.rz += 0.12 * e; P.cr += 0.2 * e; P.cp -= 0.15 * e; P.cy -= 0.25 * e;
    }
  }

  function update(dt, { velocidad = 0, hablando = false } = {}) {
    dt = clamp(dt || 0, 0, 0.1); b.avanzar(dt, hablando); const t = (reloj += dt);
    const v0 = vS; vS = amort(vS, velocidad, 6, dt); aS = amort(aS, dt > 0 ? (vS - v0) / dt : 0, 8, dt);
    const mov = clamp(vS / 0.8, 0, 1.4), wr = w.reposo, wa = w.andar, wb = w.barrer, wd = w.descanso;
    mezclar(pc, P_CUERPO, b);
    // pose base y oscilaciones de cada estado
    P.y = pc[0] + wr * 0.0015 * Math.sin(t * 1.8) + 0.0025 * mov * Math.abs(Math.sin(t * 10.5)) + wb * 0.0012 * Math.sin(t * 23);
    P.rx = pc[1] + 0.03 * mov - 0.03 * clamp(aS, -2, 2);
    P.rz = wa * 0.015 * Math.sin(t * 3.1) * mov;
    P.ry = wb * 0.17 * Math.sin(t * 8.2);
    P.x = wb * 0.01 * Math.sin(t * 8.2 + 0.8); P.z = wb * 0.005 * Math.sin(t * 16.4);
    P.cp = pc[2]; P.cr = 0; P.cy = 0;
    aplicarGesto(b.previo, b.previo.peso); aplicarGesto(b.gesto, 1);

    // mirada: cúpula hacia el punto (con límites) o vistazos al azar en reposo
    let yaw = b.ojeo.yaw * 0.7 * wr, pitch = b.ojeo.pitch * wr;
    if (b.mira.activa) { b.apuntar(0.24); yaw = b.mira.yaw; pitch = b.mira.pitch; }
    yaw = clamp(yaw, -1.3, 1.3); pitch = clamp(pitch, -0.3, 0.4);
    cab.yaw = amort(cab.yaw, yaw, 6, dt); cab.pitch = amort(cab.pitch, pitch, 6, dt);

    cuerpo.position.set(P.x, P.y, P.z); cuerpo.rotation.set(P.rx, P.ry, P.rz);
    cabeza.rotation.set(P.cp - cab.pitch * 0.6, cab.yaw + P.cy, P.cr);

    // cepillos: giran con la marcha y deprisa al barrer (con inercia)
    velGiro = amort(velGiro, 14 * mov + 26 * wb, 3, dt); giro += velGiro * dt;
    cepillos[0].rotation.y = giro; cepillos[1].rotation.y = -giro;

    // antena: muelle que reacciona a la aceleración y a los gestos
    mX.paso(dt, -aS * 3 - 40 * (P.y - pc[0])); mZ.paso(dt, wb * 2 * Math.sin(t * 8.2));
    antena.rotation.set(-0.2 + mX.x + 0.6 * wd, 0, mZ.x);

    // luces: anillo y halo (latido lento al cargar), LED que parpadea (ámbar al cargar)
    const pulso = 1 - wd + wd * (0.55 + 0.45 * Math.sin(t * 1.6)), luz = pc[3] * pulso;
    mAnillo.color.copy(mAnillo.userData.base).multiplyScalar(0.35 + 0.65 * luz);
    mHalo.opacity = 0.45 * luz;
    const led = fr(t * 0.7) < 0.12 ? 1 : 0.45;
    mLed.color.copy(mLed.userData.base).lerp(ambarLed, wd).multiplyScalar(led * (1 - wd) + wd * (0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.6))));
    mPantalla.color.setScalar(1.25 * (1 - 0.4 * wd));

    // polvo brillante al barrer
    if (polvo) {
      polvoAcum += dt * 16 * wb;
      while (polvoAcum >= 1) {
        polvoAcum--;
        const c = cepillos[b.rnd() < 0.5 ? 0 : 1]; c.getWorldPosition(tmp); root.worldToLocal(tmp);
        polvo.emitir(tmp.x + (b.rnd() - 0.5) * 0.12, 0.012, tmp.z + (b.rnd() - 0.3) * 0.08, (b.rnd() - 0.5) * 0.12, 0.08 + 0.12 * b.rnd(), (b.rnd() - 0.2) * 0.1, 0.7 + 0.5 * b.rnd());
      }
      polvo.update(dt);
    }

    // expresión: gesto > descanso > parpadeo > habla > normal
    let ex = CARA.normal, f = 0;
    const gn = b.gesto.nombre;
    if (gn === 'saludo') ex = CARA.feliz; else if (gn === 'alegria') ex = CARA.corazones;
    else if (gn === 'susto') ex = CARA.susto; else if (gn === 'duda') ex = CARA.duda;
    else if (wd > 0.5) { ex = CARA.dormido; f = Math.floor(t * 1.5) % 6; }
    else if (b.parpadeo) ex = CARA.parpadeo;
    else if (b.habla > 0.5) { ex = CARA.habla; f = b.silaba < 0.15 ? 0 : b.silaba < 0.65 ? 1 : 2; }
    // los ojos se adelantan a la cúpula y miran al suelo al barrer
    ojoX = amort(ojoX, clamp((yaw - cab.yaw) * 4 + yaw * 1.2, -2, 2), 10, dt);
    ojoY = amort(ojoY, clamp(-pitch * 4 + wb * 2, -2, 2), 10, dt);
    const ox = Math.round(ojoX), oy = Math.round(ojoY);
    const clave = ((ex * 8 + f) * 8 + ox + 3) * 8 + oy + 3;
    if (clave !== cara.clave) { cara.clave = clave; pintarCara(ex, f, ox, oy); }
  }

  return {
    tipo: 'pulcro', root, altura: 0.45, radio: 0.24, velocidades: { andar: 0.8 }, sombra: true,
    estados: [...ESTADOS], actividades: ['barrer'], gestos: [...GESTOS], colorAcento: acento,
    setEstado: b.setEstado, mirar: b.mirar, update,
    gesto(nombre) {
      const d = b.lanzar(nombre);
      if (d) { mX.v += nombre === 'susto' ? -9 : 7; mZ.v += nombre === 'duda' ? 3 : 6; } // boing de antena
      return d;
    },
    dispose: () => kit.dispose(),
  };
}

// ═════════════════════════════════════════════════════════════════════════════
//  TUERCA · robot de mantenimiento sobre una bola
// ═════════════════════════════════════════════════════════════════════════════
const VISOR = { normal: 0, parpadeo: 1, feliz: 2, susto: 3, duda: 4, dormido: 5 };
// [inclinación, hundirse, cabeza abajo, brillo del visor]
const T_CUERPO = { reposo: [0, 0, 0, 1], andar: [0, 0, -0.03, 1], reparar: [0.05, 0, -0.08, 1.1], escanear: [0.02, 0, 0.14, 1.15], descanso: [0.08, -0.045, 0.4, 0.3] };
// brazos: [hombro x (− adelante), hombro z (+ abre), codo x (− dobla), codo z, pinza/herramienta]
const T_BRAZO_I = { reposo: [-0.12, 0.16, -0.6, 0, 0.25], andar: [0.22, 0.12, -0.35, 0, 0.15], reparar: [-1.4, -0.15, -0.35, 0, 0.8], escanear: [-0.6, 0.1, -1.25, 0, 0.35], descanso: [0.06, 0.06, -0.12, 0, 0.05] };
const T_BRAZO_D = { reposo: [-0.12, 0.16, -0.6, 0, 0], andar: [0.22, 0.12, -0.35, 0, 0], reparar: [-2.5, -0.25, 0.4, 0, 1], escanear: [-0.12, 0.2, -0.45, 0, 0], descanso: [0.06, 0.06, -0.12, 0, 0] };
const G_SALUDO = [0.25, 2.5, -0.35, 0, 0.9], G_SUSTO = [-2.5, 0.45, -0.5, 0, 1], G_ALEGRIA = [-0.2, 1.15, -0.4, 0, 0.7], G_DUDA = [-1.0, -0.3, -1.9, 0, 0.3];

// bola con gajos alternos (polos en el eje X) para que se lea el giro al rodar
function bolaRayada(r, gajos, anillos) {
  const g = new THREE.SphereGeometry(r, gajos, anillos).rotateZ(Math.PI / 2).toNonIndexed();
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c1 = new THREE.Color(C.metal), c2 = new THREE.Color(0x6a58c8);
  for (let i = 0; i < p.count; i += 3) {
    const y = p.getY(i) + p.getY(i + 1) + p.getY(i + 2), z = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2);
    const c = Math.floor((Math.atan2(z, y) / TAU + 1) * gajos) % 2 ? c1 : c2;
    for (let j = 0; j < 3; j++) c.toArray(col, (i + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// abanico de escaneo: intensidad por vértice (se funde en aditivo), con línea de barrido al final
function abanico(seg, largo, abre) {
  const pos = [], col = [], r1 = largo * 0.93, p = (r, a) => [Math.sin(a) * r, 0, Math.cos(a) * r];
  for (let i = 0; i < seg; i++) {
    const a0 = -abre + (2 * abre * i) / seg, a1 = -abre + (2 * abre * (i + 1)) / seg;
    pos.push(0, 0, 0, ...p(r1, a0), ...p(r1, a1)); col.push(0.3, 0.3, 0.3, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03);
    pos.push(...p(r1, a0), ...p(largo, a0), ...p(largo, a1), ...p(r1, a0), ...p(largo, a1), ...p(r1, a1));
    col.push(0.03, 0.03, 0.03, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.03, 0.03, 0.03, 0.3, 0.3, 0.3, 0.03, 0.03, 0.03);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function crearTuerca(opciones = {}) {
  const acento = opciones.color ?? C.cian;
  const b = crearBase('tuerca', opciones, ['reparar', 'escanear'], { saludo: 2.1, susto: 1.2, alegria: 1.8, duda: 2.2 });
  const { kit, root, w } = b, S = kit.seg, RB = 0.13;

  // materiales
  const mVioleta = kit.mat(C.violeta, { roughness: 0.5, metalness: 0.25 });
  const mPurpura = kit.mat(C.purpura, { emissiveIntensity: 0.15 });
  const mLavanda = kit.mat(C.lavanda, { emissiveIntensity: 0.09 });
  const mMetal = kit.mat(C.metal, { metalness: 0.4, roughness: 0.4, emissiveIntensity: 0.15 });
  const mOscuro = kit.mat(C.oscuro, { metalness: 0.5, roughness: 0.35, emissiveIntensity: 0.3 });
  const mAmbar = kit.mat(C.ambar, { emissiveIntensity: 0.3 });
  const mBola = kit.mat(0xffffff, { vertexColors: true, emissive: C.purpura, emissiveIntensity: 0.25, metalness: 0.3, roughness: 0.45 });
  const mLed = kit.luz(acento, 1.5), mPunta = kit.luz(C.ambar, 1.7);

  // jerarquía: salto (gestos) → bola + cuerpo (pivote en el centro de la bola) → giro (torso)
  const salto = grupo(root);
  const bola = malla(kit.geo('t-bola', () => bolaRayada(RB, 2 * S(6), S(8))), mBola, salto, 0, RB, 0);
  const cuerpo = grupo(salto, 0, RB, 0);
  const giro = grupo(cuerpo);
  const s12 = S(12), f12 = Math.PI / s12;
  malla(kit.geo('t-collar', () => torno([[0.1, 0.03], [0.147, 0.042], [0.156, 0.075], [0.15, 0.105], [0.125, 0.12]], s12, f12)), mMetal, giro);
  malla(kit.geo('t-torso-bajo', () => torno([[0.125, 0.118], [0.18, 0.14], [0.205, 0.2], [0.212, 0.25]], s12, f12)), mPurpura, giro);
  malla(kit.geo('t-torso', () => torno([[0.212, 0.25], [0.218, 0.32], [0.216, 0.42], [0.206, 0.52], [0.186, 0.6], [0.15, 0.655], [0.1, 0.688], [0.055, 0.7]], s12, f12)), mVioleta, giro);
  // panel del pecho con lucecitas
  malla(kit.geo('t-panel', () => new THREE.BoxGeometry(0.15, 0.1, 0.03)), mOscuro, giro, 0, 0.42, 0.203);
  const geoLuz = kit.geo('t-luz', () => new THREE.BoxGeometry(0.026, 0.018, 0.012));
  const luces = [acento, C.menta, C.ambar, C.rosa, acento, C.lavanda].map((c, i) => malla(geoLuz, kit.luz(c, 1.4), giro, (i % 3 - 1) * 0.04, 0.44 - Math.floor(i / 3) * 0.038, 0.219));
  // caja de herramientas a la espalda
  malla(kit.geo('t-caja', () => new THREE.BoxGeometry(0.19, 0.12, 0.085)), mPurpura, giro, 0, 0.43, -0.248);
  malla(kit.geo('t-franja', () => new THREE.BoxGeometry(0.196, 0.018, 0.09)), mAmbar, giro, 0, 0.45, -0.248);
  malla(kit.geo('t-asa', () => new THREE.TorusGeometry(0.035, 0.007, 4, S(8), Math.PI)), mMetal, giro, 0, 0.49, -0.248);
  malla(kit.geo('t-destornillador', () => new THREE.CylinderGeometry(0.009, 0.009, 0.07, 6)), mAmbar, giro, 0.055, 0.5, -0.25, 0, 0, -0.35);
  // cuello y cabeza con visor
  malla(kit.geo('t-cuello', () => new THREE.CylinderGeometry(0.05, 0.058, 0.06, S(8))), mMetal, giro, 0, 0.715, 0);
  const cabeza = grupo(giro, 0, 0.735, 0); cabeza.rotation.order = 'YXZ';
  malla(kit.geo('t-cabeza', () => torno([[0.08, 0], [0.13, 0.015], [0.15, 0.045], [0.152, 0.07], [0.138, 0.072], [0.138, 0.138], [0.152, 0.14], [0.148, 0.175], [0.125, 0.205], [0.075, 0.225], [0, 0.232]], s12, f12)), mLavanda, cabeza);
  malla(kit.geo('t-orejas', () => fusionar([1, -1].map((l) => new THREE.CylinderGeometry(0.038, 0.038, 0.03, S(8)).rotateZ(Math.PI / 2).translate(l * 0.152, 0.105, 0)))), mMetal, cabeza);
  const visor = lienzo(kit, 256, 32);
  const mVisor = kit.propio(new THREE.MeshBasicMaterial({ map: visor.tex, toneMapped: false }));
  malla(kit.geo('t-visor', () => new THREE.CylinderGeometry(0.145, 0.145, 0.062, S(14), 1, true, -1.15, 2.3)), mVisor, cabeza, 0, 0.105, 0);
  const antena = grupo(cabeza, -0.07, 0.2, -0.02);
  malla(kit.geo('t-varilla', () => new THREE.CylinderGeometry(0.004, 0.006, 0.1, 5).translate(0, 0.05, 0)), mMetal, antena);
  malla(kit.geo('t-led', () => new THREE.IcosahedronGeometry(0.013, 1)), mLed, antena, 0, 0.105, 0);
  // abanico de escaneo
  const pivAbanico = grupo(cabeza, 0, 0.105, 0.145);
  const mAbanico = kit.luz(acento, 1.2, { vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const fan = malla(kit.geo('t-abanico', () => abanico(S(12), 1.15, 0.36)), mAbanico, pivAbanico, 0, 0, 0, 0.3);

  // brazos articulados: hombro → codo → muñeca
  const geoHombro = kit.geo('t-hombro', () => new THREE.IcosahedronGeometry(0.055, 1));
  const geoBrazo = kit.geo('t-brazo', () => new THREE.CylinderGeometry(0.028, 0.032, 0.17, S(8)));
  const geoCodo = kit.geo('t-codo', () => new THREE.IcosahedronGeometry(0.036, 1));
  const geoAntebrazo = kit.geo('t-antebrazo', () => new THREE.CylinderGeometry(0.031, 0.026, 0.15, S(8)));
  function brazo(lado) {
    const hombro = grupo(giro, lado * 0.235, 0.53, 0);
    malla(geoHombro, mLavanda, hombro); malla(geoBrazo, mVioleta, hombro, 0, -0.1, 0);
    const codo = grupo(hombro, 0, -0.19, 0);
    malla(geoCodo, mMetal, codo); malla(geoAntebrazo, mVioleta, codo, 0, -0.085, 0);
    return { lado, hombro, codo, muneca: grupo(codo, 0, -0.17, 0) };
  }
  const bI = brazo(1), bD = brazo(-1);
  // pinza de tres dedos (izquierda)
  malla(kit.geo('t-palma', () => new THREE.CylinderGeometry(0.036, 0.03, 0.03, S(8))), mMetal, bI.muneca, 0, -0.012, 0);
  const geoDedo = kit.geo('t-dedo', () => fusionar([
    new THREE.BoxGeometry(0.013, 0.042, 0.015).translate(0, -0.021, 0).rotateX(-0.35),
    new THREE.BoxGeometry(0.011, 0.032, 0.013).translate(0, -0.016, 0).rotateX(0.5).translate(0, -0.0395, 0.0144),
  ]));
  const dedos = [0, 1, 2].map((i) => { const d = grupo(bI.muneca, Math.sin((i * TAU) / 3) * 0.022, -0.025, Math.cos((i * TAU) / 3) * 0.022); d.rotation.order = 'YXZ'; d.rotation.y = (i * TAU) / 3; malla(geoDedo, mLavanda, d); return d; });
  // soldador (derecha)
  malla(kit.geo('t-soldador', () => new THREE.CylinderGeometry(0.036, 0.032, 0.07, S(8))), mMetal, bD.muneca, 0, -0.035, 0);
  malla(kit.geo('t-anillo', () => new THREE.CylinderGeometry(0.038, 0.038, 0.012, S(8))), mAmbar, bD.muneca, 0, -0.022, 0);
  malla(kit.geo('t-boquilla', () => new THREE.CylinderGeometry(0.006, 0.016, 0.055, S(6))), mLavanda, bD.muneca, 0, -0.097, 0);
  const punta = grupo(bD.muneca, 0, -0.128, 0);
  const llama = malla(kit.geo('t-llama', () => new THREE.IcosahedronGeometry(0.019, 1)), mPunta, punta);
  const chispas = kit.baja ? null : crearParticulas(kit, 48, C.ambar, 0.032, 3.2);
  if (chispas) root.add(chispas.puntos);

  // ── visor: se redibuja solo al cambiar de expresión; la mirada desplaza la textura ──
  visor.tex.wrapS = THREE.ClampToEdgeWrapping;
  const hexA = css(acento), hexClaro = css(new THREE.Color(acento).lerp(new THREE.Color(0xffffff), 0.6));
  function pintarVisor(ex) {
    const g = visor.ctx;
    g.globalAlpha = 1; g.shadowBlur = 0; g.fillStyle = '#0a0919'; g.fillRect(0, 0, 256, 32);
    g.globalAlpha = 0.3; g.fillStyle = hexA; g.fillRect(0, 15, 256, 2); // línea tenue: visor encendido
    g.shadowColor = hexA; g.shadowBlur = 6;
    const ojo = (cx, ancho, alto, a = 1) => { g.globalAlpha = a; g.fillStyle = hexA; capsula(g, cx, 16, ancho, alto); g.fillStyle = hexClaro; capsula(g, cx, 16, ancho * 0.6, Math.max(1, alto * 0.45)); };
    if (ex === VISOR.normal) { ojo(100, 26, 12); ojo(156, 26, 12); }
    if (ex === VISOR.parpadeo) { ojo(100, 26, 3); ojo(156, 26, 3); }
    if (ex === VISOR.susto) { ojo(100, 20, 24); ojo(156, 20, 24); }
    if (ex === VISOR.dormido) { ojo(100, 24, 2, 0.6); ojo(156, 24, 2, 0.6); }
    if (ex === VISOR.duda) {
      ojo(100, 22, 4, 0.4); ojo(156, 26, 14);
      g.globalAlpha = 1; g.fillStyle = hexClaro; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('?', 196, 26);
    }
    if (ex === VISOR.feliz) {
      g.globalAlpha = 1; g.strokeStyle = hexA; g.lineWidth = 5; g.lineCap = 'round';
      for (const cx of [100, 156]) { g.beginPath(); g.arc(cx, 23, 11, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    }
    visor.tex.needsUpdate = true;
  }
  pintarVisor(VISOR.normal);

  // ── animación ──
  const P = { incl: 0, lado: 0, hund: 0, giro: 0, sy: 0, sz: 0, cy: 0, cp: 0, cr: 0, brillo: 1, flash: 0, ojo: 0 };
  const pc = new Float32Array(4), pi = new Float32Array(5), pd = new Float32Array(5), tmp = new THREE.Vector3();
  const mA = muelle(120, 6), cab = { yaw: 0, pitch: 0 };
  let reloj = 0, vS = 0, aS = 0, rodar = 0, szPrev = 0, chispaAcum = 0, ojo = 0;

  function aplicarGesto(g, peso) {
    if (!g.nombre || peso <= 0) return;
    const t = g.t, e = env(t, g.dur, 0.25, 0.4) * peso;
    if (g.nombre === 'saludo') { // levanta la pinza y saluda
      hacia(pi, G_SALUDO, e); pi[3] += 0.45 * Math.sin(t * 13) * e; P.cr -= 0.12 * e; P.incl -= 0.03 * e;
    } else if (g.nombre === 'susto') { // salto atrás con brazos arriba
      const s = t < 0.12 ? suave(t / 0.12) : 1 - suave((t - 0.3) / (g.dur - 0.35));
      P.sz -= 0.16 * s * peso; P.sy += 0.07 * Math.sin(Math.PI * clamp(t / 0.35, 0, 1)) * peso; P.incl -= 0.2 * s * peso;
      hacia(pi, G_SUSTO, e); hacia(pd, G_SUSTO, e); P.flash = Math.max(P.flash, (1 - t / 0.35) * peso);
    } else if (g.nombre === 'alegria') { // vuelta del torso sobre la bola
      P.giro += TAU * suave((t - 0.15) / 1.1) * peso; P.sy += 0.03 * Math.abs(Math.sin(t * 7)) * e;
      hacia(pi, G_ALEGRIA, e); hacia(pd, G_ALEGRIA, e);
    } else if (g.nombre === 'duda') { // ladea la cabeza, pinza a la barbilla
      hacia(pi, G_DUDA, e); P.cr += 0.28 * e; P.cp -= 0.1 * e; P.cy += 0.15 * e;
    }
  }
  function ponerBrazo(br, p) {
    br.hombro.rotation.set(p[0], 0, br.lado * p[1]);
    br.codo.rotation.set(p[2], 0, br.lado * p[3]);
  }

  function update(dt, { velocidad = 0, hablando = false } = {}) {
    dt = clamp(dt || 0, 0, 0.1); b.avanzar(dt, hablando); const t = (reloj += dt);
    const v0 = vS; vS = amort(vS, velocidad, 5, dt); aS = amort(aS, dt > 0 ? (vS - v0) / dt : 0, 6, dt);
    const wr = w.reposo, wa = w.andar, wp = w.reparar, we = w.escanear, wd = w.descanso;
    mezclar(pc, T_CUERPO, b); mezclar(pi, T_BRAZO_I, b); mezclar(pd, T_BRAZO_D, b);

    // equilibrio sobre la bola: se inclina hacia la marcha y oscila un poco en reposo
    P.incl = pc[0] + 0.1 * vS + 0.06 * clamp(aS, -2, 2) + wr * (0.022 * Math.sin(t * 1.1) + 0.008 * Math.sin(t * 2.9));
    P.lado = wr * 0.018 * Math.sin(t * 0.77 + 1) + wa * 0.012 * Math.sin(t * 2.4);
    P.hund = pc[1] + wa * 0.004 * Math.sin(t * 9); P.giro = 0; P.sy = 0; P.sz = 0;
    P.cp = pc[2]; P.cr = 0; P.cy = 0; P.brillo = pc[3]; P.flash = 0;
    // brazos: balanceo suave en reposo, trabajo en las actividades
    pi[0] += wr * 0.05 * Math.sin(t * 0.9); pd[0] += wr * 0.05 * Math.sin(t * 0.9 + 2);
    pi[0] += wa * 0.06 * Math.sin(t * 4.5); pd[0] -= wa * 0.06 * Math.sin(t * 4.5);
    pd[0] += wp * 0.04 * Math.sin(t * 23); pd[2] += wp * 0.05 * Math.sin(t * 17 + 1); // pulso del soldador
    pi[4] += wp * 0.15 * Math.sin(t * 2.1);
    // escanear: el abanico barre y la cabeza lo acompaña
    const barrido = Math.sin(t * 1.7);
    P.cy += we * 0.22 * barrido;
    aplicarGesto(b.previo, b.previo.peso); aplicarGesto(b.gesto, 1);

    // mirada (con límites); en reposo, vistazos al azar
    let yaw = b.ojeo.yaw * 0.6 * wr, pitch = b.ojeo.pitch * 0.4 * wr;
    if (b.mira.activa) { b.apuntar(0.97); yaw = b.mira.yaw; pitch = b.mira.pitch; }
    const yawC = clamp(yaw, -1.0, 1.0);
    cab.yaw = amort(cab.yaw, yawC, 5, dt); cab.pitch = amort(cab.pitch, clamp(pitch, -0.35, 0.45), 5, dt);

    // rodar: la bola gira según la velocidad real (y los desplazamientos de los gestos)
    rodar += (velocidad * dt + (P.sz - szPrev)) / RB; szPrev = P.sz;
    bola.rotation.x = rodar + wr * 0.12 * Math.sin(t * 1.1);
    salto.position.set(0, P.sy, P.sz);
    cuerpo.rotation.set(P.incl, 0, P.lado);
    giro.position.y = P.hund; giro.rotation.y = P.giro;
    cabeza.rotation.set(P.cp - cab.pitch, cab.yaw + P.cy, P.cr);
    ponerBrazo(bI, pi); ponerBrazo(bD, pd);
    for (let i = 0; i < 3; i++) dedos[i].rotation.x = -(0.12 + 0.55 * pi[4]);

    // visor: ojos que exploran, siguen la mirada y el abanico; brillo con la voz
    ojo = amort(ojo, clamp((yaw - cab.yaw) * 0.12 + (b.ojeo.yaw * 0.08 * wr) + we * 0.09 * barrido, -0.13, 0.13), 6, dt);
    visor.tex.offset.x = -ojo * (b.gesto.nombre ? 0 : 1);
    const voz = 1 + b.habla * (b.silaba * 0.8 - 0.25);
    mVisor.color.setScalar(1.35 * P.brillo * voz * (1 + 1.6 * P.flash) * (wd > 0 ? 1 - wd * 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3)) : 1));
    let ex = VISOR.normal;
    const gn = b.gesto.nombre;
    if (gn === 'saludo' || gn === 'alegria') ex = VISOR.feliz; else if (gn === 'susto') ex = VISOR.susto; else if (gn === 'duda') ex = VISOR.duda;
    else if (wd > 0.5) ex = VISOR.dormido; else if (b.parpadeo) ex = VISOR.parpadeo;
    if (ex !== visor.clave) { visor.clave = ex; pintarVisor(ex); }

    // abanico de escaneo
    pivAbanico.rotation.y = 0.5 * barrido; mAbanico.opacity = 0.55 * we; fan.visible = we > 0.02;

    // luces del pecho: cada una con su ritmo; al descansar solo late la ámbar
    for (let i = 0; i < luces.length; i++) {
      const on = fr(t * (0.35 + 0.17 * i) * (1 + wp) + i * 0.37) < 0.6 ? 1 : 0.2;
      const k = on * (1 - wd) + wd * (i === 2 ? 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 1.3)) : 0.05);
      luces[i].material.color.copy(luces[i].material.userData.base).multiplyScalar(k);
    }
    mLed.color.copy(mLed.userData.base).multiplyScalar((fr(t * 0.6) < 0.1 ? 1 : 0.5) * (1 - wd * 0.85));
    mA.paso(dt, -aS * 2.5 - 30 * P.sy); antena.rotation.set(mA.x, 0, 0.25 + 0.5 * wd + mA.x * 0.5);

    // soldador: llama intermitente y chispas ámbar
    const soldando = wp > 0.6 && fr(t * 0.8) < 0.7;
    llama.visible = soldando; llama.scale.setScalar(0.8 + 0.8 * b.rnd());
    if (chispas) {
      if (soldando) {
        chispaAcum += dt * 60;
        punta.getWorldPosition(tmp); root.worldToLocal(tmp);
        while (chispaAcum >= 1) {
          chispaAcum--;
          chispas.emitir(tmp.x, tmp.y, tmp.z + 0.01, (b.rnd() - 0.5) * 1.6, b.rnd() * 1.4 - 0.2, (b.rnd() - 0.75) * 0.9, 0.3 + 0.4 * b.rnd());
        }
      }
      chispas.update(dt);
    }
  }

  return {
    tipo: 'tuerca', root, altura: 1.2, radio: 0.3, velocidades: { andar: 1.0 }, sombra: true,
    estados: [...ESTADOS], actividades: ['reparar', 'escanear'], gestos: [...GESTOS], colorAcento: acento,
    setEstado: b.setEstado, mirar: b.mirar, update,
    gesto(nombre) { const d = b.lanzar(nombre); if (d) mA.v += nombre === 'susto' ? -8 : 5; return d; },
    dispose: () => kit.dispose(),
  };
}
