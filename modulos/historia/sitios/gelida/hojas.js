// hojas.js · Las hojas de hielo colgadas: unas doscientas, de un solo dibujo. Se mecen, se apartan al pasar y sus letras se encienden cuando la aurora de turno las lee.
import * as THREE from 'three';
import { lineal } from '../../motor/obra.js';
import { CZ, anchoGaleria, ladoSala } from './glaciar.js';
import { TINTA } from './textos.js';
import { AURORALES } from './auroras.js';

const VERT = /* glsl */`
attribute vec4 aSitio, aComo; attribute vec2 aTam; uniform float uTiempo, uAnchoPx; uniform vec3 uCam, uOla; varying vec2 vU; varying vec3 vW, vN; varying float vQue, vHilo, vOla; flat varying float vHoja;
void main(){
  float hilo = position.z, t = uTiempo, f = aComo.x, a0 = aSitio.w; vec2 q = uv; vec3 n = vec3(sin(a0), 0., cos(a0)), l = vec3(cos(a0), 0., -sin(a0));
  vec2 d = aSitio.xz - uCam.xz; float r2 = dot(d, d) + .02, baja = smoothstep(3.4, 2.3, aSitio.y - aTam.y), k = exp(-r2*1.5)*baja; float an = sin(t*.72 + f*6.28)*.035 + sin(t*1.31 + f*17.)*.022 + k*.85*sign(dot(d, n.xz) + .001);
  float tw = sin(t*.5 + f*11.)*.05*(1. - hilo); vec3 abajo = normalize(vec3(0., -cos(an), 0.) + n*sin(an)); l = normalize(l + n*tw); vec3 P = aSitio.xyz, w;
  if (hilo > .5) { float x = (position.x > 0. ? 1. : -1.)*aTam.x*.36, sube = max(aComo.z - aSitio.y, .1); vec3 A = P + l*x, B = P + l*x*.92 + vec3(0., sube, 0.), c = mix(A, B, q.y); float dc = distance(c, uCam), g = max(.0016, dc*uAnchoPx*.55); vec3 s = normalize(cross(vec3(0., 1., 0.), c - uCam) + vec3(1e-4, 0., 0.)); w = c + s*(q.x - .5)*2.*g; vHilo = clamp(.0016/g, .12, 1.); vN = n; }
  else { float cur = sin(q.y*3.14159)*.012*sin(t*.9 + f*9.); w = P + l*(position.x*aTam.x) + abajo*((1. - q.y)*aTam.y) + n*(cur + (1. - q.y)*(1. - q.y)*k*.05); vHilo = 0.; vN = normalize(cross(l, -abajo)); }
  vU = q; vW = w; vQue = aComo.w; vHoja = aComo.y; float o = (P.z - uOla.x); vOla = exp(-o*o*uOla.y)*uOla.z; gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
}`;
const FRAG = glsl => /* glsl */`
varying vec2 vU; varying vec3 vW, vN; varying float vQue, vHilo, vOla; flat varying float vHoja; uniform sampler2D uRuido; uniform vec3 uTinta, uAlta, uCalida; uniform float uTodo;
${glsl}
${TINTA}
void main(){
  if (vHilo > 0.) { float a = vHilo*.5; gl_FragColor = vec4(vec3(.10, .17, .26)*a, a); return; }
  vec3 V = normalize(uCam - vW), N = normalize(vN); vec2 uv = vU; if (dot(N, V) < 0.) { N = -N; uv.x = 1. - uv.x; } float nv = clamp(dot(N, V), 0., 1.), fr = .05 + .95*(1. - nv)*(1. - nv)*(1. - nv)*(1. - nv);
  float g = texture2D(uRuido, vW.xy*.9 + vHoja*.137).r, e = texture2D(uRuido, vU*vec2(1.3, 1.9) + vHoja*.31).r, bx = min(vU.x, 1. - vU.x)*.7, by = min(vU.y, 1. - vU.y), b = min(bx, by), m2 = texture2D(uRuido, vU*vec2(5.3, 7.1) + vHoja*.77).r, bb = b + (m2 - .5)*.030 + (e - .5)*.012, canto = smoothstep(.030, .004, bb), escarcha = smoothstep(.17, .0, b + (e - .5)*.24)*.6, dist = distance(vW, uCam), cerca = smoothstep(2.3, 1.0, dist); if (bb < .002) discard;
  float tx = tinta(uv, vHoja); vec3 calor = uCalida*smoothstep(5.2, 1.2, vW.y), L = luzViva(vW, N) + luzViva(vW, -N)*.7 + linterna(vW, N)*1.2 + linterna(vW, -N); vec3 fria = mix(uTinta, uAlta, smoothstep(3., 9., vW.y));
  vec3 cuerpo = vec3(.30, .55, .78)*(fria*.17 + calor*.5 + L*.35)*(.30 + .7*g*e*2. + escarcha*1.9 + canto*2.6)*(1. - cerca*.55) + fria*fr*.5;
  vec3 letra = tx*(fria*(.55 + vOla*3.4 + uTodo*4.) + calor*.9 + L*1.6 + vec3(.02, .04, .07)); float a = clamp(.12 + escarcha*.36 + canto*.55 + tx*.35 + fr*.4 + cerca*.62, 0., .93); vec3 c = cuerpo + letra + fria*vOla*(.10 + escarcha*.7) + vec3(1.)*uTodo*(.10 + escarcha*.5);
  gl_FragColor = vec4(min(max(c, 0.), 24.), a);
}`;

/** Dónde cuelga cada una: [x, y de arriba, z, giro, ancho, alto, hoja, altura del techo]. */
export function reparto(azar) {
  const H = [], cerca = (x, y, z) => H.some(h => Math.abs(h[0] - x) < 0.62 && Math.abs(h[2] - z) < 0.42 && Math.abs(h[1] - y) < 0.85), mete = (x, y, z, g, e, techo) => { if (cerca(x, y, z)) return false; const a = 0.42 * e; H.push([x, y, z, g, a, a * 1.4, azar.entero(8, 19), techo]); return true; };
  for (let i = 0; i < 560 && H.length < 150; i++) { const z = azar.entre(-36.6, -9.6), y = 3.0 + Math.pow(azar(), 1.25) * 5.4, w = anchoGaleria(y) - 0.75; mete(azar.entre(-w, w), y, z, azar.entre(-0.5, 0.5), azar.entre(0.85, 1.35), 10.3); }
  for (let i = 0; i < 160 && H.length < 176; i++) { const s = azar.si(0.5) ? 1 : -1; mete(s * azar.entre(1.55, 2.7), azar.entre(2.0, 2.35), azar.entre(-36, -10.5), azar.entre(-0.45, 0.45) + s * -0.25, azar.entre(1.0, 1.25), 10.3); }
  for (let i = 0; i < 400 && H.length < 236; i++) { const a = azar() * 6.283185, r = azar.entre(4.6, 9.6), x = Math.sin(a) * r, zz = Math.cos(a) * r, y = azar.entre(5.6, 9.4); if (r > ladoSala(y) - 1.3 || (x < -6 && Math.abs(zz) < 3.4) || (zz < -4 && Math.abs(x) < 5) || (Math.abs(x + 2) < 2.4 && zz < -4)) continue; mete(x, y, CZ + zz, a + azar.entre(-0.6, 0.6), azar.entre(1.0, 1.6), 12.4); }
  return H;
}
export function crearHojas(S, ruido, papel) {
  const u = value => ({ value }), H = reparto(S.azar('hojas')), n = H.length, P = [], U = [], I = [], C = 4; for (let j = 0; j <= C; j++) for (let i = 0; i <= 1; i++) { P.push(i - 0.5, 0, 0); U.push(i, 1 - j / C); } for (let j = 0; j < C; j++) { const a = j * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } for (const s of [-1, 1]) { const o = P.length / 3; for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { P.push(s, 0, 1); U.push(x, y); } I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const g = new THREE.InstancedBufferGeometry(), atr = (k, l) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * l), l); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.instanceCount = n; const aS = atr('aSitio', 4), aC = atr('aComo', 4), aT = atr('aTam', 2);
  const un = { ...S.uniformes, uRuido: u(ruido), uPapel: u(papel), uAnchoPx: u(0.0016), uOla: u(new THREE.Vector3(-60, 0.35, 0)), uTinta: u(new THREE.Vector3(0.2, 0.7, 0.8)), uAlta: u(new THREE.Vector3(0.25, 0.8, 0.6)), uCalida: u(new THREE.Vector3(...lineal('#ffb469')).multiplyScalar(0.30)), uTodo: u(0) };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG(S.glsl), uniforms: un, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); m.frustumCulled = false; m.renderOrder = 14; S.propio(m);
  const orden = H.map((h, i) => ({ i, d: 0 })), ult = new THREE.Vector3(1e9, 0, 0), azul = S.azar('tilín'), baja = H.map((h, i) => i).filter(i => H[i][1] - H[i][5] < 2.0), quieta = new Float32Array(n);
  const ordena = c => { for (const o of orden) { const h = H[o.i]; o.d = (h[0] - c.x) ** 2 + (h[1] - h[5] / 2 - c.y) ** 2 + (h[2] - c.z) ** 2; } orden.sort((a, b) => b.d - a.d); orden.forEach((o, k) => { const h = H[o.i]; aS.array.set([h[0], h[1], h[2], h[3]], k * 4); aC.array.set([(o.i * 0.618) % 1, h[6], h[7], 0], k * 4); aT.array.set([h[4], h[5]], k * 2); }); aS.needsUpdate = aC.needsUpdate = aT.needsUpdate = true; ult.copy(c); };
  // la cortina de turno, que baja a leer: cruza la galería de derecha a izquierda, como mandan los mangas
  const turno = { k: 0, quien: 1, z: -60 }, cT = i => lineal(AURORALES[i].color);
  return { malla: m, uniformes: un, cuantas: n, sitios: H, turno,
    paso(dt, t, cam) {
      if (ult.distanceToSquared(cam) > 0.35) ordena(cam); un.uAnchoPx.value = 2 / (S.camara.projectionMatrix.elements[5] * (innerHeight || 700));
      turno.k += dt / 17; if (turno.k > 1.25) { turno.k = 0; turno.quien = (turno.quien + 1) % 4; } const z = -8 - turno.k * 31, q = cT(turno.quien), v = un.uTinta.value; un.uOla.value.set(z, 0.42, turno.k < 1.05 ? 1 : 0); v.x += (q[0] * 0.8 + 0.05 - v.x) * dt * 0.8; v.y += (q[1] * 0.8 + 0.08 - v.y) * dt * 0.8; v.z += (q[2] * 0.8 + 0.12 - v.z) * dt * 0.8; turno.z = z;
      for (const i of baja) { const h = H[i], dx = h[0] - cam.x, dz = h[2] - cam.z, d2 = dx * dx + dz * dz; if (quieta[i] > 0) quieta[i] -= dt; else if (d2 < 0.5) { quieta[i] = 2.4; const e = new THREE.Vector3(h[0], h[1], h[2]); for (let k = 0; k < 3; k++) S.sonido.campana({ hz: [1760, 2093, 2349.3, 2637, 3136][Math.floor(azul() * 5)] * (k ? 1.5 : 1), fuerza: 0.035 / (k + 1), en: e }); } }
    } };
}
