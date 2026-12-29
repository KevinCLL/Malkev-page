// La sábana que tapa el ventanal: tela de verdad, colgada de nueve pinzas. Deja pasar algo de luz, y se adivina que detrás hay una cosa muy grande.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat } from './obra.js';
import { BAHIA } from './trastero-casa.js';
import { despieza } from './despiece.js';
const { lugar, V3, topa, mezcla, suave } = K, { PI, sin, cos, abs, max, min, round, floor, hypot, exp } = Math;

const X0 = BAHIA.x0 - .16, X1 = BAHIA.x1 + .16, Y1 = 3.03, Z = -15.4, ALTO = 3.02, NX = 30, NY = 18, PINZAS = 9;
const ATRAS = .17, FRENTE = [.025, .22]; // colgada, tapa la luz: casi todo lo que enseña le llega de detrás
const V = `
uniform float uTiempo, uQuieta; varying vec3 vP, vN; varying vec2 vU;
void main(){ vec3 p = position; float k = uQuieta * (1. - uv.y); p.z += k * (.012 * sin(uTiempo * .55 + p.x * 1.7) + .008 * sin(uTiempo * .83 + p.x * 3.1 + p.y * 1.3)); vP = p; vN = normal; vU = uv; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const F = `
uniform vec3 uAmb[6], uDir, uDirC, uHacia, uDcha, uSube, uMontantes; uniform vec4 uSilueta; uniform vec3 uGesto; uniform float uAtras, uFrente; varying vec3 vP, vN; varying vec2 vU;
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
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  vec3 c = vec3(.80, .76, .86); float raya = smoothstep(.0, .004, abs(vU.y - .055) - .012) * smoothstep(.0, .004, abs(vU.y - .095) - .005); c = mix(vec3(.33, .17, .72), c, raya);
  vec2 d = vU * vec2(6., 4.) + .5, g = abs(fract(d) - .5); float pliegue = exp(-g.x * g.x * 900.) * .5 + exp(-g.y * g.y * 900.) * .5; vec2 h = vU * vec2(520., 340.); float trama = .5 + .25 * (sin(h.x) + sin(h.y)); trama = mix(trama, .5, smoothstep(.6, 2.2, length(cameraPosition - vP)));
  vec3 n2 = N * N, luz = n2.x * (N.x > 0. ? uAmb[0] : uAmb[1]) + n2.y * (N.y > 0. ? uAmb[2] : uAmb[3]) + n2.z * (N.z > 0. ? uAmb[4] : uAmb[5]); luz += uDirC * (max(0., dot(N, uDir)) + .35 * max(0., -dot(N, uDir)));
  luz += luzViva(vP, N) + luzViva(vP, -N) * .35 + linterna(vP, N);
  // lo que llega de detrás: más, por donde está El Abismo visto desde donde se mira
  vec3 r = -V; float x = dot(r, uDcha), y = dot(r, uSube), z = max(0., dot(r, uHacia)); vec2 e = vec2(x, y + .02); float foco = exp(-dot(e / vec2(.62, .34), e / vec2(.62, .34))), ancho = exp(-dot(e / vec2(1.25, .7), e / vec2(1.25, .7))), hueco = exp(-dot(e / vec2(.13, .12), e / vec2(.13, .12)));
  float canto = .45 + .55 * abs(N.z); vec3 atras = (vec3(.62, .30, .95) * (.10 + .34 * ancho) + vec3(1.6, .72, .34) * foco * (1. - .55 * hueco)) * z * canto;
  float s = 1.; for (int i = 0; i < 3; i++) { float q = (vP.x - uMontantes[i]) / .14; s *= 1. - .22 * exp(-q * q); } { float q = (vP.y - .96) / .12; s *= 1. - .16 * exp(-q * q); }
  if (uSilueta.w > .001) { vec2 p = (vP.xy - uSilueta.xy) / uSilueta.z; float m = 1. - smoothstep(-.016, .022, quien(p)); s *= 1. - .86 * m * uSilueta.w; vec2 q = p - punta(); atras += vec3(2.2, .34, .22) * (exp(-dot(q, q) * 900.) + .22 * exp(-dot(q, q) * 60.)) * uGesto.z * uSilueta.w; }
  vec3 o = c * luz * uFrente * (.93 + .14 * trama) + atras * s * uAtras * (.88 + .24 * trama) * mix(vec3(1.), c * 1.2, .6); o *= 1. - .16 * pliegue; gl_FragColor = vec4(o, 1.);
}`;

export function crearSabana(S, A, { zona = 'mirador' } = {}) {
  const W = X1 - X0, n = (NX + 1) * (NY + 1), P = new Float32Array(n * 3), Q = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [], I = (i, j) => j * (NX + 1) + i, dx = W * 1.05 / NX, dy = ALTO / NY, fija = new Float32Array(n), suelo = new Float32Array(n), az = S.azar('sabana');
  const pinzaI = k => round(k * NX / (PINZAS - 1)), pinzaX = k => mezcla(X0 + .02, X1 - .02, k / (PINZAS - 1));
  function cuelga() { for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = I(i, j), u = i / NX, y = Y1 - j * dy; P[k * 3] = mezcla(X0 + .02, X1 - .02, u); P[k * 3 + 1] = y; P[k * 3 + 2] = Z + (.02 + .045 * j / NY) * sin(i * 1.31 + .4 * sin(j * .35)) + .012 * sin(i * 2.9 + j * .2); } Q.set(P); fija.fill(0); for (let k = 0; k < PINZAS; k++) fija[I(pinzaI(k), 0)] = 1; }
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = I(i, j); uv[k * 2] = i / NX; uv[k * 2 + 1] = 1 - j / NY; suelo[k] = .008 + .11 * (1 - j / NY) * (.35 + .65 * az()) + .035 * max(0, sin(i * 1.1 + j * .7)); if (i < NX && j < NY) idx.push(k, I(i, j + 1), I(i + 1, j + 1), k, I(i + 1, j + 1), I(i + 1, j)); }
  // muelles: a lo largo, a lo alto y en diagonal
  const L = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { if (i < NX) L.push(I(i, j), I(i + 1, j), dx); if (j < NY) L.push(I(i, j), I(i, j + 1), dy); if (i < NX && j < NY) L.push(I(i, j), I(i + 1, j + 1), hypot(dx, dy), I(i + 1, j), I(i, j + 1), hypot(dx, dy)); if (i < NX - 1) L.push(I(i, j), I(i + 2, j), -dx * 2); if (j < NY - 1) L.push(I(i, j), I(i, j + 2), -dy * 2); }
  const M = Float64Array.from(L), g = 4.9;
  function paso(dt, vueltas = 7, posa = 0) {
    const f = dt * dt; for (let k = 0; k < n; k++) { if (fija[k]) continue; const a = k * 3, abajo = P[a + 1] <= suelo[k] + .002, r = abajo ? .55 : .985; for (let e = 0; e < 3; e++) { const p = P[a + e], v = (p - Q[a + e]) * r; Q[a + e] = p; P[a + e] = p + v; } P[a + 1] -= g * f; P[a + 2] += f * (.55 * sin(k * .37 + P[a + 1] * 3.) + .35); }
    for (let q = 0; q < vueltas; q++) for (let s = 0; s < M.length; s += 3) { const a = M[s] * 3, b = M[s + 1] * 3, l0 = M[s + 2], x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, L0 = abs(l0); let k = (l - L0) / l * .5; if (l0 < 0) { if (l > L0 * .55) continue; k = (l - L0 * .55) / l * mezcla(.1, .012, posa); } const wa = fija[M[s]] ? 0 : 1, wb = fija[M[s + 1]] ? 0 : 1; if (wa + wb === 0) continue; k *= 2 / (wa + wb); P[a] += x * k * wa; P[a + 1] += y * k * wa; P[a + 2] += z * k * wa; P[b] -= x * k * wb; P[b + 1] -= y * k * wb; P[b + 2] -= z * k * wb; }
    for (let k = 0; k < n; k++) { const a = k * 3; if (P[a + 1] < suelo[k]) P[a + 1] = suelo[k]; if (P[a + 2] < -15.62) P[a + 2] = -15.62; if (P[a + 2] > -14.42) P[a + 2] = -14.42; if (posa) { const h = P[a + 1] - suelo[k] - .035 - .03 * sin(k * 1.7) * sin(k * .31); if (h > 0) P[a + 1] -= h * min(1, posa * dt * 5); } /* se le va el aire */ P[a] = topa(P[a], X0 - .1, X1 + .1); }
  }
  cuelga(); for (let k = 0; k < 90; k++) paso(1 / 60, 6);
  // las pinzas: saltan una detrás de otra
  const nace = Array.from({ length: PINZAS }, (_, k) => lugar(pinzaX(k), Y1 + .012, Z)), colores = ['#e8b45c', '#c5523f', '#8fc7b2', '#7a4fd0'], parte = [K.une([K.caja(.012, .075, .008, .002), lugar(0, 0, .007, .05)], [K.caja(.012, .075, .008, .002), lugar(0, 0, -.007, -.05)])], pinzas = despieza(S.movil(nace.map((M0, k) => [parte[0], mat.madera(colores[k % 4]), M0]), { hornea: true, zona, fino: 1, id: 'pinzas' }), nace.map(M0 => ({ M: M0, a: [-.01, -.045, -.016], b: [.01, .045, .016] })), { alcance: 3 });
  if (S.horno) return { suelta() {}, caida() {}, actualiza() {}, vista: false, silueta() {}, gesto() {}, pinzas: null };

  const geo = new THREE.BufferGeometry(), nor = new Float32Array(n * 3); geo.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(V3((X0 + X1) / 2, 1.5, Z), 3.2);
  const normales = () => { nor.fill(0); for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { nor[q] += x; nor[q + 1] += y; nor[q + 2] += z; } } for (let k = 0; k < n; k++) { const a = k * 3, l = hypot(nor[a], nor[a + 1], nor[a + 2]) || 1; nor[a] /= l; nor[a + 1] /= l; nor[a + 2] /= l; } geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; };
  const amb = Array.from({ length: 6 }, () => V3()), dir = new THREE.Vector4(), propias = { uAmb: { value: amb }, uDir: { value: V3(0, 1, 0) }, uDirC: { value: V3() }, uHacia: { value: A.hacia }, uDcha: { value: A.dcha }, uSube: { value: A.sube }, uMontantes: { value: V3(...BAHIA.palos.slice(1)) }, uSilueta: { value: new THREE.Vector4(-1.35, 0, 1.5, 0) }, uGesto: { value: V3() }, uAtras: { value: ATRAS }, uFrente: { value: FRENTE[0] }, uQuieta: { value: 1 } };
  const m = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F.replace('__GLSL__', S.glsl || ''), uniforms: { ...S.uniformes, ...propias }, side: THREE.DoubleSide, toneMapped: false }), malla = new THREE.Mesh(geo, m); malla.frustumCulled = true; S.propio(malla, { zona }); normales();

  const vuelo = nace.map(() => null); let estado = 'colgada', t = 0, resto = 0, cuadro = 0, quieta = 0, avisa = 0; const m4 = new THREE.Matrix4();
  const suelta1 = k => { fija[I(pinzaI(k), 0)] = 0; vuelo[k] = { x: pinzaX(k), y: Y1 + .02, z: Z, vx: (az() - .5) * .9, vy: 1.1 + az() * .7, vz: .7 + az() * .6, a: 0, w: 9 + az() * 9, b: az() * 6 }; S.sonido.golpe({ tipo: 'madera', hz: (1250 + k * 90) / 165, fuerza: .26, en: V3(pinzaX(k), Y1, Z) }); };
  const cae = () => { propias.uQuieta.value = 0; };
  const mide = () => { S.luzEn?.(V3(-.5, 1.6, Z + .35), amb, dir); propias.uDir.value.set(dir.x, dir.y, dir.z); propias.uDirC.value.setScalar(max(0, dir.w)); };
  const yo = {
    malla, uni: propias, pinzas, get vista() { return estado !== 'colgada'; }, get suelo() { return estado === 'suelo'; },
    suelta() { if (estado !== 'colgada') return; estado = 'suelta'; t = 0; cae(); },
    /** Ya en el suelo, sin verla caer. */
    caida() { estado = 'suelo'; cae(); fija.fill(0); for (let k = 0; k < 260; k++) paso(1 / 60, 5, suave(60, 150, k)); propias.uAtras.value = 0; propias.uFrente.value = FRENTE[1]; normales(); for (let k = 0; k < PINZAS; k++) { pinzas.pon(k, lugar(pinzaX(k) + (az() - .5) * .4, .012, Z + .5 + az() * .5, PI / 2, az() * 6, 0)); } },
    /** Para la historia: alguien detrás. k, de 0 a 1; `escala`, cuánto la agranda la luz. `gesto(x, y, luz)`: cuánto mueve la cabeza, en metros, y cuánto se le enciende la antena. */
    silueta(k, x = -1.35, y = 0, escala = 1.5) { propias.uSilueta.value.set(x, y, escala, k); }, gesto(x = 0, y = 0, luz = 0) { propias.uGesto.value.set(x, y, luz); },
    actualiza(dt) {
      if ((avisa -= dt) <= 0) { avisa = .5; mide(); } for (let k = 0; k < PINZAS; k++) { const q = vuelo[k]; if (!q) continue; q.vy -= 4.9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.w * dt; if (q.y < .012) { q.y = .012; if (q.vy < -.6) { q.vy *= -.35; q.vx *= .5; q.vz *= .5; q.w *= .4; S.sonido.golpe({ tipo: 'madera', hz: 9.09, fuerza: .06, en: V3(q.x, 0, q.z) }); } else { pinzas.pon(k, lugar(q.x, .012, q.z, PI / 2, q.b, 0)); vuelo[k] = null; continue; } } pinzas.pon(k, m4.copy(lugar(q.x, q.y, q.z, q.a, q.b, 0))); }
      if (estado !== 'suelta') return; t += dt; const j = min(PINZAS, floor((t - .05) / .19) + 1); for (let k = 0; k < j; k++) if (fija[I(pinzaI(k), 0)]) suelta1(k);
      propias.uAtras.value = ATRAS * (1 - suave(1.2, 2.6, t)); propias.uFrente.value = mezcla(FRENTE[0], FRENTE[1], suave(1.4, 3, t)); resto += dt; let v = 0; while (resto >= 1 / 60 && v++ < 3) { resto -= 1 / 60; paso(1 / 60, 7, suave(1.9, 3.6, t)); } if (v > 3) resto = 0; normales(); if (t > .5 && !quieta) { quieta = 1; S.sonido.ruido({ hz: 700, a: 300, dura: 1.5, q: .5, fuerza: .12, en: V3(-.5, 1, Z), ataque: .3 }); } if (t > 6) estado = 'suelo'; void cuadro; void cos; void abs; void exp;
    },
  }; return yo;
}
