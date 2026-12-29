// sueno.js · Dormirse y despertarse en Umbra: los párpados, la puerta por la que se pasa sin mirar, la escalera que en sueños sigue y el vaso que, en lo alto, se vuelca.
// Hay un solo sitio y dos maneras de verlo; `uSueno` dice cuál. Lo de verdad no se mueve de donde está.
import * as THREE from 'three';
import { VELADA } from './suelo.js';
import { PELDAÑO } from './cosas.js';
import { PUERTA } from './sonadas.js';
import { crearVaso } from './vaso.js';
import { cajaRedonda, tubo } from '../../motor/formas.js';
import { lim, suave, CX, CZ } from './relieve.js';
import { G, rayas } from './dibujo.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Tr = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)), por = (A, B) => new THREE.Matrix4().multiplyMatrices(A, B), tramo = (t, a, b) => lim((t - a) / (b - a));

// ——— los párpados ———
function crearParpados(S) {
  const u = { uAbre: { value: 1 }, uForma: { value: 1 } }, m = new THREE.ShaderMaterial({ ...VELADA, depthTest: false, toneMapped: false, uniforms: u, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 vP; uniform float uAbre, uForma; void main(){ float x = clamp(vP.x, -1., 1.), a = uAbre*1.62, s = a*(1. - .30*x*x) - .12, i = a*(.82 - .20*x*x) - .12, d = vP.y > 0. ? s - vP.y : i + vP.y, k = 1. - smoothstep(-.10, .16, d); gl_FragColor = vec4(vec3(.0016, .0008, .0012), max(k, 1. - smoothstep(0., .22, uAbre))); }' });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = 900; q.visible = false; S.propio(q); return { get abre() { return u.uAbre.value; }, set abre(v) { u.uAbre.value = v; q.visible = v < 0.999; }, malla: q };
}

// ——— la tinta ———
const TECHO = `uniform sampler2D tAtlas; vec3 techo(vec3 d){ d.y = abs(d.y); float h = asin(clamp(d.y, 0., 1.)), r = (1.5708 - h)/1.5708*.46875; vec2 t = textureLod(tAtlas, .5 + d.xz/max(length(d.xz), 1e-4)*min(r, .4999), 1.2).rg; float n = texture2D(tGrano, d.xz*1.7 + d.y).w*.6 + texture2D(tGrano, d.zx*.37 + .3).w*.4, k = smoothstep(-.03, .05, d.y + (n - .45)*.55 - uTecho)*uClaro; vec3 p = mix(vec3(.90, .88, .92), vec3(.80, .80, .90), smoothstep(0., .75, d.y)); p = mix(p, vec3(.27, .25, .35), min(t.r*1.1, 1.)); p = mix(p, vec3(.07, .05, .12), smoothstep(.2, .7, t.g)); return mix(vec3(.0022, .0018, .0050) + vec3(1.5, 1.45, 1.8)*smoothstep(.25, .8, t.g), p, k); }`;
const LV = `varying vec3 vW; varying float vR;
//COMUN
void main(){ vec3 p = vec3(position.x + uMancha.x, 0., position.z + uMancha.y); vR = length(position.xz); p.y = nivel(p); vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`;
const LF = `varying vec3 vW; varying float vR; uniform float uClaro, uCaen;
//COMUN
${TECHO}
void main(){
  vec3 v = uCam - vW; float d = length(v); v /= max(d, 1e-3); vec2 q = vW.xz, e = q - uMancha.xy; float r = length(e), on = cos(r*5.2 - uTiempo*5.4)*exp(-r*.16)*uCaen; vec2 u = e/max(r, .05);
  vec4 a = texture2D(tGrano, q*.031 + uTiempo*.006), b = texture2D(tGrano, q.yx*.083 - uTiempo*.011); vec3 N = normalize(vec3((a.x + b.y - 1.)*.10 + u.x*on*.10, 1., (a.y + b.x - 1.)*.10 + u.y*on*.10)); float f = .022 + .978*pow(clamp(1. - max(dot(N, v), 0.), 0., 1.), 5.); vec3 c = TINTA*.5 + techo(reflect(-v, N))*f; float bo = nivel(vW) - texture2D(tAlto, enMapa(vW)).r; c += vec3(.55, .54, .62)*uClaro*smoothstep(.10, .0, bo)*.25*step(r, 55.); gl_FragColor = vec4(c, 1.);
}`;
const CV = `attribute float aBaja; uniform float uT, uFin, uAltura, uSale; varying vec3 vW, vN; varying float vB, vS;
//COMUN
void main(){   // de −1 a 0, lo que corre por dentro del vaso tumbado; de 0 a 1, la caída, que según baja se va haciendo cascada
  float h = max(aBaja, 0.)*uAltura, t = sqrt(2.*h/${G.toFixed(3)}), dentro = max(-aBaja, 0.), r = .021 + .0105*h + .010*sin(h*7. - uTiempo*11. + position.x*8.)*min(h, 1.)*sin(h*2.3 + uTiempo*3.); vec3 p = vec3(position.x*r, -h + position.z*r*smoothstep(.12, .0, h), position.z*r*smoothstep(.0, .12, h) - uSale*t);
  if (dentro > 0.) { p = vec3(position.x*(.020 + .028*smoothstep(0., .35, dentro)), position.z*.013 - .004 + .006*dentro, dentro*.135); vN = vec3(position.x*.3, 1., 0.); } else vN = normalize(vec3(position.x, .25 + .8*(1. - smoothstep(0., .3, h)), position.z));
  p.xz += vec2(sin(h*1.7 + uTiempo*1.3), cos(h*1.3 - uTiempo))*.014*min(h, 3.); vS = min(uT - t, uFin + t - uT); vec4 w = modelMatrix*vec4(p, 1.); vW = w.xyz; vN = mat3(modelMatrix)*vN; vB = h; gl_Position = projectionMatrix*viewMatrix*w; }`;
const CF = `varying vec3 vW, vN; varying float vB, vS; uniform float uClaro, uCaen;
//COMUN
${TECHO}
void main(){ float roto = azar(floor(vec2(vB*7. - uTiempo*9., 3.))); if (vS < roto*.30) discard; vec3 V = normalize(uCam - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float g = texture2D(tGrano, vec2(vN.x*.6 + vN.z*.4, vB*.21 - uTiempo*.55)).w, g2 = texture2D(tGrano, vec2(vN.z*.9 - vN.x*.3, vB*.07 - uTiempo*.31)).w; N = normalize(N + vec3(g - .5, .0, g2 - .5)*.9); float f = pow(clamp(1. - abs(dot(N, V)), 0., 1.), 3.); vec3 c = mix(mix(vec3(.02, .19, .21), vec3(.05, .42, .42), g*g*1.6), TINTA, smoothstep(.2, 3.4, vB)) + techo(reflect(-V, N))*(.04 + .55*f); c += vec3(.55, .60, .64)*smoothstep(.66, .86, g*.6 + g2*.5)*(1. - smoothstep(1., 5., vB))*uClaro; gl_FragColor = vec4(c, 1.); }`;

/**
 * El sueño entero. Devuelve lo que la historia necesita: `dentro`, `duerme(por)`, `despierta(por)`, `puede()` (se puede cambiar), `tinta`…
 *   avisos con S.emitir('sueno', { dentro, por }) y S.emitir('tinta', { paso: 'coge' | 'cae' | 'sube' | 'espejo' | 'baja' | 'fin' })
 */
export async function crearSueno(S, { D, suelo, puntos, cosas, sonadas, atlas, alto, alCambiar = () => {}, respiro }) {
  const C = suelo.comun, cam = S.camara, antes = V(), pp = puntos.puerta, W = { dentro: false, por: '', cruces: 0 }, parpados = crearParpados(S); let puntoAntes = false;
  // el mundo en el que se está, mirado en el último momento: si la cámara acaba de cruzar la puerta, ya es el otro
  const giro = sonadas.de.puerta.giro, ex = [Math.cos(giro), -Math.sin(giro)], en = [-ex[1], ex[0]]; C.uPuertaA.value.set(pp.x, pp.y, pp.z, 0); C.uPuertaB.value.set(ex[0], ex[1], PUERTA.medio, PUERTA.alto);
  const cruza = (a, b) => { const p = C.uPuertaA.value; if (p.w < 0.5) return false; const d0 = (a.x - p.x) * en[0] + (a.z - p.z) * en[1], d1 = (b.x - p.x) * en[0] + (b.z - p.z) * en[1]; if (d0 * d1 > 0 || d0 === d1) return false; const t = d0 / (d0 - d1), x = a.x + (b.x - a.x) * t - p.x, z = a.z + (b.z - a.z) * t - p.z, y = a.y + (b.y - a.y) * t - p.y; return Math.abs(x * ex[0] + z * ex[1]) <= PUERTA.medio && y >= 0 && y <= PUERTA.alto; };
  Object.defineProperty(C.uSueno, 'value', { configurable: true, get: () => (W.dentro !== (puntoAntes && cruza(antes, cam.position))) ? 1 : 0, set(v) { if (!!v !== W.dentro) W.pon(!!v, 'orden'); } });

  // ——— la escalera que sigue ———
  const { sube, huella, ancho, n } = PELDAÑO, ME = cosas.escalera.M, F = [], piso = [], cima = V(0, n * sube, -(n - 0.5) * huella - 0.62); for (let i = 3; i < n; i++) { const g = cajaRedonda(ancho, 0.05, huella + 0.02, 0.01, 1), M = por(ME, Tr(Math.sin(i * 1.7) * 0.012, (i + 1) * sube - 0.025, -(i + 0.5) * huella, 0, Math.sin(i * 2.3) * 0.012, Math.sin(i * 3.1) * 0.006)); F.push([g, M, { raya: new THREE.EdgesGeometry(new THREE.BoxGeometry(ancho, 0.05, huella + 0.02)) }]); piso.push([new THREE.BoxGeometry(ancho + 0.1, 0.10, huella + 0.06), 'madera', por(ME, Tr(0, (i + 1) * sube - 0.05, -(i + 0.5) * huella))]); }
  const MC = por(ME, Tr(cima.x, cima.y, cima.z)); F.push([cajaRedonda(1.9, 0.06, 1.7, 0.012, 1), por(MC, Tr(0, -0.03, 0)), { raya: new THREE.EdgesGeometry(new THREE.BoxGeometry(1.9, 0.06, 1.7)) }]); piso.push([new THREE.BoxGeometry(1.9, 0.10, 1.7), 'madera', por(MC, Tr(0, -0.05, 0))]);
  // un velador con el vaso en el borde, justo encima del taburete, y el pasamanos, a pulso
  const PV = por(MC, Tr(0, 0, -0.62)), linea = p => { const a = []; for (let i = 0; i < p.length - 1; i++) a.push(...p[i], ...p[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return g; }, vacia = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)); const VZ = 0.17; F.push([new THREE.CylinderGeometry(0.27, 0.27, 0.03, 36), por(PV, Tr(0, 0.735, VZ)), {}], [new THREE.CylinderGeometry(0.024, 0.034, 0.72, 10), por(PV, Tr(0, 0.36, VZ)), { raya: vacia }], [new THREE.CylinderGeometry(0.17, 0.19, 0.025, 24), por(PV, Tr(0, 0.0125, VZ)), {}]); piso.push([new THREE.CylinderGeometry(0.28, 0.28, 0.75, 14), 'madera', por(PV, Tr(0, 0.375, VZ))]);
  const lados = []; for (const s of [-1, 1]) { const x = s * (ancho / 2 + 0.03), pt = i => [x + Math.sin(i * 1.3) * 0.02, (i + 1) * sube + 0.86 + Math.sin(i * 0.9) * 0.015, -(i + 0.5) * huella], L = []; for (let i = 3; i < n; i++) L.push(pt(i)); lados.push([linea(L), ME]); for (let i = 3; i < n; i += 3) lados.push([linea([[x, (i + 1) * sube, -(i + 0.5) * huella], pt(i)]), ME]); const X = s * 0.93; lados.push([linea([pt(n - 1), [X, n * sube + 0.86, -(n - 0.5) * huella + 0.12], [X, n * sube + 0.86, cima.z - 0.83], [0, n * sube + 0.87, cima.z - 0.83]]), ME]); for (const z of [0.7, 0.1, -0.45, -0.83]) lados.push([linea([[X, 0, z], [X, 0.86, z]]), MC]);
    // un tope que no se ve, para no caerse sin querer
    const pared = (a, b, y0, y1, M) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([a[0], y0(a), a[1], b[0], y0(b), b[1], b[0], y1(b), b[1], a[0], y1(a), a[1]], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]); g.computeVertexNormals(); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(12).fill(0).map((_, i) => i % 3 === 0 ? 1 : 0), 3)); piso.push([g, 'madera', M]); }, y = p => -p[1] / huella * sube; pared([x + s * 0.06, -3.2 * huella], [x + s * 0.06, -(n - 0.4) * huella], p => y(p) - 0.1, p => y(p) + 1.5, ME); pared([s * 0.95, 0.86], [s * 0.95, -0.86], () => 0, () => 1.3, MC); pared([x + s * 0.06, 0.86], [s * 0.95, 0.86], () => 0, () => 1.3, MC); if (s > 0) pared([-0.95, -0.86], [0.95, -0.86], () => 0, () => 1.3, MC); }
  const uCine = { value: 0 }, mat2 = D.otra(D.lapiz, { uCine }), ray2 = D.otra(D.raya, { uCine }), cine = v => { uCine.value = v; }; for (const m of await D.pon(F, { respiro, ao: false })) m.material = m.material === D.lapiz ? mat2 : ray2; { const g = rayas(lados.map(([e, M]) => [e, M, { raya: e }]), { corta: 0.001 }), m = new THREE.Mesh(g, ray2); m.renderOrder = 6; S.propio(m); D.mallas.push(m); }
  const tope = S.movil(piso, null, { choca: true, invisible: true, id: 'escalera-larga' }); tope.choca = false;
  const arriba = V(0, 0.75, 0).applyMatrix4(PV), vaso = crearVaso(S, suelo, cosas.mesa, arriba); puntos.vasoAlto = arriba.clone(); puntos.cima = V(0, 0, 0.2).applyMatrix4(MC);

  // ——— la tinta ———
  const uT = { value: -1 }, uFin = { value: 5 }, uAltura = { value: 1 }, uClaro = { value: 1 }, uCaen = { value: 0 }, uSale = { value: 0.36 }, uAt = { value: atlas }; const disco = new THREE.BufferGeometry(); { const P = [], I = [], nr = 56, na = 80; for (let i = 0; i <= nr; i++) for (let k = 0; k <= na; k++) { const r = 2700 * Math.pow(i / nr, 3.3), a = k / na * 6.28319; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (i && k) { const o = i * (na + 1) + k, q = o - na - 1; I.push(q - 1, q, o - 1, q, o, o - 1); } } disco.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); disco.setIndex(I); }
  const lamina = new THREE.Mesh(disco, suelo.mat(LV, LF, { tAtlas: uAt, uClaro, uCaen }, { side: THREE.DoubleSide, blending: THREE.NoBlending })); lamina.frustumCulled = false; lamina.visible = false; lamina.renderOrder = 2; S.propio(lamina);
  const ch = new THREE.CylinderGeometry(1, 1, 1, 12, 130, true); { const p = ch.attributes.position, b = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const k = 0.5 - p.getY(i); b[i] = k < 0.08 ? k / 0.08 - 1 : Math.pow((k - 0.08) / 0.92, 1.7); } ch.setAttribute('aBaja', new THREE.BufferAttribute(b, 1)); ch.deleteAttribute('uv'); } const chorro = new THREE.Mesh(ch, suelo.mat(CV, CF, { tAtlas: uAt, uClaro, uCaen, uT, uFin, uAltura, uSale }, { side: THREE.DoubleSide, blending: THREE.NoBlending })); chorro.frustumCulled = false; chorro.visible = false; S.propio(chorro);
  const haciaFuera = V(0, 0, -1).transformDirection(PV), cae0 = arriba.clone().addScaledVector(haciaFuera, 0.212).add(V(0, 0.020, 0)), cae1 = cae0.clone().addScaledVector(haciaFuera, uSale.value * Math.sqrt(2 * (cae0.y - alto(cae0.x, cae0.z)) / G)); chorro.position.copy(cae0); chorro.quaternion.setFromRotationMatrix(PV); uAltura.value = cae0.y - alto(cae1.x, cae1.z) + 0.25; C.uMancha.value.set(cae1.x, cae1.z, 0, 0);
  const T = { t: -1, vez: 0, paso: '', activa: false, corre: 0 }, fase = (p, d) => { if (T.paso !== p) { T.paso = p; S.emitir('tinta', { paso: p, ...d }); } }, LLEGA = 0.85 + Math.sqrt(2 * uAltura.value / G); let rumor = null;
  function derrama() { if (T.activa || !W.dentro) return false; T.activa = true; T.t = 0; T.vez++; T.dicho = 0; fase('coge'); S.sonido.golpe({ tipo: 'vidrio', en: arriba, fuerza: 0.6 }); return true; }
  function pasoTinta(dt) {
    if (!T.activa) return; const t = T.t += dt, sq = suave(0, 1, tramo(t, 0.15, 1)); vaso.alto.vuelca.rotation.set(0, Math.atan2(-haciaFuera.z, haciaFuera.x), 0); vaso.alto.vuelca.rotation.order = 'YXZ'; vaso.alto.vuelca.rotation.z = -sq * 1.75; vaso.alto.vuelca.position.set(haciaFuera.x * (sq * 0.06 + T.corre), sq * 0.055, haciaFuera.z * (sq * 0.06 + T.corre)); if (t > 0.8) vaso.alto.uMar.value = 0;
    chorro.visible = t > 0.8 && t < LLEGA + 7; uT.value = t - 0.8; uFin.value = 5.4; if (t > 1) fase('cae'); if (t > LLEGA && T.dicho < 1) { T.dicho = 1; S.sonido.golpe({ tipo: 'agua', en: cosas.mesa, fuerza: 1.4 }); S.sonido.ruido({ hz: 900, a: 200, dura: 2.2, fuerza: 0.12, eco: 1 }); rumor = S.sonido.fondo({ tipo: 'mar', fuerza: 0 }); rumor.fuerza(0.9, 3); }
    uCaen.value = suave(0, 1, tramo(t, LLEGA, LLEGA + 0.6)) * (1 - tramo(t, LLEGA + 5, LLEGA + 8));
    if (t < 22) { const s = tramo(t, LLEGA, 14), q = Math.max(0, t - LLEGA); C.uTinta.value = t < LLEGA ? -99 : -2.6 + 6.9 * (0.35 * s + 0.65 * s * s); C.uCharco.value = q > 0 ? 0.25 + 1.25 * Math.sqrt(q) + 0.55 * q : 0; C.uMancha.value.z = q * (3.4 + q * 0.75) + 150 * Math.max(0, q - 4.4) ** 3; C.uMancha.value.w = 0.055 * suave(0, 1, tramo(t, 9, 14)); C.uTecho.value = -0.16 + 1.36 * suave(0, 1, tramo(t, 7.4, 14.6)); if (t > LLEGA) fase('sube'); }
    lamina.visible = C.uTinta.value > -50; T.claro = 1 - suave(0, 1, tramo(t, 9.5, 14.8)); if (t < 14.9) cine(0);
    if (t > 15 && W.dentro) { cine(1); W.pon(false, 'tinta'); uClaro.value = 0; fase('espejo'); }
    if (t > 18.4) { fase('baja'); const s = tramo(t, 18.4, 24.4); C.uTinta.value = 4.3 - 8.2 * (s * s * (3 - 2 * s)) - 60 * tramo(t, 23.2, 24.4) ** 2; C.uCharco.value = 0; C.uMancha.value.w = 0.055 * (1 - suave(0, 1, tramo(t, 18.4, 23))); if (rumor) { rumor.fuerza(0, 4); if (t > 24) { rumor.para(); rumor = null; } } }
    if (t > 24.4 && C.uTinta.value > -50) { C.uTinta.value = -99; lamina.visible = false; T.claro = 0; fase('fin'); } if (t > 24.4 + T.espera && !W.saliendo) { W.saliendo = true; despierta('tinta'); }
  }
  T.espera = 5; T.claro = 1;
  /** Deja la tinta como si no se hubiera caído nunca. */
  function seca() { T.activa = false; T.corre = 0; T.t = -1; T.paso = ''; T.claro = 1; C.uTinta.value = -99; C.uTecho.value = -9; C.uCharco.value = 0; C.uMancha.value.z = C.uMancha.value.w = 0; lamina.visible = chorro.visible = false; uClaro.value = 1; uCaen.value = 0; cine(0); vaso.alto.vuelca.rotation.set(0, 0, 0); vaso.alto.vuelca.position.set(0, 0, 0); vaso.alto.uMar.value = 1; if (rumor) { rumor.para(); rumor = null; } }

  // ——— dormirse y despertarse ———
  const cierra = async (seg, veces = 0) => { for (let i = 0; i < veces; i++) { await S.anima(0.9, k => { parpados.abre = 1 - 0.72 * k; }); await S.anima(0.7, k => { parpados.abre = 0.28 + 0.60 * k; }); await S.espera(0.35); } const a = parpados.abre; await S.anima(seg, k => { parpados.abre = a * (1 - k); }); }, abre = async (seg, veces = 0) => { for (let i = 0; i < veces; i++) { await S.anima(0.5, k => { parpados.abre = 0.42 * k; }); await S.anima(0.35, k => { parpados.abre = 0.42 * (1 - k); }); await S.espera(0.25); } await S.anima(seg, k => { parpados.abre = k; }); parpados.abre = 1; };
  W.pon = (si, por) => { if (W.dentro === si) return; W.dentro = si; W.por = por; tope.choca = si || (por === 'tinta'); S.vacio(!si); alCambiar(si, por); S.emitir('sueno', { dentro: si, por }); };
  /** Cae dormido donde esté. */
  async function duerme(por = 'cama') { if (W.dentro || W.ocupado) return false; W.ocupado = true; await cierra(2.4, 2); await S.espera(0.9); seca(); W.pon(true, por); await S.espera(0.5); await abre(2.6, 1); W.ocupado = false; return true; }
  async function despierta(por = 'cama') {
    if (W.ocupado) return false; W.ocupado = true; await cierra(por === 'tinta' ? 2.6 : por === 'ahogo' ? 0.5 : 1.2, por === 'tinta' ? 1 : 0); await S.espera(0.8); const tinta = T.vez > 0 && (por === 'tinta' || por === 'ahogo') && T.activa; W.pon(false, por); seca(); tope.choca = false; if (tinta) { S.estado.tintero = true; vaso.volcado(true); S.guardar(); W.alaCama?.(); } W.saliendo = false; await S.espera(0.6); await abre(2.2, 1); W.ocupado = false; if (tinta) S.emitir('despertar', { por }); return true;
  }
  W.puede = () => true; W.tumbado = 0; Object.assign(W, { duerme, despierta, derrama, seca, parpados, tinta: T, vaso, cierra, abre, cruza }); if (S.estado.tintero) vaso.volcado(true);
  const uVaso = S.usar({ id: 'vaso-alto', en: arriba.clone().add(V(0, 0.08, 0)), radio: 1.9, tol: 0.4, texto: 'Coger el vaso', cuando: () => W.dentro && !T.activa && !W.ocupado, hacer() { derrama(); } }); uVaso.atraves = true;

  W.paso = dt => {
    // por la puerta se pasa sin mirar: si en este rato la cámara la ha cruzado, ya se está en el otro lado
    if (puntoAntes && cruza(antes, cam.position) && !W.ocupado) { W.cruces++; const a = !W.dentro; antes.copy(cam.position); if (!a) seca(); W.pon(a, 'puerta'); if (!a) S.emitir('despertar', { por: 'puerta' }); } antes.copy(cam.position); puntoAntes = true;
    const ve = T.activa ? Math.max(0, C.uPuertaA.value.w - dt * 1.5) : W.dentro ? 1 : sonadas.de.puerta.ve; C.uPuertaA.value.w = ve < 0.03 ? 0 : ve; pasoTinta(dt); vaso.agita.value = Math.max(0, vaso.agita.value - dt * 0.6);
    if (T.activa && !W.ocupado && T.t > LLEGA + 1 && T.t < 24) { const p = cam.position, d = Math.hypot(p.x - C.uMancha.value.x, p.z - C.uMancha.value.y), niv = C.uTinta.value - Math.max(0, d - C.uMancha.value.z) * 0.24 + C.uMancha.value.w * Math.max(0, d - 46); if (p.y < niv + 0.15) despierta('ahogo'); }
  }; W.alto = alto; W.fuera = haciaFuera; /** Un empujón al vaso de arriba sin tirarlo: `m`, en metros hacia fuera. */ W.empuja = m => { T.corre = m; if (!T.activa) vaso.alto.vuelca.position.set(haciaFuera.x * m, 0, haciaFuera.z * m); }; W.centro = [CX, CZ]; W.uCine = uCine; W.uVaso = uVaso; /** Puntos de la escalera que sigue: lo alto (x a la derecha, z hacia la escalera), el peldaño i y el pie. */ W.arriba = (x, y, z) => V(x, y, z).applyMatrix4(MC); W.peldano = i => V(0, (i + 1) * sube, -(i + 0.5) * huella).applyMatrix4(ME); W.pie = V(0, 0, 0.9).applyMatrix4(ME); W.n = n; return W;
}
