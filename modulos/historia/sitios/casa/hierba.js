// hierba.js · La hierba de la colina: matas que siguen a la cámara, con el alto, la luz y los claros sacados del propio suelo.
// Dos corros (uno tupido y cerca, otro ralo y lejos) y las margaritas, con un solo programa. La luz es la horneada en el terreno, así que casa con él y se enciende con sus mismos grupos.
//   const h = crearHierba(S, { suelo, lado, x, z, claro(x, z) → 0..1, talla(x, z) → 1..4, flores: [{ x, z, e, a }] })   →   Mesh en un Group. Hay que llamar a S.pieza(suelo, …) antes.
import * as THREE from 'three';

const L = 256;
const VERT = /* glsl */`attribute vec4 aHoja; attribute vec4 aMata; uniform sampler2D uSuelo, uLuzA, uLuzB; uniform vec4 uMapa, uGrupos, uCorro; uniform vec3 uCam; uniform float uTiempo, uFlor; uniform sampler2D uRuido; varying vec3 vLuz, vW, vN; varying vec4 vH;
vec3 abre(vec4 l){ return l.rgb*(l.a*l.a*16.); }
void main(){
  vec2 c = aMata.xy; if (uFlor < .5) c += uCorro.x*floor((uCam.xz - c)/uCorro.x + .5);   // la mata se queda en su sitio; lo que cambia es qué copia toca ver
  float g = aMata.z*6.2832, cg = cos(g), sg = sin(g); vec2 pie = c + mat2(cg, sg, -sg, cg)*aHoja.xy*(uFlor > .5 ? 0. : 1.), u = (pie - uMapa.xy)*uMapa.z; vec4 s = texture2D(uSuelo, u);
  float d = distance(pie, uCam.xz), k = uFlor > .5 ? aMata.w*smoothstep(uCorro.z, uCorro.y, d)*(uFlor > 1.5 ? step(d, uCorro.w) : step(uCorro.w, d)) : s.g*s.b*(.62 + .76*aMata.w)*smoothstep(uCorro.z, uCorro.y, d)*smoothstep(uCorro.w - 1.2, uCorro.w + 1.2, d + (aMata.w - .5)*2.);
  if (any(lessThan(u, vec2(.004))) || any(greaterThan(u, vec2(.996)))) k = 0.;
  float v = texture2D(uRuido, pie*.021 + uTiempo*vec2(.012, .007)).r - .5, w = texture2D(uRuido, pie*.13 - uTiempo*vec2(.05, .031)).r - .5; vec2 aire = vec2(v*1.5 + w*.7, v*.6 - w*.5);
  vec3 p; if (uFlor > .5) { p = position*k; p.xz = mat2(cg, sg, -sg, cg)*p.xz; float h = position.y; p.xz += aire*h*h*k*.5; vN = normal; vN.xz = mat2(cg, sg, -sg, cg)*vN.xz; }
  else { float al = aHoja.w*k, t = position.y; vec2 lado = vec2(cos(aHoja.z*6.2832 + g), sin(aHoja.z*6.2832 + g)), cae = vec2(-lado.y, lado.x); float an = uCorro.x > 20. ? .044 : .015; p = vec3(0., t*al, 0.); p.xz += lado*position.x*an*(1. + k*.55) + cae*(t*t*al*(.18 + .5*fract(aHoja.z*7.3))) + aire*(t*t*al*.9); vN = normalize(vec3(cae.x*.45, 1., cae.y*.45)); }
  vec3 q = vec3(pie.x + p.x, s.r + p.y - .012, pie.y + p.z); vW = q; vec4 a = texture2D(uLuzA, u*vec2(.5, 1.)), b = texture2D(uLuzA, u*vec2(.5, 1.) + vec2(.5, 0.)), e = texture2D(uLuzB, u*vec2(.5, 1.)), f = texture2D(uLuzB, u*vec2(.5, 1.) + vec2(.5, 0.));
  vLuz = abre(a)*uGrupos.x + abre(b)*uGrupos.y + abre(e)*uGrupos.z + abre(f)*uGrupos.w; vH = vec4(position.y, aMata.w, s.b, uFlor > .5 ? aHoja.w : 0.); gl_Position = projectionMatrix*viewMatrix*vec4(q, 1.); if (k < .02) gl_Position = vec4(2., 2., 2., 1.);
}`;
const FRAG = glsl => /* glsl */`varying vec3 vLuz, vW, vN; varying vec4 vH; uniform float uFlor, uTarde; uniform vec3 uRaiz, uPunta, uSolD;
${glsl.replace(/uniform vec4 uGrupos;/, 'uniform vec4 uGrupos;')}
void main(){
  vec3 V = normalize(uCam - vW), N = normalize(vN), c; float t = clamp(vH.x, 0., 1.);
  if (uFlor > .5) c = vH.w > 1.5 ? vec3(.88, .60, .16) : vH.w > .5 ? vec3(.80, .78, .84)*(.8 + .2*t) : mix(uRaiz, uPunta, t); else { c = mix(uRaiz, uPunta, t*t*.55 + t*.45); c *= .82 + .4*vH.y; }
  float so = .34 + .66*t, contra = pow(clamp(dot(-V, uSolD)*.5 + .5, 0., 1.), 3.)*uTarde; if (uFlor > .5) so = .55 + .45*clamp(N.y, 0., 1.);
  vec3 E = vLuz*so*(1. + contra*1.7*t) + luzViva(vW, vec3(0., 1., 0.))*so + linterna(vW, normalize(N + V))*so; gl_FragColor = vec4(min(c*E, 48.), 1.);
}`;

/** Pasa a una rejilla lo que vale en los vértices de una pieza ya tejida: alto y luz de cada grupo. */
function aRejilla({ obra, luz }, geo, x0, z0, lado) {
  const p = obra.piezas.find(q => q.geo === geo), T = obra.tejido, P = T.pos, I = T.idx, sal = new Float32Array(L * L * 13), hay = new Uint8Array(L * L), e = (L - 1) / lado, G = luz.grupos, abre = (b, i, k) => { const a = b[i * 4 + 3] / 255; return b[i * 4 + k] / 255 * a * a * 16; };
  for (let q = p.r.i0; q < p.r.i1; q += 3) {
    const a = I[q], b = I[q + 1], c = I[q + 2], ax = (P[a * 3] - x0) * e, az = (P[a * 3 + 2] - z0) * e, bx = (P[b * 3] - x0) * e, bz = (P[b * 3 + 2] - z0) * e, cx = (P[c * 3] - x0) * e, cz = (P[c * 3 + 2] - z0) * e, D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(D) < 1e-9) continue;
    const u0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 1e-4)), u1 = Math.min(L - 1, Math.floor(Math.max(ax, bx, cx) + 1e-4)), v0 = Math.max(0, Math.ceil(Math.min(az, bz, cz) - 1e-4)), v1 = Math.min(L - 1, Math.floor(Math.max(az, bz, cz) + 1e-4));
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const kb = ((u - ax) * (cz - az) - (cx - ax) * (v - az)) / D, kc = ((bx - ax) * (v - az) - (u - ax) * (bz - az)) / D, ka = 1 - kb - kc; if (ka < -1e-3 || kb < -1e-3 || kc < -1e-3) continue; const i = v * L + u, o = i * 13, y = P[a * 3 + 1] * ka + P[b * 3 + 1] * kb + P[c * 3 + 1] * kc; if (hay[i] && y < sal[o]) continue; hay[i] = 1; sal[o] = y; for (let g = 0; g < 4; g++) for (let k = 0; k < 3; k++) sal[o + 1 + g * 3 + k] = G[g] ? Math.max(0, abre(G[g], a, k) * ka + abre(G[g], b, k) * kb + abre(G[g], c, k) * kc) : 0; }
  } return { sal, hay };
}
export function crearHierba(S, { suelo, lado, x, z, claro, talla, flores = [], raiz = '#1d2b2c', punta = '#6f8f62' }) {
  const g = new THREE.Group(); if (S.horno) return g; const r = S.azar('hierba'), bajo = S.calidad === 'bajo', medio = S.calidad === 'medio', x0 = x - lado / 2, z0 = z - lado / 2, tex = (d, t, w, f) => { const q = new THREE.DataTexture(d, w, L, THREE.RGBAFormat, t); q.magFilter = q.minFilter = f; q.needsUpdate = true; return q; };
  const S4 = new Uint16Array(L * L * 4), A = new Uint8Array(L * L * 8), B = new Uint8Array(L * L * 8), mapa = tex(S4, THREE.HalfFloatType, L, THREE.LinearFilter), luzA = tex(A, THREE.UnsignedByteType, L * 2, THREE.LinearFilter), luzB = tex(B, THREE.UnsignedByteType, L * 2, THREE.LinearFilter), h = THREE.DataUtils.toHalfFloat;
  S.alLuz(todo => {
    const { sal, hay } = aRejilla(todo, suelo, x0, z0, lado); for (let v = 0; v < L; v++) for (let u = 0; u < L; u++) { const i = v * L + u, o = i * 13, px = x0 + u / (L - 1) * lado, pz = z0 + v / (L - 1) * lado; S4[i * 4] = h(hay[i] ? sal[o] : -30); S4[i * 4 + 1] = h(hay[i] ? claro(px, pz) : 0); S4[i * 4 + 2] = h(talla(px, pz)); S4[i * 4 + 3] = h(1); for (let q = 0; q < 4; q++) { const R = sal[o + 1 + q * 3], Gg = sal[o + 2 + q * 3], Bb = sal[o + 3 + q * 3], m = Math.max(R, Gg, Bb, 1e-4), a = Math.min(255, Math.ceil(Math.sqrt(m / 16) * 255)), k = 255 / Math.max(1e-6, (a / 255) ** 2 * 16), D = q < 2 ? A : B, w = (v * L * 2 + u + (q % 2) * L) * 4; D[w] = Math.min(255, R * k); D[w + 1] = Math.min(255, Gg * k); D[w + 2] = Math.min(255, Bb * k); D[w + 3] = a; } } mapa.needsUpdate = luzA.needsUpdate = luzB.needsUpdate = true;
  });
  const U = S.uniformes, com = { ...U, uSuelo: { value: mapa }, uLuzA: { value: luzA }, uLuzB: { value: luzB }, uMapa: { value: new THREE.Vector4(x0, z0, 1 / lado, 0) }, uRuido: { value: S.ruido }, uRaiz: { value: new THREE.Vector3(...S.lineal(raiz)) }, uPunta: { value: new THREE.Vector3(...S.lineal(punta)) }, uTarde: { value: 0 }, uSolD: { value: new THREE.Vector3(0, 1, 0) } }, esfera = new THREE.Sphere(new THREE.Vector3(x, 0, z), lado);
  const hazlo = (pos, idx, hoja, matas, corro, flor, nor) => { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor || pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); q.setAttribute('aHoja', new THREE.Float32BufferAttribute(hoja, 4)); q.setAttribute('aMata', new THREE.InstancedBufferAttribute(new Float32Array(matas), 4)); q.setIndex(idx); q.instanceCount = matas.length / 4; q.boundingSphere = esfera; const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG(S.glsl), uniforms: { ...com, uCorro: { value: new THREE.Vector4(...corro) }, uFlor: { value: flor } }, side: THREE.DoubleSide, toneMapped: false, blending: THREE.NoBlending }), o = new THREE.Mesh(q, m); o.frustumCulled = false; o.renderOrder = 2; g.add(o); return o; };
  /** Una mata de `n` hojas; con `codo`, cada hoja se dobla. */
  const mata = (n, radio, codo) => { const p = [], i = [], a = []; for (let k = 0; k < n; k++) { const q = r() * 6.2832, d = Math.sqrt(r()) * radio, hx = Math.cos(q) * d, hz = Math.sin(q) * d, gi = r(), al = r.entre(0.1, 0.19), o = p.length / 3; if (codo) { p.push(-1, 0, 0, 1, 0, 0, -0.72, 0.52, 0, 0.72, 0.52, 0, 0, 1, 0); i.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4); } else { p.push(-1, 0, 0, 1, 0, 0, 0, 1, 0); i.push(o, o + 1, o + 2); } for (let e = 0; e < (codo ? 5 : 3); e++) a.push(hx, hz, gi, al); } return [p, i, a]; };
  const corro = (lado, paso, n, radio, codo, de, a, desde) => { const m = [], c = Math.round(lado / paso); for (let i = 0; i < c; i++) for (let j = 0; j < c; j++) m.push((i + r()) * paso, (j + r()) * paso, r(), r()); const [p, q, h2] = mata(n, radio, codo); return hazlo(p, q, h2, m, [lado, de, a, desde], 0); };
  corro(13, bajo ? 0.42 : medio ? 0.3 : 0.235, bajo ? 7 : 9, 0.2, !bajo, 4.2, 6.3, -9); corro(74, bajo ? 2.1 : 1.42, bajo ? 9 : 16, 1.1, false, 22, 36, 5);
  if (flores.length) {   // una margarita: tallo, once pétalos y el botón. De cerca, `fina`: pétalos redondos con su surco y un botón abombado
    const margarita = fina => {
      const p = [], n = [], i = [], a = [], v = (x, y, z, nx, ny, nz, t) => { p.push(x, y, z); n.push(nx, ny, nz); a.push(0, 0, 0, t); return p.length / 3 - 1; }; { const m = fina ? 5 : 3, e = Array.from({ length: m }, (_, k) => v(Math.cos(k / m * 6.2832) * 0.012, 0, Math.sin(k / m * 6.2832) * 0.012, 0, 1, 0, 0)), f = v(0, 0.96, 0, 0, 1, 0, 0); for (let k = 0; k < m; k++) i.push(e[k], f, e[(k + 1) % m]); }
      for (let k = 0; k < 11; k++) {
        const t = k / 11 * 6.2832 + 0.2, c = Math.cos(t), s = Math.sin(t), y = 0.97 + (fina ? (k * 7 % 5 - 2) * 0.003 : 0), V = (q, w, h, ny = 1) => { const l = Math.sqrt(1 - ny * ny) * Math.sign(w); return v(c * q - s * w, y + h, s * q + c * w, -s * l, ny, c * l, 1); };
        if (!fina) { const b = V(0.04, 0, 0), l = V(0.12, 0.034, 0.03), q = V(0.12, -0.034, 0.03), m = V(0.195, 0.036, 0.024), n2 = V(0.195, -0.036, 0.024), f = V(0.222, 0, 0.012); i.push(b, l, q, l, m, q, q, m, n2, m, f, n2); continue; }
        const f = [[0.045, 0.011, 0], [0.085, 0.025, 0.02], [0.13, 0.0345, 0.0305], [0.172, 0.0375, 0.03], [0.2, 0.0325, 0.024], [0.217, 0.021, 0.0165], [0.2225, 0.008, 0.013]].map(([q, w, h]) => [V(q, w, h, 0.72), V(q, 0.0001, h - w * 0.12, 1), V(q, -w, h, 0.72)]); for (let j = 1; j < f.length; j++) for (const e of [0, 1]) { const [A, B, C, D] = [f[j - 1][e], f[j][e], f[j - 1][e + 1], f[j][e + 1]]; i.push(A, B, C, C, B, D); }
      }
      { const m = fina ? 14 : 7, aros = fina ? [[0.028, 1.034, 0.94], [0.047, 1.018, 0.75], [0.057, 0.985, 0.35]] : [[0.058, 0.985, 1]], c = v(0, fina ? 1.039 : 1.045, 0, 0, 1, 0, 2); let antes = null; for (const [q, y, ny] of aros) { const e = Array.from({ length: m }, (_, k) => { const x = Math.cos(k / m * 6.2832), z = Math.sin(k / m * 6.2832), l = Math.sqrt(1 - ny * ny); return v(x * q, y, z * q, x * l, ny, z * l, 2); }); for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; if (antes) i.push(antes[k], antes[k2], e[k], e[k], antes[k2], e[k2]); else i.push(c, e[k2], e[k]); } antes = e; } }
      return [p, i, a, n];
    }, matas = flores.flatMap(f => [f.x, f.z, f.a, f.e]), CERCA = bajo ? 0 : 11, [p, i, a, n] = margarita(false); hazlo(p, i, a, matas, [0, bajo ? 26 : 48, bajo ? 34 : 66, CERCA], 1, n); if (CERCA) { const [p, i, a, n] = margarita(true); hazlo(p, i, a, matas, [0, 48, 66, CERCA], 2, n); }
  }
  /** Cuánto da el sol de la tarde (0..1) y desde dónde: para que las puntas se enciendan a contraluz. */
  g.tarde = (k, dir) => { com.uTarde.value = k; if (dir) com.uSolD.value.set(...dir).normalize(); }; S.propio(g, { zona: 'fuera' }); S.alAcabar(() => { mapa.dispose(); luzA.dispose(); luzB.dispose(); }); return g;
}
