//# allFunctionsCalledOnLoad
/*
  maqueta.js · Una Malkevnia en miniatura que luce la pintura equipada.

  Mismas cuadernas y mismo desplegado de casco que universo-3d/ship.js, así que las pinturas caen en su sitio, pero
  en unos 12.000 triángulos y siete llamadas de dibujo: cabe en una balda del puente sin que se note.

  const m = crearMaqueta(THREE, { paleta, escala: 0.034 });
  escena.add(m.group);  m.pintar(paleta);  m.update(t);  m.dispose();

  El eje es el de la nave grande: proa hacia −Z, lomo hacia +Y, 12,4 unidades de eslora antes de aplicar `escala`.
*/
import { Z0, Z1, seccion, puntoCasco, completar, dibujarCasco, mezclar } from './pintura.js';

// junta varias geometrías en una (sin índices), para gastar una sola llamada de dibujo por material
function unir(THREE, geos) {
  const partes = geos.map((g) => (g.index ? g.toNonIndexed() : g)), n = partes.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let i = 0;
  for (const g of partes) { pos.set(g.attributes.position.array, i * 3); nor.set(g.attributes.normal.array, i * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, i * 2); i += g.attributes.position.count; }
  partes.forEach((g) => g.dispose()); geos.forEach((g) => g.dispose());
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); r.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return r;
}

/**
 * La misma pieza vista también por dentro: cada triángulo, repetido del revés. Con `DoubleSide` se ve igual, pero es otro programa para la
 * tarjeta: la nave compilaba uno entero, de los de medio segundo, solo para las toberas de la maqueta.
 */
function dosCaras(THREE, g) {
  const r = new THREE.BufferGeometry(), n = g.attributes.position.count;
  for (const [k, t, s] of [['position', 3, 1], ['normal', 3, -1], ['uv', 2, 1]]) {
    const a = g.attributes[k].array, b = new Float32Array(a.length * 2); b.set(a);
    for (let i = 0; i < n; i++) for (let j = 0, de = (i - i % 3 + 2 - i % 3) * t, en = (n + i) * t; j < t; j++) b[en + j] = a[de + j] * s;
    r.setAttribute(k, new THREE.BufferAttribute(b, t));
  }
  g.dispose(); return r;
}

function geoCasco(THREE, nu, na) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) { const u = (i / nu) ** 1.25; for (let j = 0; j <= na; j++) { const a = j / na; pos.push(...puntoCasco(u, a)); uv.push(u, 1 - a); } }
  const w = na + 1;
  for (let i = 0; i < nu; i++) for (let j = 0; j < na; j++) { const p = i * w + j; idx.push(p, p + 1, p + w, p + 1, p + w + 1, p + w); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // la costura de la quilla: mismas normales a los dos lados
  const n = g.attributes.normal; for (let i = 0; i <= nu; i++) { const p = i * w, q = p + na, x = n.getX(p) + n.getX(q), y = n.getY(p) + n.getY(q), z = n.getZ(p) + n.getZ(q), l = Math.hypot(x, y, z) || 1; for (const k of [p, q]) n.setXYZ(k, x / l, y / l, z / l); }
  return g;
}

function texturaPenacho(THREE) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'), id = x.createImageData(128, 32);
  for (let j = 0; j < 32; j++) for (let i = 0; i < 128; i++) { const u = i / 127, v = Math.abs(j - 15.5) / 15.5, k = Math.max(0, 1 - v / (1 - u * .75)) ** 1.6 * (1 - u) ** 1.5, o = (j * 128 + i) * 4, h = Math.max(0, 1 - v * 2.4) * (1 - u) ** 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = 255; id.data[o + 3] = 255 * Math.min(1, k * .8 + h * .6); }
  x.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ── por partes ── */
// Lo largo va en generadores: cada `yield` es un sitio donde se puede soltar la página; si lleva una promesa, es algo a lo
// que conviene esperar (las letras). deCorrido lo hace de un tirón, sin esperar a nada; porPartes, en tandas de `ms`, y
// entre una y otra respira con un MessageChannel, que no necesita fotogramas: también avanza con la página oculta.
export const deCorrido = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
const respiro = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
export async function porPartes(g, ms = 8) {
  let r, t = performance.now();
  while (!(r = g.next()).done) { if (r.value) await r.value; else if (performance.now() - t > ms) await respiro(); else continue; t = performance.now(); }
  return r.value;
}
/** Pide letras de la web. Devuelve { listas, ya }: `ya` se cumple al llegar, y `espera`, como mucho a los 1,5 s. */
export function pedirLetras(...fuentes) {
  const l = { listas: false, ya: null, espera: null }; if (typeof document === 'undefined' || !document.fonts?.load) return l;
  l.ya = Promise.all(fuentes.map((f) => document.fonts.load(f))).then(() => { l.listas = true; }, () => {});
  l.espera = Promise.race([l.ya, new Promise((r) => setTimeout(r, 1500))]);
  return l;
}

/**
 * @param {object} op { paleta, escala = 1, detalle = 1 (0.5 en móvil), anchoTextura = 1024, motores = true }
 */
export function crearMaqueta(THREE, op = {}) { return deCorrido(hacerMaqueta(THREE, op)); }

/** El generador que la hace; vitrina.js lo encadena con el suyo. */
export function* hacerMaqueta(THREE, op = {}) {
  const letras = pedirLetras('700 16px Orbitron', '600 9px "JetBrains Mono"');   // las del nombre, en el costado
  const { escala = 1, detalle = 1, anchoTextura = 1024, motores = true, brillo = 0 } = op;   // brillo: cuánto se ilumina sola (un holograma, una vitrina)
  const seg = (n) => Math.max(8, Math.round(n * detalle));
  const group = new THREE.Group(); group.name = 'maqueta-malkevnia'; group.scale.setScalar(escala);
  const cv = document.createElement('canvas'); cv.width = anchoTextura; cv.height = anchoTextura / 2;
  const ce = document.createElement('canvas'); ce.width = 512; ce.height = 256;
  const map = new THREE.CanvasTexture(cv), emi = new THREE.CanvasTexture(ce);
  for (const t of [map, emi]) { t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }

  const M = {
    casco: new THREE.MeshStandardMaterial({ map, emissiveMap: emi, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: .38, metalness: .28 }),
    perla: new THREE.MeshStandardMaterial({ roughness: .36, metalness: .32 }),
    grafito: new THREE.MeshStandardMaterial({ roughness: .5, metalness: .55 }),
    luz: new THREE.MeshBasicMaterial({ toneMapped: false }),
    cristal: new THREE.MeshStandardMaterial({ roughness: .08, metalness: .5, emissiveIntensity: .55 }),
  };
  for (const m of Object.values(M)) m.userData.ilumTipo = 'propio';   // el módulo de iluminación la alumbra, pero no le añade relieve (a esta escala serían surcos)
  const mover = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const revol = (pts, n = seg(28)) => { const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), n); g.rotateX(Math.PI / 2); return g; };   // perfil (radio, z)
  const caja = (sx, sy, sz, x, y, z) => mover(new THREE.BoxGeometry(sx, sy, sz), x, y, z);
  const giroZ = (g, a) => { g.rotateZ(a); return g; };

  // casco y mamparo de popa
  const casco = new THREE.Mesh(geoCasco(THREE, seg(54), seg(44)), M.casco); yield;
  // aro de gravedad: sección de caja achaflanada, cuatro radios y dos carriles de luz
  const R = 2.3, r = .13, h = .29, c = .055, zA = .75;
  const aro = revol([[R - r + c, zA - h], [R + r - c, zA - h], [R + r, zA - h + c], [R + r, zA + h - c], [R + r - c, zA + h], [R - r + c, zA + h], [R - r, zA + h - c], [R - r, zA - h + c], [R - r + c, zA - h]], seg(72));
  const radios = [0, 1, 2, 3].map((k) => giroZ(caja(R - .82, .13, .26, (R + .82) / 2, 0, zA), Math.PI / 4 + k * Math.PI / 2));
  const carril = (z) => { const g = new THREE.TorusGeometry(R + r + .004, .02, 6, seg(80)); g.translate(0, 0, z); return g; };
  // barquillas con sus soportes y toberas
  const bx = 1.3, by = -.22, barq = [], sop = [], tob = [], lineas = [carril(zA - .15), carril(zA + .15)];
  for (const s of [-1, 1]) {
    barq.push(mover(revol([[0, 1.62], [.12, 1.68], [.22, 1.86], [.27, 2.2], [.27, 4.45], [.23, 4.72]]), s * bx, by, 0));
    tob.push(mover(revol([[.23, 4.72], [.16, 4.78], [.24, 5.12], [.2, 5.12], [.13, 4.8]]), s * bx, by, 0));
    sop.push(caja(.62, .09, 1.1, s * .92, by + .02, 3.1));
    lineas.push(mover(new THREE.TorusGeometry(.274, .012, 6, seg(28)), s * bx, by, 2.62), mover(new THREE.TorusGeometry(.274, .012, 6, seg(28)), s * bx, by, 4.3));
  }
  // motor principal
  const motor = revol([[.60, 4.5], [.62, 4.66], [.46, 4.86], [.38, 5.05], [.44, 5.35], [.62, 5.9], [.58, 5.9], [.40, 5.4], [.32, 5.1], [.0, 5.0]], seg(36));
  // radiadores en flecha
  const aletas = [];
  for (const [a, k] of [[Math.PI / 4, 1], [Math.PI * 3 / 4, 1], [Math.PI * 5 / 4, .72], [Math.PI * 7 / 4, .72]]) {
    const L = (rr) => .5 + (rr - .5) * k, forma = [[2.55, L(.5)], [2.85, L(1.0)], [3.65, L(1.72)], [4.42, L(1.78)], [4.36, L(.5)]], e = .022, pos = [], tri = (...p) => p.forEach((q) => pos.push(q[1], q[2], q[0]));
    const A = forma.map(([z, y]) => [z, y, e]), B = forma.map(([z, y]) => [z, y, -e]);
    for (let i = 1; i < 4; i++) { tri(A[0], A[i], A[i + 1]); tri(B[0], B[i + 1], B[i]); }
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; tri(A[i], B[i], B[j]); tri(A[i], B[j], A[j]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals();
    aletas.push(giroZ(g, a));
    for (let i = 0; i < 3; i++) lineas.push(giroZ(caja(L(1.55 - i * .06) - L(.62), .054, .018, (L(1.55 - i * .06) + L(.62)) / 2, 0, 3.72 + i * .22), a));
  }
  yield;
  const mamparo = mover(new THREE.CircleGeometry(1, seg(36)), 0, 0, 0); { const S = seccion(1); mamparo.scale(S.rx, S.ry, 1); mamparo.translate(0, S.yo, Z1); }
  const perla = new THREE.Mesh(unir(THREE, [aro, ...radios, ...barq]), M.perla), grafito = new THREE.Mesh(dosCaras(THREE, unir(THREE, [motor, ...tob, ...sop, ...aletas, mamparo])), M.grafito), luz = new THREE.Mesh(unir(THREE, lineas), M.luz);
  yield;
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1, seg(26), seg(16)), M.cristal); cupula.scale.set(.34, .24, .85); { const S = seccion((-3.25 - Z0) / (Z1 - Z0)); cupula.position.set(0, S.yo + S.ry * .82, -3.25); }
  group.add(casco, perla, grafito, luz, cupula);

  // penachos: dos planos en cruz por motor, en una sola malla aditiva
  let fuego = null, tFuego = null;
  if (motores) {
    tFuego = texturaPenacho(THREE); const gs = [];
    for (const [x, y, z, largo, ancho] of [[0, 0, 5.35, 2.6, .92], [-bx, by, 4.95, 1.5, .42], [bx, by, 4.95, 1.5, .42]]) for (const g0 of [0, Math.PI / 2]) { const g = new THREE.PlaneGeometry(largo, ancho); g.translate(largo / 2, 0, 0); g.rotateX(g0); g.rotateY(-Math.PI / 2); gs.push(mover(g, x, y, z)); }
    fuego = new THREE.Mesh(unir(THREE, gs), new THREE.MeshBasicMaterial({ map: tFuego, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
    fuego.renderOrder = 2; group.add(fuego);
  }

  group.traverse((o) => { o.userData.ilumIgnorar = true; });

  function pintar(paleta) {
    const p = completar(paleta), x = cv.getContext('2d');
    dibujarCasco(x, cv.width, cv.height, p); map.needsUpdate = true;
    // brillo propio: ventanas cálidas y las cintas de color
    const e = ce.getContext('2d'), W = ce.width, H = ce.height; e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
    if (brillo > 0) { e.globalAlpha = brillo; e.drawImage(cv, 0, 0, W, H); e.globalAlpha = 1; }
    e.fillStyle = p.franja; for (const a of [.19, .81]) e.fillRect(W * .1, a * H - 1.3, W * .87, 2.6);
    for (const a of [.34, .66, .40, .60]) for (let i = 0; i < 44; i++) { const k = Math.sin(i * 12.99 + a * 78.2) * 43758.5; if (k - Math.floor(k) < .28) continue; e.fillStyle = i % 9 === 4 ? p.cristal : '#ffcf96'; e.fillRect(W * (.2 + i * .0165), a * H - .8, 2, 1.6); }
    emi.needsUpdate = true;
    M.perla.color.set(p.casco); M.grafito.color.set(mezclar(p.placas, '#8a86a0', .16)); M.luz.color.set(mezclar(p.franja, '#ffffff', .18)).multiplyScalar(1.5);
    M.cristal.color.set(mezclar(p.cristal, '#0c0a14', .62)); M.cristal.emissive.set(p.cristal);
    for (const m of [M.perla, M.grafito]) { m.emissive.copy(m.color); m.emissiveIntensity = brillo; }
    if (fuego) fuego.material.color.set(p.motor).multiplyScalar(1.7);
    return p;
  }
  // con las letras ya aquí se pinta una sola vez; si no han llegado, se repite cuando lleguen
  yield letras.espera;
  let vivo = true, ultima = op.paleta; const pintarY = (p) => { ultima = p; return pintar(p); };
  pintar(ultima);
  if (!letras.listas) letras.ya?.then(() => { if (vivo && letras.listas) pintar(ultima); });
  yield;

  return {
    group, materiales: M, pintar: pintarY,
    /** Latido de los motores (t en segundos). */
    update(t) { if (fuego) { const k = 1 + Math.sin(t * 7.1) * .05 + Math.sin(t * 17.3) * .03; fuego.scale.set(1, 1, k); fuego.position.z = 5.2 * (1 - k); } },
    dispose() { vivo = false; group.traverse((o) => o.geometry?.dispose()); Object.values(M).forEach((m) => m.dispose()); fuego?.material.dispose(); tFuego?.dispose(); map.dispose(); emi.dispose(); group.removeFromParent(); },
  };
}
export default crearMaqueta;
