// La sábana que tapa el ventanal: tela de verdad, colgada de nueve pinzas. Deja pasar algo de luz, y se adivina que detrás hay una cosa muy grande.
// Al caer se simula por encima, con pocos puntos, y se va posando en la postura de `trastero-sabana-pose.js`: esa se simuló aparte con miles, chocando consigo misma, y trae ya su sombra.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat } from './obra.js';
import { BAHIA } from './trastero-casa.js';
import { despieza } from './despiece.js';
import { POSTURA } from './trastero-sabana-pose.js';
const { lugar, V3, topa, mezcla, suave } = K, { PI, sin, cos, abs, max, min, round, floor, hypot, exp } = Math;

const X0 = BAHIA.x0 - .16, X1 = BAHIA.x1 + .16, Y1 = 3.03, Z = -15.4, ALTO = 3.02, PINZAS = 9, VECES = 3, FX = POSTURA.NX, FY = POSTURA.NY, NX = FX / VECES, NY = FY / VECES; // los puntos que se pintan, y los que se mueven
const CAE = [1.7, 4], SONDAS = [-2.1, -.5, 1.1], BOCA = -15.43; // más atrás está la moldura del mirador
const ATRAS = .17, FRENTE = [.025, .22]; // colgada, tapa la luz: casi todo lo que enseña le llega de detrás
const LARGO = (X1 - X0) * 1.05, RAYAS = .2;
const V = `
uniform float uTiempo, uQuieta; attribute vec2 aSombra; varying vec3 vP, vN; varying vec2 vU, vS;
void main(){ vS = aSombra; vec3 p = position; float k = uQuieta * (1. - uv.y); p.z += k * (.012 * sin(uTiempo * .55 + p.x * 1.7) + .008 * sin(uTiempo * .83 + p.x * 3.1 + p.y * 1.3)); vP = p; vN = normal; vU = uv; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const F = `
uniform vec3 uAmb[18], uDir[3], uDirC[3], uHacia, uDcha, uSube, uMontantes; uniform vec4 uSilueta; uniform vec3 uGesto; uniform float uAtras, uFrente, uSuelo; varying vec3 vP, vN; varying vec2 vU, vS;
__GLSL__
// quien está detrás, a contraluz: tres patas, el cuerpo, la cabeza cuadrada con sus dos cámaras y la antena. uGesto: cuánto mueve la cabeza (x, y) y cuánto se le enciende la bolita (z)
float bloque(vec2 p, vec2 c, vec2 h, float r){ vec2 q = abs(p - c) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float palo(vec2 p, vec2 a, vec2 b, float r){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)) - r; }
vec2 punta(){ return vec2(-.12 + uGesto.x * 2.6, 1.335 + uGesto.y * .7); }
float quien(vec2 p){
  vec2 l = vec2(abs(p.x), p.y), h = p - uGesto.xy, k = vec2(abs(h.x), h.y); float d = bloque(p, vec2(0., .59), vec2(.172, .15), .05); d = min(d, bloque(p, vec2(0., .41), vec2(.135, .04), .02)); d = min(d, bloque(p, vec2(uGesto.x * .5, .77), vec2(.045, .05), .01));
  d = min(d, min(palo(l, vec2(.1, .41), vec2(.2, .385), .015), min(palo(l, vec2(.2, .385), vec2(.275, .24), .015), palo(l, vec2(.275, .24), vec2(.28, .03), .015)))); d = min(d, min(palo(p, vec2(0., .4), vec2(0., .03), .016), min(bloque(l, vec2(.28, .012), vec2(.05, .014), .01), bloque(p, vec2(0., .012), vec2(.05, .014), .01))));
  d = min(d, min(bloque(h, vec2(0., .875), vec2(.163, .085), .03), min(bloque(h, vec2(0., .96), vec2(.176, .013), .008), bloque(k, vec2(.18, .878), vec2(.022, .034), .01)))); vec2 a = vec2(-.12, .965) + uGesto.xy, b = punta(); d = min(d, min(palo(p, a, b, .0085), length(p - b) - .024)); return d;
}
float tira(float d, float h, float f){ return clamp((min(d + f * .5, h) - max(d - f * .5, -h)) / f, 0., 1.); } // cuánto de una raya de medio ancho h cae en un punto de la pantalla
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float cielo = vS.x; if (dot(N, V) < 0.) { N = -N; cielo = vS.y; } cielo = mix(1., cielo, uSuelo);
  vec3 c = vec3(.80, .76, .86); float raya = smoothstep(.0, .004, abs(vU.y - .055) - .012) * smoothstep(.0, .004, abs(vU.y - .095) - .005); c = mix(vec3(.33, .17, .72), c, raya);
  // a rayas de arriba abajo, una ancha y dos finas cada palmo: en el suelo, son las que dicen que aquello es tela y por dónde se dobla
  float u = (fract(vU.x * ${(LARGO / RAYAS).toFixed(4)}) - .5) * ${RAYAS.toFixed(3)}, fu = max(fwidth(vU.x) * ${LARGO.toFixed(3)}, 1e-5); c = mix(c, vec3(.40, .27, .74), .82 * min(1., tira(u, .0075, fu) + tira(abs(u) - .0195, .0019, fu)));
  vec2 d = vU * vec2(6., 4.) + .5, g = abs(fract(d) - .5); float pliegue = exp(-g.x * g.x * 900.) * .5 + exp(-g.y * g.y * 900.) * .5; vec2 h = vU * vec2(4200., 2700.), hw = fwidth(h); float trama = .5 + .25 * (sin(h.x) * (1. - smoothstep(.7, 2.6, hw.x)) + sin(h.y) * (1. - smoothstep(.7, 2.6, hw.y)));
  // la luz se mide en tres sitios a lo ancho, que de una punta a otra hay casi cinco metros
  vec3 n2 = N * N, luz = vec3(0.); for (int i = 0; i < 3; i++) { float a = (vP.x + .5) / 1.6 - float(i) + 1., w = clamp(1. - abs(i == 1 ? a : i == 0 ? max(a, 0.) : min(a, 0.)), 0., 1.), q = dot(N, uDir[i]); int j = i * 6; luz += w * (n2.x * (N.x > 0. ? uAmb[j] : uAmb[j + 1]) + n2.y * (N.y > 0. ? uAmb[j + 2] : uAmb[j + 3]) + n2.z * (N.z > 0. ? uAmb[j + 4] : uAmb[j + 5]) + uDirC[i] * (max(0., q) + .35 * max(0., -q))); }
  luz *= cielo; luz += (luzViva(vP, N) + luzViva(vP, -N) * .35) * mix(1., cielo, .6) + linterna(vP, N) * mix(1., cielo, .45);
  // lo que llega de detrás: más, por donde está El Abismo visto desde donde se mira
  vec3 r = -V; float x = dot(r, uDcha), y = dot(r, uSube), z = max(0., dot(r, uHacia)); vec2 e = vec2(x, y + .02); float foco = exp(-dot(e / vec2(.62, .34), e / vec2(.62, .34))), ancho = exp(-dot(e / vec2(1.25, .7), e / vec2(1.25, .7))), hueco = exp(-dot(e / vec2(.13, .12), e / vec2(.13, .12)));
  float canto = .45 + .55 * abs(N.z); vec3 atras = (vec3(.62, .30, .95) * (.10 + .34 * ancho) + vec3(1.6, .72, .34) * foco * (1. - .55 * hueco)) * z * canto;
  float s = 1.; for (int i = 0; i < 3; i++) { float q = (vP.x - uMontantes[i]) / .14; s *= 1. - .22 * exp(-q * q); } { float q = (vP.y - .96) / .12; s *= 1. - .16 * exp(-q * q); }
  if (uSilueta.w > .001) { vec2 p = (vP.xy - uSilueta.xy) / uSilueta.z; float m = 1. - smoothstep(-.016, .022, quien(p)); s *= 1. - .86 * m * uSilueta.w; vec2 q = p - punta(); atras += vec3(2.2, .34, .22) * (exp(-dot(q, q) * 900.) + .22 * exp(-dot(q, q) * 60.)) * uGesto.z * uSilueta.w; }
  // y desde el ventanal se le ve la otra cara: a esa El Abismo la alumbra de lleno
  vec3 llena = (vec3(.62, .30, .95) * .8 + vec3(1.6, .72, .34) * .42) * (.25 + .75 * abs(dot(N, uHacia))) * smoothstep(-.05, .3, dot(V, uHacia));
  vec3 o = c * luz * uFrente * (.93 + .14 * trama) + (atras * s * mix(vec3(1.), c * 1.2, .6) + c * llena) * uAtras * (.88 + .24 * trama); o *= 1. - .16 * pliegue; gl_FragColor = vec4(o, 1.);
}`;

const lee = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), PESOS = [0, 1 / 3, 2 / 3, 1].map(t => [.5 * (-t + 2 * t * t - t ** 3), .5 * (2 - 5 * t * t + 3 * t ** 3), .5 * (t + 4 * t * t - 3 * t ** 3), .5 * (t ** 3 - t * t)]);
/** La postura en la que se queda: todos sus puntos, los pocos que se mueven, y el cielo que ve cada uno. */
function postura() { const { lo, hi } = POSTURA, q = new Uint16Array(lee(POSTURA.P).buffer), toda = Float32Array.from(q, (v, k) => mezcla(lo[k % 3], hi[k % 3], v / 65535)), poca = new Float32Array((NX + 1) * (NY + 1) * 3); for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) for (let e = 0; e < 3; e++) poca[(j * (NX + 1) + i) * 3 + e] = toda[(j * VECES * (FX + 1) + i * VECES) * 3 + e]; return { toda, poca, sombra: lee(POSTURA.S) }; }

export function crearSabana(S, A, { zona = 'mirador' } = {}) {
  const W = X1 - X0, n = (NX + 1) * (NY + 1), P = new Float32Array(n * 3), Q = new Float32Array(n * 3), I = (i, j) => j * (NX + 1) + i, dx = W * 1.05 / NX, dy = ALTO / NY, fija = new Float32Array(n), D = postura(), az = S.azar('sabana');
  const pinzaI = k => round(k * NX / (PINZAS - 1)), pinzaX = k => mezcla(X0 + .02, X1 - .02, k / (PINZAS - 1));
  function cuelga() { for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = I(i, j), u = i / NX, y = Y1 - j * dy; P[k * 3] = mezcla(X0 + .02, X1 - .02, u); P[k * 3 + 1] = y; P[k * 3 + 2] = Z + (.02 + .045 * j / NY) * sin(u * 39.3 + .4 * sin(j / NY * 6.3)) + .012 * sin(u * 87 + j / NY * 3.6); } Q.set(P); fija.fill(0); for (let k = 0; k < PINZAS; k++) fija[I(pinzaI(k), 0)] = 1; }
  // muelles: a lo largo, a lo alto y en diagonal
  const L = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { if (i < NX) L.push(I(i, j), I(i + 1, j), dx); if (j < NY) L.push(I(i, j), I(i, j + 1), dy); if (i < NX && j < NY) L.push(I(i, j), I(i + 1, j + 1), hypot(dx, dy), I(i + 1, j), I(i, j + 1), hypot(dx, dy)); if (i < NX - 1) L.push(I(i, j), I(i + 2, j), -dx * 2); if (j < NY - 1) L.push(I(i, j), I(i, j + 2), -dy * 2); }
  const M = Float64Array.from(L), g = 4.9;
  function paso(dt, vueltas = 7, posa = 0) {   // posa: cuánto tira ya de cada punto la postura en la que se va a quedar
    const f = dt * dt, blanda = 1 - posa; for (let k = 0; k < n; k++) { if (fija[k]) continue; const a = k * 3, abajo = P[a + 1] <= D.poca[a + 1] + .002, r = abajo ? .55 : .985; for (let e = 0; e < 3; e++) { const p = P[a + e], v = (p - Q[a + e]) * r; Q[a + e] = p; P[a + e] = p + v; } P[a + 1] -= g * f; P[a + 2] += f * (.55 * sin(P[a] * 1.9 + 1.3 + t * 2.1) + .5 * sin(P[a] * 4.3 + P[a + 1] * 2.2 - t * 3) + .3); }
    for (let q = 0; q < vueltas; q++) for (let s = 0; s < M.length; s += 3) { const a = M[s] * 3, b = M[s + 1] * 3, l0 = M[s + 2], x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, L0 = abs(l0); let k = (l - L0) / l * .5; if (l0 < 0) { if (l > L0 * .55) continue; k = (l - L0 * .55) / l * mezcla(.1, .012, posa); } else if (l < L0) k *= blanda; const wa = fija[M[s]] ? 0 : 1, wb = fija[M[s + 1]] ? 0 : 1; if (wa + wb === 0) continue; k *= 2 / (wa + wb); P[a] += x * k * wa; P[a + 1] += y * k * wa; P[a + 2] += z * k * wa; P[b] -= x * k * wb; P[b + 1] -= y * k * wb; P[b + 2] -= z * k * wb; }
    const tira = posa >= 1 ? 1 : 1 - exp(-dt * 9 * posa * posa / (1.02 - posa)); for (let k = 0; k < n; k++) { const a = k * 3; if (P[a + 1] < D.poca[a + 1]) P[a + 1] = D.poca[a + 1]; P[a + 2] = topa(P[a + 2], P[a + 1] > .3 ? BOCA : -15.62, -14.42); P[a] = topa(P[a], X0 - .1, X1 + .12); if (tira && !fija[k]) for (let e = 0; e < 3; e++) P[a + e] += (D.poca[a + e] - P[a + e]) * tira; }
  }
  let estado = 'colgada', t = 0, resto = 0, quieta = 0, avisa = 0; cuelga(); if (!S.horno) for (let k = 0; k < 90; k++) paso(1 / 60, 6);
  // las pinzas: saltan una detrás de otra
  const nace = Array.from({ length: PINZAS }, (_, k) => lugar(pinzaX(k), Y1 + .012, Z)), colores = ['#e8b45c', '#c5523f', '#8fc7b2', '#7a4fd0'], parte = [K.une([K.caja(.012, .075, .008, .002), lugar(0, 0, .007, .05)], [K.caja(.012, .075, .008, .002), lugar(0, 0, -.007, -.05)])], pinzas = despieza(S.movil(nace.map((M0, k) => [parte[0], mat.madera(colores[k % 4]), M0]), { hornea: true, zona, fino: 1, id: 'pinzas' }), nace.map(M0 => ({ M: M0, a: [-.01, -.045, -.016], b: [.01, .045, .016] })), { alcance: 3 });
  if (S.horno) return { suelta() {}, caida() {}, actualiza() {}, vista: false, silueta() {}, gesto() {}, pinzas: null };

  // lo que se pinta: tres puntos por cada uno que se mueve, en curva. `arruga`: lo que le falta a esa curva para ser la postura de verdad
  const m0 = (FX + 1) * (FY + 1), B = new Float32Array(m0 * 3), nor = new Float32Array(m0 * 3), uv = new Float32Array(m0 * 2), idx = new Uint16Array(FX * FY * 6), medio = new Float32Array((FX + 1) * (NY + 1) * 3), arruga = new Float32Array(m0 * 3);
  { let q = 0; for (let j = 0; j <= FY; j++) for (let i = 0; i <= FX; i++) { const k = j * (FX + 1) + i, b = k + FX + 1; uv[k * 2] = i / FX; uv[k * 2 + 1] = 1 - j / FY; if (i < FX && j < FY) for (const v of [k, b, b + 1, k, b + 1, k + 1]) idx[q++] = v; } }
  function curva(A0, o) {   // de los que se mueven a los que se pintan: primero a lo ancho y luego a lo alto
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= FX; i++) { const a = min(NX - 1, floor(i / VECES)), w = PESOS[i - a * VECES], k = (j * (FX + 1) + i) * 3, b = I(a, j) * 3, a0 = a ? b - 3 : b, c = b + 3, d = a < NX - 1 ? c + 3 : c; for (let e = 0; e < 3; e++) medio[k + e] = w[0] * A0[a0 + e] + w[1] * A0[b + e] + w[2] * A0[c + e] + w[3] * A0[d + e]; }
    const F1 = (FX + 1) * 3; for (let j = 0; j <= FY; j++) { const a = min(NY - 1, floor(j / VECES)), w = PESOS[j - a * VECES], b = a * F1, a0 = a ? b - F1 : b, c = b + F1, d = a < NY - 1 ? c + F1 : c, k = j * F1; for (let e = 0; e < F1; e++) o[k + e] = w[0] * medio[a0 + e] + w[1] * medio[b + e] + w[2] * medio[c + e] + w[3] * medio[d + e]; }
  }
  curva(D.poca, arruga); for (let k = 0; k < m0 * 3; k++) arruga[k] = D.toda[k] - arruga[k];
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(B, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aSombra', new THREE.BufferAttribute(D.sombra, 2, true)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.boundingSphere = new THREE.Sphere(V3((X0 + X1) / 2, 1.5, Z), 3.2);
  /** Los puntos que se pintan y hacia dónde miran. k: cuánto se le notan ya las arrugas. */
  const pinta = k => {
    if (k >= 1) B.set(D.toda); else { curva(P, B); if (k > 0) for (let q = 0; q < B.length; q++) B[q] += arruga[q] * k; }
    nor.fill(0); for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = B[b] - B[a], uy = B[b + 1] - B[a + 1], uz = B[b + 2] - B[a + 2], vx = B[c] - B[a], vy = B[c + 1] - B[a + 1], vz = B[c + 2] - B[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; nor[a] += x; nor[a + 1] += y; nor[a + 2] += z; nor[b] += x; nor[b + 1] += y; nor[b + 2] += z; nor[c] += x; nor[c + 1] += y; nor[c + 2] += z; }
    for (let a = 0; a < nor.length; a += 3) { const l = Math.sqrt(nor[a] * nor[a] + nor[a + 1] * nor[a + 1] + nor[a + 2] * nor[a + 2]) || 1; nor[a] /= l; nor[a + 1] /= l; nor[a + 2] /= l; } geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; propias.uSuelo.value = k; piso.visible = k > 0;
  };
  const amb = Array.from({ length: 18 }, () => V3()), dir = new THREE.Vector4(), punto = V3(), propias = { uAmb: { value: amb }, uDir: { value: SONDAS.map(() => V3(0, 1, 0)) }, uDirC: { value: SONDAS.map(() => V3()) }, uHacia: { value: A.hacia }, uDcha: { value: A.dcha }, uSube: { value: A.sube }, uMontantes: { value: V3(...BAHIA.palos.slice(1)) }, uSilueta: { value: new THREE.Vector4(-1.35, 0, 1.5, 0) }, uGesto: { value: V3() }, uAtras: { value: ATRAS }, uFrente: { value: FRENTE[0] }, uQuieta: { value: 1 }, uSuelo: { value: 0 } };
  const m = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F.replace('__GLSL__', S.glsl || ''), uniforms: { ...S.uniformes, ...propias }, side: THREE.DoubleSide, toneMapped: false }), malla = new THREE.Mesh(geo, m); malla.frustumCulled = true; S.propio(malla, { zona });
  // la sombra del montón en la tarima
  const E = POSTURA.suelo, mapa = new THREE.DataTexture(lee(E.d), E.ancho, E.alto, THREE.RedFormat); mapa.minFilter = mapa.magFilter = THREE.LinearFilter; mapa.needsUpdate = true;
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(E.x1 - E.x0, E.z1 - E.z0).rotateX(-PI / 2).translate((E.x0 + E.x1) / 2, .021, (E.z0 + E.z1) / 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vU; void main(){ vU = vec2(uv.x, 1. - uv.y); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D uMapa; uniform float uSuelo; varying vec2 vU; void main(){ gl_FragColor = vec4(0., 0., 0., texture2D(uMapa, vU).r * uSuelo * .86); }', uniforms: { uMapa: { value: mapa }, uSuelo: propias.uSuelo }, transparent: true, depthWrite: false, toneMapped: false })); piso.renderOrder = 3; S.propio(piso, { zona }); pinta(0);

  const vuelo = nace.map(() => null); const m4 = new THREE.Matrix4();
  const suelta1 = k => { fija[I(pinzaI(k), 0)] = 0; vuelo[k] = { x: pinzaX(k), y: Y1 + .02, z: Z, vx: (az() - .5) * .9, vy: 1.1 + az() * .7, vz: .7 + az() * .6, a: 0, w: 9 + az() * 9, b: az() * 6 }; S.sonido.golpe({ tipo: 'madera', hz: (1250 + k * 90) / 165, fuerza: .26, en: V3(pinzaX(k), Y1, Z) }); };
  const cae = () => { propias.uQuieta.value = 0; };
  const mide = () => { const baja = propias.uSuelo.value; SONDAS.forEach((x, i) => { S.luzEn?.(punto.set(x, mezcla(1.6, .42, baja), Z + .35), amb.slice(i * 6, i * 6 + 6), dir); propias.uDir.value[i].set(dir.x, dir.y, dir.z); propias.uDirC.value[i].setScalar(max(0, dir.w)); }); };
  const yo = {
    malla, uni: propias, pinzas, get vista() { return estado !== 'colgada'; }, get suelo() { return estado === 'suelo'; },
    suelta() { if (estado !== 'colgada') return; estado = 'suelta'; t = 0; cae(); },
    /** Ya en el suelo, sin verla caer. */
    caida() { estado = 'suelo'; cae(); fija.fill(0); propias.uAtras.value = 0; propias.uFrente.value = FRENTE[1]; pinta(1); avisa = 0; for (let k = 0; k < PINZAS; k++) { pinzas.pon(k, lugar(pinzaX(k) + (az() - .5) * .4, .012, Z + .95 + az() * .35, PI / 2, az() * 6, 0)); } },
    /** Para la historia: alguien detrás. k, de 0 a 1; `escala`, cuánto la agranda la luz. `gesto(x, y, luz)`: cuánto mueve la cabeza, en metros, y cuánto se le enciende la antena. */
    silueta(k, x = -1.35, y = 0, escala = 1.5) { propias.uSilueta.value.set(x, y, escala, k); }, gesto(x = 0, y = 0, luz = 0) { propias.uGesto.value.set(x, y, luz); },
    actualiza(dt) {
      if ((avisa -= dt) <= 0) { avisa = .5; mide(); } for (let k = 0; k < PINZAS; k++) { const q = vuelo[k]; if (!q) continue; q.vy -= 4.9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.w * dt; if (q.y < .012) { q.y = .012; if (q.vy < -.6) { q.vy *= -.35; q.vx *= .5; q.vz *= .5; q.w *= .4; S.sonido.golpe({ tipo: 'madera', hz: 9.09, fuerza: .06, en: V3(q.x, 0, q.z) }); } else { pinzas.pon(k, lugar(q.x, .012, q.z, PI / 2, q.b, 0)); vuelo[k] = null; continue; } } pinzas.pon(k, m4.copy(lugar(q.x, q.y, q.z, q.a, q.b, 0))); }
      if (estado !== 'suelta') return; t += dt; const j = min(PINZAS, floor((t - .05) / .19) + 1); for (let k = 0; k < j; k++) if (fija[I(pinzaI(k), 0)]) suelta1(k);
      const posa = suave(...CAE, t); propias.uAtras.value = ATRAS * (1 - suave(1.2, 2.6, t)); propias.uFrente.value = mezcla(FRENTE[0], FRENTE[1], suave(1.4, 3, t)); resto += dt; let v = 0; while (resto >= 1 / 60 && v++ < 3) { resto -= 1 / 60; paso(1 / 60, 7, posa); } if (v > 3) resto = 0; pinta(posa); if (t > .5 && !quieta) { quieta = 1; S.sonido.ruido({ hz: 700, a: 300, dura: 1.5, q: .5, fuerza: .12, en: V3(-.5, 1, Z), ataque: .3 }); } if (posa >= 1) { estado = 'suelo'; avisa = 0; }
    },
  }; return yo;
}
