// bandejas.js · Las cuatro bandejas de Tuerca. Se plantan donde da la luz, se giran mirando hacia donde se quiere llevar, y se pasan el sol de una a otra hasta donde no ha llegado nunca.
// La luz se calcula aquí, de bandeja en bandeja, con las cuentas de verdad: lo que ensancha el disco del sol, lo que recorta cada espejo y lo que se come cada metal.
import * as THREE from 'three';
import { SOL, SOL_RADIO, CX, CZ } from './relieve.js';

const NEGRA = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); NEGRA.needsUpdate = true;
/** El rayo se pinta desde un poco más allá del plato, para que no alumbre su propio dorso. */
const SALE = 0.4;
export const RADIO = 0.36, ABRE = Math.tan(SOL_RADIO), SOLV = new THREE.Vector3(...SOL);
/** Cada una de un metal, y cada metal se queda con un poco de la luz. */
export const METALES = [
  { id: 'acero', material: 'acero', tinte: [0.90, 0.92, 0.94] }, { id: 'laton', material: 'latón', tinte: [0.97, 0.86, 0.60] }, { id: 'cobre', material: 'cobre', tinte: [0.97, 0.75, 0.62] }, { id: 'violeta', material: { tipo: 'chapa', color: '#7a62b8', rugosidad: 0.4, metal: 0.7 }, tinte: [0.86, 0.74, 0.97] },
];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, ARRIBA = V3(0, 1, 0);

/** El plato: cara buena hacia +z, borde vuelto y dorso. `aCara`: 1 en la cara buena. */
function plato(n = 56) {
  const F = [[0, 0], [0.10, 0], [0.19, 0], [0.275, 0], [0.302, 0.006], [0.334, 0.022], [0.349, 0.0265], [0.358, 0.0235], [0.36, 0.017]], D = [[0.36, 0.017], [0.355, 0.011], [0.344, 0.0125], [0.331, 0.0125], [0.304, -0.006], [0.27, -0.011], [0.14, -0.011], [0, -0.011]], P = [], N = [], C = [], I = [];
  for (const [L, cara] of [[F, 1], [D, 0]]) L.forEach(([r, z], i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1, nr = -dz / l, nz = dr / l, o = P.length / 3; for (let k = 0; k <= n; k++) { const t = k / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); P.push(r * c, r * s, z); N.push(nr * c, nr * s, nz); C.push(cara); if (i && k) { const w = n + 1; I.push(o + k - 1 - w, o + k - 1, o + k, o + k - 1 - w, o + k, o + k - w); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCara', new THREE.Float32BufferAttribute(C, 1)); g.setIndex(I); return g;
}
const VERT = 'attribute float aCara; varying vec3 vW, vN; varying vec2 vU; varying float vC; varying vec4 vE; uniform mat4 uEspejoM; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix)*normal; vU = position.xy/.36; vC = aCara; vE = uEspejoM*w; gl_Position = projectionMatrix*viewMatrix*w; }';
const FRAG = COMUN => /* glsl */`
varying vec3 vW, vN; varying vec2 vU; varying float vC; varying vec4 vE; uniform sampler2D tEspejo; uniform vec4 uCual; uniform vec3 uTinte, uCubo[6], uEntra, uDe, uEjeX, uEjeY, uEjeZ; uniform float uHay, uDisco;
${COMUN}
vec3 cubo(vec3 r){ vec3 q = r*r; return (r.x > 0. ? uCubo[0] : uCubo[1])*q.x + (r.y > 0. ? uCubo[2] : uCubo[3])*q.y + (r.z > 0. ? uCubo[4] : uCubo[5])*q.z; }
void main(){
  vec3 V = uCam - vW; float d = max(length(V), 1e-3); V /= d; vec3 N0 = normalize(vN); vec2 u = vU*.5 + .5; float e = 1./96., lod = clamp(log2(d*1.4), 0., 5.);
  float h = dot(textureLod(tBandeja, u, lod), uCual), hx = dot(textureLod(tBandeja, u + vec2(e, 0.), lod), uCual), hy = dot(textureLod(tBandeja, u + vec2(0., e), lod), uCual); vec2 g = vec2(hx - h, hy - h)*(vC > .5 ? .34 : -.22);
  // rayas de años de estropajo: finas y en redondo
  float r = length(vU), a = atan(vU.y, vU.x + 1e-5); vec4 q1 = texture2D(tGrano, vec2(a*.35, r*3.1)), q2 = texture2D(tGrano, u*vec2(.23, 2.7) + .3); float raya = (q1.w - .5)*.9 + (q2.w - .5)*.7, uso = clamp(.5 + raya, 0., 1.);
  vec3 N = normalize(N0 - uEjeX*(g.x + raya*.012) - uEjeY*g.y), R = reflect(-V, N); float nv = max(dot(N, V), 0.), F = pow(1. - nv, 5.);
  vec3 refl = cubo(R)*(vC > .5 ? 1. : .8); if (uHay > .5 && vC > .5) { vec3 dn = N - uEjeZ*dot(N, uEjeZ); vec2 p = vE.xy/max(vE.w, 1e-4) + vec2(dot(dn, uEjeX), dot(dn, uEjeY))*vec2(-.42, .42); refl = textureLod(tEspejo, clamp(p, .002, .998), .6 + uso*1.7).rgb; }
  vec3 tinte = mix(uTinte*(.86 + .14*uso), vec3(1.), F*.8), col = refl*tinte;
  // la luz que le entra: un velo en las rayas, un filo en el borde y, si se mira desde dentro del rayo, el sol
  float nl = dot(N0, uDe); if (nl > 0.) { vec3 H = normalize(V + uDe); float nh = max(dot(N, H), 0.); vec3 en = uEntra*tinte; col += en*(nl*.010*(.2 + uso*uso*1.6) + pow(nh, 38.)*.30*nl + pow(nh, 420.)*5.*nl); if (vC > .5) col += en*(1. - smoothstep(uDisco*.7, uDisco*1.5, acos(clamp(dot(normalize(mix(R, reflect(-V, uEjeZ), .75)), uDe), -1., 1.))))*42.; }
  col += (luzViva(vW, N)*.45 + linterna(vW, N)*.35)*tinte + uLinternaColor*pow(max(dot(N, normalize(V + normalize(uLinternaPos - vW))), 0.), 90.)*tinte*.5/(1. + d*d*.4); col += cubo(N)*tinte*(.004 + .02*uso*uso);
  gl_FragColor = vec4(min(max(col, 0.), 48.), 1.);
}`;

/** `marcha(o, d, max, normal)` dice a qué distancia choca un rayo con el suelo o las rocas. `diana`: { centro, radio, da(k, rgb, dir) } es la piedra. */
export function crearBandejas(S, { suelo, alto, solEn, marcha, alumbra, diana = null }) {
  const lista = [], U = S.uniformes, geo = plato(), aqui = V3(), dirv = V3(), nor = V3(), tmp = V3(), tmp2 = V3(), q = new THREE.Quaternion(), mat4 = new THREE.Matrix4(), E = S.estado, nested = { v: false };
  const B = { lista, quedan: E.quedan ?? 0, activas: false, sujeta: null, alPlantar: null, alGirar: null };
  // ——— espejo de verdad: se vuelve a pintar la escena desde el otro lado, solo para la que se tiene cerca y de cara ———
  const deVerdad = S.calidad === 'alto' || S.calidad === 'ultra', lienzo = deVerdad ? new THREE.WebGLRenderTarget(S.calidad === 'ultra' ? 768 : 512, S.calidad === 'ultra' ? 768 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null; if (lienzo) S.alAcabar(() => lienzo.dispose());
  const camV = new THREE.PerspectiveCamera(), plano = new THREE.Plane(), corte = new THREE.Vector4(), qq = new THREE.Vector4(), camAntes = V3(), mira = V3(), eye = V3(), arr = V3();
  B.soloEspejo = [];   // lo que solo se ve en el reflejo
  function reflejar(renderer, escena, camara, b) {
    const u = b.mat.uniforms; u.uHay.value = 0; if (nested.v || !lienzo) return; for (const x of lista) x.mat.uniforms.tEspejo.value = NEGRA; eye.setFromMatrixPosition(camara.matrixWorld); tmp.subVectors(eye, b.C); const lejos = tmp.length(); if (lejos > 9 || tmp.dot(b.n) < 0.02) return;
    // la cámara del otro lado mira al centro del plato y abre lo justo para que quepa: así toda la textura es reflejo
    const dn = tmp.dot(b.n); camV.position.copy(eye).addScaledVector(b.n, -2 * dn); camV.up.copy(b.y); camV.lookAt(b.C); const D = camV.position.distanceTo(b.C), ab = 2 * Math.atan(Math.min(3, (RADIO + 0.05) / Math.max(0.12, D - RADIO * 0.6))); camV.fov = ab * 180 / Math.PI; camV.aspect = 1; camV.near = Math.max(0.02, D * 0.3); camV.far = camara.far; camV.updateProjectionMatrix(); camV.updateMatrixWorld();
    plano.setFromNormalAndCoplanarPoint(b.n, tmp2.copy(b.C).addScaledVector(b.n, 0.03)).applyMatrix4(camV.matrixWorldInverse); corte.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant); const pm = camV.projectionMatrix.elements; qq.set((Math.sign(corte.x) + pm[8]) / pm[0], (Math.sign(corte.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]); corte.multiplyScalar(2 / corte.dot(qq)); pm[2] = corte.x; pm[6] = corte.y; pm[10] = corte.z + 1; pm[14] = corte.w;
    mat4.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(camV.projectionMatrix).multiply(camV.matrixWorldInverse); u.uEspejoM.value.copy(mat4);
    const rt = renderer.getRenderTarget(), ac = renderer.autoClear; nested.v = true; B.reflejos = (B.reflejos || 0) + 1; b.malla.visible = false; for (const o of B.soloEspejo) o.visible = true; camAntes.copy(U.uCam.value); U.uCam.value.copy(camV.position); renderer.autoClear = true; renderer.setRenderTarget(lienzo); renderer.render(escena, camV); renderer.setRenderTarget(rt); renderer.autoClear = ac; U.uCam.value.copy(camAntes); for (const o of B.soloEspejo) o.visible = false; b.malla.visible = true; nested.v = false; u.uHay.value = 1; u.tEspejo.value = lienzo.texture;
  }
  // ——— las piezas ———
  const patas = []; for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5, g = new THREE.CylinderGeometry(0.0085, 0.0085, 1.16, 7); g.translate(0, -0.58, 0); g.rotateX(-0.42); g.rotateY(a); g.translate(0, 1.0, 0); patas.push(g); }
  const pieGeo = [...patas.map(g => [g, 'acero']), [new THREE.CylinderGeometry(0.03, 0.038, 0.09, 14).translate(0, 1.0, 0), { tipo: 'liso', color: '#2c2740', rugosidad: 0.5 }]];
  const aro = new THREE.TorusGeometry(RADIO + 0.04, 0.0105, 8, 34, Math.PI).rotateZ(Math.PI), horquilla = () => [[aro.clone(), 'acero'], [new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8).translate(0, -RADIO - 0.095, 0), 'acero'], ...[-1, 1].map(s => [new THREE.CylinderGeometry(0.02, 0.02, 0.045, 12).rotateZ(Math.PI / 2).translate(s * (RADIO + 0.025), 0, 0), { tipo: 'liso', color: '#2c2740', rugosidad: 0.5 }])];
  const PEGA = ['COCINA', 'COCINA · 2', 'NO SACAR DE LA COCINA', 'LA DE LAS VISITAS'], colores = ['#e9e2ff', '#f1e6c8', '#f3ddd0', '#d9ccff'];
  METALES.forEach((m, i) => {
    const pie = S.movil(pieGeo.map(([g, k]) => [g.clone(), k]), null, { en: { x: 0, y: -50, z: 0 }, id: 'pie-' + m.id }), hor = S.movil(horquilla(), null, { en: { x: 0, y: -50, z: 0 }, id: 'horquilla-' + m.id }), etiqueta = S.lamina(300, 92, (c, w, h) => { c.fillStyle = colores[i]; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a2f5c'; c.lineWidth = 4; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#3a2f5c'; c.textAlign = 'center'; c.textBaseline = 'middle'; let t = 40; do { c.font = `700 ${t}px "Exo 2", system-ui, sans-serif`; t -= 2; } while (c.measureText(PEGA[i]).width > w - 44 && t > 14); c.fillText(PEGA[i], w / 2, h / 2 + 2); }, { rugosidad: 0.8 });
    const pega = S.movil([[new THREE.PlaneGeometry(0.24, 0.0736).rotateY(Math.PI).translate(0, 0.09, -0.0128), etiqueta], [new THREE.CylinderGeometry(0.05, 0.055, 0.02, 18).rotateX(Math.PI / 2).translate(0, -0.05, -0.02), { tipo: 'liso', color: '#2c2740', rugosidad: 0.5 }]], null, { en: { x: 0, y: -50, z: 0 }, id: 'dorso-' + m.id });
    const mat = suelo.mat(VERT, FRAG(suelo.COMUN), { tEspejo: { value: NEGRA }, uCual: { value: new THREE.Vector4(+(i === 0), +(i === 1), +(i === 2), +(i === 3)) }, uTinte: { value: V3(...m.tinte) }, uCubo: { value: Array.from({ length: 6 }, () => V3()) }, uEntra: { value: V3() }, uDe: { value: V3(0, 1, 0) }, uEjeX: { value: V3(1, 0, 0) }, uEjeY: { value: V3(0, 1, 0) }, uEjeZ: { value: V3(0, 0, 1) }, uHay: { value: 0 }, uDisco: { value: SOL_RADIO }, uEspejoM: { value: new THREE.Matrix4() } });
    const malla = new THREE.Mesh(geo, mat); malla.visible = false; malla.matrixAutoUpdate = true; S.propio(malla); const b = { i, ...m, puesta: false, C: V3(), n: V3(0, 0, 1), y: V3(0, 1, 0), pie, hor, pega, malla, mat, entra: null, sale: null, meta: null, h: 1, yaw: 0, k: 0, dirAmb: new THREE.Vector4(), vez: i };
    malla.onBeforeRender = (r, e, c) => reflejar(r, e, c, b); b.rayo = S.rayo({ desde: V3(), dir: V3(0, 0, -1), radio: RADIO, abre: ABRE, largo: 90, color: '#ffffff', fuerza: 0, activo: false, cuerpo: false, rebote: 0.8, alcance: 9, corta: r => { r.toca.normal.copy(b.normalFin); return b.L; } }); b.normalFin = V3(0, 1, 0); b.L = 0; lista.push(b);
    // girarla: el ojo se pone detrás del plato, por encima del borde, y la luz va a donde se mira
    b.silla = new THREE.Object3D(); b.asiento = S.asiento({ id: 'girar-' + i, en: b.silla, radio: 0, alto: 0, alSentarse() { coge(b); }, alLevantarse() { suelta(b); } }); b.asiento.activo = false;
    b.usoGirar = S.usar({ id: 'bandeja-' + i, en: malla, radio: 1.9, texto: 'Girar la bandeja', atraves: true, cuando: () => b.puesta && !B.sujeta && !S.capitan.sentado, hacer() { sientate(b); } });
    b.manilla = new THREE.Object3D(); b.usoCoger = S.usar({ id: 'recoger-' + i, en: b.manilla, radio: 2.0, texto: 'Recoger la bandeja', mantener: 0.35, atraves: true, cuando: () => b.puesta && !B.sujeta && !S.capitan.sentado, hacer() { recoge(b); } });
  });
  function sientate(b) { b.asiento.hacer(); }

  // ——— dónde está cada parte ———
  const ejeZ = V3(0, 0, 1);
  function pon(b) {
    b.malla.visible = b.puesta; for (const m of [b.pie, b.hor, b.pega]) m.visible = b.puesta; if (!b.puesta) { b.silla.position.set(0, -60, 0); b.manilla.position.set(0, -60, 0); return; }
    const suelo0 = alto(b.C.x, b.C.z), H = Math.max(0.06, b.C.y - 0.47 - suelo0); b.yaw = Math.hypot(b.n.x, b.n.z) > 0.03 ? Math.atan2(b.n.x, b.n.z) : b.yaw; const inc = Math.atan2(b.n.y, Math.hypot(b.n.x, b.n.z)); q.setFromEuler(new THREE.Euler(-inc, b.yaw, 0, 'YXZ')); b.malla.position.copy(b.C); b.malla.quaternion.copy(q); b.malla.updateMatrixWorld(); b.pega.position.copy(b.C); b.pega.quaternion.copy(q); b.y.set(0, 1, 0).applyQuaternion(q);
    b.hor.position.copy(b.C); b.hor.quaternion.setFromAxisAngle(ARRIBA, b.yaw); b.pie.position.set(b.C.x, suelo0, b.C.z); b.pie.scale.set(0.55 + 0.45 * H, H, 0.55 + 0.45 * H); b.manilla.position.set(b.C.x, suelo0 + H * 0.45, b.C.z); b.manilla.updateMatrixWorld();
    const u = b.mat.uniforms; u.uEjeX.value.set(1, 0, 0).applyQuaternion(q); u.uEjeY.value.copy(b.y); u.uEjeZ.value.copy(b.n);
  }
  let reloj = 0; const dicha = V3();   // la que se está girando se guarda cada segundo, si se ha movido: quien lo deja con ella en la mano la encuentra como estaba
  const guarda = () => { reloj = 0; if (B.sujeta) dicha.copy(B.sujeta.n); E.quedan = B.quedan; E.bandejas = lista.map(b => b.puesta ? [...b.C.toArray(), ...b.n.toArray()].map(v => +v.toFixed(4)) : 0); S.guardar(); };

  // ——— plantar y recoger ———
  const cuesta = (x, z, p = 0.4) => Math.hypot(alto(x + p, z) - alto(x - p, z), alto(x, z + p) - alto(x, z - p)) / (2 * p); let madre = null;
  function hueco() {   // dónde caería la bandeja si se plantara ahora
    if (!B.activas || B.quedan <= 0 || S.capitan.sentado || S.capitan.modo !== 'andar') return null; const o = S.camara.position, d = S.capitan.mira; if (d.y > -0.12) return null; const t = marcha(o, d, 7); if (t >= 6.4) return null; const Q = aqui.copy(o).addScaledVector(d, t), lejos = Math.hypot(Q.x - o.x, Q.z - o.z); if (lejos < 0.55 || lejos > 4.4) return null;
    let C = null, nota = 1.9; madre = null; for (const b of lista) {   // en la mancha de otra: el plato se pone en alto y la de antes se corrige lo justo para darle de lleno
      if (!b.sale || !b.suelo0) continue; const k = Math.hypot(b.E.x - Q.x, b.E.z - Q.z); if (k > nota || Math.hypot(b.E.x - o.x, b.E.z - o.z) > 5.2) continue; const P = tmp.copy(b.E); dirv.subVectors(b.C, P).setY(0).normalize();
      for (let a = 0; a < 7; a++) { const x = P.x + dirv.x * a * 0.22, z = P.z + dirv.z * a * 0.22; if (cuesta(x, z) > 0.95) continue; let bien = false; for (const h of [1.0, 0.85, 0.7, 0.58, 0.47]) { tmp2.set(x, alto(x, z) + h, z).sub(b.C); const l = tmp2.length(); if (marcha(b.C, tmp2.divideScalar(l), l) < l - 0.25) continue; C = V3(x, alto(x, z) + h, z); bien = true; break; } if (bien) { nota = k; madre = b; break; } }
    }
    if (!C) { const y = alto(Q.x, Q.z), P = tmp.set(Q.x, y + 1.0, Q.z); if (solEn(P) > 0.55 && Math.hypot(Q.x - CX, Q.z - CZ) < 37 && Math.hypot(Q.x, Q.z) > 5) C = V3().copy(P); } if (!C) return null; for (const b of lista) if (b.puesta && b.C.distanceTo(C) < 1.0) return null; return cuesta(C.x, C.z) > 1.05 ? null : C;
  }
  const sitio = new THREE.Object3D(); let cand = null, vez = 0; S.usar({ id: 'plantar', en: sitio, radio: 4.6, tol: 0.7, texto: 'Plantar una bandeja', atraves: true, cuando: () => !!cand && !B.sujeta, hacer() { const c = hueco() ?? cand; if (c) planta(c); } });   // donde se mira al pulsar, no donde se miraba hace un momento
  function planta(C, n = null, callado = false) {
    const b = lista.find(x => !x.puesta); if (!b) return null; b.puesta = true; b.C.copy(C); if (madre && !n) { tmp.subVectors(C, madre.C).normalize(); madre.n.copy(madre.entra.de).add(tmp).normalize(); pon(madre); reparte(); } B.quedan = Math.max(0, B.quedan - 1); const de = luzEn(C)?.de ?? SOLV; if (n) b.n.copy(n); else { tmp.copy(S.capitan.mira).setY(0).normalize().multiplyScalar(0.98); tmp.y = -0.1; b.n.copy(de).add(tmp); if (b.n.length() < 0.15) b.n.copy(de); b.n.normalize(); } b.k = 0; pon(b); reparte(); if (!callado) { S.sonido.golpe({ tipo: 'metal', en: b.C, fuerza: 0.8 }); S.emitir('bandeja', { i: b.i, id: b.id, quedan: B.quedan }); guarda(); sientate(b); } return b;
  }
  function recoge(b) { b.puesta = false; B.quedan++; pon(b); reparte(); S.sonido.golpe({ tipo: 'metal', fuerza: 0.5 }); S.emitir('recogida', { i: b.i, id: b.id, quedan: B.quedan }); guarda(); }
  /** Qué luz pasa por un punto: la del sol o la de otra bandeja. */
  function luzEn(p) { let m = null, v = 0.25; if (solEn(p) > 0.4) return { de: SOLV }; for (const b of lista) { if (!b.sale) continue; const r = b.rayo; tmp2.subVectors(p, r.desde); const t = tmp2.dot(r.dir); if (t <= 0 || t > b.L + 0.6) continue; const k = tmp2.addScaledVector(r.dir, -t).length(); if (k < r.radio + 0.2 && r.fuerza > v) { v = r.fuerza; m = { de: r.dir.clone().negate() }; } } return m; }

  // ——— sujetarla ———
  const ojo = V3(), meta = V3(), fh = V3(); let giroOido = 0, iman = -1;
  function coge(b) { B.sujeta = b; b.antes = b.n.clone(); iman = -1; ojoDe(b, 1); S.emitir('sujeta', { i: b.i }); }
  function ojoDe(b, k) { fh.set(S.capitan.mira.x, 0, S.capitan.mira.z).normalize(); ojo.copy(b.C).addScaledVector(fh, -0.47); ojo.y += 0.63; ojo.y = Math.max(ojo.y, alto(ojo.x, ojo.z) + 0.55); b.silla.position.lerp(ojo, k); b.silla.updateMatrixWorld(); }
  /** ¿Cabe el capitán de pie en (x, z)? Se mira en lo que de verdad para los pies, que va a trozos más grandes que `alto`: en una cuesta puede estar medio metro más arriba. Da la altura, o null. */
  const bola = V3(); function cabe(x, z) { const y0 = alto(x, z), g = S.sueloEn(x, y0 + 1.7, z, 2.6); if (!g?.d || g.ny < 0.68) return null; const y = y0 + 1.7 - g.d; if (Math.abs(y - y0) > 0.4) return null; for (const h of [0.72, 1.1, 1.46]) if (S.saca(bola.set(x, y + h, z), 0.34) && Math.hypot(bola.x - x, bola.z - z) > 0.1) return null; return y; }
  /** Se queda detrás de la bandeja; si ahí no cabe (una pared, una cuesta), un poco a un lado, y si no, donde estaba al plantarla. */
  function suelta(b) { B.sujeta = null; const p = S.capitan.pos; for (const a of [0, 0.5, -0.5, 1, -1]) { const c = Math.cos(a), s = Math.sin(a), x = b.C.x - (fh.x * c - fh.z * s) * 0.82, z = b.C.z - (fh.z * c + fh.x * s) * 0.82; if (Math.abs(alto(x, z) - alto(b.C.x, b.C.z)) > 0.75) continue; const y = cabe(x, z); if (y != null) { p.set(x, y + 0.01, z); break; } } S.sonido.golpe({ tipo: 'metal', en: b.C, fuerza: 0.35 }); S.emitir('suelta', { i: b.i, da: b.da }); guarda(); }
  /** Se gira contando con la luz que pasa por donde está, aunque aún no le dé: al plantarla el cuerpo suele estar en medio, y girada hacia el sol ya no la recogería nunca. */
  function apunta(b, dt) {
    ojoDe(b, 1 - Math.exp(-dt * 16)); const o = b.silla.position, d = S.capitan.mira, de = b.entra?.de ?? luzEn(b.C)?.de ?? b.ultima ?? SOLV; let T = null; iman = -1; let mejor = 0.9;
    for (const x of lista) { if (x === b || !x.puesta) continue; tmp.subVectors(x.C, o); const t = tmp.dot(d); if (t < 0.8) continue; const k = tmp.addScaledVector(d, -t).length() / Math.max(1, t / 14); if (k < mejor) { tmp2.subVectors(x.C, b.C); const L = tmp2.length(); tmp2.divideScalar(L); if (marcha(b.C, tmp2, L) > L - 0.4) { mejor = k; iman = x.i; T = meta.copy(x.C); } } }
    if (!T && diana) { tmp.subVectors(diana.centro, o); const t = tmp.dot(d), k = tmp.addScaledVector(d, -t).length(); if (t > 0.8 && k < 0.8) { iman = 9; T = meta.copy(diana.centro); } }
    if (!T) { const t = Math.min(marcha(o, d, 90), 90); T = meta.copy(o).addScaledVector(d, Math.max(t, 1.4)); }
    dirv.subVectors(T, b.C).normalize(); nor.copy(de).add(dirv); if (nor.lengthSq() < 0.004) nor.copy(b.n); nor.normalize(); const an = b.n.angleTo(nor); b.n.lerp(nor, 1 - Math.exp(-dt * 13)).normalize(); giroOido += Math.min(an, 0.2) * dt * 13; if (giroOido > 0.16) { giroOido = 0; S.sonido.golpe({ tipo: 'metal', fuerza: 0.06 + 0.05 * Math.random(), hz: 1.6 + Math.random() * 0.5 }); } B.iman = iman;
  }

  // ——— repartir la luz ———
  const cola = [], eje = V3(), cuerpo = V3();
  /** Lo que deja pasar el cuerpo del capitán si se cruza en el rayo: 1, todo. */
  function corteCuerpo(b, L) { if (S.capitan.sentado) return 1; const p = b.C, d = b.salida, h = d.x * d.x + d.z * d.z; cuerpo.copy(S.capitan.pos); const x = cuerpo.x - p.x, z = cuerpo.z - p.z, k = h > 1e-6 ? (x * d.x + z * d.z) / h : 0, y = p.y + d.y * k - cuerpo.y; return k > 0.25 && k < L && y > -0.35 && y < 2.1 ? suave(0.22, 0.52, Math.hypot(x - d.x * k, z - d.z * k)) : 1; }
  function reparte() {
    cola.length = 0; for (const b of lista) { b.entra = null; b.sale = null; b.da = null; b.rayo.activo = false; b.salida ||= V3(); if (!b.puesta) continue; const s = solEn(b.C) * (B.tapaSol ? B.tapaSol(b.C) : 1); if (s > 0.03 && b.n.dot(SOLV) > 0.02) { b.entra = { de: SOLV.clone(), rgb: [s, s, s], camino: 0, disco: SOL_RADIO }; cola.push(b); } }
    let toca = 0, tr = null, td = null; for (let vuelta = 0; cola.length && vuelta < 6; vuelta++) {
      const b = cola.shift(), e = b.entra, c = b.n.dot(e.de), d = b.salida.copy(b.n).multiplyScalar(2 * c).sub(e.de).normalize(); b.ultima = e.de.clone(); let L = marcha(b.C, d, 90, b.normalFin), fin = L < 90 ? 'suelo' : null, sig = null;
      b.suelo0 = L < 90; (b.E ||= V3()).copy(b.C).addScaledVector(d, L); 
      if (diana) { tmp.subVectors(diana.centro, b.C); const t = tmp.dot(d), k = tmp.addScaledVector(d, -t).length(); if (t > 0.3 && t < L + 0.9 && k < diana.radio + 0.12) { const l = t - Math.sqrt(Math.max(0, diana.radio ** 2 - k * k)) * 0.9; if (l < L + 0.6) { L = l; fin = 'piedra'; b.normalFin.copy(d).negate(); } } }
      for (const x of lista) { if (x === b || !x.puesta) continue; tmp.subVectors(x.C, b.C); const t = tmp.dot(d), k = tmp.addScaledVector(d, -t).length(); if (t < 0.3 || t > L + 0.2) continue; const R = RADIO * 0.85 + t * ABRE; if (k > R + RADIO * 0.7) continue; const roce = 1 - suave(R * 0.75, R + RADIO * 0.7, k); if (k < 0.24) { L = t; fin = 'bandeja'; b.normalFin.copy(d).negate(); sig = null; } const f = x.n.dot(d); if (!x.entra && f < -0.02) sig = { x, roce, t }; if (k < 0.24) break; }
      const camino = e.camino + L, a0 = RADIO * (0.32 + 0.68 * Math.sqrt(c)), abre = Math.min(ABRE, e.camino > 0 ? RADIO / e.camino : 1), kk = Math.min(a0 / (L * abre + 0.012), 1), parte = l => Math.min(1, c * 1.0 * (RADIO / (ABRE * Math.max(e.camino + l, 0.5))) ** 2), f = parte(L), r = b.rayo; r.desde.copy(b.C).addScaledVector(d, SALE); r.dir.copy(d); r.radio = a0; r.abre = abre; r.fuerza = 5.5 * f / (kk * kk); r.rgb = [e.rgb[0] * b.tinte[0], e.rgb[1] * b.tinte[1] * 0.94, e.rgb[2] * b.tinte[2] * 0.86]; r.activo = f > 0.004; b.L = Math.max(0.05, L - SALE); b.sale = { camino, fin }; b.da = fin;
      eje.crossVectors(d, Math.abs(d.y) < 0.9 ? ARRIBA : ejeZ).normalize(); suelo.comun.uEje.value[b.i].set(eje.x, eje.y, eje.z, b.i);
      if (sig) { const g = parte(sig.t) * sig.roce * corteCuerpo(b, sig.t); sig.x.entra = { de: d.clone().negate(), rgb: [e.rgb[0] * b.tinte[0] * g, e.rgb[1] * b.tinte[1] * g, e.rgb[2] * b.tinte[2] * g], camino: e.camino + sig.t, disco: Math.min(SOL_RADIO, RADIO / (e.camino + sig.t)) }; if (g > 0.004) cola.push(sig.x); else sig.x.entra = null; }
      if (fin === 'piedra') { toca = Math.max(toca, r.fuerza * kk * kk * corteCuerpo(b, L)); tr = r.rgb; td = d; }
    }
    for (const b of lista) if (b.puesta) { const u = b.mat.uniforms, e = b.entra; if (e) { u.uEntra.value.set(e.rgb[0] * 5.5, e.rgb[1] * 5.5 * 0.94, e.rgb[2] * 5.5 * 0.86); u.uDe.value.copy(e.de); u.uDisco.value = e.disco; } else u.uEntra.value.set(0, 0, 0); }
    if (diana) diana.da(toca, tr, td); B.enPiedra = toca;
  }

  // ——— cada fotograma ———
  B.actualizar = dt => {
    if (B.sujeta) { apunta(B.sujeta, dt); if ((reloj += dt) > 1 && dicha.distanceTo(B.sujeta.n) > 1e-3) guarda(); } if ((vez -= dt) <= 0) { vez = 0.06; cand = hueco(); } if (cand) { tmp.copy(S.camara.position).addScaledVector(S.capitan.mira, 1.6); sitio.position.copy(tmp); sitio.updateMatrixWorld(); } else sitio.position.set(0, -60, 0); B.cand = cand;
    for (const b of lista) { if (!b.puesta) continue; if (B.sujeta === b || b.k < 1) { b.k = 1; pon(b); } if (--b.vez <= 0) { b.vez = 9; alumbra(b.C, b.mat.uniforms.uCubo.value, b.dirAmb); }
      if (!S.capitan.sentado) { const p = S.capitan.pos, x = p.x - b.C.x, z = p.z - b.C.z, l = Math.hypot(x, z); if (l < 0.55 && l > 1e-3 && Math.abs(p.y - b.C.y + 1) < 1.8) { const k = (0.55 - l) * (1 - Math.exp(-dt * 14)) / l; p.x += x * k; p.z += z * k; } } }
    reparte();
  };
  /** Las planta donde llegan de sobra: las primeras `n`, cada una mirando a la siguiente y la última, a la piedra. Es la ayuda de quien no da con ello. */
  B.coloca = n => { const L = [[0.01, 0.70, -72], [10.82, -7.556, -52.48], [-4.2, -11.36, -50.09], [1.5, alto(1.5, -37.6) + 0.95, -37.6]].map(v => V3(...v)), de = SOLV.clone(); L.push(diana.centro.clone()); for (const b of lista) if (b.puesta) { b.puesta = false; pon(b); } B.quedan = 4; for (let i = 0; i < Math.min(4, n); i++) { const d = L[i + 1].clone().sub(L[i]).normalize(); planta(L[i], d.clone().add(de).normalize(), true); de.copy(d).negate(); } reparte(); guarda(); };
  B.plantar = planta; B.recoger = recoge; B.reparte = reparte; B.pon = pon; B.ojo = ojo;
  if (Array.isArray(E.bandejas)) { let n = 0; E.bandejas.forEach(v => { if (v) { const b = planta(V3(v[0], v[1], v[2]), V3(v[3], v[4], v[5]), true); if (b) n++; } }); B.quedan = E.quedan ?? 0; } for (const b of lista) pon(b);
  return B;
}
