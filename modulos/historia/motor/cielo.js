// cielo.js · Lo que hay fuera: estrellas, una banda de nebulosa y, si se piden, planetas y soles. Dos programas (la bóveda y los puntos).
import * as THREE from 'three';
import { lineal } from './obra.js';

const BOVEDA_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position, 1.); gl_Position = p.xyww; }';
const BOVEDA_F = /* glsl */`
varying vec3 vD; uniform int uCero; uniform vec3 uArriba, uHorizonte, uAbajo, uNubeA, uNubeB, uEje, uSolD, uSolC; uniform float uNube, uCaida; uniform sampler2D uRuido;
uniform vec4 uVentana, uPlaneta[3]; uniform vec3 uPlanetaA[3], uPlanetaB[3], uPlanetaL; uniform vec4 uAnillo[3];
float capa(vec3 d, float e){ vec3 a = abs(d); vec2 u = a.y > a.x && a.y > a.z ? d.xz/a.y : a.x > a.z ? d.zy/a.x : d.xy/a.z; return texture2D(uRuido, u*e + e*.37).r; }
float mancha(vec3 d, float e){ vec3 w = d*d; w *= w; w /= w.x + w.y + w.z; return texture2D(uRuido, d.zy*e + .11).r*w.x + texture2D(uRuido, d.xz*e + .43).r*w.y + texture2D(uRuido, d.xy*e + .71).r*w.z; }
void main(){
  vec3 d = normalize(vD); float h = d.y, px = length(fwidth(vD))/length(vD); vec3 c = h > 0. ? mix(uHorizonte, uArriba, 1. - exp(-h*uCaida)) : mix(uHorizonte, uAbajo, 1. - exp(h*uCaida*2.));
  if (uNube > 0.) { float b = dot(d, uEje), n = mancha(d, .42)*.62 + mancha(d.yzx, 1.13)*.38, f = exp(-b*b*7.)*smoothstep(.36, .8, n + exp(-b*b*22.)*.18), p = mancha(d.zxy, .77); c += mix(uNubeA, uNubeB, smoothstep(.35, .65, p))*(f*uNube); c *= 1. - .55*exp(-b*b*60.)*smoothstep(.52, .72, mancha(d.yzx, .9))*step(.01, uNube); }
  for (int i = uCero; i < 3; i++) {
    vec4 P = uPlaneta[i]; if (P.w <= 0.) continue; float co = dot(d, P.xyz); vec4 A = uAnillo[i];
    if (co > .08) { vec3 s = (d/co - P.xyz)/P.w; float r2 = dot(s, s), r = sqrt(r2), aa = px*1.1/P.w;   // disco de radio 1 visto de frente
      if (r < 1. + aa) { float z = sqrt(max(1. - r2, 0.)); vec3 n = normalize(s - P.xyz*z); float ba = mancha(vec3(0., dot(n, A.xyz)*1.7, 0.) + n*.16, .5), l = smoothstep(-.12, .75, dot(n, uPlanetaL)); vec3 q = mix(uPlanetaA[i], uPlanetaB[i], smoothstep(.32, .68, ba))*(l + .012); q += uPlanetaB[i]*pow(clamp(1. - z, 0., 1.), 3.)*l*.8; c = mix(c, q, clamp((1. + aa - r)/max(aa*2., 1e-4), 0., 1.)); }
      else if (r < 1.35) c += uPlanetaB[i]*(.10*exp(-(r - 1.)*16.)*smoothstep(-.6, .6, dot(normalize(s), uPlanetaL)));
      if (A.w > 1.) { float dn = dot(d, A.xyz); if (abs(dn) > 1e-3) { float t = dot(P.xyz, A.xyz)/dn; vec3 x = (d*t - P.xyz)/P.w; float ra = length(x), an = smoothstep(1.32, 1.36, ra)*smoothstep(A.w, A.w - .05, ra); if (t > 0. && an > 0. && (r > 1. || t < 1.)) { float g = texture2D(uRuido, vec2(ra*.9, .5)).r*.7 + texture2D(uRuido, vec2(ra*3.7, .2)).r*.5; vec3 so = x - uPlanetaL*dot(x, uPlanetaL); float um = dot(x, uPlanetaL) < 0. ? smoothstep(.92, 1.04, length(so)) : 1.; c = mix(c, mix(uPlanetaB[i], vec3(1.), .25)*(.55*um + .02), an*clamp(g*1.35 - .25, 0., 1.)*.85); } } }
    }
  }
  { vec3 q = d - uVentana.xyz; c += vec3(1., .69, .35)*uVentana.w*(exp(-dot(q, q)*2.4e5) + .02*exp(-dot(q, q)*9e3)); }
  float so = max(dot(d, uSolD), 0.); c += uSolC*(smoothstep(.99965, .99985, so)*30. + pow(so, 900.)*1.6 + pow(so, 60.)*.10);
  gl_FragColor = vec4(min(max(c, 0.), 48.), 1.);
}`;
const PUNTOS_V = 'attribute vec4 aEs; varying vec3 vC; uniform float uTiempo, uAlto, uBrillo; void main(){ vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position, 1.); gl_Position = p.xyww; float m = aEs.w, ti = 1. - .22*sin(uTiempo*(1.1 + fract(m*57.)*2.3) + m*91.)*step(uHorizonteY, position.y); vC = aEs.rgb*(uBrillo*ti); gl_PointSize = max(uAlto*(.0012 + m*m*m*.0032), 1.6); }'.replace('uniform float uTiempo', 'uniform float uHorizonteY, uTiempo');
const PUNTOS_F = 'varying vec3 vC; void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d, d)*4.; if (r > 1.) discard; gl_FragColor = vec4(vC*(exp(-r*4.5) - .011), 1.); }';

/** Una textura gris de ruido que casa por los bordes: la comparten la nebulosa, los planetas y el humo. */
export function ruidoTex(lado = 256) {
  const L = lado, s = new Float32Array(L * L); let sem = 7; const r = () => (sem = sem * 16807 % 2147483647) / 2147483647; let amp = 1, tot = 0;
  for (let f = 4; f <= L / 2; f *= 2, amp *= 0.56) { tot += amp; const g = Float32Array.from({ length: f * f }, r); for (let y = 0; y < L; y++) { const v = y / L * f, j = v | 0; let t = v - j; t = t * t * (3 - 2 * t); for (let x = 0; x < L; x++) { const u = x / L * f, i = u | 0; let q = u - i; q = q * q * (3 - 2 * q); const a = g[j * f + i], b = g[j * f + (i + 1) % f], c = g[(j + 1) % f * f + i], d = g[(j + 1) % f * f + (i + 1) % f]; s[y * L + x] += (a + (b - a) * q + (c - a + (a - b - c + d) * q) * t) * amp; } } }
  const u = new Uint8Array(L * L * 4); for (let i = 0; i < L * L; i++) { const k = Math.min(255, Math.max(0, ((s[i] / tot - 0.5) * 1.7 + 0.5) * 255)); u[i * 4] = u[i * 4 + 1] = u[i * 4 + 2] = k; u[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(u, L, L); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/**
 * crearCielo({ arriba, horizonte, abajo, caida, estrellas, brillo, nebulosa: { a, b, eje, fuerza }, planetas: [{ dir, radio (grados), a, b, eje, anillo }], luzPlanetas, sol: { dir, color }, ventana: [x, y, z] }) → { grupo, dispose() }
 * ventana: la estrella cálida que no titila ni se mueve. Está en el cielo de los trece sitios y nadie la nombra.
 * Se pinta detrás de todo y sigue a la cámara: no hay que moverlo.
 */
export function crearCielo(o, uniformes) {
  const c3 = (c, k = 1) => new THREE.Vector3(...lineal(c)).multiplyScalar(k), u = value => ({ value }), n3 = d => new THREE.Vector3(...(Array.isArray(d) ? d : [d.x, d.y, d.z])).normalize(), P = o.planetas || [], tex = ruidoTex();
  const tres = (f, d) => Array.from({ length: 3 }, (_, i) => P[i] ? f(P[i]) : d()), v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4(), ne = o.nebulosa, grupo = new THREE.Group();
  const boveda = new THREE.ShaderMaterial({ vertexShader: BOVEDA_V, fragmentShader: BOVEDA_F, side: THREE.BackSide, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: {
    uCero: u(0), uArriba: u(c3(o.arriba ?? '#05030f', o.fuerza ?? 1)), uHorizonte: u(c3(o.horizonte ?? o.arriba ?? '#0a0620', o.fuerza ?? 1)), uAbajo: u(c3(o.abajo ?? o.horizonte ?? '#05030f', o.fuerza ?? 1)), uCaida: u(o.caida ?? 3), uNube: u(ne?.fuerza ?? 0), uNubeA: u(c3(ne?.a ?? '#5b3fa0')), uNubeB: u(c3(ne?.b ?? '#c06ad5')), uEje: u(n3(ne?.eje ?? [0.35, 0.85, 0.4])), uRuido: u(tex),
    uSolD: u(n3(o.sol?.dir ?? [0, 1, 0])), uSolC: u(o.sol ? c3(o.sol.color ?? '#fff4dc', o.sol.fuerza ?? 1) : v3()), uPlaneta: u(tres(p => { const d = n3(p.dir); return new THREE.Vector4(d.x, d.y, d.z, Math.tan(p.radio * Math.PI / 180)); }, v4)), uPlanetaA: u(tres(p => c3(p.a, p.brillo ?? 1), v3)), uPlanetaB: u(tres(p => c3(p.b, p.brillo ?? 1), v3)), uVentana: u((() => { const d = n3(o.ventana ?? [0, -1, 0]); return new THREE.Vector4(d.x, d.y, d.z, o.ventana ? 5 : 0); })()), uPlanetaL: u(n3(o.luzPlanetas ?? o.sol?.dir ?? [0.6, 0.5, 0.4])), uAnillo: u(tres(p => { const d = n3(p.eje ?? [0.2, 1, 0.1]); return new THREE.Vector4(d.x, d.y, d.z, p.anillo ?? 0); }, v4)) } });
  const caja = new THREE.BoxGeometry(2, 2, 2).rotateX(.3711).rotateY(.6173), b = new THREE.Mesh(caja, boveda); b.frustumCulled = false; b.renderOrder = -100; grupo.add(b); let gp = null, mp = null;
  const n = o.estrellas ?? 2600; if (n) {
    let s = (o.semilla ?? 13) * 7919 + 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647, pos = new Float32Array(n * 3), es = new Float32Array(n * 4), eje = n3(ne?.eje ?? [0.35, 0.85, 0.4]), d = v3(), tapa = P.map(p => [n3(p.dir), Math.cos(p.radio * Math.PI / 180)]), tonos = [[0.72, 0.8, 1], [1, 1, 1], [1, 0.93, 0.82], [0.86, 0.78, 1], [1, 0.82, 0.7]];
    for (let i = 0; i < n; i++) { let k = 0; do { const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); d.set(q * Math.cos(a), z, q * Math.sin(a)); } while (++k < 6 && (d.y < (o.suelo ?? -1) || r() > 0.32 + 0.68 * Math.exp(-(d.dot(eje) ** 2) * 9))); if (tapa.some(([q, c]) => d.dot(q) > c)) d.set(0, -1, 0); pos.set([d.x, d.y, d.z], i * 3); const m = Math.pow(r(), 5), t = tonos[r() * 5 | 0], f = 0.10 + m * 3.2; es.set([t[0] * f, t[1] * f, t[2] * f, 0.25 + m * 0.75], i * 4); }
    gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gp.setAttribute('aEs', new THREE.BufferAttribute(es, 4)); mp = new THREE.ShaderMaterial({ vertexShader: PUNTOS_V, fragmentShader: PUNTOS_F, uniforms: { uTiempo: uniformes.uTiempo, uAlto: u(1080), uBrillo: u(o.brillo ?? 1), uHorizonteY: u(o.titilan ? -1 : 9) }, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false });
    const e = new THREE.Points(gp, mp); e.frustumCulled = false; e.renderOrder = -99; grupo.add(e); grupo.userData.alto = h => { mp.uniforms.uAlto.value = h; };
  }
  return { grupo, boveda, puntos: mp, ruido: tex, dispose() { caja.dispose(); boveda.dispose(); gp?.dispose(); mp?.dispose(); tex.dispose(); } };
}
