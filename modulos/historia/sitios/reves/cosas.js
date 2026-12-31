// cosas.js · Todo lo que se levanta del papel: árboles recortados, vallas en acordeón, tiras de las que se tira, mundos de papel en abanico, paraguas y pájaros.
// Y las colinas dobladas. Va en una sola malla. Cada pieza gira por su bisagra según el ángulo de su cosa (`uCosas`), así que nada se crea ni se toca en marcha: solo cambian unos números.
import * as THREE from 'three';
import { NP, TROZOS, BORDES, GRUESO, PANEL, SEN, COS, LARGO, ANCHO, dentro, aPliegue } from './hoja.js';
import { PAPEL } from './vista.js';
import { RAYAS } from './trazos.js';

const TAU = Math.PI * 2, f = x => { const s = (+x).toFixed(5); return s.includes('.') ? s : s + '.'; }, v2 = p => new THREE.Vector2(p[0], p[1]);
export const SUELTA = 31, MAXC = 512;
/** Papeles de color, en lineal. El 0 es la propia hoja, con lo que tenga dibujado. */
const TINTES = [[1, 1, 1], [.105, .05, .352], [.78, .44, .12], [.115, .29, .31], [.50, .17, .15], [.36, .26, .66], [1.04, 1.0, .95], [.74, .66, .50], [.20, .34, .17], [.70, .30, .34], [.12, .12, .16], [.93, .66, .28], [.80, .74, .68]];

const VERT = sombra => /* glsl */`
attribute vec4 aBis, aDat; attribute vec3 aEje; uniform mat4 uPanel[${NP}]; uniform highp sampler2D uCosas;
${sombra ? '' : 'varying vec3 vR, vW, vP; varying float vCorte, vEje; flat varying vec4 vDat; flat varying vec3 vExtra, vK; varying vec3 vBar;'}
vec3 gira(vec3 p, vec3 k, float a){ float c = cos(a), s = sin(a); return p*c + cross(k, p)*s + k*dot(k, p)*(1. - c); }
void main(){
  int n = int(aDat.y + aDat.z*256. + .5), i = int(aDat.x + .5); vec4 o = texelFetch(uCosas, ivec2(n, 0), 0), q = texelFetch(uCosas, ivec2(n, 1), 0); vec3 k = normalize(aEje), p = position, d = p - aBis.xyz; float lejos = length(d - k*dot(d, k));
  p = aBis.xyz + gira(d, k, (o.x + o.y*lejos)*aBis.w); vec3 r; if (i < ${NP}) p.y *= o.z; if (i < ${NP}) r = (uPanel[i]*vec4(p + q.xyz, 1.)).xyz; else r = gira(p*max(o.z, 0.), vec3(0., 1., 0.), q.w) + q.xyz;
${sombra ? '  gl_Position = projectionMatrix*viewMatrix*vec4(r, 1.);' : `  vR = r; vP = position; vec4 h = texelFetch(uCosas, ivec2(n, 2), 0); vCorte = dot(p.xz + q.xz, h.xy) + h.z + 1. - h.w; vDat = aDat; vExtra = vec3(o.z, p.y + q.y, clamp(o.x*aBis.w*.8, 0., 1.)); vEje = dot(d, k); vK = i < ${NP} ? mat3(uPanel[i])*k : k; vBar = aBis.xyz; vec4 w = modelMatrix*vec4(r, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;`}
}`;
const FRAG = g => /* glsl */`
varying vec3 vR, vW, vP; varying float vCorte, vEje; flat varying vec4 vDat; flat varying vec3 vExtra, vK; varying vec3 vBar; uniform mat3 uAlMundo, uAHoja; uniform sampler2D uAguada; uniform vec3 uReb[${NP * 2}], uTintes[${TINTES.length}];
${g}
${PAPEL}
${RAYAS}
void main(){
  if (vCorte < 0.) discard; float dist = distance(vW, uCam); vec3 mira = uAHoja*((vW - uCam)/max(dist, .01)), N = normalize(cross(dFdx(vR), dFdy(vR))); if (dot(N, mira) > 0.) N = -N;
  int i = min(int(vDat.x + .5), ${NP - 1}), ti = int(mod(vDat.w, 32.) + .5); float suelta = step(${NP - 1}.5, vDat.x), alto = suelta > .5 ? 30. : abs(vExtra.y); vec3 Y = mat3(uPanel[i])[1]; float cara = suelta > .5 ? sign(vR.y + .001) : (vExtra.y < 0. ? -1. : 1.); int rb = i*2 + (cara < 0. ? 1 : 0);
  vec2 x = vec2(vP.x, -vP.z), uv = vec2(dot(x, vec2(${f(SEN / LARGO)}, ${f(COS / LARGO)})), dot(x, vec2(${f(-COS / ANCHO)}, ${f(SEN / ANCHO)})));
  vec4 t = texture2D(uPapel, (vP.xz + vP.y*vec2(.7, .4))*.31), t3 = texture2D(uPapel, (vP.xz + vP.y*vec2(.8, .6))*1.7); vec3 pap = vec3(.862, .791, .645)*(.88 + .2*t.r), alb = pap*uTintes[ti];
  // recortado de la hoja: por un lado trae el lápiz y por el otro, el mapa. Una colina (rel) es la propia hoja, que ahí sube
  float rel = vDat.w > 31.5 ? 1. : 0., hoja = ti == 0 ? 1. - rel : 0., noche = step(0., cara), doblez = hoja*vExtra.z, raja = doblez*(1. - smoothstep(0., max(.02, fwidth(vEje)*1.2), abs(vEje)));
  bool lapiz = rel > .5 ? cara > 0. : gl_FrontFacing; vec2 ry = raya(uv, lapiz ? 1. : -1.).xy*step(float(ti), .5); vec3 agua = texture2D(uAguada, uv).rgb; if (ti == 0) alb = mix(alb*mix(vec3(1.), agua, lapiz ? .25*(1. - rel) : 1.), lapiz ? vec3(.135, .125, .165) : vec3(.085, .04, .3), ry.x*ry.y*.9);
  // los árboles están doblados por la mitad: cada lado mira a su parte. Las colinas, por sus aristas
  vec3 dw = fwidth(vBar); float filo = min(min(vBar.x/max(dw.x, .001), vBar.y/max(dw.y, .001)), vBar.z/max(dw.z, .001)), arista = rel*(1. - smoothstep(.4, 1.8, filo))*exp(-dist*.02); N = normalize(N + vK*(vEje < 0. ? -.42 : .42)*doblez); alb *= 1. + raja*.35 + arista*.22;
  // tumbada, una lámina recortada vuelve a ser la hoja: ni más clara ni más oscura que el papel de alrededor
  float echada = max(rel, hoja*(1. - smoothstep(.02, .35, vExtra.z))), c = dot(N, uSolR), pie = noche*(1. - suelta), s = sol(vR + uSolR*(.35 + rel*noche*(alto*1.45 + .5)))*(1. - (1. - echada)*pie*step(dot(Y, uSolR), 0.)*(1. - smoothstep(.3, .9, alto)));
  vec3 pasa = mix(alb*1.3, mix(vec3(1.), agua, .85)*(1. - ry.x*ry.y*vec3(.80, .81, .77))*(.36 + 1.30*(t.a*.62 + t3.a*.24) + arista*.5), echada); vec3 col = uSolC*s*(c > 0. ? alb*c : pasa*uTras*(-c)*trasluz(mira));
  // la luz que sube del papel de debajo y la que baja del cielo
  float baja = .5 - .5*dot(N, Y)*cara, alza = pie*(1. - echada); vec3 sube = uReb[rb]*(1. - suelta*.6); col += alb*sube*(baja*baja*.8 + baja*.6)*mix(1., .16 + .84*exp(-alto*.34), alza);
  col += alb*cielo(N)*mix((1.2 - baja*.6)*(1. + alza*(1. - exp(-alto*.5))*.9), 1., rel) + alb*alza*(uTras*hoja*1.1*exp(-alto*.75) + sube*.62*(1. - baja)*exp(-alto*1.6));
  vec3 Nw = normalize(uAlMundo*N); col += alb*(luzViva(vW, Nw) + linterna(vW, Nw)); col *= .90 + .2*t3.r;
  gl_FragColor = vec4(min(max(aire(col, dist, cara*.5 + .5), 0.), 48.), 1.);
}`;

export class Cosas {
  constructor(S, vista) { this.S = S; this.vista = vista; this.P = []; this.B = []; this.E = []; this.D = []; this.I = []; this.Is = []; this.n = 1; this.d = new Float32Array(MAXC * 3 * 4); for (let i = 0; i < MAXC; i++) this.d[i * 4 + 2] = 1; this.tex = new THREE.DataTexture(this.d, MAXC, 3, THREE.RGBAFormat, THREE.FloatType); this.sucia = true; }
  cosa() { if (this.n >= MAXC) throw new Error('demasiadas cosas'); return this.n++; }
  /** Mueve una cosa: ángulo de sus bisagras, cuánto se comba, tamaño, y sitio y rumbo si va suelta (o cuánto se corre, si va pegada a la hoja). */
  pon(n, { a, comba, e, x, y, z, yaw } = {}) { const d = this.d, i = n * 4, j = (MAXC + n) * 4, w = (k, v) => { if (v !== undefined && d[k] !== v) { d[k] = v; this.sucia = true; } }; w(i, a); w(i + 1, comba); w(i + 2, e); w(j, x); w(j + 1, y); w(j + 2, z); w(j + 3, yaw); }
  _v(p, b, eje, fr, panel, n, tinte) { this.P.push(p[0], p[1], p[2]); this.B.push(b[0], b[1], b[2], fr); this.E.push(Math.round(eje[0] * 127), Math.round(eje[1] * 127), Math.round(eje[2] * 127)); this.D.push(panel, n & 255, n >> 8, tinte); return this.P.length / 3 - 1; }
  /** Lo que quede por detrás de esta raya (en llano, x y z) no se ve: la tira que espera debajo del papel. */
  corta(n, dx, dz, d) { this.d.set([dx, dz, d, 1], (MAXC * 2 + n) * 4); }
  /** Triángulos sueltos en coordenadas de la hoja en llano (x, y, z). `bis`: punto de la bisagra; `eje`: su rumbo; `fr`: cuánto le toca del giro. */
  tri(ps, { panel = SUELTA, cosa = 0, tinte = 0, bis = [0, 0, 0], eje = [0, 1, 0], fr = 1, sombra = true }) { const a = ps.map(p => this._v(p, bis, eje, fr, panel, cosa, tinte)); for (let i = 0; i + 2 < a.length + 0; i += 3) { this.I.push(a[i], a[i + 1], a[i + 2]); if (sombra) this.Is.push(a[i], a[i + 1], a[i + 2]); } }
  /** Un triángulo de una colina: lleva apuntado dónde están sus aristas para que se vea el doblez. */
  faceta(a, b, c, { panel, cosa }) { const i = [a, b, c].map((p, k) => this._v(p, [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0], [0, 1, 0], 0, panel, cosa, 32)); this.I.push(...i); this.Is.push(...i); }
  /** Una lámina recortada, con grueso. `pol` y `agujeros` en 2D; `aqui(u, v, w)` la lleva a la hoja: w es el grueso. */
  recorte(pol, agujeros, aqui, o = {}) {
    const { panel = SUELTA, cosa = 0, tinte = 0, bis = [0, 0, 0], eje = [0, 1, 0], fr = 1, sombra = true, grueso = 0.045, canto = tinte } = o, todos = [pol, ...agujeros], pts = todos.flat(), tri = THREE.ShapeUtils.triangulateShape(pol.map(v2), agujeros.map(a => a.map(v2))), h = grueso / 2, V = (p, w, t) => this._v(aqui(p[0], p[1], w), bis, eje, fr, panel, cosa, t), mete = (a, b, c) => { this.I.push(a, b, c); };
    const A = pts.map(p => V(p, h, tinte)), B = grueso ? pts.map(p => V(p, -h, tinte)) : A; for (const [a, b, c] of tri) { mete(A[a], A[b], A[c]); mete(B[a], B[c], B[b]); if (sombra) this.Is.push(A[a], A[b], A[c]); }
    if (grueso) { let k = 0; for (const q of todos) { const n = q.length; for (let j = 0; j < n; j++) { const a = q[j], b = q[(j + 1) % n], x = [V(a, -h, canto), V(b, -h, canto), V(b, h, canto), V(a, h, canto)]; mete(x[0], x[1], x[2]); mete(x[0], x[2], x[3]); } k += n; } void k; }
  }
  malla() {
    const g = new THREE.BufferGeometry(), n = this.P.length / 3, at = (k, A, d, m) => g.setAttribute(k, new THREE.BufferAttribute(new A(d), m, k === 'aEje')); at('position', Float32Array, this.P, 3); at('aBis', Float32Array, this.B, 4); at('aEje', Int8Array, this.E, 3); at('aDat', Uint8Array, this.D, 4); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -130), 500);
    const gs = new THREE.BufferGeometry(); for (const k of ['position', 'aBis', 'aEje', 'aDat']) gs.setAttribute(k, g.attributes[k]); gs.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.Is) : new Uint16Array(this.Is), 1)); gs.boundingSphere = g.boundingSphere;
    this.tex.needsUpdate = true; const u = { uCosas: { value: this.tex }, uTintes: { value: TINTES.map(c => new THREE.Vector3(...c)) } }, m = new THREE.Mesh(g, this.vista.material(VERT(false), FRAG(this.S.glsl), { side: THREE.DoubleSide }, u)); m.frustumCulled = false; this.vista.sombrea(gs, VERT(true), u); this.P = this.B = this.E = this.D = this.I = this.Is = null; this.geo = g; return m;
  }
  /** Al final de cada fotograma. Devuelve si algo se ha movido (hay que rehacer la sombra). */
  sube() { if (!this.sucia) return false; this.sucia = false; this.tex.needsUpdate = true; return true; }
}

// ——— siluetas de árbol, con el pie en el origen y la copa hacia +v ———
const lob = (cx, cy, rx, ry, n, pro, a0, a1, r) => { const p = [], m = n * 5; for (let i = 0; i <= m; i++) { const a = a0 + (a1 - a0) * i / m, z = 1 - pro + pro * Math.abs(Math.sin((i / 5) * Math.PI)); p.push([cx + Math.cos(a) * rx * z * (1 + r * Math.sin(a * 3 + cx)), cy + Math.sin(a) * ry * z]); } return p; };
const hoja2 = (x, y, l, a, w = 0.24) => { const c = Math.cos(a), s = Math.sin(a), p = []; for (let i = 0; i < 6; i++) { const t = i / 6 * TAU, u = Math.cos(t) * l / 2, v = Math.sin(t) * l * w * (1 - Math.abs(Math.cos(t)) * 0.3); p.push([x + u * c - v * s, y + u * s + v * c]); } return p; };
export const ARBOLES = {
  pino(h, r) { const w = h * 0.2, pol = [[0.24, 0], [0.2, h * 0.32]], n = 4; for (let i = 0; i < n; i++) { const y0 = h * (0.32 + i * 0.16), y1 = h * (0.32 + (i + 1) * 0.17), a = w * (1.18 - i * 0.24); pol.push([a, y0 - 0.12 + r() * 0.1], [a * 0.42, y1 - 0.05]); } pol.push([0, h]); const iz = pol.slice(0, -1).reverse().map(p => [-p[0], p[1]]); return { pol: [...pol, ...iz], ag: [0, 1, 2].flatMap(i => [1, -1].map(s => hoja2(s * w * (0.46 - i * 0.1), h * (0.41 + i * 0.16), w * (0.62 - i * 0.12), s * 0.5, 0.2))) }; },
  copa(h, r) { const R = h * 0.29, cy = h * 0.67, c = lob(0, cy, R, h * 0.33, 7, 0.16, -Math.PI / 2 + 0.2, Math.PI * 1.5 - 0.2, 0.05), ag = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r(), q = R * (0.36 + (i % 2) * 0.24); ag.push(hoja2(Math.cos(a) * q, cy + Math.sin(a) * q * 1.08, R * 0.34, a)); } return { pol: [[0.26, 0], [0.17, h * 0.25], ...c, [-0.17, h * 0.25], [-0.26, 0]], ag }; },
  chopo(h, r) { const c = lob(0, h * 0.6, h * 0.12, h * 0.4, 9, 0.12, -Math.PI / 2 + 0.3, Math.PI * 1.5 - 0.3, 0.02), ag = []; for (let i = 0; i < 6; i++) ag.push(hoja2((i % 2 ? 1 : -1) * h * 0.035, h * (0.34 + i * 0.095), h * 0.075, (i % 2 ? 1 : -1) * 0.9 + 0.4 * (r() - 0.5))); return { pol: [[0.2, 0], [0.15, h * 0.14], ...c, [-0.15, h * 0.14], [-0.2, 0]], ag }; },
  pisos(h, r) { const p = [[0.22, 0], [0.16, h * 0.3]], w = h * 0.24; for (let i = 0; i < 3; i++) { const y = h * (0.34 + i * 0.22), a = w * (1.1 - i * 0.26); p.push([a * 0.8, y - h * 0.03], [a, y + h * 0.02], [a * 0.86, y + h * 0.07], [a * 0.4, y + h * 0.1], [0.13, y + h * 0.11]); } p.push([0.05, h]); const iz = p.slice().reverse().map(q => [-q[0], q[1]]); return { pol: [...p, ...iz], ag: [0, 1, 2].flatMap(i => [1, -1].map(s => hoja2(s * w * (0.52 - i * 0.12), h * (0.375 + i * 0.22), w * (0.5 - i * 0.1), s * 0.12, 0.2))) }; },
  mata(h, r) { const c = lob(0, 0.05, h * 0.95, h, 5, 0.14, 0.06, Math.PI - 0.06, 0.03); return { pol: [[0.5, 0], ...c, [-0.5, 0]], ag: [hoja2(h * 0.4, h * 0.42, h * 0.34, 0.8 + r() * 0.2), hoja2(-h * 0.36, h * 0.44, h * 0.34, 2.3), hoja2(0.02, h * 0.6, h * 0.36, 1.57)] }; },
};
/** Planta un árbol: su recorte en el suelo (para `tejerSuelo`) y su lámina, tumbada en él. `rumbo`: hacia dónde cae al tumbarse, en grados desde «el fondo». */
export function planta(C, agujeros, ventanas, { panel, x, s, tipo, h, rumbo = 0, r }) {
  const { pol, ag } = ARBOLES[tipo](h, r), a = rumbo * TAU / 360, c = Math.cos(a), z = Math.sin(a), pl = p => [x + p[0] * c + p[1] * z, s - p[0] * z + p[1] * c], suelo = pol.map(pl); let area = 0; suelo.forEach((p, i) => { const q = suelo[(i + 1) % suelo.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) suelo.reverse();
  if (!suelo.every(p => dentro(TROZOS[panel], p[0], p[1], 0.9))) return null; (ventanas[panel] ||= []).push(suelo); (agujeros[panel] ||= []).push(suelo.slice().reverse());
  const cosa = C.cosa(); C.recorte(pol, ag, (u, v, w) => { const p = pl([u, v]); return [p[0], GRUESO - 0.02 + w, -p[1]]; }, { panel, cosa, tinte: 0, bis: [x, GRUESO, -s], eje: [c, 0, z], fr: 1, grueso: 0.04 }); return { cosa, x, s, h, tipo, panel, ancho: Math.max(...pol.map(p => Math.abs(p[0]))), rumbo, k: 0, v: 0 };
}

/** Una colina doblada: pliegues que bajan de la cima en abanico, con un par de vueltas a media ladera. `cara`: por qué lado de la hoja sale. Devuelve sus triángulos (en llano), que también se pisan. */
export function colina(C, { cosa, panel, x, s, R, h, cara = 1, ex = 1, giro = 0, r, n = 12, capas = 4 }) {
  const F = [], T = [], cx = (r() - 0.5) * 0.3, cs = (r() - 0.5) * 0.3, c = Math.cos(giro), z = Math.sin(giro), pon = (u, v, y) => { const a = u * ex, b = v / ex; return [x + (a * c - b * z) * R, y * cara, -(s + (a * z + b * c) * R)]; };
  for (let k = 0; k < capas; k++) { const f = 1 - k / capas, y = Math.pow(1 - f, 1.18) * h, fila = []; for (let j = 0; j < n; j++) { const a = (j + (k ? (r() - 0.5) * 0.42 : 0)) / n * TAU, m = j % 2 ? -1 : 1, q = f * (1 + m * 0.05 + (k ? (r() - 0.5) * 0.12 : 0)); fila.push(pon(Math.cos(a) * q + cx * (1 - f), Math.sin(a) * q + cs * (1 - f), k ? y * (1 + m * 0.15 + (r() - 0.5) * 0.12) : -0.02)); } F.push(fila); }
  const cima = pon(cx, cs, h * 1.02), mete = (a, b, d) => { const t = cara > 0 ? [a, b, d] : [a, d, b]; C.faceta(...t, { panel, cosa }); T.push(t); }; for (let k = 0; k + 1 < capas; k++) for (let j = 0; j < n; j++) { const a = F[k][j], b = F[k][(j + 1) % n], d = F[k + 1][j], e = F[k + 1][(j + 1) % n]; if ((j + k) % 2) { mete(a, b, d); mete(b, e, d); } else { mete(a, b, e); mete(a, e, d); } } for (let j = 0; j < n; j++) mete(F[capas - 1][j], F[capas - 1][(j + 1) % n], cima); return T;
}

/** La valla: una tira en acordeón que recorre los bordes de la hoja por las dos caras, con huecos por donde se pasa. Devuelve sus dos cosas (reverso y derecho): con `e` se aplasta. */
export function vallas(C, huecos = [], sueltas = [], bajas = []) {
  const paso = 0.62, am = 0.17, cosas = [C.cosa(), C.cosa()];
  const una = (i, a, b, lados, m0 = 0.25) => {
    const dx = b[0] - a[0], ds = b[1] - a[1], L = Math.hypot(dx, ds); if (L < 2.4) return; const ux = dx / L, us = ds / L, nx = -us, ns = ux, n = Math.max(2, Math.round((L - m0 * 2) / paso)), pt = j => { const d = m0 + (L - m0 * 2) * j / n, q = 0.24 + (j % 2 ? am : -am * 0.4); return [a[0] + ux * d + nx * q, a[1] + us * d + ns * q]; };
    for (const lado of lados) for (let j = 0; j < n; j++) { const p = pt(j), q = pt(j + 1), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (huecos.some(h => h.panel === i && Math.hypot(h.x - m[0], h.s - m[1]) < h.r)) continue; const al = bajas.includes(i) && lado > 0 ? 0.2 : 1, y0 = lado * GRUESO * 0.2, y1 = lado * (al + (j % 2 ? 0.05 : 0)), z1 = lado * (al + (j % 2 ? 0 : 0.05)), A = [p[0], y0, -p[1]], B = [q[0], y0, -q[1]], Cc = [q[0], z1, -q[1]], D = [p[0], y1, -p[1]]; C.tri([A, B, Cc, A, Cc, D], { panel: i, cosa: cosas[lado > 0 ? 0 : 1], tinte: j % 2 ? 6 : 12, sombra: lado < 0 }); }
  };
  for (let i = 0; i < NP; i++) for (const [a, b] of BORDES[i]) una(i, a, b, [1, -1]); for (const [i, a, b, l] of sueltas) una(i, a, b, l, 0.1); return cosas;
}
/** La solapa que cierra un hueco de la valla. Con a = 0 está tumbada hacia fuera, como un puente; con 90°, de pie. */
export function solapa(C, { panel, x, s, hacia, ancho = 4 }) { const cosa = C.cosa(), t = [-hacia[1], hacia[0]], w = ancho / 2, h = 1.02, pt = (u, v, g) => [x + t[0] * u + hacia[0] * v, GRUESO * 0.4 + g, -(s + t[1] * u + hacia[1] * v)]; C.recorte([[-w, 0], [w, 0], [w - 0.25, h], [-w + 0.25, h]], [], pt, { panel, cosa, tinte: 6, bis: pt(0, 0, 0), eje: [-t[0], 0, t[1]], fr: 1, grueso: 0.03, sombra: false }); const f = [[-0.5, 0.3], [0.16, 0.3], [0.16, 0.12], [0.62, 0.5], [0.16, 0.88], [0.16, 0.7], [-0.5, 0.7]]; void f; return cosa; }

/** Una tira de la que se tira, con sus flechas y la punta levantada. `t`: la de juego.js. */
export function tira(C, t, c = 1) {
  const W = 0.62, L = t.largo + 3.4, cosa = C.cosa(), d = t.dir, n = [d[1], -d[0]], pt = (u, v, w) => [t.ra[0] + n[0] * u + d[0] * v, c * (GRUESO + 0.022) + w, -(t.ra[1] + n[1] * u + d[1] * v)], base = 1.25, o = { panel: t.trozo, cosa, eje: [n[0], 0, -n[1]], grueso: 0.02, fr: 0, sombra: false };
  // tumbada y del todo metida: la punta asoma 1,25 m de la ranura. El resto espera debajo, recortado por el sombreador
  const flecha = v => [[0, v + 0.42], [-0.36, v], [-0.36, v - 0.2], [0, v + 0.2], [0.36, v - 0.2], [0.36, v]].map(p => [p[0], p[1]]), y0 = base - L, bl = [[-W, y0], [W, y0], [W, base - 0.9], [-W, base - 0.9]], fl = []; for (let v = base - 1.5; v > y0 + 0.4; v -= 1.05) fl.push(flecha(v).reverse()); C.recorte(bl, fl, pt, { ...o, tinte: 6 }); for (const q of fl) C.recorte(q.slice().reverse(), [], pt, { ...o, tinte: 1, grueso: 0 });
  // la esquina: doblada hacia arriba, como en los libros
  const b = pt(0, base - 0.9, 0); C.recorte([[-W, base - 0.9], [W, base - 0.9], [W, base - 0.25], [0, base + 0.42], [-W, base - 0.25]], [flecha(base - 0.42).reverse()], pt, { ...o, tinte: 1, bis: b, fr: c }); C.recorte(flecha(base - 0.42), [], pt, { ...o, tinte: 11, grueso: 0, bis: b, fr: c });
  // el puente de papel por el que pasa
  C.recorte([[-1.15, -0.34], [1.15, -0.34], [1.15, 0.34], [-1.15, 0.34]], [], (u, v, w) => { const p = pt(u, v, 0); return [p[0], c * (GRUESO + 0.035 + 0.05 * Math.max(0, 1 - Math.abs(u) / 1.15)) + w, p[2]]; }, { panel: t.trozo, tinte: 6, grueso: 0.02, sombra: false });
  C.corta(cosa, d[0], -d[1], -(t.ra[0] * d[0] + t.ra[1] * d[1])); return { cosa, pon(k) { const x = (c > 0 ? k : 1 - k) * t.largo; C.pon(cosa, { x: d[0] * x, z: -d[1] * x, a: c * (0.34 + t.mano * 0.62) }); } };
}
/** La esquina del pico: un triángulo de color pegado a la punta de la hoja, que se levanta como en los libros. */
export function puntaDe(C, { panel, l = 2.9 }) { const cosa = C.cosa(), y = GRUESO + 0.03, T = [0.02, 259.9], a = [-0.4055, -0.9141], b = [0.9141, -0.4055], A = [T[0] + a[0] * l, T[1] + a[1] * l], B = [T[0] + b[0] * l, T[1] + b[1] * l], pt = (u, v, w) => [u, y + w, -v], d = [B[0] - A[0], B[1] - A[1]], m = Math.hypot(d[0], d[1]), o = { panel, cosa, bis: pt(A[0], A[1], 0), eje: [d[0] / m, 0, -d[1] / m], fr: 1, sombra: false }; C.recorte([A, B, T], [], pt, { ...o, tinte: 1, grueso: 0.03 });
  const n = [a[0] + b[0], a[1] + b[1]], q = Math.hypot(n[0], n[1]), f = [n[0] / q, n[1] / q], e = [-f[1], f[0]], c = [T[0] + f[0] * 0.75, T[1] + f[1] * 0.75], P = (u, v) => [c[0] + e[0] * u + f[0] * v, c[1] + e[1] * u + f[1] * v], fl = [P(-0.13, 0), P(0.13, 0), P(0.13, 0.55), P(0.42, 0.55), P(0, 1.02), P(-0.42, 0.55), P(-0.13, 0.55)]; for (const w of [0.018, -0.018]) C.recorte(fl, [], (u, v, x) => pt(u, v, x + w), { ...o, tinte: 11, grueso: 0 }); return cosa; }
/** Un mundo de papel de abanico: medias lunas alrededor de un eje, que se abren del todo. */
export function bola(C, { panel, x, s, y, R, tinte, tinte2 = tinte, n = 26, lado = -1 }) { const cosa = C.cosa(); for (let i = 0; i < n; i++) { const m = 12, t = i % 2 ? tinte : tinte2; for (let j = 0; j < m; j++) { const a = -Math.PI / 2 + Math.PI * j / m, b = -Math.PI / 2 + Math.PI * (j + 1) / m, P = q => [x + Math.cos(q) * R, lado * (y + Math.sin(q) * R), -s]; C.tri([[x, lado * y, -s], P(a), P(b)], { panel, cosa, tinte: t, bis: [x, lado * y, -s], eje: [0, 1, 0], fr: i / n }); } } return { cosa, x, s, panel, k: 0, v: 0, R, bola: true, lado }; }
export const TINTE = { hoja: 0, tinta: 1, ocre: 2, mar: 3, teja: 4, malva: 5, hueso: 6, arena: 7, musgo: 8, rosa: 9, grafito: 10, ambar: 11, doblez: 12 };
void PANEL; void aPliegue;
