// blanco.js · Lo que pasa cuando los seis colores llegan juntos: la sala se ve por primera vez a la luz de siempre, y todo lo escrito sale a pasear por las paredes.
// El atril hace de linterna: las letras se proyectan desde él sobre el hielo, los muebles y las librerías, y se tapan con lo que haya delante.
import * as THREE from 'three';
import { lineal } from '../../motor/obra.js';

const VERT = 'attribute float aK; varying vec3 vW; varying float vK; void main(){ vW = position; vK = aK; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }';
const FRAG = /* glsl */`
varying vec3 vW; varying float vK; uniform highp sampler2D uPapel; uniform vec3 uAtril; uniform float uTiempo, uFrente, uFuerza, uOnda;
float hoja(vec2 q, vec2 gx, vec2 gy){   // la hoja que toca en esa casilla, con su derivada a mano para que no se vean las juntas
  vec2 c = floor(q), f = q - c; float n = 8. + mod(mod(c.x + 140., 14.)*5. + (c.y + 9.)*7., 12.); n = floor(n + .5); f = vec2(clamp(f.x, .01, .99), 1. - clamp(f.y, .01, .99)); float co = mod(n + .5, 5.) - .5, fi = floor((n + .5)/5.); vec2 e = vec2(408., 510.)/2048.;
  return textureGrad(uPapel, (vec2(floor(co + .5), fi) + f)*e, gx*e, gy*e).r;
}
void main(){
  vec3 d = vW - uAtril; vec2 h = d.xz; float L = max(length(h), .05), r = length(d), fr = uFrente - r; if (fr < -1.6 || vK < .004) discard;
  vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 q = vec2(0., (d.y/L + .30)/.561); float fila = floor(q.y), s = mod(fila + 20., 2.) < .5 ? 1. : -1.; q.x = 14.*(.5 - atan(h.x, h.y + 1e-6)/6.2831853) + uTiempo*.020*s + fila*.37;
  vec2 gx = vec2(-14./6.2831853*(h.y*dx.x - h.x*dx.z)/(L*L), (dx.y*L - d.y*dot(h, dx.xz)/L)/(L*L)/.561), gy = vec2(-14./6.2831853*(h.y*dy.x - h.x*dy.z)/(L*L), (dy.y*L - d.y*dot(h, dy.xz)/L)/(L*L)/.561);
  vec3 t = vec3(hoja(q + vec2(.0045, 0.), gx, gy), hoja(q, gx, gy), hoja(q - vec2(.0045, 0.), gx, gy)); float ya = smoothstep(0., 3.2, fr), cerca = smoothstep(24., 13., r)/(1. + r*r*.009);
  vec3 c = t*ya*uFuerza*1.35 + exp(-fr*fr*.8)*uOnda*vec3(.62, .66, .74); gl_FragColor = vec4(min(c*vK*cerca, 12.), 1.);
}`;
const SUMA = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/** `solidos`: [[geometría, matriz], …] lo que puede recibir letras. `bvh`: lo que las tapa. */
export async function crearBlanco(S, { solidos, bvh, papel, atril, hojas, haces, auroras, punta }) {
  // ——— la pantalla: los mismos triángulos de la sala, solo los que ven el atril ———
  const P = [], K = [], I = [], v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), caja = new THREE.Box3(), d = new THREE.Vector3(); let cuenta = 0;
  for (const [g, M] of solidos) {
    const p = g.attributes.position, q = g.attributes.normal; if (!q) continue; g.computeBoundingBox(); caja.copy(g.boundingBox); if (M) { caja.applyMatrix4(M); nm.getNormalMatrix(M); } if (caja.distanceToPoint(atril) > 25) continue; const k = new Float32Array(p.count), W = new Float32Array(p.count * 3), x = g.index?.array, m = x ? x.length : p.count, mapa = new Int32Array(p.count).fill(-1);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(q, i); if (M) { v.applyMatrix4(M); n.applyMatrix3(nm).normalize(); } W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; d.copy(v).sub(atril); const r = d.length(); if (r > 26 || r < 0.3) continue; d.divideScalar(r); const c = -d.dot(n); if (c < 0.03) continue; if (!bvh.tapa(atril.x + d.x * 0.35, atril.y + d.y * 0.35, atril.z + d.z * 0.35, d.x, d.y, d.z, Math.max(0.01, r - 0.35 - 0.12 / Math.max(c, 0.15)))) k[i] = Math.sqrt(c); if ((++cuenta & 2047) === 0) await S.respiro(); }
    for (let i = 0; i < m; i += 3) { const t = [0, 1, 2].map(e => x ? x[i + e] : i + e); if (k[t[0]] + k[t[1]] + k[t[2]] < 0.02) continue; for (const j of t) { if (mapa[j] < 0) { mapa[j] = P.length / 3; P.push(W[j * 3], W[j * 3 + 1], W[j * 3 + 2]); K.push(k[j]); } I.push(mapa[j]); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); const u = value => ({ value }), un = { uTiempo: S.uniformes.uTiempo, uPapel: u(papel), uAtril: u(atril.clone()), uFrente: u(0), uFuerza: u(0), uOnda: u(0) };
  const malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: un, ...SUMA, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 })); malla.renderOrder = 12; S.propio(malla);
  // ——— cómo sucede ———
  const tintas = auroras.tinta.map(t => t.clone()), alba = new THREE.Vector3(...lineal('#f4f1ff')), B = { k: 0, quiere: false, contando: 0, hecho: !!S.estado.blanco, malla, triangulos: I.length / 3 }; haces.punta = punta; haces.blanco = 0; haces.abre = 0;
  const pon = k => { B.k = k; haces.blanco = k; un.uFuerza.value = k; hojas.uniformes.uTodo.value = k * 0.55; auroras.tinta.forEach((t, i) => t.copy(tintas[i]).lerp(alba, k * 0.42)); };
  async function primera() {   // la vez que cuenta: primero se calla todo, y luego se enciende
    S.emitir('blanco', { empieza: true }); const c = haces.atril; S.sonido.tono({ hz: 131, a: 523, dura: 2.2, forma: 'sine', fuerza: 0.05, en: c, ataque: 1.6 }); await S.anima(1.5, k => { haces.carga = k; }, k => k * k); haces.carga = 0;
    S.luces.poner('blanco', 1, 1.1); [261.63, 329.63, 440, 523.25, 659.25, 783.99].forEach((hz, i) => { S.sonido.campana({ hz, fuerza: 0.10, en: c, dura: 6, retraso: i * 0.07, alcance: 60 }); S.sonido.campana({ hz: hz * 2, fuerza: 0.03, en: c, dura: 5, retraso: 0.5 + i * 0.11, alcance: 60 }); }); for (let i = 0; i < 6; i++) auroras.habla(i, 5, 0.9);
    S.anima(4.6, k => { un.uFrente.value = 30 * k; un.uOnda.value = 1 - k; }, k => 1 - (1 - k) * (1 - k)); S.anima(6, k => { auroras.brillo = k; }); await S.anima(2.4, k => pon(k)); B.hecho = S.estado.blanco = true; S.guardar?.(); S.emitir('blanco', { listo: true });
  }
  B.paso = dt => {
    const seis = haces.ids.length === 6; if (seis && !B.quiere) { B.contando += dt; if (B.contando > 0.9) { B.quiere = true; if (!B.hecho) primera(); else { un.uFrente.value = 30; S.luces.poner('blanco', 1, 1); S.anima(1.2, k => { if (B.quiere) pon(k); }); S.emitir('blanco', { listo: true }); } } }
    else if (!seis) { B.contando = 0; if (B.quiere && B.k > 0.99) { B.quiere = false; S.luces.poner('blanco', 0, 0.8); S.anima(0.8, k => { if (!B.quiere) pon(1 - k); }); S.emitir('blanco', { fuera: true }); } }
  };
  return B;
}
