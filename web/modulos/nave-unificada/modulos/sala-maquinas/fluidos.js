// fluidos.js · refrigerante, energía y partículas de la sala de máquinas de La Malkevnia.
// Tuberías opacas y de vidrio con refrigerante animado, conductos de plasma, depósitos, fuga a presión,
// penacho de la válvula de alivio y chispas. Todo el movimiento va en los shaders: la CPU solo avanza fases.
import * as THREE from 'three';
import { PALETA, nivelCalidad, porCalidad, clamp01, suavizar, liberar, GLSL_RUIDO, GLSL_RAMPA_PLASMA } from './comun.js';

const GRAVEDAD = 9.81;
const fract = x => x - Math.floor(x);
const lin = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const NEGRO = [0, 0, 0];

/* =====================================================================================
   Texturas compartidas (se generan una vez y se liberan con el último usuario)
   ===================================================================================== */
let texRuido = null, texMetal = null, usuarios = 0;
function tomarTexturas() {
  usuarios++;
  texRuido ||= crearTexturaRuido();
  texMetal ||= crearTexturaMetal();
  return { ruido: texRuido, metal: texMetal };
}
function soltarTexturas() {
  if (--usuarios > 0) return;
  usuarios = 0; texRuido?.dispose(); texMetal?.dispose();   // conservan sus datos: si alguien vuelve a usarlas, se suben otra vez
}

function azar(semilla) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Ruido de gradiente 2D periódico (una baldosa = 0..1) y su suma de octavas
function ruidoPeriodico(nx, ny, rnd) {
  const g = new Float32Array(nx * ny * 2);
  for (let i = 0; i < nx * ny; i++) { const a = rnd() * Math.PI * 2; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
  const q = t => t * t * t * (t * (t * 6 - 15) + 10);
  const d = (i, j, x, y) => { const k = (j * nx + i) * 2; return g[k] * x + g[k + 1] * y; };
  return (x, y) => {
    const X = x * nx, Y = y * ny, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, u = q(fx), v = q(fy);
    const i0 = ((i % nx) + nx) % nx, i1 = (i0 + 1) % nx, j0 = ((j % ny) + ny) % ny, j1 = (j0 + 1) % ny;
    const a = d(i0, j0, fx, fy), b = d(i1, j0, fx - 1, fy), c = d(i0, j1, fx, fy - 1), e = d(i1, j1, fx - 1, fy - 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
  };
}
function fbmPeriodico(nx, ny, octavas, rnd) {
  const capas = Array.from({ length: octavas }, (_, o) => ruidoPeriodico(nx << o, ny << o, rnd));
  return (x, y) => { let s = 0, a = 0.5; for (const f of capas) { s += a * f(x, y); a *= 0.5; } return s; };
}

// R: vetas estiradas en u · G: cáusticas · B: nubes · A: burbujas (cúpulas de altura variable)
function crearTexturaRuido() {
  const N = 256, rnd = azar(20261107), n2 = N * N;
  const datos = new Uint8Array(n2 * 4), canal = [new Float32Array(n2), new Float32Array(n2), new Float32Array(n2), new Float32Array(n2)];
  const vetas = fbmPeriodico(3, 11, 4, rnd), nubes = fbmPeriodico(4, 4, 5, rnd), ux = fbmPeriodico(3, 3, 2, rnd), uy = fbmPeriodico(3, 3, 2, rnd);
  // celdas para las cáusticas: distancia al segundo vecino menos la del primero
  const cx = 6, cy = 6, px = new Float32Array(cx * cy * 2);
  for (let i = 0; i < px.length; i++) px[i] = 0.12 + rnd() * 0.76;
  const celda = (x, y) => {
    const X = x * cx, Y = y * cy, i = Math.floor(X), j = Math.floor(Y); let f1 = 9, f2 = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const k = ((((j + b) % cy) + cy) % cy * cx + (((i + a) % cx) + cx) % cx) * 2;
      const dx = i + a + px[k] - X, dy = j + b + px[k + 1] - Y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return f2 - f1;
  };
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const x = i / N, y = j / N;
    canal[0][k] = vetas(x, y);
    const wx = ux(x, y) * 0.16, wy = uy(x, y) * 0.16;
    const c1 = 1 - Math.min(1, celda(x + wx, y + wy) / 0.42), c2 = 1 - Math.min(1, celda(x * 2 + wy * 1.7 + 0.31, y * 2 - wx * 1.7) / 0.5);
    canal[1][k] = Math.pow(c1, 3.2) + 0.45 * Math.pow(c2, 3.5);
    canal[2][k] = nubes(x, y);
  }
  for (let b = 0; b < 120; b++) {
    const r = 2.5 + Math.pow(rnd(), 2.2) * 9, x0 = rnd() * N, y0 = rnd() * N, rango = 0.3 + rnd() * 0.7, R = Math.ceil(r);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const X = Math.floor(x0) + i, Y = Math.floor(y0) + j, dx = X - x0, dy = Y - y0, h = 1 - (dx * dx + dy * dy) / (r * r);
      if (h <= 0) continue;
      const k = (((Y % N) + N) % N) * N + ((X % N) + N) % N;
      canal[3][k] = Math.max(canal[3][k], rango * h);
    }
  }
  for (let c = 0; c < 4; c++) {
    let a = Infinity, b = -Infinity; for (const v of canal[c]) { if (v < a) a = v; if (v > b) b = v; }
    if (c === 3) { a = 0; b = 1; }
    for (let k = 0; k < n2; k++) datos[k * 4 + c] = 255 * clamp01((canal[c][k] - a) / (b - a));
  }
  return texturaDatos(datos, N);
}
// G: rugosidad (marcas de torno y roces) · B: metalicidad
function crearTexturaMetal() {
  const N = 256, rnd = azar(77), datos = new Uint8Array(N * N * 4), torno = fbmPeriodico(48, 2, 2, rnd), roces = fbmPeriodico(4, 3, 4, rnd);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const x = i / N, y = j / N, v = 0.74 + torno(x, y) * 0.34 + roces(x, y) * 0.6;
    datos[k * 4] = 255; datos[k * 4 + 1] = 255 * Math.min(1, Math.max(0.35, v)); datos[k * 4 + 2] = 255; datos[k * 4 + 3] = 255;
  }
  return texturaDatos(datos, N);
}
function texturaDatos(datos, N) {
  const t = new THREE.DataTexture(datos, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.userData.compartido = true; t.needsUpdate = true;
  return t;
}

/* =====================================================================================
   Camino: polilínea → rectas y arcos tangentes, con marco de rotación mínima
   ===================================================================================== */
const _q = new THREE.Vector3(), ARRIBA = new THREE.Vector3(0, 1, 0);

function trazar(puntos, radioCurva) {
  let P = [];
  for (const q of puntos || []) {
    const v = Array.isArray(q) ? new THREE.Vector3(...q) : new THREE.Vector3(q.x, q.y, q.z);
    if (Number.isFinite(v.x + v.y + v.z)) P.push(v);
  }
  // fuera repetidos, colineales y retrocesos (quitar uno puede dejar otro: se repite hasta que no cambie nada)
  for (let cambio = true; cambio;) {
    cambio = false;
    for (let i = P.length - 1; i > 0; i--) if (P[i].distanceTo(P[i - 1]) < 2e-3) { P.splice(i === P.length - 1 ? i - 1 : i, 1); cambio = true; }
    for (let i = P.length - 2; i > 0; i--) {
      const c = P[i].clone().sub(P[i - 1]).normalize().dot(P[i + 1].clone().sub(P[i]).normalize());
      if (c > 0.99996 || c < -0.9995) { P.splice(i, 1); cambio = true; }
    }
  }
  if (P.length < 2) return null;
  const n = P.length, dir = [], largo = [], ang = new Array(n).fill(0), tan = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { const d = P[i + 1].clone().sub(P[i]); largo.push(d.length()); dir.push(d.normalize()); }
  for (let i = 1; i < n - 1; i++) { ang[i] = dir[i - 1].angleTo(dir[i]); tan[i] = Math.max(1e-3, radioCurva) * Math.tan(ang[i] / 2); }
  // cada empalme se recorta a lo que cabe en sus dos tramos (en los extremos queda sitio para la brida)
  const cabe = largo.map((L, i) => { const libre = L - (i === 0 || i === n - 2 ? Math.min(0.07, L * 0.3) : L * 0.02); return Math.min(1, libre / Math.max(1e-6, tan[i] + tan[i + 1])); });
  for (let i = 1; i < n - 1; i++) tan[i] *= Math.min(cabe[i - 1], cabe[i]);

  const tramos = [], codos = [], f = perpendicular(dir[0]); let s = 0; const act = P[0].clone();
  for (let i = 0; i < n - 1; i++) {
    const fin = P[i + 1].clone().addScaledVector(dir[i], -tan[i + 1]), L = fin.clone().sub(act).dot(dir[i]);
    if (L > 1e-5) { tramos.push({ s0: s, s1: s + L, p: act.clone(), t: dir[i].clone(), f: f.clone(), eje: null }); s += L; }
    if (i === n - 2) break;
    const th = ang[i + 1], R = tan[i + 1] / Math.tan(th / 2), eje = dir[i].clone().cross(dir[i + 1]).normalize();
    const c = fin.clone().addScaledVector(eje.clone().cross(dir[i]), R);
    tramos.push({ s0: s, s1: s + R * th, p: fin.sub(c), t: dir[i].clone(), f: f.clone(), eje, c, R, th });
    codos.push({ s: s + R * th / 2, R });
    s += R * th; f.applyAxisAngle(eje, th);
    act.copy(P[i + 1]).addScaledVector(dir[i + 1], tan[i + 1]);
  }
  // giro constante para que el eje «a» del marco apunte hacia arriba en el tramo horizontal más largo
  let ref = null;
  for (const t of tramos) if (!t.eje && Math.abs(t.t.y) < 0.35 && (!ref || t.s1 - t.s0 > ref.s1 - ref.s0)) ref = t;
  if (ref) {
    const u = ARRIBA.clone().addScaledVector(ref.t, -ref.t.y).normalize(), giro = Math.atan2(_q.copy(ref.f).cross(u).dot(ref.t), ref.f.dot(u));
    for (const t of tramos) t.f.applyAxisAngle(t.t, giro);
  }
  const cam = {
    tramos, codos, longitud: s,
    // marco { p, t, a, b } a una longitud de arco dada
    en(x, o = { p: new THREE.Vector3(), t: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() }) {
      let k = tramos[tramos.length - 1]; for (const t of tramos) if (x <= t.s1) { k = t; break; }
      const d = x - k.s0;
      if (!k.eje) { o.p.copy(k.p).addScaledVector(k.t, d); o.t.copy(k.t); o.a.copy(k.f); }
      else { const g = d / k.R; o.p.copy(k.p).applyAxisAngle(k.eje, g).add(k.c); o.t.copy(k.t).applyAxisAngle(k.eje, g); o.a.copy(k.f).applyAxisAngle(k.eje, g); }
      o.b.copy(o.t).cross(o.a);
      return o;
    },
    // longitudes de arco donde hace falta un anillo de vértices
    cortes(porCuarto) {
      const c = [0];
      for (const t of tramos) { const m = t.eje ? Math.max(2, Math.ceil(t.th / (Math.PI / 2) * porCuarto)) : 1; for (let i = 1; i <= m; i++) c.push(t.s0 + (t.s1 - t.s0) * i / m); }
      return c;
    },
    enCurva: (x, m = 0) => tramos.some(t => t.eje && x > t.s0 - m && x < t.s1 + m),
  };
  return cam;
}
function perpendicular(d) {
  const v = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  return v.addScaledVector(d, -v.dot(d)).normalize();
}
// Sitios de brida cada ~paso metros, siempre en tramo recto
function sitiosBridas(cam, paso, margen) {
  const L = cam.longitud, n = Math.max(1, Math.round(L / paso)), out = [];
  for (let i = 1; i < n; i++) {
    const s = L * i / n; let mejor = -1, dm = paso * 0.55;
    for (const t of cam.tramos) {
      if (t.eje || t.s1 - t.s0 < margen * 2) continue;
      const q = Math.min(t.s1 - margen, Math.max(t.s0 + margen, s)), d = Math.abs(q - s);
      if (d < dm) { dm = d; mejor = q; }
    }
    if (mejor > 0.3 && mejor < L - 0.3 && (!out.length || mejor - out[out.length - 1] > 0.45)) out.push(mejor);
  }
  return out;
}

/* =====================================================================================
   Constructor de mallas metálicas: todo acaba en una sola geometría con color y emisión por vértice
   ===================================================================================== */
class Malla {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.e = []; this.i = []; }
  v(p, n, u, v, c, e) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); this.e.push(e[0], e[1], e[2]); return this.p.length / 3 - 1; }
  cuad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // Revolución alrededor del eje t del marco. perfil: [radio, z, color?, emisión?] de abajo arriba; el color vale para el tramo siguiente.
  revolucion(m, perfil, seg, color, facetas = false) {
    const rad = new THREE.Vector3(), nor = new THREE.Vector3(), pos = new THREE.Vector3();
    let col = color, emi = NEGRO;
    for (let k = 0; k < perfil.length - 1; k++) {
      const [r0, z0, c, e] = perfil[k], [r1, z1] = perfil[k + 1]; if (c) col = c; emi = e || NEGRO;
      const dr = r1 - r0, dz = z1 - z0, l = Math.hypot(dr, dz); if (l < 1e-7) continue;
      const base = this.p.length / 3, pasos = facetas ? seg * 2 : seg + 1;
      for (let j = 0; j < pasos; j++) {
        const g = facetas ? Math.floor((j + 1) / 2) : j, an = g / seg * Math.PI * 2, gn = facetas ? (Math.floor(j / 2) + 0.5) / seg * Math.PI * 2 : an;
        rad.copy(m.a).multiplyScalar(Math.cos(an)).addScaledVector(m.b, Math.sin(an));
        nor.copy(m.a).multiplyScalar(Math.cos(gn)).addScaledVector(m.b, Math.sin(gn)).multiplyScalar(dz / l).addScaledVector(m.t, -dr / l);
        this.v(pos.copy(m.p).addScaledVector(rad, r0).addScaledVector(m.t, z0), nor, z0 * 3, g / seg, col, emi);
        this.v(pos.copy(m.p).addScaledVector(rad, r1).addScaledVector(m.t, z1), nor, z1 * 3 + dr * 3, g / seg, col, emi);
      }
      for (let j = 0; j < seg; j++) { const a = base + (facetas ? j * 4 : j * 2); this.cuad(a, a + 2, a + 3, a + 1); }
    }
  }
  // Barrido de una sección (caras [x, y, nx, ny] en radios) por el camino. anillos: [{ s, k, c, e }], el color vale para el tramo siguiente.
  barrido(cam, anillos, caras, R, uv = 1.2) {
    const A = cam.en(0), B = cam.en(0), nor = new THREE.Vector3(), pos = new THREE.Vector3();
    for (let h = 0; h < anillos.length - 1; h++) {
      const x = anillos[h], y = anillos[h + 1], ds = y.s - x.s, dk = (y.k - x.k) * R; if (Math.abs(ds) + Math.abs(dk) < 1e-6) continue;
      cam.en(x.s, A); cam.en(y.s, B);
      for (const cara of caras) {
        const base = this.p.length / 3;
        for (const q of cara) {
          const pr = q[0] * q[2] + q[1] * q[3], e = x.e ? (q[4] ? x.e : NEGRO) : NEGRO;
          for (const [f, k] of [[A, x], [B, y]]) {
            nor.copy(f.a).multiplyScalar(q[2]).addScaledVector(f.b, q[3]).multiplyScalar(Math.max(0, ds)).addScaledVector(f.t, -dk * pr).normalize();
            pos.copy(f.p).addScaledVector(f.a, q[0] * R * k.k).addScaledVector(f.b, q[1] * R * k.k);
            this.v(pos, nor, k.s * uv, Math.atan2(q[1], q[0]) / 6.2831853 * 1, q[5] || x.c, e);
          }
        }
        this.cuad(base, base + 2, base + 3, base + 1);
      }
    }
  }
  tornillos(m, radio, n, z, r, h, color, haciaAtras = false, desfase = 0) {
    const f = { p: new THREE.Vector3(), t: m.t.clone(), a: m.a, b: m.b.clone() };
    if (haciaAtras) { f.t.negate(); f.b.negate(); }
    for (let i = 0; i < n; i++) {
      const g = (i + desfase) / n * Math.PI * 2;
      f.p.copy(m.p).addScaledVector(m.a, Math.cos(g) * radio).addScaledVector(m.b, Math.sin(g) * radio).addScaledVector(m.t, z);
      this.revolucion(f, [[r, 0], [r, h * 0.8], [r * 0.82, h], [0, h]], 6, color, true);
    }
  }
  geometria() {
    const g = new THREE.BufferGeometry(), nv = this.p.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aEmi', new THREE.Float32BufferAttribute(this.e, 3));
    g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}
const seccionCircular = K => Array.from({ length: K }, (_, j) => [0, 1].map(d => { const g = (j + d) / K * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); return [c, s, c, s]; }));

// Metal con color y emisión por vértice. smqEmi multiplica la emisión; glsl permite añadir código (conducto de energía).
function materialMetal({ entorno, textura, rugosidad = 0.5, metalico = 0.86, uniforms = {}, vert = '', fragPars = '', frag = 'totalEmissiveRadiance += vEmi * smqEmi;', clave = '' }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rugosidad, metalness: metalico, roughnessMap: textura, envMap: entorno || null, envMapIntensity: 0.9 });
  const u = { smqEmi: { value: new THREE.Color(1, 1, 1) }, ...uniforms };
  m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aEmi;\nvarying vec3 vEmi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmi = aEmi;' + vert);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 smqEmi;\nvarying vec3 vEmi;\n' + fragPars).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + frag);
  };
  m.customProgramCacheKey = () => 'fluidos-metal-' + clave;
  m.userData.ilumTipo = 'propio';                      // acabado propio: que el módulo de iluminación no le ponga otra textura
  return m;
}

const METAL = { claro: lin(0x9a90c4), medio: lin(0x6f659c), base: lin(0x574d80), oscuro: lin(0x2b2446), goma: lin(0x120e1e), tornillo: lin(0xb4abd8), soldadura: lin(0x8a7fb6) };

// Brida doble (en medio de un tubo): dos discos con cuello, junta y pernos por las dos caras
function bridaDoble(malla, m, r, seg, { cuello = 0.035, color = METAL.medio, junta = METAL.goma, emi = null } = {}) {
  const R = r * 1.55 + 0.014, e = 0.009 + r * 0.13, ch = e * 0.28, g = e * 0.16, r1 = r * 1.2 + 0.002, r0 = r * 1.012, c2 = METAL.claro;
  malla.revolucion(m, [
    [r0, -e - cuello, color], [r1, -e - cuello * 0.35], [r1, -e, color], [R - ch, -e, c2], [R, -e + ch, color], [R, -g - ch * 0.6, c2], [R - ch * 0.6, -g, junta], [R * 0.94, -g, junta, emi], [R * 0.94, g, junta],
    [R - ch * 0.6, g, c2], [R, g + ch * 0.6, color], [R, e - ch, c2], [R - ch, e, color], [r1, e], [r1, e + cuello * 0.35], [r0, e + cuello]], seg, color);
  const n = r > 0.07 ? 8 : 6, rp = (r1 + R) / 2, rt = Math.min(0.012, (R - r1) * 0.32);
  malla.tornillos(m, rp, n, e, rt, rt * 0.95, METAL.tornillo, false, 0.5); malla.tornillos(m, rp, n, -e, rt, rt * 0.95, METAL.tornillo, true, 0.5);
}
// Brida de extremo: cara plana en el punto final y cuello hacia dentro del tubo (m.t apunta hacia dentro)
function bridaFinal(malla, m, r, seg, { cuello = 0.035, color = METAL.medio, emi = null } = {}) {
  const R = r * 1.55 + 0.014, e = (0.009 + r * 0.13) * 1.5, ch = e * 0.2, r1 = r * 1.2 + 0.002, r0 = r * 1.012, c2 = METAL.claro;
  malla.revolucion(m, [[0, 0, METAL.oscuro], [R * 0.72, 0, color], [R - ch, 0, c2], [R, ch, color], [R, e * 0.42, METAL.goma, emi], [R, e * 0.58, color], [R, e - ch, c2], [R - ch, e, color], [r1, e], [r1, e + cuello * 0.4], [r0, e + cuello]], seg, color);
  const rt = Math.min(0.012, (R - r1) * 0.32);
  malla.tornillos(m, (r1 + R) / 2, r > 0.07 ? 8 : 6, e, rt, rt * 0.95, METAL.tornillo, false, 0.5);
}
// Rótula para esquinas tan cerradas que el tubo se pliega sobre sí mismo
function rotula(malla, m, r, seg, color) {
  const perfil = []; for (let i = 0; i <= 10; i++) { const g = -Math.PI / 2 + i / 10 * Math.PI; perfil.push([Math.cos(g) * r * 1.32, Math.sin(g) * r * 1.32]); }
  malla.revolucion(m, perfil, seg, color);
}
const invertir = m => ({ p: m.p, a: m.a, b: m.b.clone().negate(), t: m.t.clone().negate() });

/* =====================================================================================
   GLSL compartido
   ===================================================================================== */
const CAB_VERT = '#include <common>\n#include <logdepthbuf_pars_vertex>\n';
const CAB_FRAG = '#include <common>\n#include <logdepthbuf_pars_fragment>\n';
const FIN_FRAG = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// Tinte del refrigerante (cian → lavanda → ámbar) y un entorno procedural barato para los reflejos del vidrio
const GLSL_FLUIDO = /* glsl */`
vec3 tinte(float t){
  const vec3 a = vec3(0.05, 0.62, 1.00), b = vec3(0.52, 0.34, 1.00), c = vec3(1.00, 0.45, 0.13);
  return t < 0.5 ? mix(a, b, smoothstep(0.06, 0.5, t)) : mix(b, c, smoothstep(0.5, 0.95, t));
}
vec3 reflejo(vec3 r){
  float c = max(abs(r.x), abs(r.z)) / max(r.y, 0.001);
  float techo = smoothstep(0.17, 0.10, abs(c - 0.62)) * step(0.0, r.y) + 0.35 * smoothstep(0.10, 0.02, abs(c - 1.7)) * step(0.0, r.y);
  float az = atan(r.z, r.x);
  float mamparo = pow(0.5 + 0.5 * cos(az * 3.0 + 0.7), 90.0) * smoothstep(0.8, 0.45, abs(r.y));
  float zocalo = smoothstep(0.03, 0.0, abs(r.y + 0.18)) * 0.25;
  return mix(vec3(0.010, 0.006, 0.026), vec3(0.055, 0.045, 0.115), 0.5 + 0.5 * r.y) + vec3(0.80, 0.76, 1.0) * techo * 1.5 + vec3(0.62, 0.52, 1.0) * (mamparo * 1.1 + zocalo);
}
`;

const VERT_TUBO = CAB_VERT + /* glsl */`
attribute vec3 aTan; attribute vec2 aAng; attribute float aS;
varying vec3 vPos, vNor, vTan, vCam, vArr; varying vec2 vAng; varying float vS;
void main(){
  mat4 inv = inverse(modelMatrix);
  vPos = position; vNor = normal; vTan = aTan; vAng = aAng; vS = aS;
  vCam = (inv * vec4(cameraPosition, 1.0)).xyz;
  vArr = normalize((inv * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}`;

function geoTubo(cam, r, K, porCuarto) {
  const c = cam.cortes(porCuarto), M = c.length, nv = M * (K + 1);
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), t = new Float32Array(nv * 3), a = new Float32Array(nv * 2), s = new Float32Array(nv), idx = [];
  const f = cam.en(0); let k = 0;
  for (let i = 0; i < M; i++) {
    cam.en(c[i], f);
    for (let j = 0; j <= K; j++, k++) {
      const g = j / K * Math.PI * 2, co = Math.cos(g), si = Math.sin(g);
      _q.copy(f.a).multiplyScalar(co).addScaledVector(f.b, si); _q.toArray(n, k * 3);
      _q.multiplyScalar(r).add(f.p).toArray(p, k * 3); f.t.toArray(t, k * 3); a[k * 2] = co; a[k * 2 + 1] = si; s[k] = c[i];
      if (i < M - 1 && j < K) { const q = k + K + 1; idx.push(k, k + 1, q + 1, k, q + 1, q); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('aTan', new THREE.BufferAttribute(t, 3)); g.setAttribute('aAng', new THREE.BufferAttribute(a, 2)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}

// Vidrio: borde de Fresnel, reflejo de las luminarias en la cara de delante y en la del fondo, y nada de escritura en profundidad
function materialVidrio(tinteBorde = [0.62, 0.66, 1.0]) {
  return new THREE.ShaderMaterial({
    uniforms: { smqBorde: { value: new THREE.Vector3(...tinteBorde) } },
    vertexShader: CAB_VERT + /* glsl */`
attribute vec3 aTan;
varying vec3 vMun, vNor, vTan;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMun = w.xyz; vNor = mat3(modelMatrix) * normal; vTan = mat3(modelMatrix) * aTan;
  gl_Position = projectionMatrix * viewMatrix * w;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: CAB_FRAG + GLSL_FLUIDO + /* glsl */`
uniform vec3 smqBorde;
varying vec3 vMun, vNor, vTan;
void main(){
  #include <logdepthbuf_fragment>
  vec3 V = normalize(vMun - cameraPosition), N = normalize(vNor), T = normalize(vTan);
  float nv = clamp(-dot(N, V), 0.0, 1.0), canto = pow(1.0 - nv, 3.2);
  vec3 col = reflejo(reflect(V, N)) * (0.16 + 0.84 * canto);
  // cara interior del fondo: el mismo reflejo, invertido y más tenue
  vec3 q = V - T * dot(V, T);
  vec3 o = N - q * (2.0 * dot(N, q) / max(dot(q, q), 1e-4));
  col += reflejo(reflect(V, -normalize(o))) * 0.10 * (1.0 - canto);
  col += smqBorde * (canto * 0.42 + smoothstep(0.55, 1.0, canto) * 0.25);
  gl_FragColor = vec4(col, 0.03 + 0.42 * canto);
  ${FIN_FRAG}
}`,
    transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false,
  });
}

/* =====================================================================================
   Tubería opaca
   ===================================================================================== */
const vacia = nombre => { const group = new THREE.Group(); group.name = nombre; return { group, longitud: 0, update() {}, dispose() { group.removeFromParent(); } }; };

export function crearTuberia(puntos, { radio = 0.08, radioCurva = 0.25, material = 'metal', bridas = true, entorno = null, calidad = 'alta' } = {}) {
  const cam = trazar(puntos, radioCurva); if (!cam) return vacia('tuberia');
  const group = new THREE.Group(); group.name = 'tuberia';
  const tx = tomarTexturas(), malla = new Malla(), L = cam.longitud, seg = porCalidad(calidad, [12, 16, 22]);
  const osc = material === 'oscuro', cBase = osc ? METAL.oscuro : METAL.base, cBanda = lin(osc ? PALETA.magenta : PALETA.violeta, 0.55), cBrida = osc ? METAL.base : METAL.medio;
  const discos = bridas ? sitiosBridas(cam, 1.5, 0.06) : [];

  // detalles sobre el tubo: cordones de soldadura en los codos y una banda de color tras cada brida
  const det = [];
  for (const t of cam.tramos) if (t.eje && t.R > radio * 1.3) for (const s of [t.s0, t.s1]) if (s > 0.08 && s < L - 0.08) det.push({ a: s - 0.007, b: s + 0.007, k: 1.045, c: METAL.soldadura });
  if (bridas) for (const s of discos) if (!cam.enCurva(s + 0.13, 0.03) && s + 0.2 < L) det.push({ a: s + 0.11, b: s + 0.145, k: 1.003, c: cBanda });
  det.sort((x, y) => x.a - y.a);
  const anillos = [], cortes = cam.cortes(porCalidad(calidad, [5, 7, 10])); let i = 0;
  for (const s of cortes) {
    while (i < det.length && det[i].a <= s) {
      const d = det[i++], ult = anillos[anillos.length - 1]; if (ult && d.a < ult.s) continue;
      const m = (d.a + d.b) / 2, banda = d.k < 1.01;
      if (banda) anillos.push({ s: d.a, k: 1, c: cBase }, { s: d.a, k: d.k, c: d.c }, { s: d.b, k: d.k, c: cBase }, { s: d.b, k: 1, c: cBase });
      else anillos.push({ s: d.a, k: 1, c: d.c }, { s: m, k: d.k, c: d.c }, { s: d.b, k: 1, c: cBase });
    }
    if (!anillos.length || s > anillos[anillos.length - 1].s + 1e-5) anillos.push({ s, k: 1, c: cBase });
  }
  malla.barrido(cam, anillos, seccionCircular(seg), radio);

  const ini = cam.en(0), fin = invertir(cam.en(L));
  for (const m of [ini, fin]) {
    if (bridas) bridaFinal(malla, m, radio, seg, { color: cBrida });
    else { const casq = []; for (let k = 0; k <= 5; k++) { const g = -Math.PI / 2 + k / 5 * Math.PI / 2; casq.push([Math.cos(g) * radio, Math.sin(g) * radio]); } malla.revolucion(m, casq, seg, cBase); }
  }
  for (const s of discos) bridaDoble(malla, cam.en(s), radio, seg, { color: cBrida });
  for (const c of cam.codos) if (c.R < radio * 1.1) rotula(malla, cam.en(c.s), radio, seg, cBrida);

  group.add(new THREE.Mesh(malla.geometria(), materialMetal({ entorno, textura: tx.metal, rugosidad: osc ? 0.62 : 0.5 })));
  let libre = false;
  return { group, longitud: L, dispose() { if (libre) return; libre = true; liberar(group); soltarTexturas(); } };
}

/* =====================================================================================
   Tubería de vidrio con refrigerante
   ===================================================================================== */
const FRAG_LIQUIDO = CAB_FRAG + GLSL_FLUIDO + /* glsl */`
uniform sampler2D smqRuido;
uniform float smqRadio, smqTemp, smqTurb, smqT, smqHayGas;
uniform vec4 smqDesp;    // avance acumulado de cada capa, en baldosas
uniform vec3 smqGas;     // altura base del nivel (-1..1), amplitud de las olas, amplitud de las bolsas
uniform vec3 smqOnda;    // fases de las olas
uniform vec2 smqBurb;    // densidad de burbujas, nervio
varying vec3 vPos, vNor, vTan, vCam, vArr; varying vec2 vAng; varying float vS;
vec2 gArr; float gW;

// altura de la superficie a lo largo del tubo, en radios (s en radios)
float altura(float s){
  float b = textureLod(smqRuido, vec2(s * 0.021 - smqDesp.x * 0.5, 0.37), 1.0).b * 2.0 - 1.0;
  float o = sin(s * 1.10 - smqOnda.x) * 0.5 + sin(s * 2.63 - smqOnda.y) * 0.32 + sin(s * 5.1 + smqOnda.z) * 0.18;
  return smqGas.x + mix(b * 1.7, b * smqGas.z, gW) + o * smqGas.y * gW;
}
float gas(vec2 o, float s){ return dot(o, gArr) - altura(s) - (1.0 - gW) * 0.75 * dot(o, o); }

void main(){
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vNor), T = normalize(vTan - N * dot(vTan, N)), Q = cross(T, N), d = normalize(vPos - vCam);
  vec2 cs = normalize(vAng);
  vec3 F1 = N * cs.x - Q * cs.y, F2 = N * cs.y + Q * cs.x;
  gArr = vec2(dot(vArr, F1), dot(vArr, F2)); gW = clamp(length(gArr) * 1.15, 0.0, 1.0);
  // rayo dentro del cilindro, en radios: o(t) = cs + q t en la sección, s(t) = s0 + ds t a lo largo
  vec2 q = vec2(dot(d, F1), dot(d, F2)); float ds = dot(d, T), A = max(dot(q, q), 1e-3);
  float tF = min(-2.0 * dot(cs, q) / A, 7.0); if (tF <= 0.0) discard;
  float s0 = vS / smqRadio, huella = max(length(fwidth(vPos)) / smqRadio, 1e-4);
  float lod = clamp(log2(huella * 0.085 * 256.0), 0.0, 6.0);

  float tA = 0.0, gA = smqHayGas > 0.5 ? gas(cs, s0) : -1.0, liq = 0.0, luz = 0.0, tI = -1.0, gFrente = gA;
  for (int i = 1; i <= PASOS; i++) {
    float tB = tF * float(i) / float(PASOS), sB = s0 + ds * tB;
    float gB = smqHayGas > 0.5 ? gas(cs + q * tB, sB) : -1.0, f = 1.0;
    if (gA > 0.0 && gB > 0.0) f = 0.0;
    else if (gA > 0.0 || gB > 0.0) { float k = gA / (gA - gB); f = gA < 0.0 ? k : 1.0 - k; if (tI < 0.0) tI = mix(tA, tB, k); }
    float dl = (tB - tA) * f, tm = mix(tA, tB, 0.5); vec2 o = cs + q * tm; float s = s0 + ds * tm;
    // dos proyecciones cruzadas del mismo ruido dan vetas en volumen sin costuras
    float a = textureLod(smqRuido, vec2(s * 0.055 - smqDesp.x, o.x * 0.17 + 0.13), lod).r;
    float b = textureLod(smqRuido, vec2(s * 0.079 - smqDesp.y, o.y * 0.15 + 0.61), lod).r;
    float v = smoothstep(0.16, 0.52, a * b);
    luz += (0.20 + 1.15 * v) * dl * exp(-liq * 0.45);
    liq += dl; tA = tB; gA = gB;
  }
  vec3 c = tinte(smqTemp), claro = mix(c, vec3(1.0), 0.45);
  float alfa = 1.0 - exp(-liq * 0.75);
  vec3 col = c * luz * 0.42;

  // cáusticas en la pared del fondo y oleadas anchas de brillo que viajan con el caudal
  vec2 oF = cs + q * tF; float sF = s0 + ds * tF, hayF = 1.0 - step(0.0, gA) * smqHayGas;
  float cau = textureLod(smqRuido, vec2(sF * 0.092 - smqDesp.z, oF.x * 0.19 + oF.y * 0.11 + 0.4), lod + 0.4).g;
  float oleada = textureLod(smqRuido, vec2(s0 * 0.0125 - smqDesp.x * 0.25, 0.71), 0.0).b;
  oleada = smoothstep(0.42, 0.75, oleada);
  col += claro * cau * hayF * (0.22 + 0.95 * oleada) * alfa;
  col += c * oleada * 0.20 * alfa;

  // burbujas: una capa pegada al vidrio y otra en el plano medio que mira a la cámara
  float bl = clamp(log2(huella * 0.17 * 256.0), 0.0, 5.0), um = 1.0 - smqBurb.x;
  float lado = (cs.x * q.y - cs.y * q.x) / sqrt(A), sM = s0 + ds * tF * 0.5;
  vec2 tiembla = smqBurb.y * vec2(sin(smqT * 31.0 + s0 * 3.0), cos(smqT * 27.0 + s0 * 2.3)) * 0.006;
  float b1 = textureLod(smqRuido, vec2(sM * 0.17 - smqDesp.w, lado * 0.17 + 0.47) + tiembla, bl).a;
  #if CALIDAD > 0
  float b2 = textureLod(smqRuido, vec2(s0 * 0.21 - smqDesp.w * 0.5, lado * 0.21 + 0.91) - tiembla, bl).a;
  #else
  float b2 = 0.0;
  #endif
  vec2 hb = clamp((vec2(b1, b2 * 0.92) - um) / max(1.0 - um, 0.05), 0.0, 1.0);
  vec2 aro = smoothstep(vec2(0.0), vec2(0.14), hb) * (1.0 - 0.72 * smoothstep(vec2(0.18), vec2(0.6), hb));
  float dentro = smqHayGas > 0.5 ? smoothstep(0.02, -0.12, gas(cs + q * tF * 0.5, sM)) : 1.0;
  col += claro * (aro.x * 0.95 + aro.y * 0.6) * dentro * smoothstep(0.0, 0.5, liq);
  // espuma de la cavitación
  float esp = textureLod(smqRuido, vec2(sM * 0.12 - smqDesp.w + smqT * 0.05 * smqBurb.y, lado * 0.23 + 0.2 + sin(smqT * 9.0) * 0.01), lod).b;
  col += claro * smqTurb * smoothstep(0.55, 0.8, esp + smqTurb * 0.12) * 0.55 * dentro * alfa;
  alfa = max(alfa, smqTurb * 0.6 * alfa);

  // superficie libre: brillo especular en el corte y línea de menisco contra el vidrio
  if (smqHayGas > 0.5) {
    if (tI >= 0.0) {
      float sI = s0 + ds * tI, h0 = altura(sI), h1 = altura(sI + 0.25);
      vec3 n = normalize(F1 * gArr.x + F2 * gArr.y - T * (h1 - h0) * 4.0 * max(gW, 0.25));
      float frente = -dot(n, d), fr = 0.05 + 0.95 * pow(1.0 - abs(frente), 4.0);
      vec3 w = reflect(d, frente < 0.0 ? -n : n);
      col += (reflejo(w) * 0.8 + claro * 0.55) * fr + claro * 0.10;
      alfa = max(alfa, 0.25 + 0.4 * fr);
    }
    float men = fwidth(gFrente), linea = 1.0 - smoothstep(0.03 + men * 0.4, 0.075 + men * 1.6, abs(gFrente));
    col += claro * linea * 0.85;
    // la bolsa de gas no está vacía: vaho tenue
    float vaho = clamp(tF - liq, 0.0, 2.0) * 0.5;
    col += c * vaho * 0.035; alfa = max(alfa, vaho * 0.05);
  }
  gl_FragColor = vec4(col, alfa * 0.82);
  ${FIN_FRAG}
}`;

const alturaNivel = n => (n >= 0.5 ? 1 - Math.pow(2 * (1 - n), 2 / 3) : Math.pow(2 * Math.max(0, n), 2 / 3) - 1);

export function crearTuberiaFlujo(puntos, { radio = 0.07, radioCurva = 0.25, bridas = true, entorno = null, calidad = 'alta' } = {}) {
  const cam = trazar(puntos, radioCurva); if (!cam) return vacia('tuberia-flujo');
  const group = new THREE.Group(); group.name = 'tuberia-flujo';
  const tx = tomarTexturas(), L = cam.longitud, seg = porCalidad(calidad, [12, 16, 22]), porCuarto = porCalidad(calidad, [5, 7, 10]);
  const rLiq = radio * 0.87, emi = lin(PALETA.cian, 0.9);

  // herrajes: manguitos en los extremos, bridas cada ~1,5 m y rótulas donde no cabe la curva
  const herrajes = new Malla();
  const manguito = (m, largo) => herrajes.revolucion(m, [[radio * 1.02, 0, METAL.goma], [radio * 1.13, 0.003], [radio * 1.13, largo - 0.003], [radio * 1.02, largo]], seg, METAL.goma);
  for (const m of [cam.en(0), invertir(cam.en(L))]) {
    if (bridas) { bridaFinal(herrajes, m, radio * 1.05, seg, { cuello: 0.05, emi }); const g = { ...m, p: m.p.clone().addScaledVector(m.t, 0.062 + radio * 0.2) }; manguito(g, 0.014); }
    else herrajes.revolucion(m, [[0, 0, METAL.oscuro], [radio * 1.16, 0, METAL.medio], [radio * 1.2, 0.004], [radio * 1.2, 0.05], [radio * 1.02, 0.056]], seg, METAL.medio);
  }
  if (bridas) for (const s of sitiosBridas(cam, 1.5, 0.1)) bridaDoble(herrajes, cam.en(s), radio * 1.05, seg, { cuello: 0.05, junta: METAL.goma, emi });
  for (const c of cam.codos) if (c.R < radio * 1.1) rotula(herrajes, cam.en(c.s), radio, seg, METAL.medio);
  const metal = new THREE.Mesh(herrajes.geometria(), materialMetal({ entorno, textura: tx.metal }));

  const u = {
    smqRuido: { value: tx.ruido }, smqRadio: { value: rLiq }, smqTemp: { value: 0 }, smqTurb: { value: 0 }, smqT: { value: 0 }, smqHayGas: { value: 0 },
    smqDesp: { value: new THREE.Vector4(0.1, 0.4, 0.7, 0.2) }, smqGas: { value: new THREE.Vector3(1.5, 0, 0) }, smqOnda: { value: new THREE.Vector3() }, smqBurb: { value: new THREE.Vector2(0.2, 0) },
  };
  const liquido = new THREE.Mesh(geoTubo(cam, rLiq, seg, porCuarto), new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VERT_TUBO, fragmentShader: FRAG_LIQUIDO, defines: { PASOS: porCalidad(calidad, [3, 5, 7]), CALIDAD: nivelCalidad(calidad) },
    transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false,
  }));
  liquido.renderOrder = 1;
  const vidrio = new THREE.Mesh(geoTubo(cam, radio, seg, porCuarto), materialVidrio()); vidrio.renderOrder = 3;
  group.add(metal, liquido, vidrio);

  let vel = 0, reloj = (L * 7.3) % 5, libre = false;
  const ult = { caudal: 0.5, nivel: 1, temperatura: 0.1, turbulencia: 0 };
  return {
    group, longitud: L,
    update(dt, t, p) {
      if (p) for (const k in ult) if (p[k] !== undefined) ult[k] = p[k];
      reloj += dt;
      const turb = clamp01(ult.turbulencia), nivel = clamp01(ult.nivel);
      vel = suavizar(vel, clamp01(ult.caudal) * 1.7, dt, 0.35);
      // con cavitación el caudal da tirones
      const v = vel * (1 + turb * 0.75 * Math.sin(reloj * 21) * Math.sin(reloj * 7.7)), r = v * dt / rLiq, d = u.smqDesp.value;
      // smqDesp.x y .w se usan también a media y a cuarta velocidad: se enrollan cada 4 y 2 vueltas para no saltar
      d.x = (d.x + r * 0.055) % 4; d.y = fract(d.y + r * 0.079 * 1.25); d.z = fract(d.z + r * 0.092 * 0.85); d.w = (d.w + r * 0.17 * 1.05 + turb * dt * 0.05) % 2;
      const w = u.smqOnda.value; w.x = (w.x + r * 1.10 * 0.9 + dt * 0.8) % 6.2831853; w.y = (w.y + r * 2.63 * 0.75 + dt * 1.7) % 6.2831853; w.z = (w.z + dt * 3.1) % 6.2831853;
      const g = u.smqGas.value, hay = nivel < 0.995;
      u.smqHayGas.value = hay ? 1 : 0;
      g.x = alturaNivel(nivel); g.y = (0.05 + 0.10 * Math.min(1, vel) + 0.22 * turb) * Math.min(1, (1 - nivel) * 6) * Math.min(1, nivel * 5); g.z = 0.26 * Math.min(1, (1 - nivel) * 5) * Math.min(1, nivel * 4);
      u.smqTemp.value = clamp01(ult.temperatura); u.smqTurb.value = turb; u.smqT.value = reloj;
      u.smqBurb.value.set(Math.min(0.92, 0.16 + 0.10 * Math.min(1, vel) + (hay ? 0.12 : 0) + 0.55 * turb + 0.35 * Math.max(0, ult.temperatura - 0.6)), turb);
      metal.material.userData.u.smqEmi.value.setScalar(0.35 + 0.65 * Math.min(1, vel));
    },
    dispose() { if (libre) return; libre = true; liberar(group); soltarTexturas(); },
  };
}

/* =====================================================================================
   Conducto de energía
   ===================================================================================== */
// Tren de pulsos por longitud de arco: x = brillo, y = cabeza del pulso
const GLSL_PULSOS = GLSL_RAMPA_PLASMA + /* glsl */`
uniform float smqFase, smqPot, smqTemp, smqInest, smqVivo, smqTP;
float azarP(float n){ return fract(sin(n * 91.345 + 4.7) * 47453.545); }
vec2 pulsos(float s){
  float x = (s - smqFase) / 1.25 + smqInest * 0.10 * sin(s * 6.0 + smqTP * 11.0);
  float id = mod(floor(x), 64.0), f = fract(x);
  float amp = mix(1.0, 0.25 + 1.5 * azarP(id), clamp(0.18 + smqInest, 0.0, 1.0));
  float cola = exp(-(0.88 - f) * 5.5) * step(f, 0.88), cab = smoothstep(0.80, 0.88, f) * smoothstep(0.935, 0.89, f);
  float parp = 1.0 - smqInest * 0.75 * step(0.55, azarP(floor(smqTP * 17.0) + id * 3.0));
  return vec2(cola, cab) * amp * parp * smqVivo;
}
`;

export function crearConductoEnergia(puntos, { radio = 0.11, radioCurva = 0.3, entorno = null, calidad = 'alta' } = {}) {
  const cam = trazar(puntos, radioCurva); if (!cam) return vacia('conducto-energia');
  const group = new THREE.Group(); group.name = 'conducto-energia';
  const tx = tomarTexturas(), L = cam.longitud, seg = porCalidad(calidad, [14, 20, 28]), porCuarto = porCalidad(calidad, [5, 7, 10]);
  const u = { smqFase: { value: 0 }, smqPot: { value: 0.6 }, smqTemp: { value: 0.4 }, smqInest: { value: 0 }, smqVivo: { value: 1 }, smqTP: { value: 0 }, smqRuido: { value: tx.ruido }, smqDesp: { value: new THREE.Vector2() } };

  // sección: tres sectores blindados y tres ranuras (una arriba y dos hacia abajo, a ±60° de la vertical)
  const caras = [], pol = (g, r) => [Math.cos(g) * r, Math.sin(g) * r], G = Math.PI / 180;
  const plano = (g0, r0, g1, r1, luz, col) => {
    const a = pol(g0, r0), b = pol(g1, r1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    caras.push([[a[0], a[1], n[0], n[1], luz, col], [b[0], b[1], n[0], n[1], luz, col]]);
  };
  const arco = (g0, g1, r, col) => {
    const m = Math.max(2, Math.round((g1 - g0) / (360 * G) * seg));
    for (let i = 0; i < m; i++) caras.push([0, 1].map(d => { const g = g0 + (g1 - g0) * (i + d) / m, c = Math.cos(g), s = Math.sin(g); return [c * r, s * r, c, s, 0, col]; }));
  };
  const cPlaca = lin(0x5a4f86), cResalte = lin(0x342b56), cHueco = lin(0x1a1430);
  for (let k = 0; k < 3; k++) {
    const g = k * 120 * G;
    plano(g + 10 * G, 0.70, g + 12.5 * G, 0.93, 1, cHueco); arco(g + 12.5 * G, g + 21 * G, 0.93, cResalte); plano(g + 21 * G, 0.93, g + 23 * G, 1, 0, cResalte);
    arco(g + 23 * G, g + 97 * G, 1, cPlaca); plano(g + 97 * G, 1, g + 99 * G, 0.93, 0, cResalte); arco(g + 99 * G, g + 107.5 * G, 0.93, cResalte); plano(g + 107.5 * G, 0.93, g + 110 * G, 0.70, 1, cHueco);
    plano(g + 110 * G, 0.70, g + 130 * G, 0.70, 0, cHueco);
  }
  // segmentos de blindaje: cortes en los límites de las curvas y cada ~0,45 m en las rectas
  const juntas = [];
  for (const t of cam.tramos) { const l = t.s1 - t.s0, m = t.eje ? Math.max(1, Math.round(l / 0.2)) : Math.max(1, Math.round(l / 0.46)); for (let i = 1; i <= m; i++) { const s = t.s0 + l * i / m; if (s > 0.12 && s < L - 0.12 && (!juntas.length || s - juntas[juntas.length - 1] > 0.1)) juntas.push(s); } }
  const anillos = [], cortes = cam.cortes(porCuarto), H = 0.011, luz = [1, 1, 1], emi = [1, 1, 1];
  let desde = 0, ic = 0;
  const segmento = (a, b) => {
    anillos.push({ s: a, k: 0.72, e: luz }, { s: a, k: 0.965, e: luz }, { s: a + 0.006, k: 1, e: luz });
    while (ic < cortes.length && cortes[ic] <= a + 0.007) ic++;
    while (ic < cortes.length && cortes[ic] < b - 0.007) anillos.push({ s: cortes[ic++], k: 1, e: luz });
    anillos.push({ s: b - 0.006, k: 1, e: luz }, { s: b, k: 0.965, e: luz }, { s: b, k: 0.72, e: luz });
  };
  for (const j of juntas) { segmento(desde, j - H); desde = j + H; }
  segmento(desde, L);
  const malla = new Malla(); malla.barrido(cam, anillos, caras, radio, 1.6);
  // pernos en las placas y terminales macizos
  if (nivelCalidad(calidad) > 0) for (const j of juntas) for (const d of [-0.05, 0.05]) {
    const s = j + d; if (s < 0.1 || s > L - 0.1 || cam.enCurva(s, 0.01)) continue; const f = cam.en(s);
    for (let k = 0; k < 3; k++) for (const g of [36, 84]) {
      const an = (k * 120 + g) * G, n = f.a.clone().multiplyScalar(Math.cos(an)).addScaledVector(f.b, Math.sin(an)), e1 = f.t.clone();
      malla.revolucion({ p: f.p.clone().addScaledVector(n, radio * 0.99), t: n, a: e1, b: n.clone().cross(e1) }, [[0.0075, 0], [0.0075, 0.004], [0.005, 0.006], [0, 0.006]], 6, METAL.medio, true);
    }
  }
  const fTerm = (m, largo) => malla.revolucion(m, [[0, 0, METAL.oscuro], [radio * 1.16, 0, METAL.medio], [radio * 1.24, 0.008, METAL.medio], [radio * 1.24, largo * 0.42, METAL.goma, emi], [radio * 1.24, largo * 0.56, METAL.medio], [radio * 1.24, largo - 0.008], [radio * 1.16, largo, METAL.medio], [radio * 0.9, largo]], seg, METAL.medio);
  fTerm(cam.en(0), 0.075); fTerm(invertir(cam.en(L)), 0.075);
  for (const c of cam.codos) if (c.R < radio * 1.1) rotula(malla, cam.en(c.s), radio, seg, METAL.base);

  // el blindaje recibe la luz de los pulsos en los labios de las ranuras
  const g = malla.geometria(), aS = new Float32Array(g.attributes.position.count); for (let i = 0; i < aS.length; i++) aS[i] = g.attributes.uv.getX(i) / 1.6;
  g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  const blindaje = new THREE.Mesh(g, materialMetal({ entorno, textura: tx.metal, rugosidad: 0.55, uniforms: u, clave: 'conducto',
    vert: '\nvS = aS;', fragPars: 'varying float vS;\n' + GLSL_PULSOS,
    frag: 'if (vEmi.x > 0.0) { vec2 pe = pulsos(vS); totalEmissiveRadiance += rampaPlasma(smqTemp * 0.8 + 0.1) * vEmi.x * (0.05 * smqVivo + (pe.x * 0.55 + pe.y * 0.9) * (0.25 + 0.75 * smqPot)); }' }));
  const antes = blindaje.material.onBeforeCompile;
  blindaje.material.onBeforeCompile = sh => { antes(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;\nvarying float vS;'); };

  const plasma = new THREE.Mesh(geoTubo(cam, radio * 0.80, Math.max(12, seg >> 1), porCuarto), new THREE.ShaderMaterial({
    uniforms: u, toneMapped: false,
    vertexShader: CAB_VERT + 'attribute float aS; attribute vec2 aAng; attribute vec3 aTan;\nvarying float vS; varying vec2 vAng; varying float vNV;\nvoid main(){ vS = aS; vAng = aAng; vec4 mv = modelViewMatrix * vec4(position, 1.0); vNV = dot(normalize(normalMatrix * normal), normalize(-mv.xyz)); gl_Position = projectionMatrix * mv;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: CAB_FRAG + GLSL_PULSOS + /* glsl */`
uniform sampler2D smqRuido; uniform vec2 smqDesp;
varying float vS; varying vec2 vAng; varying float vNV;
void main(){
  #include <logdepthbuf_fragment>
  vec2 p = pulsos(vS);
  // filamentos trenzados que corren con el plasma
  float a = texture2D(smqRuido, vec2(vS * 0.9 - smqDesp.x, vAng.x * 0.16 + vS * 0.21)).r, b = texture2D(smqRuido, vec2(vS * 1.4 - smqDesp.y, vAng.y * 0.16 - vS * 0.17 + 0.5)).r;
  float fil = smoothstep(0.16, 0.5, a * b);
  float t = clamp(smqTemp * 0.75 + p.x * 0.18 + p.y * 0.35 + fil * 0.10, 0.0, 1.0);
  float br = 0.16 + 0.30 * fil + (0.30 + 1.0 * smqPot) * p.x * (0.55 + 0.75 * fil) + (0.6 + 1.7 * smqPot) * p.y;
  vec3 col = rampaPlasma(t) * br * (0.55 + 0.6 * clamp(vNV, 0.0, 1.0));
  col = mix(rampaPlasma(0.05) * 0.035 * (0.6 + 0.6 * fil), col, smqVivo);
  gl_FragColor = vec4(col, 1.0);
  ${FIN_FRAG}
}` }));
  group.add(blindaje, plasma);

  let fase = (L * 3.7) % 5, reloj = 0, libre = false;
  const ult = { potencia: 0.6, temperatura: 0.4, scram: 0, inestabilidad: 0 };
  return {
    group, longitud: L,
    update(dt, t, p) {
      if (p) for (const k in ult) if (p[k] !== undefined) ult[k] = p[k];
      reloj += dt;
      const pot = clamp01(ult.potencia), ine = clamp01(ult.inestabilidad), vivo = 1 - clamp01(ult.scram);
      const v = (0.35 + 2.6 * pot) * (1 + ine * 0.6 * Math.sin(reloj * 9.1) * Math.sin(reloj * 3.3)) * vivo;
      fase = (fase + v * dt) % 80;   // 64 pulsos × 1,25 m
      u.smqFase.value = fase; u.smqPot.value = pot; u.smqTemp.value = clamp01(ult.temperatura); u.smqInest.value = ine; u.smqVivo.value = vivo; u.smqTP.value = reloj % 600;
      u.smqDesp.value.set(fract(u.smqDesp.value.x + v * dt * 0.75), fract(u.smqDesp.value.y + v * dt * 1.0));
    },
    dispose() { if (libre) return; libre = true; liberar(group); soltarTexturas(); },
  };
}

/* =====================================================================================
   Partículas: cuadros sueltos (sin instancias) para que el modo rendimiento pueda recortar con drawRange
   ===================================================================================== */
function geoParticulas(n, semilla) {
  const rnd = azar(semilla), g = new THREE.BufferGeometry(), esq = new Float32Array(n * 12), a = new Float32Array(n * 16), b = new Float32Array(n * 16), idx = new Uint16Array(n * 6);
  for (let i = 0; i < n; i++) {
    const s = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
    for (let k = 0; k < 4; k++) {
      const v = i * 4 + k; esq[v * 3] = k === 1 || k === 2 ? 1 : -1; esq[v * 3 + 1] = k > 1 ? 1 : -1; esq[v * 3 + 2] = i / n;
      for (let c = 0; c < 4; c++) { a[v * 4 + c] = s[c]; b[v * 4 + c] = s[4 + c]; }
    }
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  g.setAttribute('position', new THREE.BufferAttribute(esq, 3)); g.setAttribute('aSem', new THREE.BufferAttribute(a, 4)); g.setAttribute('aSem2', new THREE.BufferAttribute(b, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);
  return g;
}
function mallaParticulas(geo, material, orden = 5) {
  const m = new THREE.Mesh(geo, material); m.renderOrder = orden; m.userData.rendimiento = { particulas: true }; m.raycast = () => {};
  return m;
}
const matParticulas = (uniforms, vertexShader, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, defines, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false, side: THREE.DoubleSide });
const _vp = new THREE.Vector4();
// tamaño de un píxel a 1 m de distancia, para que las gotas nunca bajen de un píxel (y no parpadeen)
const medirPixel = (malla, u) => { malla.onBeforeRender = (r, s, c) => { r.getCurrentViewport(_vp); u.smqPx.value = 2 / (c.projectionMatrix.elements[5] * Math.max(1, _vp.w)); }; };

// Trazo orientado por la velocidad: del rastro (q.y = -1) a la cabeza (q.y = 1)
const GLSL_TRAZO = /* glsl */`
uniform float smqPx;
vec4 trazo(vec3 p, vec3 v, float obturador, float ancho, vec2 q, out float atenua, out float rel){
  vec4 a = modelViewMatrix * vec4(p, 1.0), b = modelViewMatrix * vec4(p - v * obturador, 1.0);
  vec3 e = a.xyz - b.xyz; float l = length(e); e = l > 1e-5 ? e / l : vec3(0.0, 1.0, 0.0);
  vec3 lado = cross(e, normalize(a.xyz)); float ll = length(lado); lado = ll > 1e-3 ? lado / ll : vec3(1.0, 0.0, 0.0);
  float w = max(ancho, -a.z * smqPx * 0.85); atenua = min(1.0, ancho / w + 0.12); rel = l / (2.0 * w) + 1.0;
  vec3 c = mix(b.xyz, a.xyz, q.y * 0.5 + 0.5) + lado * w * q.x + e * w * q.y;
  return projectionMatrix * vec4(c, 1.0);
}`;

/* ---------- Vapor: sprites con ruido erosionado, compartido por la fuga y la válvula de alivio ---------- */
const FRAG_VAPOR = CAB_FRAG + /* glsl */`
uniform sampler2D smqRuido; uniform float smqTecho;
varying vec2 vQ; varying vec4 vDat; varying vec3 vTono; varying float vY;
void main(){
  #include <logdepthbuf_fragment>
  float r = dot(vQ, vQ); if (r > 1.0 || vDat.x < 0.002) discard;
  r = sqrt(r);
  vec2 uv = vQ * 0.17 + vec2(vDat.y, vDat.y * 7.13);
  float n = texture2D(smqRuido, uv + vec2(0.0, vDat.z * 0.07)).b, m = texture2D(smqRuido, uv * 2.6 + vec2(vDat.z * 0.13, 0.3)).b;
  float d = n * 0.68 + m * 0.32, bola = 1.0 - smoothstep(0.0, 1.0, r);
  float a = smoothstep(0.30 + vDat.z * 0.12, 0.95, d * 0.62 + bola * 0.72) * smoothstep(1.0, 0.62, r);
  // luz falsa: el lado alto de cada voluta recibe la luz del techo
  float s = texture2D(smqRuido, uv + vec2(0.0, vDat.z * 0.07 + 0.03)).b;
  float luz = clamp(0.80 + (n - s) * 3.2 + vQ.y * 0.18, 0.42, 1.5);
  // desvanecido junto al suelo y al techo, para que el sprite no se corte
  a *= vDat.x * smoothstep(0.0, 0.16, vY) * smoothstep(0.0, 0.14, smqTecho - vY);
  gl_FragColor = vec4(vTono * luz * a, a * 0.62);
  ${FIN_FRAG}
}`;

/* =====================================================================================
   Depósito de refrigerante
   ===================================================================================== */
const FRAG_DEPOSITO = CAB_FRAG + GLSL_FLUIDO + /* glsl */`
uniform sampler2D smqRuido;
uniform float smqR, smqRc, smqY0, smqY1, smqYn, smqT, smqTemp, smqAgit, smqGiro, smqHay;
uniform vec3 smqDesp;
varying vec3 vPos, vCam;
float ola(vec2 p){
  float a = sin(p.x * 11.0 + smqT * 1.7) * sin(p.y * 9.0 - smqT * 1.35) + 0.5 * sin(dot(p, vec2(17.0, -21.0)) + smqT * 3.1);
  float n = textureLod(smqRuido, p * 0.8 + vec2(smqT * 0.031, -smqT * 0.023), 1.0).b - 0.5;
  return a * (0.0016 + 0.010 * smqAgit) + n * (0.010 + 0.045 * smqAgit) + dot(p, vec2(cos(smqT * 1.9), sin(smqT * 1.6))) * 0.045 * smqAgit;
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 P = vPos, d = normalize(vPos - vCam);
  float A = max(dot(d.xz, d.xz), 1e-4), B = dot(P.xz, d.xz);
  float tF = -2.0 * B / A; bool pared = true;
  float tY = d.y > 0.0 ? (smqY1 - P.y) / max(d.y, 1e-4) : (smqY0 - P.y) / min(d.y, -1e-4);
  if (tY < tF) { tF = tY; pared = false; }
  float C = dot(P.xz, P.xz) - smqRc * smqRc, D = B * B - A * C, colu = 0.0;
  if (D > 0.0) { float tc = (-B - sqrt(D)) / A; if (tc > 0.0 && tc < tF) { tF = tc; pared = false; colu = 1.0; } }
  // corte con la superficie, afinado dos veces con la altura de la ola en ese punto
  float yP = smqYn + ola(P.xz), dP = P.y - yP; bool arriba = dP > 0.0;
  float tS = -1.0, dy = abs(d.y) < 1e-4 ? 1e-4 : d.y;
  float ts = (smqYn - P.y) / dy;
  for (int i = 0; i < 2; i++) ts = (smqYn + ola(P.xz + d.xz * clamp(ts, 0.0, tF)) - P.y) / dy;
  if (ts > 0.0 && ts < tF) tS = ts;
  float t0 = 0.0, t1 = tF;
  if (arriba) { if (tS < 0.0) t1 = 0.0; else t0 = tS; } else if (tS > 0.0) t1 = tS;
  float len = max(0.0, t1 - t0) * smqHay / smqR;    // en radios

  vec3 c = tinte(smqTemp), claro = mix(c, vec3(1.0), 0.45), col = vec3(0.0);
  float cg = cos(smqGiro), sg = sin(smqGiro), dt = len / float(PASOS), rec = 0.0;
  float huella = max(length(fwidth(vPos)), 1e-4), lod = clamp(log2(huella * 1.1 * 256.0), 0.0, 6.0);
  float altoN = max(smqYn - smqY0, 0.05);
  for (int i = 0; i < PASOS; i++) {
    float t = (t0 + (float(i) + 0.5) * dt * smqR); vec3 p = P + d * t; vec2 g = vec2(cg * p.x - sg * p.z, sg * p.x + cg * p.z);
    float a = textureLod(smqRuido, vec2(p.y * 0.42 - smqDesp.x, g.x * 0.62), lod).b, b = textureLod(smqRuido, vec2(p.y * 0.55 - smqDesp.y, g.y * 0.62 + 0.4), lod).b;
    float h = textureLod(smqRuido, vec2(g.x * 0.9 + p.y * 0.22, g.y * 0.9 - smqDesp.x) + 0.2, lod).g;
    float v = smoothstep(0.20, 0.42, a * b), rr = length(p.xz) / smqR;
    // luz: aro del fondo, columna central y un poco de luz que entra por la superficie
    float ef = exp(-(p.y - smqY0) * 2.6), es = exp(-max(0.0, smqYn - p.y) * 5.0), ec = exp(-rr * 3.2);
    float e = 0.085 + 0.50 * ef + 0.28 * es + 0.42 * ec;
    col += c * e * (0.42 + 1.35 * v + 0.9 * h * (0.4 + es)) * dt * exp(-rec * 0.55);
    rec += dt;
  }
  float alfa = 1.0 - exp(-len * 0.95);
  col *= 1.25;
  // paredes: cáusticas suaves en el vidrio del fondo
  vec3 F = P + d * tF; vec2 gF = vec2(cg * F.x - sg * F.z, sg * F.x + cg * F.z);
  if (len > 0.0 && t1 == tF && pared) {
    float cau = textureLod(smqRuido, vec2(gF.x * 1.1 + gF.y * 0.4, F.y * 1.1 - smqDesp.z), lod).g;
    col += claro * cau * (0.10 + 0.5 * exp(-(F.y - smqY0) * 1.8)) * exp(-len * 0.35);
  }
  // superficie libre vista desde arriba o desde abajo
  float px = huella * 1.2;
  if (tS > 0.0 && smqHay > 0.5) {
    vec2 s = P.xz + d.xz * tS; float h0 = ola(s);
    vec3 n = normalize(vec3(h0 - ola(s + vec2(0.012, 0.0)), 0.012, h0 - ola(s + vec2(0.0, 0.012))));
    float cosT = abs(dot(n, d)), fr = 0.03 + 0.97 * pow(1.0 - cosT, arriba ? 4.5 : 1.6);
    vec3 w = reflect(d, arriba ? n : -n);
    float tela = textureLod(smqRuido, vec2(cg * s.x - sg * s.y, sg * s.x + cg * s.y) * 1.6 + smqT * 0.013, lod).g;
    vec3 sup = arriba ? reflejo(w) * fr * 1.3 + claro * (0.10 + 0.38 * tela) : claro * (0.22 + 0.55 * tela) * (0.35 + fr) + reflejo(w) * 0.2;
    float at = arriba ? 1.0 : exp(-len * 0.45);
    col += sup * at; alfa = max(alfa, arriba ? 0.45 + 0.4 * fr : alfa);
  }
  // menisco: línea brillante donde la superficie toca el vidrio, delante y al fondo
  if (smqHay > 0.5) {
    float m1 = 1.0 - smoothstep(0.0025 + px * 0.3, 0.0055 + px * 1.5, abs(dP));
    col += claro * m1 * 0.95; alfa = max(alfa, m1 * 0.7);
    if (pared) { float dF = F.y - smqYn - ola(F.xz), m2 = 1.0 - smoothstep(0.002 + px * 0.4, 0.006 + px * 2.0, abs(dF)); col += claro * m2 * 0.5 * (arriba ? 1.0 : exp(-len * 0.6)); }
    // cara interior mojada por encima del nivel
    col += c * 0.05 * exp(-max(0.0, dP) * 9.0) * step(0.0, dP);
  }
  gl_FragColor = vec4(col, alfa * 0.86);
  ${FIN_FRAG}
}`;

export function crearDeposito({ radio = 0.5, altura = 2.3, entorno = null, calidad = 'alta' } = {}) {
  const group = new THREE.Group(); group.name = 'deposito';
  const tx = tomarTexturas(), seg = porCalidad(calidad, [22, 32, 48]), R = radio, y0 = 0.3, y1 = altura - 0.27, yMax = y1 - 0.09, rLiq = R * 0.955, rCol = 0.034;
  const eje = { p: new THREE.Vector3(), t: ARRIBA.clone(), a: new THREE.Vector3(1, 0, 0), b: new THREE.Vector3(0, 0, -1) };
  const enY = y => ({ ...eje, p: new THREE.Vector3(0, y, 0) });
  const M = METAL, m = new Malla(), aro = lin(PALETA.cian, 1.7), rebote = lin(PALETA.cian, 0.20);

  // base escalonada con aro luminoso, y tapa con cúpula y boquilla
  m.revolucion(eje, [
    [R * 1.10, 0, M.oscuro], [R * 1.10, 0.03, M.medio], [R * 1.08, 0.042, M.base], [R * 1.02, 0.05, M.oscuro], [R * 1.02, 0.225, M.base], [R * 1.075, 0.24, M.goma, aro], [R * 1.075, 0.248, M.medio], [R * 1.10, 0.254, M.medio], [R * 1.10, 0.288, M.claro],
    [R * 1.085, 0.30, M.base], [R * 1.012, 0.30, M.goma], [R * 1.012, 0.318, M.goma], [R * 1.0, 0.322, M.goma], [R * 0.95, 0.322, M.oscuro, rebote], [R * 0.95, y0, M.oscuro, rebote], [0, y0]], seg, M.base);
  const yt = y1;
  m.revolucion(enY(0), [
    [0, yt, M.oscuro, rebote], [R * 0.95, yt, M.goma], [R * 0.95, yt - 0.02, M.goma], [R * 1.012, yt - 0.02, M.goma], [R * 1.012, yt, M.base], [R * 1.085, yt, M.claro], [R * 1.10, yt + 0.012, M.medio], [R * 1.10, yt + 0.046, M.medio], [R * 1.075, yt + 0.052, M.goma, aro], [R * 1.075, yt + 0.060, M.base],
    [R * 1.03, yt + 0.066, M.base], [R * 1.03, yt + 0.105, M.claro], [R * 0.98, yt + 0.125, M.base], [R * 0.80, yt + 0.165, M.base], [R * 0.52, yt + 0.190, M.medio], [R * 0.27, yt + 0.198, M.medio], [0.1, yt + 0.2]], seg, M.base);
  // costillas de la base
  const nCost = 16;
  for (let i = 0; i < nCost; i++) {
    const g = (i + 0.5) / nCost * Math.PI * 2; if (Math.abs(((g - Math.PI * 1.5 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.36) continue;   // hueco para la boquilla (+Z)
    const n = new THREE.Vector3(Math.cos(g), 0, -Math.sin(g)), l = ARRIBA.clone().cross(n);
    caja(m, new THREE.Vector3(0, 0.137, 0).addScaledVector(n, R * 1.03), l, ARRIBA, n, 0.012, 0.085, R * 0.03, M.base);
  }
  m.tornillos(eje, R * 1.052, 24, 0.30, 0.0095, 0.009, M.tornillo); m.tornillos(enY(yt), R * 1.052, 24, 0, 0.0095, 0.009, M.tornillo, true);
  // tirantes verticales con tuercas
  for (let i = 0; i < 6; i++) {
    const g = (i + 0.5) / 6 * Math.PI * 2, p = new THREE.Vector3(Math.cos(g) * R * 1.055, 0.3, -Math.sin(g) * R * 1.055), f = { ...eje, p };
    m.revolucion(f, [[0.0085, 0, M.claro], [0.0085, yt - 0.3]], 10, M.claro); m.revolucion(f, [[0.017, 0, M.medio], [0.017, 0.022], [0.012, 0.026], [0.0085, 0.026]], 6, M.medio, true);
    m.revolucion({ ...eje, p: p.clone().setY(yt) , t: ARRIBA.clone().negate(), b: new THREE.Vector3(0, 0, 1) }, [[0.017, 0, M.medio], [0.017, 0.022], [0.012, 0.026], [0.0085, 0.026]], 6, M.medio, true);
  }
  // columna central: tubo buzo con lámpara y discos perforados
  const lam = lin(PALETA.cian, 0.95), col = [[rCol * 0.8, y0, M.medio]];
  const nD = 5; for (let i = 0; i < nD; i++) {
    const a = y0 + 0.06 + (y1 - y0 - 0.12) * i / nD, b = y0 + 0.06 + (y1 - y0 - 0.12) * (i + 1) / nD;
    col.push([rCol, a, M.claro], [rCol, a + 0.03, M.goma, lam], [rCol * 0.72, a + 0.034, M.goma, lam], [rCol * 0.72, b - 0.004, M.claro], [rCol, b, M.claro]);
  }
  col.push([rCol, y1 - 0.06, M.medio], [rCol, y1]);
  m.revolucion(eje, col, 18, M.medio);

  // boquillas: inferior (frontal, +Z) y superior (sobre la cúpula)
  const rb = 0.066, conexiones = { inferior: { pos: new THREE.Vector3(0, 0.155, R * 1.10 + 0.05), dir: new THREE.Vector3(0, 0, 1) }, superior: { pos: new THREE.Vector3(0, altura, 0), dir: new THREE.Vector3(0, 1, 0) } };
  const nz = { p: new THREE.Vector3(0, 0.155, R * 0.96), t: new THREE.Vector3(0, 0, 1), a: new THREE.Vector3(0, 1, 0), b: new THREE.Vector3(-1, 0, 0) }; nz.b.copy(nz.t).cross(nz.a);
  const zb = R * 0.14 + 0.05;
  m.revolucion(nz, [[rb * 1.5, 0, M.medio], [rb * 1.5, R * 0.075, M.claro], [rb * 1.35, R * 0.09, M.base], [rb * 1.1, R * 0.10, M.base], [rb * 1.1, zb - 0.02, M.medio], [0.112, zb - 0.02, M.claro], [0.115, zb - 0.016, M.medio], [0.115, zb - 0.003, M.claro], [0.112, zb, M.oscuro], [0, zb]], seg >> 1, M.medio);
  m.tornillos(nz, 0.093, 8, zb - 0.02, 0.008, 0.007, M.tornillo, true, 0.5);
  const ys = yt + 0.19;
  m.revolucion(enY(0), [[0.1, ys, M.medio], [0.1, ys + 0.012, M.base], [rb * 1.12, ys + 0.022, M.base], [rb * 1.12, altura - 0.022, M.medio], [0.112, altura - 0.022, M.claro], [0.115, altura - 0.018, M.medio], [0.115, altura - 0.004, M.claro], [0.112, altura, M.oscuro], [0, altura]], seg >> 1, M.medio);
  m.tornillos(enY(altura - 0.022), 0.093, 8, 0, 0.008, 0.007, M.tornillo, true, 0.5);
  // soporte de la regleta de nivel
  const gR = Math.PI * 0.5 - 0.62, nR = new THREE.Vector3(Math.cos(gR), 0, Math.sin(gR)), lR = ARRIBA.clone().cross(nR), hR = yMax - y0, rR = R * 1.0;
  for (const y of [y0 + 0.045, yMax - 0.02]) caja(m, new THREE.Vector3(0, y, 0).addScaledVector(nR, rR + 0.03), lR, ARRIBA, nR, 0.05, 0.01, 0.022, M.medio);
  const metal = new THREE.Mesh(m.geometria(), materialMetal({ entorno, textura: tx.metal, rugosidad: 0.48 }));

  // líquido y vidrio comparten forma: solo la pared, porque base y tapa son opacas
  const pared = (r, a, b) => { const g = new THREE.CylinderGeometry(r, r, b - a, seg, 1, true); g.translate(0, (a + b) / 2, 0); const n = g.attributes.position.count, tg = new Float32Array(n * 3); for (let i = 0; i < n; i++) tg[i * 3 + 1] = 1; g.setAttribute('aTan', new THREE.BufferAttribute(tg, 3)); return g; };
  const u = {
    smqRuido: { value: tx.ruido }, smqR: { value: rLiq }, smqRc: { value: rCol }, smqY0: { value: y0 }, smqY1: { value: y1 }, smqYn: { value: yMax }, smqT: { value: 0 }, smqTemp: { value: 0 }, smqAgit: { value: 0.1 }, smqGiro: { value: 0 }, smqHay: { value: 1 }, smqDesp: { value: new THREE.Vector3() },
  };
  const liquido = new THREE.Mesh(pared(rLiq, y0, y1), new THREE.ShaderMaterial({
    uniforms: u, defines: { PASOS: porCalidad(calidad, [4, 8, 14]) },
    vertexShader: CAB_VERT + 'varying vec3 vPos, vCam;\nvoid main(){ vPos = position; vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: FRAG_DEPOSITO, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false,
  })); liquido.renderOrder = 1;
  const vidrio = new THREE.Mesh(pared(R, y0, y1), materialVidrio([0.55, 0.66, 1.0])); vidrio.renderOrder = 3;

  // burbujas que suben desde el aro del fondo hasta la superficie
  const nB = porCalidad(calidad, [24, 56, 110]);
  const ub = { smqT: u.smqT, smqYn: u.smqYn, smqY0: u.smqY0, smqR: u.smqR, smqTemp: u.smqTemp, smqAct: { value: 0.3 }, smqGiro: u.smqGiro };
  const burbujas = mallaParticulas(geoParticulas(nB, 31), matParticulas(ub, CAB_VERT + /* glsl */`
attribute vec4 aSem, aSem2;
uniform float smqT, smqYn, smqY0, smqR, smqAct, smqGiro;
varying vec2 vQ; varying float vA;
void main(){
  float alto = max(smqYn - smqY0 - 0.02, 0.0), v = mix(0.16, 0.34, aSem.x) * (0.6 + 0.8 * aSem.z), T = max(alto / v, 0.05);
  float e = fract(smqT / T + aSem.y), y = smqY0 + 0.02 + e * alto;
  float r = smqR * (0.10 + 0.78 * sqrt(aSem2.x)), g = aSem2.y * 6.2832 + smqGiro * (1.3 - 0.5 * aSem2.x) + sin(smqT * 0.7 + aSem.w * 20.0) * 0.15;
  vec3 p = vec3(cos(g) * r, y, sin(g) * r) + vec3(sin(y * 21.0 + aSem.w * 40.0), 0.0, cos(y * 17.0 + aSem.z * 40.0)) * 0.009;
  float tam = mix(0.0035, 0.012, aSem2.z * aSem2.z) * (0.75 + 0.5 * e);
  // luz que queda tras atravesar el líquido desde el vidrio hasta la burbuja
  vec3 cam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz, d = normalize(p - cam);
  float A = max(dot(d.xz, d.xz), 1e-3), B = dot(p.xz, d.xz), C = dot(p.xz, p.xz) - smqR * smqR, dist = (B + sqrt(max(B * B - A * C, 0.0))) / A;
  vA = exp(-dist / smqR * 0.75) * step(aSem2.w, smqAct) * step(0.06, alto) * smoothstep(0.0, 0.04, e) * smoothstep(1.0, 0.985, e);
  vQ = position.xy;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += position.xy * tam;
  gl_Position = vA > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`, CAB_FRAG + GLSL_FLUIDO + /* glsl */`
uniform float smqTemp;
varying vec2 vQ; varying float vA;
void main(){
  #include <logdepthbuf_fragment>
  float r = length(vQ); if (r > 1.0) discard;
  float aro = smoothstep(0.45, 0.86, r) * smoothstep(1.0, 0.90, r), pto = smoothstep(0.30, 0.0, length(vQ - vec2(-0.32, 0.36)));
  vec3 c = mix(tinte(smqTemp), vec3(1.0), 0.5);
  gl_FragColor = vec4(c * (aro * 1.15 + pto * 1.5 + 0.10) * vA, 0.12 * vA);
  ${FIN_FRAG}
}`), 2);
  burbujas.geometry.boundingSphere.set(new THREE.Vector3(0, (y0 + y1) / 2, 0), Math.hypot(R, (y1 - y0) / 2) + 0.05);

  // regleta: marcas en un lienzo y columna luminosa que sigue al nivel
  const { textura: tMarcas, soltar } = texturaRegleta();
  const ur = { smqMapa: { value: tMarcas }, smqNivel: { value: 1 }, smqTemp: u.smqTemp, smqT: u.smqT };
  const regleta = new THREE.Mesh(new THREE.PlaneGeometry(0.105, hR), new THREE.ShaderMaterial({
    uniforms: ur, toneMapped: false,
    vertexShader: CAB_VERT + 'varying vec2 vUv;\nvoid main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: CAB_FRAG + GLSL_FLUIDO + /* glsl */`
uniform sampler2D smqMapa; uniform float smqNivel, smqTemp, smqT; varying vec2 vUv;
void main(){
  #include <logdepthbuf_fragment>
  vec3 m = texture2D(smqMapa, vUv).rgb, c = tinte(smqTemp);
  float w = fwidth(vUv.y), lleno = smoothstep(w, -w, vUv.y - smqNivel), x = (vUv.x - 0.19) / 0.11;
  float tubo = m.g, brillo = exp(-x * x * 1.6);
  vec3 col = vec3(0.012, 0.009, 0.026) + m.r * vec3(0.52, 0.46, 0.82) * mix(0.62, 1.15, lleno);
  col = mix(col, mix(vec3(0.010, 0.008, 0.022), mix(c, vec3(1.0), 0.22 * brillo) * (0.45 + 0.75 * brillo) * (0.92 + 0.08 * sin(vUv.y * 60.0 - smqT * 3.0)), lleno), tubo);
  float dn = abs(vUv.y - smqNivel);
  col += mix(c, vec3(1.0), 0.5) * smoothstep(0.0035 + w, 0.0015, dn) * step(0.06, vUv.x) * step(vUv.x, 0.60) * 1.5;
  col += m.b * vec3(0.16, 0.13, 0.30);
  gl_FragColor = vec4(col, 1.0);
  ${FIN_FRAG}
}` }));
  regleta.position.copy(nR).multiplyScalar(rR + 0.056).setY((y0 + yMax) / 2); regleta.rotation.y = Math.atan2(nR.x, nR.z);

  // resplandor del líquido en el suelo
  const uh = { smqTemp: u.smqTemp, smqB: { value: 1 }, smqR0: { value: R * 1.08 / (R * 2.3) } };
  const halo = new THREE.Mesh(new THREE.CircleGeometry(R * 2.3, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: uh, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: CAB_VERT + 'varying vec2 vUv;\nvoid main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: CAB_FRAG + GLSL_FLUIDO + 'uniform float smqTemp, smqB, smqR0; varying vec2 vUv;\nvoid main(){\n#include <logdepthbuf_fragment>\nfloat r = length(vUv), f = clamp((1.0 - r) / (1.0 - smqR0), 0.0, 1.0);\ngl_FragColor = vec4(tinte(smqTemp) * f * f * 0.20 * smqB, 0.0);' + FIN_FRAG + '}',
  })); halo.position.y = 0.004; halo.renderOrder = 0;
  group.add(halo, metal, regleta, liquido, burbujas, vidrio);

  let reloj = radio * 17, nivelS = null, libre = false;
  const ult = { nivel: 1, caudal: 0.5, temperatura: 0.1, agitacion: 0.1 };
  return {
    group, conexiones,
    update(dt, t, p) {
      if (p) for (const k in ult) if (p[k] !== undefined) ult[k] = p[k];
      reloj += dt;
      const n = clamp01(ult.nivel), q = clamp01(ult.caudal), ag = clamp01(ult.agitacion);
      nivelS = nivelS === null ? n : suavizar(nivelS, n, dt, 0.4);
      u.smqT.value = reloj; u.smqYn.value = y0 + nivelS * (yMax - y0); u.smqHay.value = nivelS > 0.004 ? 1 : 0; ur.smqNivel.value = nivelS;
      u.smqTemp.value = clamp01(ult.temperatura); u.smqAgit.value = suavizar(u.smqAgit.value, ag, dt, 0.5);
      u.smqGiro.value = (u.smqGiro.value + dt * (0.05 + 0.75 * q + 0.4 * ag)) % 6.2831853;
      const d = u.smqDesp.value; d.set(fract(d.x + dt * (0.012 + 0.07 * q)), fract(d.y + dt * (0.017 + 0.10 * q)), fract(d.z + dt * (0.02 + 0.05 * q)));
      ub.smqAct.value = 0.12 + 0.42 * q + 0.5 * ag + 0.3 * Math.max(0, ult.temperatura - 0.6);
      burbujas.visible = nivelS > 0.03; uh.smqB.value = 0.25 + 0.75 * nivelS;
      metal.material.userData.u.smqEmi.value.setScalar(0.45 + 0.55 * Math.min(1, nivelS * 3));
    },
    dispose() { if (libre) return; libre = true; soltar(); liberar(group); soltarTexturas(); },
  };
}
// Caja orientada (ejes x, y, z unitarios y semiejes) añadida a una malla
function caja(m, c, x, y, z, hx, hy, hz, color, emi = NEGRO) {
  const p = new THREE.Vector3(), eje = [[x, hx], [y, hy], [z, hz]];
  for (let k = 0; k < 3; k++) for (const s of [1, -1]) {
    const [n, hn] = eje[k], [a, ha] = eje[(k + 1) % 3], [b, hb] = eje[(k + 2) % 3], nn = n.clone().multiplyScalar(s), base = m.p.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.v(p.copy(c).addScaledVector(n, s * hn).addScaledVector(a, i * ha).addScaledVector(b, j * hb), nn, (i * ha + j * hb) * 3, j * hb * 3, color, emi);
    if (s * (x.clone().cross(y).dot(z)) > 0) m.cuad(base, base + 1, base + 2, base + 3); else m.cuad(base, base + 3, base + 2, base + 1);
  }
}
// Lienzo de la regleta: R = marcas y cifras, G = tubo de nivel, B = marco
function texturaRegleta() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 1536;
  const g = c.getContext('2d'), W = c.width, H = c.height, t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  let vivo = true;
  const pintar = () => {
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#0f0'; g.beginPath(); g.roundRect(W * 0.12, 6, W * 0.14, H - 12, W * 0.07); g.fill();
    g.strokeStyle = '#00f'; g.lineWidth = 5; g.strokeRect(2.5, 2.5, W - 5, H - 5);
    g.fillStyle = '#f00'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '600 30px "JetBrains Mono", ui-monospace, monospace';
    for (let i = 0; i <= 50; i++) {
      const y = Math.round(H - i / 50 * H), l = i % 5 === 0 ? 26 : 12; if (i === 0 || i === 50) continue;
      g.fillRect(W * 0.33, y - (i % 5 ? 1.5 : 2.5), l, i % 5 ? 3 : 5);
      if (i % 5 === 0) g.fillText(String(i * 2), W - 10, y + 1);
    }
    t.needsUpdate = true;
  };
  pintar();
  const fuente = '600 30px "JetBrains Mono"';
  if (document.fonts && !document.fonts.check(fuente)) document.fonts.load(fuente).then(() => { if (vivo) pintar(); }, () => {});
  return { textura: t, soltar: () => { vivo = false; } };
}

/* =====================================================================================
   Fuga de refrigerante a presión: chorro, vapor y charco
   ===================================================================================== */
const VERT_GOTAS = CAB_VERT + GLSL_RUIDO + GLSL_TRAZO + /* glsl */`
attribute vec4 aSem, aSem2;
uniform float smqT, smqIni, smqFin, smqInt, smqVida, smqVel;
uniform vec3 smqOri, smqDir;
varying vec2 vQ; varying float vA, vRel, vCal;
const float G = 9.81;
void main(){
  float f = smqT / smqVida + aSem.x, tau = fract(f) * smqVida, nac = smqT - tau;
  vec3 h = hash33(vec3(aSem.y * 71.3, aSem.z * 53.7, mod(floor(f), 97.0) * 1.7) + 3.1), k = hash33(vec3(aSem.w * 61.7, mod(floor(f), 89.0) * 2.3, aSem2.x * 43.1) + 7.7);
  vec3 e1 = normalize(abs(smqDir.y) < 0.95 ? cross(smqDir, vec3(0.0, 1.0, 0.0)) : cross(smqDir, vec3(1.0, 0.0, 0.0))), e2 = cross(smqDir, e1);
  // abanico: un haz apretado y gotas sueltas más abiertas
  float fino = step(aSem2.y, 0.62), an = h.x * 6.2831853, ra = sqrt(h.y) * mix(0.30, 0.085, fino);
  vec3 v = normalize(smqDir + e1 * cos(an) * ra * 1.35 + e2 * sin(an) * ra * 0.8) * smqVel * mix(0.62, 1.06, mix(h.z, sqrt(h.z), fino));
  float y0 = max(smqOri.y, 0.02), tg = (v.y + sqrt(v.y * v.y + 2.0 * G * y0)) / G;
  vec3 p, vel; float ancho = mix(0.0022, 0.0062, aSem2.z * aSem2.z), a = 1.0, obt = 0.020; vCal = fino;
  if (tau < tg) {
    p = smqOri + v * tau; p.y -= 0.5 * G * tau * tau; vel = v; vel.y -= G * tau;
    a = smoothstep(0.0, 0.015, tau) * mix(1.0, 0.72, tau / tg);
  } else {
    // salpicadura: corona de gotitas al tocar el suelo
    float ts = tau - tg, gi = k.x * 6.2831853; vec3 vs = vec3(cos(gi), 0.0, sin(gi)) * mix(0.25, 1.15, k.y) + vec3(v.x, 0.0, v.z) * 0.10; vs.y = mix(0.55, 1.9, k.z * k.z);
    p = smqOri + v * tg; p.y = 0.006; p += vs * ts; p.y -= 0.5 * G * ts * ts; vel = vs; vel.y -= G * ts;
    a = step(0.0, p.y) * step(aSem2.w, 0.6) * 0.9; ancho *= 0.62; obt = 0.026; vCal = 0.0;
  }
  a *= step(smqIni, nac) * step(nac, smqFin) * step(aSem.w, smqInt * 0.9 + 0.1);
  float at; vQ = position.xy;
  gl_Position = trazo(p, vel, obt, ancho, position.xy, at, vRel); vA = a * at;
  if (a <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;
const FRAG_GOTAS = CAB_FRAG + /* glsl */`
varying vec2 vQ; varying float vA, vRel, vCal;
void main(){
  #include <logdepthbuf_fragment>
  // cápsula: cabeza redonda y brillante, rastro que se apaga
  float y = (vQ.y * 0.5 + 0.5) * vRel, yc = clamp(y, 0.5, max(0.5, vRel - 0.5)); vec2 q = vec2(vQ.x, (y - yc) * 2.0);
  float r = dot(q, q); if (r > 1.0) discard;
  float nuc = 1.0 - r, cab = mix(0.35, 1.0, smoothstep(0.0, 1.0, y / vRel));
  vec3 c = mix(vec3(0.10, 0.62, 1.0), vec3(0.72, 0.95, 1.0), nuc * nuc * (0.45 + 0.4 * vCal));
  float a = vA * nuc * cab;
  gl_FragColor = vec4(c * a * 1.55, a * 0.35);
  ${FIN_FRAG}
}`;

const VERT_VAPOR_FUGA = CAB_VERT + GLSL_RUIDO + /* glsl */`
attribute vec4 aSem, aSem2;
uniform float smqT, smqIni, smqFin, smqInt, smqVel, smqTecho, smqCharco, smqRCh;
uniform vec3 smqOri, smqDir, smqCentro;
varying vec2 vQ; varying vec4 vDat; varying vec3 vTono; varying float vY;
void main(){
  bool suelo = aSem2.w > 0.68;     // un tercio del vapor sale del charco
  float T = suelo ? mix(2.2, 3.8, aSem.x) : mix(1.3, 3.1, aSem.x), f = smqT / T + aSem.y, e = fract(f), tau = e * T, nac = smqT - tau;
  vec3 h = hash33(vec3(aSem.z * 71.3, aSem.w * 53.7, mod(floor(f), 97.0) * 1.7) + 1.3) * 2.0 - 1.0;
  vec3 p; float tam, a; vec3 lav = vec3(0.60, 0.55, 0.86), cian = vec3(0.30, 0.70, 0.95);
  if (!suelo) {
    float v = smqVel * mix(0.35, 0.75, aSem2.x), k = 2.7, l = v * (1.0 - exp(-k * tau)) / k;
    p = smqOri + (smqDir + h * vec3(0.20, 0.16, 0.20)) * l;
    p.y += 0.16 * tau * tau + 0.10 * tau - 0.10 * l * step(0.0, -smqDir.y);
    p.xz += vec2(sin(tau * 1.3 + aSem.z * 20.0), cos(tau * 1.1 + aSem.w * 20.0)) * 0.10 * tau;
    tam = 0.035 + 0.40 * (1.0 - exp(-1.05 * tau)) * mix(0.75, 1.2, aSem2.y);
    a = smoothstep(0.0, 0.05, e) * pow(1.0 - e, 1.6) * mix(0.95, 0.5, smoothstep(0.0, 0.5, tau)) * step(smqIni, nac) * step(nac, smqFin) * step(aSem2.z, smqInt * 0.8 + 0.2);
    vTono = mix(mix(cian, vec3(0.85, 0.95, 1.0), 0.4), lav, smoothstep(0.0, 0.7, tau));
  } else {
    float r = sqrt(abs(h.x)) * smqRCh * 0.85, g = h.y * 3.1415927;
    p = smqCentro + vec3(cos(g) * r, 0.02, sin(g) * r); p.y += 0.22 * tau + 0.05 * tau * tau;
    p.xz += vec2(sin(tau * 0.9 + aSem.z * 20.0), cos(tau * 0.8 + aSem.w * 20.0)) * 0.09 * tau;
    tam = 0.10 + 0.26 * e; a = smoothstep(0.0, 0.25, e) * (1.0 - e) * 0.34 * smqCharco;
    vTono = mix(cian * 0.7, lav, smoothstep(0.0, 0.5, e));
  }
  p.y = clamp(p.y, tam * 0.25, smqTecho - tam * 0.22);
  float an = aSem2.x * 6.2831853 + tau * (aSem2.y - 0.5) * 0.9, c = cos(an), s = sin(an);
  vec2 o = mat2(c, s, -s, c) * position.xy * tam;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += o;
  vQ = position.xy; vDat = vec4(a * smoothstep(0.12, 0.5, -mv.z), aSem.z, e, 0.0); vY = p.y + o.y;
  gl_Position = a > 0.001 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;

const FRAG_CHARCO = CAB_FRAG + GLSL_FLUIDO + GLSL_RUIDO + /* glsl */`
uniform sampler2D smqRuido; uniform float smqT, smqCharco, smqSeco, smqLluvia, smqRadio; uniform vec2 smqEst;
varying vec2 vP; varying vec3 vMun;
void main(){
  #include <logdepthbuf_fragment>
  // borde irregular: distancia elíptica más dos octavas de ruido
  vec2 e = vec2(dot(vP, smqEst), dot(vP, vec2(-smqEst.y, smqEst.x))) * vec2(0.80, 1.12);
  float n = texture2D(smqRuido, vP * 0.34 + 0.21).b - 0.5, m = texture2D(smqRuido, vP * 1.1 + 0.63).b - 0.5;
  float rad = smqRadio * sqrt(smqCharco), dd = length(e) + n * 0.62 * rad + m * 0.13;
  float borde = rad - dd, w = fwidth(dd);
  float islas = smoothstep(smqSeco * 1.25 - 0.25, smqSeco * 1.25 - 0.13, 0.5 + n * 0.9 + m * 0.35 + borde * 0.35);
  float forma = smoothstep(-w, 0.012 + w, borde) * islas; if (forma < 0.004) discard;
  // ondas: rizado suave y anillos donde caen las gotas
  float rz = 0.0; vec2 gr = vec2(0.0);
  for (int i = 0; i < 6; i++) {
    float f = smqT * 1.55 + float(i) * 0.618, id = floor(f), k = fract(f); vec3 h = hash33(vec3(id, float(i) * 7.1, 2.0));
    vec2 c = (h.xy - 0.5) * rad * vec2(0.9), v = vP - c; float d = length(v), x = (d - k * 0.34) / 0.022, am = exp(-x * x) * (1.0 - k) * (1.0 - k);
    rz += am; gr += v / max(d, 0.01) * am * -x;
  }
  rz *= smqLluvia; gr *= smqLluvia;
  vec2 b = vec2(texture2D(smqRuido, vP * 0.8 + smqT * 0.021).b, texture2D(smqRuido, vP * 0.8 + vec2(0.4, -smqT * 0.019)).b) - 0.5;
  vec3 N = normalize(vec3(b.x * 0.22 + gr.x * 0.35, 1.0, b.y * 0.22 + gr.y * 0.35)), V = normalize(vMun - cameraPosition);
  float fr = 0.03 + 0.97 * pow(1.0 - clamp(-dot(N, V), 0.0, 1.0), 4.0), hondo = smoothstep(0.0, 0.35, borde);
  float ca = texture2D(smqRuido, vP * 0.75 + b * 0.10 + vec2(smqT * 0.017, 0.0)).g, cb = texture2D(smqRuido, vP * 1.15 - b * 0.10 - vec2(0.0, smqT * 0.023)).g;
  vec3 c = vec3(0.05, 0.62, 1.0), claro = vec3(0.55, 0.92, 1.0);
  vec3 col = c * (0.10 + 0.24 * hondo) + claro * sqrt(ca * cb + 0.001) * 0.42 * (0.35 + 0.65 * hondo) + claro * rz * 0.42;
  col += claro * smoothstep(0.03 + w, 0.0, borde) * smoothstep(-w, 0.004, borde) * 0.40;
  col += reflejo(reflect(V, N)) * (0.10 + fr);
  gl_FragColor = vec4(col * forma, forma * (0.50 + 0.28 * hondo));
  ${FIN_FRAG}
}`;

export function crearFuga({ calidad = 'alta', techo = 3 } = {}) {
  const group = new THREE.Group(); group.name = 'fuga'; group.visible = false;
  const tx = tomarTexturas(), RCH = 0.95;
  const ori = new THREE.Vector3(0, 1.5, 0), dir = new THREE.Vector3(0, -1, 0), centro = new THREE.Vector3();
  const u = { smqT: { value: 0 }, smqIni: { value: 1e6 }, smqFin: { value: 1e9 }, smqInt: { value: 0 }, smqVel: { value: 5 }, smqVida: { value: 1.2 }, smqOri: { value: ori }, smqDir: { value: dir }, smqPx: { value: 0.002 }, smqRuido: { value: tx.ruido }, smqTecho: { value: techo }, smqCharco: { value: 0 }, smqRCh: { value: 0 }, smqCentro: { value: centro } };
  const gotas = mallaParticulas(geoParticulas(porCalidad(calidad, [240, 560, 1050]), 5), matParticulas(u, VERT_GOTAS, FRAG_GOTAS)); medirPixel(gotas, u);
  const vapor = mallaParticulas(geoParticulas(porCalidad(calidad, [30, 60, 104]), 9), matParticulas(u, VERT_VAPOR_FUGA, FRAG_VAPOR));
  const uc = { smqRuido: u.smqRuido, smqT: u.smqT, smqCharco: u.smqCharco, smqSeco: { value: 0 }, smqLluvia: { value: 0 }, smqRadio: { value: RCH }, smqEst: { value: new THREE.Vector2(1, 0) } };
  const charco = new THREE.Mesh(new THREE.PlaneGeometry(RCH * 3.4, RCH * 3.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: uc, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: CAB_VERT + 'varying vec2 vP; varying vec3 vMun;\nvoid main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vMun = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;\n#include <logdepthbuf_vertex>\n}', fragmentShader: FRAG_CHARCO,
  })); charco.renderOrder = 0; charco.position.y = 0.006; charco.raycast = () => {};
  group.add(charco, gotas, vapor);

  const VEL = 5.6;   // m/s a plena presión
  function recolocar() {
    // vuelo del chorro medio: dónde cae y cuánto tarda la gota más lenta
    const vy = dir.y * VEL * 0.85, tg = (vy + Math.sqrt(vy * vy + 2 * GRAVEDAD * Math.max(0.02, ori.y))) / GRAVEDAD, vh = VEL * 0.85 * tg;
    centro.set(ori.x + dir.x * vh, 0, ori.z + dir.z * vh); charco.position.set(centro.x, 0.006, centro.z);
    const v1 = Math.max(0, dir.y + 0.3) * VEL * 1.06; u.smqVida.value = Math.min(2.2, (v1 + Math.sqrt(v1 * v1 + 2 * GRAVEDAD * ori.y)) / GRAVEDAD + 0.38);
    const h = Math.hypot(dir.x, dir.z); if (h > 0.05) uc.smqEst.value.set(dir.x / h, dir.z / h); else uc.smqEst.value.set(1, 0);
    for (const m of [gotas, vapor]) m.geometry.boundingSphere.set(new THREE.Vector3((ori.x + centro.x) / 2, techo / 2, (ori.z + centro.z) / 2), Math.hypot(techo / 2, vh / 2 + 1.2) + 0.4);
  }
  recolocar();
  let reloj = 0, activa = false, seco = 0, libre = false;
  return {
    group,
    setOrigen(pos, d) {
      ori.copy(pos); if (d && d.lengthSq() > 1e-8) dir.copy(d).normalize();
      recolocar(); u.smqCharco.value = 0; seco = 0; if (activa) u.smqIni.value = reloj;
    },
    update(dt, t, { intensidad = 0 } = {}) {
      const q = clamp01(intensidad), c = u.smqCharco;
      if (q > 0.001) {
        if (!activa) { activa = true; if (!group.visible) reloj = 0; u.smqIni.value = reloj; u.smqFin.value = 1e9; u.smqInt.value = q; group.visible = true; }
        u.smqInt.value = suavizar(u.smqInt.value, q, dt, 0.3);
        c.value = Math.min(0.35 + 0.65 * q, c.value + dt * (0.05 + 0.13 * q) * (1.15 - c.value) + dt * 0.02); seco = Math.max(0, seco - dt * 0.6);
      } else {
        if (!group.visible) return;
        if (activa) { activa = false; u.smqFin.value = reloj; }
        // tras cerrar la fuga el charco aguanta un momento, se encoge y se rompe en islas
        seco = Math.min(1, seco + dt / 17); c.value = Math.max(0, c.value - dt * 0.022 * (0.4 + seco));
      }
      reloj += dt; u.smqT.value = reloj; u.smqVel.value = VEL * (0.34 + 0.66 * Math.sqrt(u.smqInt.value)); u.smqRCh.value = RCH * Math.sqrt(c.value);
      uc.smqSeco.value = seco; uc.smqLluvia.value = suavizar(uc.smqLluvia.value, activa ? 0.35 + 0.65 * q : 0, dt, 0.5);
      gotas.visible = activa || reloj < u.smqFin.value + u.smqVida.value; charco.visible = c.value > 0.002 && seco < 0.995;
      vapor.visible = activa || reloj < u.smqFin.value + 3.9 || charco.visible;
      if (!activa && !charco.visible && !gotas.visible && !vapor.visible) { group.visible = false; c.value = 0; seco = 0; }
    },
    dispose() { if (libre) return; libre = true; liberar(group); soltarTexturas(); },
  };
}

/* =====================================================================================
   Penacho de la válvula de alivio
   ===================================================================================== */
// El chorro avanza frenándose y, si encuentra el techo, dobla y se extiende por debajo de él
const GLSL_PENACHO = /* glsl */`
uniform float smqT, smqIni, smqFin, smqInt, smqTecho; uniform vec3 smqOri, smqDir;
vec3 penacho(float l, vec3 h, float abre, float holgura, out vec3 tang){
  vec3 d = normalize(smqDir + h * abre), p = smqOri + d * l; tang = d;
  float tope = smqTecho - holgura;
  if (d.y > 0.05 && p.y > tope - 0.12) {
    float lt = max(0.0, (tope - smqOri.y) / d.y), x = l - lt, k = 0.12;
    float y = tope - k * log(1.0 + exp(-x * d.y / k));                 // esquina suave contra el techo
    vec2 r = d.xz + h.xz * 0.9; r = length(r) > 0.02 ? normalize(r) : vec2(1.0, 0.0);
    float a = k * log(1.0 + exp(x / k));
    p = vec3(smqOri.xz + d.xz * min(l, lt) + r * a * 0.8, y).xzy; tang = normalize(mix(d, vec3(r.x, 0.0, r.y), smoothstep(-0.05, 0.12, x)));
  }
  return p;
}`;
const VERT_VAPOR_ALIVIO = CAB_VERT + GLSL_RUIDO + GLSL_PENACHO + /* glsl */`
attribute vec4 aSem, aSem2;
varying vec2 vQ; varying vec4 vDat; varying vec3 vTono; varying float vY;
void main(){
  float T = mix(1.1, 3.0, aSem.x * aSem.x), f = smqT / T + aSem.y, e = fract(f), tau = e * T, nac = smqT - tau;
  vec3 h = hash33(vec3(aSem.z * 71.3, aSem.w * 53.7, mod(floor(f), 97.0) * 1.7) + 5.3) * 2.0 - 1.0, tg;
  float v = mix(4.2, 7.5, aSem2.x) * (0.4 + 0.6 * smqInt), k = 3.1, l = v * (1.0 - exp(-k * tau)) / k;
  float tam = 0.028 + 0.40 * (1.0 - exp(-1.5 * tau)) * mix(0.7, 1.2, aSem2.y) * (0.55 + 0.45 * smqInt);
  vec3 p = penacho(l, h, 0.13, 0.05 + tam * 0.30, tg);
  p.xz += vec2(sin(tau * 1.7 + aSem.z * 20.0), cos(tau * 1.4 + aSem.w * 20.0)) * 0.09 * tau; p.y -= 0.075 * tau * tau * step(smqTecho - 0.7, smqOri.y + l * smqDir.y);
  float a = smoothstep(0.0, 0.03, e) * pow(1.0 - e, 1.5) * mix(1.0, 0.46, smoothstep(0.0, 0.45, tau)) * step(smqIni, nac) * step(nac, smqFin) * step(aSem2.z, smqInt * 0.8 + 0.2);
  float an = aSem2.w * 6.2831853 + tau * (aSem2.y - 0.5) * 1.4, c = cos(an), s = sin(an);
  vec2 o = mat2(c, s, -s, c) * position.xy * tam;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += o;
  vQ = position.xy; vDat = vec4(a * smoothstep(0.12, 0.5, -mv.z), aSem.z, e, 0.0); vY = max(p.y + o.y, 0.3);
  vTono = mix(vec3(0.95, 0.94, 1.05), vec3(0.58, 0.53, 0.84), smoothstep(0.0, 0.5, tau));
  gl_Position = a > 0.001 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;
const VERT_CHORRO = CAB_VERT + GLSL_RUIDO + GLSL_PENACHO + GLSL_TRAZO + /* glsl */`
attribute vec4 aSem, aSem2;
varying vec2 vQ; varying float vA, vRel, vCal;
void main(){
  float T = mix(0.16, 0.42, aSem.x), f = smqT / T + aSem.y, e = fract(f), tau = e * T, nac = smqT - tau;
  vec3 h = hash33(vec3(aSem.z * 71.3, aSem.w * 53.7, mod(floor(f), 97.0) * 1.7) + 9.1) * 2.0 - 1.0, tg;
  float v = mix(6.0, 9.5, aSem2.x) * (0.45 + 0.55 * smqInt), k = 2.2, l = v * (1.0 - exp(-k * tau)) / k;
  vec3 p = penacho(l, h, 0.085, 0.03, tg);
  float a = smoothstep(0.0, 0.05, e) * pow(1.0 - e, 1.3) * step(smqIni, nac) * step(nac, smqFin) * step(aSem2.z, smqInt * 0.85 + 0.15), at;
  vQ = position.xy; gl_Position = trazo(p, tg * v * exp(-k * tau), 0.018, mix(0.0035, 0.009, aSem2.y), position.xy, at, vRel); vA = a * at; vCal = 1.0;
  if (a <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;
const FRAG_CHORRO = CAB_FRAG + /* glsl */`
varying vec2 vQ; varying float vA, vRel, vCal;
void main(){
  #include <logdepthbuf_fragment>
  float x = 1.0 - abs(vQ.x), y = vQ.y * 0.5 + 0.5, a = x * x * smoothstep(0.0, 0.45, y) * smoothstep(1.0, 0.75, y) * vA;
  gl_FragColor = vec4(vec3(0.92, 0.90, 1.05) * a * 0.55, a * 0.20);
  ${FIN_FRAG}
}`;

export function crearChorroVapor({ calidad = 'alta', techo = 3 } = {}) {
  const group = new THREE.Group(); group.name = 'chorro-vapor'; group.visible = false;
  const tx = tomarTexturas(), ori = new THREE.Vector3(0, 2.55, 0), dir = new THREE.Vector3(0, 1, 0);
  const u = { smqT: { value: 0 }, smqIni: { value: 1e6 }, smqFin: { value: 1e9 }, smqInt: { value: 0 }, smqOri: { value: ori }, smqDir: { value: dir }, smqPx: { value: 0.002 }, smqRuido: { value: tx.ruido }, smqTecho: { value: techo } };
  const nube = mallaParticulas(geoParticulas(porCalidad(calidad, [34, 72, 130]), 21), matParticulas(u, VERT_VAPOR_ALIVIO, FRAG_VAPOR));
  const chorro = mallaParticulas(geoParticulas(porCalidad(calidad, [40, 90, 170]), 23), matParticulas(u, VERT_CHORRO, FRAG_CHORRO)); medirPixel(chorro, u);
  group.add(nube, chorro);
  const esferas = () => { for (const m of [nube, chorro]) m.geometry.boundingSphere.set(ori.clone().addScaledVector(dir, 0.6), 3); };
  esferas();
  let reloj = 0, activa = false, libre = false;
  return {
    group,
    setOrigen(pos, d) { ori.copy(pos); if (d && d.lengthSq() > 1e-8) dir.copy(d).normalize(); esferas(); if (activa) u.smqIni.value = reloj; },
    update(dt, t, { intensidad = 0 } = {}) {
      const q = clamp01(intensidad);
      if (q > 0.001) {
        if (!activa) { activa = true; if (!group.visible) reloj = 0; u.smqIni.value = reloj; u.smqFin.value = 1e9; u.smqInt.value = q; group.visible = true; }
        u.smqInt.value = suavizar(u.smqInt.value, q, dt, 0.25);
      } else {
        if (!group.visible) return;
        if (activa) { activa = false; u.smqFin.value = reloj; }
        if (reloj > u.smqFin.value + 3.1) { group.visible = false; return; }
      }
      reloj += dt; u.smqT.value = reloj; chorro.visible = activa || reloj < u.smqFin.value + 0.45;
    },
    dispose() { if (libre) return; libre = true; liberar(group); soltarTexturas(); },
  };
}

/* =====================================================================================
   Chispas: búfer circular entrelazado, solo se sube el tramo escrito
   ===================================================================================== */
const PASO = 12;   // floats por vértice: origen + nacimiento, velocidad + vida, color + tamaño (negativo = destello)

export function crearChispas({ calidad = 'alta' } = {}) {
  const group = new THREE.Group(); group.name = 'chispas';
  const N = porCalidad(calidad, [128, 288, 560]), geo = geoParticulas(N, 3), datos = new Float32Array(N * 4 * PASO).fill(0);
  for (let i = 0; i < N * 4; i++) datos[i * PASO + 3] = -100;
  const buf = new THREE.InterleavedBuffer(datos, PASO); buf.setUsage(THREE.DynamicDrawUsage);
  geo.deleteAttribute('aSem2');
  geo.setAttribute('aOri', new THREE.InterleavedBufferAttribute(buf, 4, 0)); geo.setAttribute('aVel', new THREE.InterleavedBufferAttribute(buf, 4, 4)); geo.setAttribute('aCol', new THREE.InterleavedBufferAttribute(buf, 4, 8));
  const u = { smqT: { value: 0 }, smqPx: { value: 0.002 } };
  const malla = mallaParticulas(geo, matParticulas(u, CAB_VERT + GLSL_TRAZO + /* glsl */`
attribute vec4 aSem, aOri, aVel, aCol;
uniform float smqT;
varying vec2 vQ; varying float vRel, vTipo; varying vec3 vCol;
const float G = 9.81;
void main(){
  float tau = smqT - aOri.w, k = 1.0 - tau / aVel.w; vQ = position.xy; vRel = 1.0; vTipo = 0.0; vCol = vec3(0.0);
  if (tau < 0.0 || k <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (aCol.w < 0.0) {              // destello del soldador
    vTipo = 1.0; vCol = mix(aCol.rgb, vec3(1.0), 0.45) * k * k * 1.5;
    vec4 mv = modelViewMatrix * vec4(aOri.xyz, 1.0); mv.xy += position.xy * -aCol.w * (0.7 + 0.5 * tau / aVel.w); mv.z += 0.04; gl_Position = projectionMatrix * mv;
  } else {
    float y0 = max(aOri.y - 0.008, 0.0), tg = (aVel.y + sqrt(aVel.y * aVel.y + 2.0 * G * y0)) / G; vec3 p, v;
    if (tau < tg) { p = aOri.xyz + aVel.xyz * tau; p.y -= 0.5 * G * tau * tau; v = aVel.xyz; v.y -= G * tau; }
    else {                         // un rebote y luego quieta en el suelo
      float ts = tau - tg; vec3 r = vec3(aVel.x * 0.42, (G * tg - aVel.y) * 0.34, aVel.z * 0.42); r.xz += (aSem.xy - 0.5) * r.y * 1.4;
      float tb = 2.0 * r.y / G, tv = min(ts, tb); p = aOri.xyz + aVel.xyz * tg; p.y = 0.008; p += r * tv; p.y -= 0.5 * G * tv * tv; v = r; v.y -= G * tv; v *= step(ts, tb);
    }
    float at, cal = k * k; vCol = mix(aCol.rgb * mix(vec3(1.0, 0.45, 0.35), vec3(1.0), cal), vec3(1.0, 0.95, 0.9), cal * 0.65) * (0.25 + 3.2 * cal) * smoothstep(0.0, 0.12, k);
    vCol *= 0.75 + 0.5 * sin(smqT * 60.0 + aSem.z * 90.0) * (1.0 - k);
    gl_Position = trazo(p, v, 0.024, aCol.w, position.xy, at, vRel); vCol *= at;
  }
  #include <logdepthbuf_vertex>
}`, CAB_FRAG + /* glsl */`
varying vec2 vQ; varying float vRel, vTipo; varying vec3 vCol;
void main(){
  #include <logdepthbuf_fragment>
  float a;
  if (vTipo > 0.5) { float r = min(1.0, length(vQ)); a = (1.0 - r) * (1.0 - r) * 0.35 + exp(-r * r * 60.0) * 1.6; }
  else { float y = (vQ.y * 0.5 + 0.5) * vRel, yc = clamp(y, 0.5, max(0.5, vRel - 0.5)); vec2 q = vec2(vQ.x, (y - yc) * 2.0); a = max(0.0, 1.0 - dot(q, q)) * mix(0.25, 1.0, y / vRel); }
  gl_FragColor = vec4(vCol * a, 0.0);
  ${FIN_FRAG}
}`)); medirPixel(malla, u);
  malla.visible = false; group.add(malla);

  let reloj = 0, cabeza = 0, hasta = -1, libre = false; const c = new THREE.Color(), esf = geo.boundingSphere;
  // escribe los 4 vértices de una chispa
  const escribir = (i, x, y, z, vx, vy, vz, vida, tam) => { for (let k = 0; k < 4; k++) { const o = (i * 4 + k) * PASO; datos[o] = x; datos[o + 1] = y; datos[o + 2] = z; datos[o + 3] = reloj; datos[o + 4] = vx; datos[o + 5] = vy; datos[o + 6] = vz; datos[o + 7] = vida; datos[o + 8] = c.r; datos[o + 9] = c.g; datos[o + 10] = c.b; datos[o + 11] = tam; } };
  return {
    group,
    emitir(pos, cantidad = 40, { color = PALETA.ambar, velocidad = 2.5 } = {}) {
      // el modo rendimiento puede haber recortado el rango de dibujo: solo se usan los huecos que se ven
      const cap = Math.max(2, Math.min(N, Math.floor(geo.drawRange.count / 6))), n = Math.min(cap, Math.max(1, Math.round(cantidad)) + 1);
      if (cabeza >= cap) cabeza = 0;
      if (reloj > hasta) { if (reloj > 600) { reloj = 0; for (let i = 0; i < N * 4; i++) datos[i * PASO + 3] = -100; } esf.center.copy(pos); esf.radius = 0.1; }
      c.set(color);
      const ini = cabeza; let vidaMax = 0;
      for (let j = 0; j < n; j++) {
        const i = (ini + j) % cap;
        if (j === 0) { escribir(i, pos.x, pos.y, pos.z, 0, 0, 0, 0.16, -0.34); continue; }
        const g = Math.random() * 6.2831853, z = Math.random() * 1.5 - 0.5, r = Math.sqrt(Math.max(0, 1 - z * z)), v = velocidad * (0.35 + 0.9 * Math.random() * Math.random() + 0.25 * Math.random()), vida = 0.35 + 0.95 * Math.random(); vidaMax = Math.max(vidaMax, vida);
        escribir(i, pos.x, pos.y, pos.z, Math.cos(g) * r * v, z * v + velocidad * 0.25, Math.sin(g) * r * v, vida, 0.0016 + 0.0022 * Math.random());
      }
      cabeza = (ini + n) % cap;
      const f = 4 * PASO, prim = Math.min(n, cap - ini);
      if (reloj === 0) buf.clearUpdateRanges();
      buf.addUpdateRange(ini * f, prim * f); if (n > prim) buf.addUpdateRange(0, (n - prim) * f);
      buf.needsUpdate = true;
      hasta = Math.max(hasta, reloj + vidaMax + 0.05); malla.visible = true;
      // esfera que abarca las ráfagas vivas: alcance de la chispa más rápida
      const R = velocidad * 1.5 * 1.3 + pos.y + 0.5, d = esf.center.distanceTo(pos); esf.radius = Math.max(esf.radius, d + R);
    },
    update(dt) { if (!malla.visible) return; reloj += dt; u.smqT.value = reloj; if (reloj > hasta) malla.visible = false; },
    dispose() { if (libre) return; libre = true; liberar(group); },
  };
}
