// dibujo.js · Cómo se ven las cosas en el sueño: las de verdad, a lápiz sobre papel; las soñadas, con todos sus colores y del todo sólidas. Despierto es al revés.
// Un solo programa para las tres clases de cosa (uModo: 0, dibujo que tapa a la pieza de verdad; 1, piedra; 2, soñada), otro para las rayas de los bordes y otro para la ceniza que cae.
import * as THREE from 'three';
import { VELADA } from './suelo.js';
import { dado, SOL } from './relieve.js';
import { Bvh } from '../../motor/bvh.js';

const v = new THREE.Vector3(), n3 = new THREE.Matrix3(), I4 = new THREE.Matrix4();
export const G = 1.677;   // lo que tira Umbra

/** Junta partes [[geometría, matriz, { color, brillo, clase }], …] en una sola malla con lo que pide el sombreador. clase: 0, normal; 1, papel con letra que no se deja leer (lleva la uv en el color). */
export function coser(partes, S) {
  let nv = 0, ni = 0; for (const [g] of partes) { if (!g.attributes.normal) g.computeVertexNormals(); nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 4), T = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
  for (const [g, M, o = {}] of partes) {
    const p = g.attributes.position, q = g.attributes.normal, uv = g.attributes.uv, m = M || I4, gira = m.determinant() < 0, c = typeof o.color === 'function' ? null : S.lineal(o.color || '#ffffff'); n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { const k = a + i, col = c || S.lineal(o.color(p.getX(i), p.getY(i), p.getZ(i))); v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, k * 3); v.fromBufferAttribute(q, i).applyMatrix3(n3).normalize().toArray(N, k * 3); if (o.clase === 1) { C[k * 4] = uv.getX(i); C[k * 4 + 1] = uv.getY(i); } else { C[k * 4] = col[0]; C[k * 4 + 1] = col[1]; C[k * 4 + 2] = col[2]; } C[k * 4 + 3] = o.brillo || 0; T[k * 2] = 1; T[k * 2 + 1] = o.clase || 0; }
    const x = g.index?.array, n = x ? x.length : p.count; for (let i = 0; i < n; i += 3) { const i0 = x ? x[i] : i, i1 = x ? x[i + 1] : i + 1, i2 = x ? x[i + 2] : i + 2; I[b++] = a + i0; I[b++] = a + (gira ? i2 : i1); I[b++] = a + (gira ? i1 : i2); } a += p.count;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(C, 4)); g.setAttribute('aTipo', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}
/** Lo que hace `tapar`, ya hecho para las cosas de Umbra: umbra/tapa.json, que se rehace con pruebas/umbra-tapa.cjs. Si una cosa cambia de forma y no casa, se calcula aquí, como siempre. */
const hechas = fetch(new URL('./tapa.json', import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null);
/** Cuánto cielo ve cada vértice, mirando unos cuantos rayos cortos: lo que oscurece rincones y bajos. Lo deja en aTipo.x. `suelo`: altura del suelo, que también tapa. */
export async function tapar(g, respiro = async () => {}, { rayos = 12, lejos = 0.7, suelo = -1e3 } = {}) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, T = g.attributes.aTipo.array, I = g.index.array, clave = `${P.length / 3}-${I.length}`, hecha = (await hechas)?.[clave];
  if (hecha) { const b = atob(hecha); for (let i = 0; i < b.length; i++) T[i * 2] = b.charCodeAt(i) / 255; return g; }
  const t = new Float32Array(I.length * 3), r = dado(9), D = Array.from({ length: rayos }, (_, i) => { const z = (i + 0.5) / rayos, a = i * 2.39996, q = Math.sqrt(1 - z); return [Math.cos(a) * q, Math.sqrt(z), Math.sin(a) * q]; }), cache = new Map(); void r;
  for (let i = 0; i < I.length; i++) for (let e = 0; e < 3; e++) t[i * 3 + e] = P[I[i] * 3 + e]; const b = new Bvh(t); await respiro();
  for (let i = 0; i < P.length / 3; i++) {
    const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], x = P[i * 3] + nx * 0.006, y = P[i * 3 + 1] + ny * 0.006, z = P[i * 3 + 2] + nz * 0.006, k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; let w = cache.get(k);
    if (w === undefined) { const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), c = nx * ny * a, ux = 1 + s * nx * nx * a, uy = s * c, uz = -s * nx, vx = c, vy = s + ny * ny * a, vz = -ny; let l = 0; for (const [p, q, h] of D) { const dx = ux * p + vx * h + nx * q, dy = uy * p + vy * h + ny * q, dz = uz * p + vz * h + nz * q; if (dy < 0 && y + dy * lejos < suelo) { l += 0.35 * Math.min(1, (y - suelo) / (-dy * lejos)); continue; } l += b.tapa(x, y, z, dx, dy, dz, lejos) ? 0 : 1; } w = Math.max(0, l / D.length); cache.set(k, w); }   // lo que queda enterrado, a cero: sin tope salía negativo, y al guardarlo en un byte daba la vuelta y se encendía
    T[i * 2] = w; if (!(i & 511)) await respiro();
  } globalThis.alTapar?.(clave, T); return g;
}
/** Las rayas de los bordes: por cada arista viva, una cinta que mira siempre a la cámara. Devuelve null si no hay ninguna. */
export function rayas(partes, { angulo = 34, corta = 0.02 } = {}) {
  const A = [], B = [], L = [], I = [], r = dado(77); const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const [g, M, o = {}] of partes) { if (o.raya === false) continue; const e = o.raya?.isBufferGeometry ? o.raya : new THREE.EdgesGeometry(g, o.angulo ?? angulo), p = e.attributes.position; for (let i = 0; i < p.count; i += 2) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); if (M) { a.applyMatrix4(M); b.applyMatrix4(M); } const l = a.distanceTo(b); if (l < corta) continue; const s = r(), k = A.length / 3, gr = o.grueso ?? 1; for (const [t, w] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { A.push(a.x, a.y, a.z); B.push(b.x, b.y, b.z); L.push(t, w * gr, s, l); } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  if (!A.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('aHasta', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('aLado', new THREE.Float32BufferAttribute(L, 4)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 0.5; return g;
}

const COSA_V = `attribute vec4 aColor; attribute vec2 aTipo; varying vec3 vW, vN, vO; varying vec4 vC; varying vec2 vT; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix)*normal; vO = position; vC = aColor; vT = aTipo; gl_Position = projectionMatrix*viewMatrix*w; }`;
const COSA_F = `varying vec3 vW, vN, vO; varying vec4 vC; varying vec2 vT; uniform float uModo, uVe, uCae, uAlto, uCine; uniform vec3 uNegra, uClara;
//COMUN
/** Rayado a lápiz: osc, cuánto hay que oscurecer. De lejos se queda en un gris. */
float trazos(vec2 q, float sep, float osc){ vec4 g = texture2D(tGrano, q*.37); float f = (q.x + q.y*.6)/sep + (g.w - .5)*1.3, w = fwidth(f), d = abs(fract(f) - .5)*2., an = 1. - osc*.95; return mix(smoothstep(an - .22 - w, an + .22 + w, d), osc*.62, smoothstep(.30, .95, w)); }
/** Lo de verdad, visto en sueños: papel, sombra a rayas y el borde más apretado. */
vec3 aLapiz(vec3 N, vec3 V, float ve, float clase, vec2 uv, float d){
  vec3 a = abs(N), E = luzSueno(N, ve); vec2 q = a.y > .72 ? vW.xz : a.x > a.z ? vec2(vW.z, vW.y) : vW.xy; float luz = dot(E, vec3(.33)), osc = clamp(1.10 - luz*1.45, 0., 1.), bor = pow(clamp(1. - max(dot(N, V), 0.), 0., 1.), 3.), g = texture2D(tGrano, q*1.7).w;
  float l = trazos(q, .034, osc)*.62 + trazos(vec2(-q.x, q.y)*1.1 + .3, .041, clamp(osc*1.7 - .85, 0., 1.))*.5; l = max(l, bor*.55); l *= .55 + .75*g;
  if (clase > .5) { float y = uv.y*6.5, f = fract(y), o = abs(f - .5 - .20*sin(uv.x*64. + floor(y)*2.7)*sin(uv.x*23. + floor(y)*5.)); l = (1. - smoothstep(.05, .13, o))*step(.06, uv.x)*step(uv.x, .55 + .38*azar(vec2(floor(y), 3.)))*step(.7, y)*step(y, 5.6)*.8; }
  vec3 c = mix(PAPEL*mix(E, vec3(luz), .3)*1.04, vec3(.23, .21, .30), clamp(l, 0., .9)); if (uTecho > -.5) c = mix(c, c*vec3(.30, .28, .36), smoothstep(-.1, .9, uTecho)*(1. + uCine*.0)); if (uCine > .5) return c*.16 + vec3(.010, .009, .016); return bruma(c, d);
}
void main(){
  float s = mundo(vW); vec3 V = uCam - vW; float d = max(length(V), 1e-3); V /= d; vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 col;
  if (uModo < .5) { if (max(s, uCine) < .5) discard; col = aLapiz(N, V, vT.x, vT.y, vC.xy, d); }
  else if (uModo < 1.5) {
    if (s > .5) col = aLapiz(N, V, vT.x, 0., vec2(0.), d);
    else {   // una piedra: ceniza prensada, con el sol a ras y la sombra que traiga el suelo
      vec2 uv = enMapa(vW); vec4 R = texture2D(tRelieve, uv); float sobre = vW.y - texture2D(tAlto, uv).r; vec3 w = N*N; w *= w; w /= w.x + w.y + w.z; vec3 p = vW*.55 + vC.w*7.; vec4 x = texture2D(tGrano, p.zy), y = texture2D(tGrano, p.xz), z = texture2D(tGrano, p.xy); float cerca = 1. - smoothstep(3., 14., d);
      vec3 rel = vec3(0., x.y - .5, x.x - .5)*w.x + vec3(y.x - .5, 0., y.y - .5)*w.y + vec3(z.x - .5, z.y - .5, 0.)*w.z, M = normalize(N - rel*1.5*cerca); float tono = (x.w*w.x + y.w*w.y + z.w*w.z - .5)*1.1, k = clamp(.42 + tono + (vC.w - .5)*.5, 0., 1.); vec3 alb = mix(uNegra*1.5, uClara*.95, k*k*(3. - 2.*k)); float pix = min(d*.0016, 1.), so = smoothstep(R.z, R.w, max(sobre, .012)), luz = so*smoothstep(-.03, .10, dot(N, uSolDir)); if (luz > .003) luz *= cuerpos(vW + N*.02, pix);
      vec3 E = uSolColor*(luz*ceniza(M, V, uSolDir)) + mix(uAmbSuelo, uAmbCielo, M.y*.5 + .5)*vT.x + uSolColor*(.0105 + .016*max(-M.y, 0.) + .012*max(dot(M, -uSolDir), 0.)*vT.x)*smoothstep(-.05, .15, sobre + .05); col = alb*(E + luzViva(vW, M) + linterna(vW, M));
    }
  } else {   // soñada: se deshace por arriba cuando se la mira de frente
    float h = clamp(vO.y/uAlto, 0., 1.), th = .05 + .30*azar(floor(vO.xz*44.) + floor(vO.y*44.)*7.13) + .24*(1. - h), ve = max(uVe, 0.); if (s < .5 && (uVe < .002 || uCae > th)) discard;
    vec3 E = luzSueno(N, vT.x); float bor = pow(clamp(1. - abs(dot(N, V)), 0., 1.), 4.), g = texture2D(tGrano, vO.xy*2.3 + vO.z*1.7).w; col = vC.rgb*(E*1.05*(.93 + .14*g) + luzViva(vW, N)*.5) + vec3(.80, .80, .90)*(bor*.22 + pow(max(dot(N, normalize(V + normalize(vec3(-.6, .8, .5)))), 0.), 60.)*.35)*vT.x + vC.rgb*vC.w; if (s < .5) { float f = smoothstep(th - .10, th, uCae); col = mix(col*(.62 + .38*ve), vec3(.34, .30, .42), f*.8); } else col = bruma(col, d);
  }
  if (uTinta > -50.) { float m = vW.y - nivel(vW); col = mix(tintada(N, V), col, smoothstep(0., .05, m + (azar(floor(vW.xz*60.)) - .5)*.03)); }
  gl_FragColor = vec4(min(max(col, 0.), 48.), 1.);
}`;
const RAYA_V = `attribute vec3 aHasta; attribute vec4 aLado; uniform vec2 uPix; uniform float uBulle; varying vec3 vW; varying vec4 vL;
float az(float x){ return fract(sin(x*91.17 + 3.1)*43758.5453); }
void main(){
  vec3 a = (modelMatrix*vec4(position, 1.)).xyz, b = (modelMatrix*vec4(aHasta, 1.)).xyz; float se = aLado.z*97. + uBulle, pasa = .012 + .03*az(se); vec3 e = normalize(b - a); a -= e*pasa*az(se + 1.); b += e*pasa; mat4 M = projectionMatrix*viewMatrix; vec4 A = M*vec4(a, 1.), B = M*vec4(b, 1.);
  if (A.w < .03 && B.w >= .03) A = mix(B, A, (B.w - .03)/(B.w - A.w)); else if (B.w < .03 && A.w >= .03) B = mix(A, B, (A.w - .03)/(A.w - B.w));
  vec2 p = A.xy/max(A.w, .02), q = B.xy/max(B.w, .02), d = (q - p)*uPix, u = d/max(length(d), 1e-3), n = vec2(-u.y, u.x); vec4 c = aLado.x < .5 ? A : B; vW = aLado.x < .5 ? a : b; float w = max(1.15, min(3.2, 2.6*uPix.y/540./max(c.w, .6)))*abs(aLado.y), tiembla = (az(se + aLado.x*7. + 2.) - .5)*min(2.2, 5./max(c.w, .5))*uPix.y/540.;
  c.xy += n*(sign(aLado.y)*w + tiembla)/uPix*c.w; c.z -= .00035*c.w + .00002; if (A.w < .03 && B.w < .03) c = vec4(2., 2., 2., 1.); vL = vec4(aLado.x*aLado.w, sign(aLado.y), aLado.z, aLado.w); gl_Position = c;
}`;
const RAYA_F = `varying vec3 vW; varying vec4 vL; uniform float uCine;
//COMUN
void main(){ if (max(mundo(vW), uCine) < .5) discard; float g = texture2D(tGrano, vec2(vL.x*1.9, vL.y*.02 + vL.z*9.)).w, a = (1. - smoothstep(.45, 1., abs(vL.y)))*clamp(.52 + (g - .42)*1.9, .12, 1.)*exp(-length(vW - uCam)*.012); if (uTinta > -50.) a *= smoothstep(0., .05, vW.y - nivel(vW)); vec3 c = vec3(.17, .15, .24); c = mix(c, vec3(.86, .84, .95), max(smoothstep(.25, .9, uTecho), uCine)); gl_FragColor = vec4(c, a*.92); }`;
/** La ceniza en la que se deshace lo soñado: cada grano sabe de dónde salió, así que también sabe volver. */
const GRANO_V = `attribute vec4 aGrano; attribute vec3 aTinte; uniform float uCae, uPx, uTope; varying vec4 vC; varying vec3 vW; void main(){ vec3 p = position; float t = uCae - aGrano.x; vec4 w = modelMatrix*vec4(p, 1.); float caida = sqrt(2.*max(w.y - aGrano.w, .001)/${G.toFixed(3)}), q = min(max(t, 0.), caida); w.y -= .5*${G.toFixed(3)}*q*q; w.xz += vec2(aGrano.y, aGrano.z)*q; float queda = 1. - smoothstep(caida + .15, caida + .9, t); vW = w.xyz; vC = vec4(mix(aTinte, vec3(.30, .27, .37), clamp(t*1.6, .25, 1.)), step(.0, t)*queda*uTope); vec4 c = projectionMatrix*viewMatrix*w; gl_Position = vC.a > .01 ? c : vec4(2., 2., 2., 1.); gl_PointSize = clamp(uPx*.011/max(c.w, .1), 1.2, 9.); }`;
const GRANO_F = `varying vec4 vC; varying vec3 vW;
//COMUN
void main(){ vec2 q = gl_PointCoord - .5; if (dot(q, q) > .25 || mundo(vW) > .5) discard; gl_FragColor = vec4(vC.rgb*.42, vC.a); }`;

/** Los materiales. `D.alto(h)`: altura del lienzo en píxeles; `D.paso(dt)`: el temblor del lápiz. */
export function crearDibujo(S, suelo) {
  const u = value => ({ value }), c = h => new THREE.Vector3(...S.lineal(h)), pix = u(new THREE.Vector2(960, 540)), bulle = u(0), cine = u(0), px = u(540), col = { uNegra: u(c('#1b1626')), uClara: u(c('#7d7394')) };
  const otra = (m, mas) => { const x = m.clone.call(Object.assign(Object.create(Object.getPrototypeOf(m)), m, { uniforms: {} })); x.uniforms = { ...m.uniforms, ...mas }; return x; }, cosa = (modo, op = {}, mas = {}) => suelo.mat(COSA_V, COSA_F, { ...col, uModo: u(modo), uVe: u(0), uCae: u(0), uAlto: u(3), uCine: cine, ...mas }, { blending: THREE.NoBlending, side: THREE.DoubleSide, ...op }), D = {
    lapiz: cosa(0, { polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -4 }), roca: cosa(1, { side: THREE.FrontSide }), raya: suelo.mat(RAYA_V, RAYA_F, { uPix: pix, uBulle: bulle, uCine: cine }, { ...VELADA, side: THREE.DoubleSide }),
    sonada: (uVe, uCae, alto) => cosa(2, {}, { uVe, uCae, uAlto: u(alto) }), grano: uCae => suelo.mat(GRANO_V, GRANO_F, { uCae, uPx: px, uTope: u(1) }, { ...VELADA }),
    alto(h, w) { px.value = h; pix.value.set(w || h * 16 / 9, h); }, mallas: [], visto: null, /** Los dibujos solo hacen falta dentro del sueño, o si se ve por la puerta. */ ver(si) { if (D.visto === si) return; D.visto = si; for (const m of D.mallas) m.visible = si; }, t: 0, paso(dt) { D.t += dt; if (D.t > 0.17) { D.t = 0; bulle.value = Math.floor(Math.random() * 40); } },
    /** Pone en el mundo el dibujo de unas partes: la malla que tapa a la de verdad y sus rayas. */
    async pon(partes, { padre = null, suelo: y = -1e3, respiro, ao = true, solo = false } = {}) { const g = coser(partes, S); if (ao) await tapar(g, respiro, { suelo: y }); const m = new THREE.Mesh(g, D.lapiz), e = rayas(partes), L = [m]; m.renderOrder = 1; if (e) { const l = new THREE.Mesh(e, D.raya); l.renderOrder = 6; L.push(l); } void solo; for (const o of L) if (padre) padre.add(o); else S.propio(o); D.mallas.push(...L); return L; },
  }; D.otra = otra; return D;
}
/** Granos repartidos por la superficie de una malla cosida. */
export function desgranar(g, n, sem, yS) {
  const P = g.attributes.position.array, C = g.attributes.aColor.array, I = g.index.array, r = dado(sem), ac = []; let s = 0, alto = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { a.fromArray(P, I[i] * 3); b.fromArray(P, I[i + 1] * 3); c.fromArray(P, I[i + 2] * 3); alto = Math.max(alto, a.y); s += Math.sqrt(b.sub(a).cross(c.sub(a)).length()); ac.push(s); }
  const p = new Float32Array(n * 3), q = new Float32Array(n * 4), t = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const x = r() * s; let lo = 0, hi = ac.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (ac[m] < x) lo = m + 1; else hi = m; } let A = r(), B = r(); if (A + B > 1) { A = 1 - A; B = 1 - B; } const i = lo * 3; for (let e = 0; e < 3; e++) { const o = P[I[i] * 3 + e]; p[k * 3 + e] = o + (P[I[i + 1] * 3 + e] - o) * A + (P[I[i + 2] * 3 + e] - o) * B; t[k * 3 + e] = C[I[i] * 4 + e] * 0.6; } q[k * 4] = 0.05 + 0.30 * r() + 0.24 * (1 - p[k * 3 + 1] / alto); q[k * 4 + 1] = (r() - 0.5) * 0.09; q[k * 4 + 2] = (r() - 0.5) * 0.09; q[k * 4 + 3] = yS + 0.004; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('aGrano', new THREE.BufferAttribute(q, 4)); o.setAttribute('aTinte', new THREE.BufferAttribute(t, 3)); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, alto / 2, 0), alto + 1); return o;
}
export const SOLV3 = new THREE.Vector3(...SOL);
