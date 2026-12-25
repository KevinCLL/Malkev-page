// pecio.js · carguero abandonado y restos metálicos (campo de chatarra)
//   materialCasco(ctx, { casco })     metal pintado con paneles, óxido, quemaduras y desgarros reales (la chapa se agujerea en el shader)
//   geometriasResto(semilla)          seis tipos de resto en tamaño unidad: plancha, celosia, tubo, contenedor, bloque, esquirla
//   crearPecio(ctx, { nombre })       popa con bodega desgarrada, proa a la deriva, baliza, cables que chispean y fuga de gas
// Sin luces propias: la baliza, los chispazos y las luces de emergencia iluminan el casco dentro del shader.
import * as THREE from 'three';
import { azar, unir, suave, guardado, tomar, adelantar, GLSL } from './nucleo.js';
import { crearHalos } from './particulas.js';

/* Códigos de superficie (uv.y de cada vértice; uv.x = daño 0..1) */
export const SUP = { PANEL: 0, VENTANA: 1, EMERGENCIA: 2, CRISTAL: 3, CASCO: 4, CONTENEDOR: 5, LISO: 6, RADIADOR: 7, ASCUA: 8 };
const R = 28.5, X0 = -88, X1 = 47;                                               // bodega: radio y extremos de la chapa (u)

/* ------------------------------------------------------------------ textura de paneles (R tono, G altura, B suciedad) */
export const texturaPaneles = () => guardado('paneles', hacerPaneles), previoPaneles = () => adelantar('paneles', hacerPaneles);
function* hacerPaneles() {
  const N = 512, r = azar(4417), T = new Float32Array(N * N).fill(0.86), H = new Float32Array(N * N).fill(0.5), S = new Float32Array(N * N).fill(0.35);
  const I = (x, y) => (((y % N) + N) % N) * N + (((x % N) + N) % N);
  const rect = (A, x, y, w, h, f) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = I(x + i, y + j); A[k] = f(A[k], i, j); } };
  const marco = (x, y, w, h, g, t, a) => { for (const [px, py, pw, ph] of [[x, y, w, g], [x, y + h - g, w, g], [x, y, g, h], [x + w - g, y, g, h]]) { rect(T, px, py, pw, ph, (v) => v * t); rect(H, px, py, pw, ph, (v) => v + a); } };
  const panel = (x, y, w, h) => {
    const t = 0.76 + 0.24 * r(), a = 0.5 + 0.10 * (r() - 0.5), s = 0.2 + 0.35 * r();
    rect(T, x, y, w, h, () => t); rect(H, x, y, w, h, () => a); rect(S, x, y, w, h, () => s); marco(x, y, w, h, 1, 0.42, -0.30); marco(x + 1, y + 1, w - 2, h - 2, 1, 0.92, 0.05);
    for (let i = 5; i < w - 4; i += 7) for (const yy of [y + 4, y + h - 5]) { H[I(x + i, yy)] += 0.14; T[I(x + i, yy)] *= 0.72; }
    for (let j = 5; j < h - 4; j += 7) for (const xx of [x + 4, x + w - 5]) { H[I(xx, y + j)] += 0.14; T[I(xx, y + j)] *= 0.72; }
    const q = r();
    if (q < 0.16 && w > 34 && h > 22) { const ww = Math.round(w * 0.55), hh = Math.round(h * 0.5), xx = x + ((w - ww) >> 1), yy = y + ((h - hh) >> 1); rect(H, xx, yy, ww, hh, (v, i, j) => v - 0.16 + 0.20 * ((j % 5) / 4)); rect(T, xx, yy, ww, hh, (v, i, j) => v * (0.62 + 0.3 * ((j % 5) / 4))); }   // rejilla
    else if (q < 0.34 && w > 30 && h > 24) { const l = Math.round(Math.min(w, h) * 0.55), xx = x + ((w - l) >> 1), yy = y + ((h - l) >> 1); marco(xx, yy, l, l, 2, 0.6, -0.16); rect(H, xx + 2, yy + 2, l - 4, l - 4, (v) => v + 0.05); rect(T, xx + (l >> 1) - 2, yy + l - 8, 5, 3, () => 0.4); }   // escotilla
    else if (q < 0.46) { const l = 6 + Math.round(9 * r()); rect(H, x + 9, y + 8, l * 2, l, (v) => v + 0.22); rect(T, x + 9, y + 8, l * 2, l, (v) => v * 0.82); }        // caja saliente
    else if (q < 0.54) rect(T, x + 2, y + ((h * 0.4) | 0), w - 4, 5, (v, i) => (((i / 6) | 0) % 2 ? 0.34 : 1.05));                                                    // franja
  };
  for (let y = 0; y < N;) { let h = Math.min(N - y, 26 + Math.round(54 * r())); if (N - y - h < 24) h = N - y; const o = Math.round(N * r()); for (let x = 0; x < N;) { let w = Math.min(N - x, 34 + Math.round(120 * r() * r())); if (N - x - w < 30) w = N - x; panel(x + o, y, w, h); x += w; } y += h; yield; }
  for (let k = 0; k < 210; k++) { const x = Math.round(N * r()), y = Math.round(N * r()), l = 18 + Math.round(100 * r()), a = 0.25 + 0.5 * r(), w = 1 + Math.round(3 * r()); rect(S, x, y, w, l, (v, i, j) => v + a * (1 - j / l)); rect(T, x, y, w, l, (v, i, j) => v * (1 - 0.30 * a * (1 - j / l))); if (k % 70 === 69) yield; }   // churretes
  for (let k = 0; k < 160; k++) { let x = N * r(), y = N * r(); const an = r() * 6.28, l = 8 + 40 * r(); for (let i = 0; i < l; i++) { const q = I(Math.round(x), Math.round(y)); T[q] = Math.min(1.1, T[q] + 0.22); H[q] -= 0.06; x += Math.cos(an); y += Math.sin(an); } }   // arañazos
  yield; const d = new Uint8Array(N * N * 4), u8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < N * N; i++) { d[i * 4] = u8(T[i] / 1.1); d[i * 4 + 1] = u8(H[i]); d[i * 4 + 2] = u8(S[i]); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  t.userData.compartida = true; return t;
}

/* ------------------------------------------------------------------ material */
const ROTO = /* glsl */`
  uniform sampler2D tRuidoC; uniform float uSemC;
  float fx_h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  // daño de la chapa: crece hacia la rotura y alrededor de una herida en el costado
  float fxDanoCasco(float x, float f){
    float df = abs(f + 0.75); df = min(df, 6.28318 - df); float dg = abs(f - 2.0); dg = min(dg, 6.28318 - dg);
    return clamp(0.06 + 0.95 * smoothstep(-6.0, ${X1.toFixed(1)}, x) + 0.85 * exp(-(x + 40.0) * (x + 40.0) / 260.0 - df * df * 2.2) + 0.6 * exp(-(x + 12.0) * (x + 12.0) / 120.0 - dg * dg * 3.0), 0.0, 1.0);
  }
  // > 0: hay chapa. x a lo largo, f = ángulo: faltan paneles enteros y el resto está roído
  float fxChapa(float x, float f, float d){
    float v = f / 6.2831853; vec2 k = vec2(0.0, floor(v * 20.0)); k.x = floor(x / 11.0 + 0.5 * mod(k.y, 2.0));
    float n = textureLod(tRuidoC, vec2(x * 0.01117 + uSemC, v * 2.0), 0.0).r * 0.60 + textureLod(tRuidoC, vec2(x * 0.0447, v * 8.0 + 0.3), 0.0).g * 0.28 + textureLod(tRuidoC, vec2(x * 0.1675, v * 30.0), 0.0).b * 0.12;
    float u = mix(0.33, 0.80, d), p = fx_h2(k + 7.0);
    return min(n - u, (p * 0.42 + n * 0.62 + 0.10) - u);
  }`;

export function materialCasco(ctx, o = {}) {
  const { util, uniformes, U } = ctx, casco = !!o.casco;
  const un = {
    tPan: { value: texturaPaneles() }, tRuidoC: { value: util.texturaRuido2D(256) }, uSemC: { value: o.semilla ?? 0.37 }, uTiempoC: uniformes.uTiempo, uSolL: { value: new THREE.Vector3(0, 1, 0) }, uEsc: { value: U },
    uLz: o.luces?.pos ?? { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uLzC: o.luces?.color ?? { value: [0, 1, 2].map(() => new THREE.Color(0, 0, 0)) }, uParp: o.luces?.parpadeo ?? { value: 1 },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.6, metalness: 0.35, side: THREE.DoubleSide });
  mat.userData.uniformes = un; mat.customProgramCacheKey = () => 'fx-casco-' + (casco ? 1 : 0);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, un);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aPieza; varying vec3 vPp; varying vec3 vPn; varying vec2 vDat;
      ${casco ? ROTO : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPp = position * aPieza.w + aPieza.xyz; vPn = normal; vDat = uv;
      ${casco ? `if (abs(uv.y - 4.0) < 0.5) {                                          // junto a los desgarros la chapa se abre como pétalos
        float f = atan(position.z, position.y), T = fxChapa(position.x, f, fxDanoCasco(position.x, f));
        vec4 a = textureLod(tRuidoC, vec2(position.x * 0.012, f * 0.32), 0.0);
        transformed += normal * ((a.r - 0.5) * 3.2 + smoothstep(0.13, -0.02, T) * (3.4 * a.g + 1.0) * (a.b > 0.42 ? 1.0 : -0.8));
      }` : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tPan; uniform vec3 uSolL; uniform vec4 uLz[3]; uniform vec3 uLzC[3]; uniform float uParp, uTiempoC, uEsc;
      varying vec3 vPp; varying vec3 vPn; varying vec2 vDat;
      ${casco ? ROTO : 'uniform sampler2D tRuidoC;'}
      vec2 fxPlano(vec3 p, vec3 a){ return a.x > a.y && a.x > a.z ? p.zy : (a.y > a.z ? p.xz : p.xy); }
      float fxRug, fxMet, fxSombra, fxCod, fxH0, fxH1, fxH2, fxCerca;
      vec3 fxRelieveC(vec3 sp, vec3 n, vec2 dh, float cara){
        vec3 sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * cara;
        vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(abs(det) * n - g);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      fxCod = floor(vDat.y + 0.5); fxSombra = 1.0;
      vec3 an = abs(vPn), dX = dFdx(vPp), dY = dFdy(vPp); vec2 cu = fxPlano(vPp, an), cx = fxPlano(dX, an), cy = fxPlano(dY, an); float dano = vDat.x, filo = 0.0, dentroC = 0.0;
      #ifdef FX_CASCO
        float rr = max(dot(vPp.yz, vPp.yz), 1e-3), fi = atan(vPp.z, vPp.y);
        if (fxCod == 4.0) {
          cu = vec2(vPp.x, fi * ${R}); cx = vec2(dX.x, (vPp.y * dX.z - vPp.z * dX.y) / rr * ${R}); cy = vec2(dY.x, (vPp.y * dY.z - vPp.z * dY.y) / rr * ${R});
          dano = fxDanoCasco(vPp.x, fi); float T = fxChapa(vPp.x, fi, dano); if (T < 0.0) discard;
          filo = 1.0 - smoothstep(0.0, 0.014, T); dano = max(smoothstep(0.10, 0.0, T), 0.35 * dano); dentroC = gl_FrontFacing ? 0.0 : 1.0;
        } else if (rr < ${(R * R).toFixed(1)} && vPp.x > ${X0.toFixed(1)} && vPp.x < ${(X1 + 30).toFixed(1)}) dentroC = 1.0;
        if (dentroC > 0.5) {                                                      // dentro de la bodega solo entra la luz que pasa por los agujeros
          vec3 p = vec3(vPp.x, vPp.yz * 0.985); vec2 d = uSolL.yz; float a = max(dot(d, d), 1e-4), b = dot(p.yz, d), c = dot(p.yz, p.yz) - ${(R * R).toFixed(1)};
          float s = (-b + sqrt(max(b * b - a * c, 0.0))) / a; vec3 q = p + uSolL * s; float fq = atan(q.z, q.y);
          fxSombra = q.x < ${X0.toFixed(1)} ? 0.0 : q.x > ${X1.toFixed(1)} ? 1.0 : smoothstep(0.015, -0.02, fxChapa(q.x, fq, fxDanoCasco(q.x, fq)));
        }
      #endif
      if (fxCod != 4.0 && dano > 0.01) {                                          // desgarro genérico: bordes roídos según el daño del vértice
        float n = texture2D(tRuidoC, cu * 0.021 + 0.17).r * 0.6 + texture2D(tRuidoC, cu * 0.09).g * 0.28 + texture2D(tRuidoC, cu * 0.31).b * 0.12, T = n - mix(0.08, 0.98, dano);
        if (T < 0.0) discard; filo = 1.0 - smoothstep(0.0, 0.02, T); dano = smoothstep(0.16, 0.0, T);
      }
      const float K = 1.0 / 46.0; float medio = fxCod == 6.0 || fxCod == 3.0 ? 0.25 : 1.0;
      vec4 pan = textureGrad(tPan, cu * K, cx * K, cy * K); fxCerca = medio * (1.0 - smoothstep(0.12, 0.75, length(cx) + length(cy)));
      fxH0 = pan.g; fxH1 = textureGrad(tPan, (cu + cx) * K, cx * K, cy * K).g; fxH2 = textureGrad(tPan, (cu + cy) * K, cx * K, cy * K).g;
      float ro = texture2D(tRuidoC, cu * 0.0131).r, rf = texture2D(tRuidoC, cu * 0.071 + 0.3).b, rg = texture2D(tRuidoC, cu * 0.19 + 0.6).a;
      vec3 bc = diffuseColor.rgb * mix(1.0, pan.r * 1.16, medio);
      if (fxCod == 5.0) { float o1 = cu.x * 1.05, ond = abs(fract(o1) - 0.5) * 2.0; fxH0 = ond * 0.5; fxH1 = abs(fract(o1 + cx.x * 1.05) - 0.5); fxH2 = abs(fract(o1 + cy.x * 1.05) - 0.5); bc = diffuseColor.rgb * mix(0.72 + 0.36 * smoothstep(0.2, 0.8, ond), 0.9, smoothstep(0.25, 0.8, length(cx) + length(cy))); }
      if (fxCod == 7.0) { vec2 g = abs(fract(cu / vec2(4.2, 5.6)) - 0.5); float li = smoothstep(0.47, 0.49, max(g.x, g.y)); bc = mix(bc, vec3(0.55, 0.52, 0.5), li * 0.7); }
      float ox = smoothstep(0.50, 0.70, ro * 0.62 + pan.b * 0.34 + rf * 0.16) * medio; bc = mix(bc, vec3(0.30, 0.13, 0.062) * (0.6 + 0.9 * rg), ox * 0.62);
      bc *= mix(1.0, 0.13 + 0.25 * rg, dano * 0.92) * (0.80 + 0.34 * rg); bc = mix(bc, vec3(0.62, 0.60, 0.58), filo * 0.55 + 0.16 * step(0.93, rf) * medio);
      fxRug = clamp(0.36 + 0.34 * pan.b + 0.28 * ox + 0.2 * dano - 0.18 * filo, 0.22, 0.95); fxMet = clamp(0.30 + 0.5 * filo - 0.2 * ox, 0.0, 0.9);
      if (fxCod == 3.0) { bc = vec3(0.012, 0.016, 0.026); fxRug = 0.12; fxMet = 0.0; }
      if (dentroC > 0.5) bc *= fxCod == 4.0 ? vec3(0.42, 0.40, 0.44) : vec3(0.85);
      diffuseColor.rgb = bc;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = fxRug;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = fxMet;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = fxRelieveC(-vViewPosition, normal, vec2(fxH1 - fxH0, fxH2 - fxH0) * fxCerca * uEsc * 0.75, faceDirection);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 nw = inverseTransformDirection(normal, viewMatrix); float ao = 1.0;
        #ifdef FX_CASCO
          ao = mix(1.0, 0.30, dentroC);
        #endif
        totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.050, 0.032, 0.085), vec3(0.085, 0.080, 0.150), nw.y * 0.5 + 0.5) * ao;      // el cielo violeta rellena las sombras
        for (int i = 0; i < 3; i++) { vec3 L = (viewMatrix * vec4(uLz[i].xyz, 1.0)).xyz + vViewPosition; float d2 = dot(L, L), al = uLz[i].w * uLz[i].w; totalEmissiveRadiance += uLzC[i] * diffuseColor.rgb * (0.15 + 0.85 * max(dot(normal, L) / sqrt(max(d2, 1e-6)), 0.0)) * al / (al + d2 * 3.0) * exp(-d2 / (al * 9.0)); }
        if (fxCod == 1.0) totalEmissiveRadiance += vec3(1.0, 0.66, 0.30) * 3.2 * uParp;
        if (fxCod == 2.0) totalEmissiveRadiance += vec3(1.0, 0.20, 0.05) * (0.7 + 1.5 * step(0.35, fract(uTiempoC * 0.45 + vPp.x * 0.012)));
        if (fxCod == 8.0) totalEmissiveRadiance += vec3(1.0, 0.24, 0.06) * smoothstep(0.42, 0.72, texture2D(tRuidoC, cu * 0.05 + uTiempoC * 0.006).r + 0.10 * sin(uTiempoC * 0.9)) * 1.4;
      }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= fxSombra; reflectedLight.directSpecular *= fxSombra;');
    if (casco) sh.fragmentShader = '#define FX_CASCO\n' + sh.fragmentShader;
  };
  return mat;
}

/* ------------------------------------------------------------------ taller: piezas sueltas que se sueldan en una sola geometría */
const EX = new THREE.Vector3(1, 0, 0), EY = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function taller() {
  const partes = [], V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a));
  const pon = (geo, o = {}) => {
    let g = geo; if (o.plana) { g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose(); g.computeVertexNormals(); }
    const n = g.attributes.position.count, a = new Float32Array(n * 2), f = o.dano; for (let i = 0; i < n; i++) { a[i * 2] = typeof f === 'function' ? f(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)) : f ?? 0; a[i * 2 + 1] = o.sup ?? SUP.PANEL; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2));
    const m = o.matriz ?? new THREE.Matrix4().compose(V(o.p ?? [0, 0, 0]), o.q ?? _q.setFromEuler(_e.set(...(o.r ?? [0, 0, 0]))).clone(), V(o.s ?? [1, 1, 1])); partes.push({ geo: g, matriz: m, color: o.color ?? 0xb9b3a8 });
  };
  const T = {
    pon, partes,
    caja: (w, h, d, o) => pon(new THREE.BoxGeometry(w, h, d), o),
    /** Cilindro a lo largo de X: r1 en +X, r2 en -X. */
    cil: (r1, r2, l, seg, o = {}) => pon(new THREE.CylinderGeometry(r1, r2, l, seg, o.alto ?? 1, !!o.abierto).rotateX(o.gira ?? 0).rotateZ(-Math.PI / 2), o),
    aro: (radio, grosor, arco, desde, x, o = {}) => pon(new THREE.TorusGeometry(radio, grosor, 5, Math.max(4, Math.round(40 * arco / 6.283)), arco).rotateY(Math.PI / 2).rotateX(desde).translate(x, 0, 0), o),
    viga: (a, b, w, o = {}) => { a = V(a); b = V(b); const d = b.clone().sub(a), l = d.length(); pon(new THREE.BoxGeometry(l, w, o.ancho ?? w), { ...o, p: a.add(b).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(EX, d.normalize()) }); },
    tubo: (pts, r, o = {}) => pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), o.tramos ?? 14, r, o.lados ?? 5, false), { sup: SUP.LISO, ...o }),
    unir: () => unir(partes),
  };
  return T;
}

/** Celosía de sección cuadrada entre x = a y x = b. */
function celosia(T, a, b, l, w, paso, o) { for (const [y, z] of [[-l, -l], [-l, l], [l, l], [l, -l]]) T.viga([a, y, z], [b, y, z], w, o); let s = 1; for (let x = a; x < b - 0.01; x += paso) { const x2 = Math.min(b, x + paso); for (const [p, q] of [[[-l, -l], [-l, l]], [[-l, l], [l, l]], [[l, l], [l, -l]], [[l, -l], [-l, -l]]]) { const A = s > 0 ? p : q, B = s > 0 ? q : p; T.viga([x, ...A], [x2, ...B], w * 0.6, o); } s = -s; } }

/* ------------------------------------------------------------------ restos sueltos (dimensión mayor = 1) */
export const geometriasResto = (semilla = 1) => tomar('restos' + semilla, () => hacerRestos(semilla)), previoRestos = (semilla) => adelantar('restos' + semilla, () => hacerRestos(semilla));
function* hacerRestos(semilla) {
  const r = azar(semilla), GRIS = 0xffffff, L = SUP.LISO;
  const plancha = () => {
    const T = taller(), g = new THREE.PlaneGeometry(1, 0.72, 14, 10), p = g.attributes.position, c = r.rango(0.5, 1.1), t = r.rango(-0.7, 0.7);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, c * (0.16 - x * x) * 0.55 + t * x * y * 0.8 + 0.05 * Math.sin(x * 9 + y * 7)); } g.computeVertexNormals();
    T.pon(g, { color: GRIS, dano: (x, y) => 0.55 * Math.pow(Math.max(Math.abs(x) * 2, Math.abs(y) / 0.36), 5) + 0.02 });
    const z = (x, y) => c * (0.16 - x * x) * 0.55 + t * x * y * 0.8 - 0.018; for (const y of [-0.2, 0.05, 0.24]) T.tubo([[-0.42, y, z(-0.42, y)], [-0.15, y, z(-0.15, y)], [0.15, y, z(0.15, y)], [0.4, y, z(0.4, y)]], 0.014, { color: 0x8d8a92, tramos: 7, lados: 4 });
    return T.unir();
  };
  const reja = () => { const T = taller(); celosia(T, -0.5, 0.5, 0.075, 0.022, 0.125, { color: GRIS, sup: L }); const g = T.unir(), p = g.attributes.position, t = r.rango(-1.6, 1.6), k = r.rango(0.1, 0.4); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = t * Math.max(0, x) * 1.4, q = k * Math.max(0, x) ** 2; p.setXYZ(i, x, y * Math.cos(a) - z * Math.sin(a) + q, y * Math.sin(a) + z * Math.cos(a)); } g.computeVertexNormals(); return g; };
  const tubo = () => { const T = taller(), a = r.rango(0.05, 0.2), b = r.rango(-0.2, 0.05); T.tubo([[-0.5, 0, 0], [-0.2, 0, 0], [0.05, a * 0.6, 0.02], [0.28, a, b * 0.6], [0.45, a * 0.8, b]], 0.045, { color: GRIS, tramos: 16, lados: 8 }); for (const x of [-0.48, -0.24]) T.cil(0.07, 0.07, 0.025, 10, { color: 0xc9b48a, sup: L, p: [x, 0, 0] }); T.tubo([[-0.46, 0.06, 0.03], [-0.1, 0.06, 0.04], [0.02, 0.1, 0.12], [0.1, 0.02, 0.2]], 0.012, { color: 0x6f6b78, lados: 4 }); return T.unir(); };
  const contenedor = () => { const T = taller(), h = 0.29; T.caja(0.97, h * 0.95, h * 0.95, { color: GRIS, sup: SUP.CONTENEDOR }); for (const y of [-1, 1]) for (const z of [-1, 1]) T.caja(1, 0.028, 0.028, { p: [0, y * h / 2, z * h / 2], color: 0xb9b5b0, sup: L }); for (const x of [-0.49, 0.49]) { for (const s of [-1, 1]) { T.caja(0.028, h, 0.028, { p: [x, 0, s * h / 2], color: 0xb9b5b0, sup: L }); T.caja(0.028, 0.028, h, { p: [x, s * h / 2, 0], color: 0xb9b5b0, sup: L }); } } for (const z of [-0.07, 0.07]) T.caja(0.01, h * 0.9, 0.012, { p: [0.492, 0, z], color: 0x55525c, sup: L }); return T.unir(); };
  const bloque = () => { const T = taller(); for (let i = 0; i < 8; i++) { const w = r.rango(0.16, 0.5), h = r.rango(0.12, 0.34), d = r.rango(0.12, 0.34), p = [r.rango(-0.24, 0.24), r.rango(-0.16, 0.16), r.rango(-0.16, 0.16)]; if (r() < 0.3) T.cil(h * 0.45, h * 0.45, w, 10, { p, color: r.elegir([GRIS, 0xa8a4b0, 0xc7b89a]), sup: L }); else T.caja(w, h, d, { p, color: r.elegir([GRIS, 0xb5b0ba, 0x8a8792]), sup: r() < 0.5 ? 0 : L }); } return T.unir(); };
  const esquirla = () => { const g = new THREE.BufferGeometry(), a = r.rango(0.1, 0.3), b = r.rango(-0.12, 0.12); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.1, 0, 0.05, -0.22, a * 0.4, 0.02, 0.2, b, 0.05, -0.22, a * 0.4, 0.5, 0.05, a, 0.02, 0.2, b, -0.5, -0.1, 0, 0.02, 0.2, b, -0.3, 0.16, -a * 0.5], 3)); const T = taller(); g.computeVertexNormals(); T.pon(g, { color: GRIS, sup: L }); return T.unir(); };
  const g = {}; for (const [n, f] of Object.entries({ plancha, celosia: reja, tubo, contenedor, bloque, esquirla })) { g[n] = f(); yield; } return g;
}

export const COLORES_CARGA = [0xc08038, 0x2f8088, 0xa04436, 0xd0c4a4, 0x65549c, 0x5b6c82, 0x7d8b4c];

/* ------------------------------------------------------------------ rótulo pintado y desgastado */
function rotulo(nombre, rnd) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#e9e2d2'; g.textBaseline = 'middle'; g.textAlign = 'center';
  let px = 148; const fuente = (n) => `800 ${n}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`; const txt = nombre.toUpperCase().split('').join('\u200a'); do { g.font = fuente(px); px -= 4; } while (g.measureText(txt).width > 960 && px > 40); g.fillText(txt, 512, 104);
  g.font = '700 40px "Arial Narrow", Arial, sans-serif'; g.fillText('CARGA GENERAL  ·  MKV-' + (1000 + rnd.entero(0, 8999)), 512, 214); g.fillRect(40, 176, 944, 6);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.globalAlpha = rnd.rango(0.2, 0.95); g.beginPath(); const x = rnd() * 1024, y = rnd() * 256; if (i % 3) g.ellipse(x, y, rnd.rango(1, 9), rnd.rango(1, 5), rnd() * 3, 0, 6.3); else g.rect(x, y, rnd.rango(1, 3), rnd.rango(10, 90)); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* ------------------------------------------------------------------ el carguero */
/** Las dos mallas del carguero y las puntas de los cables que chispean, por partes. */
function* armar(semilla) {
  const rnd = azar(semilla), HUESO = 0xcfc8b8, OSCURO = 0x7f7b86, MORADO = 0x6a4fa3, HIERRO = 0x8d8991, L = SUP.LISO;

  /* ---- popa: motores, radiadores, espina y bodega */
  const A = taller(), oct = Math.PI / 8;
  A.cil(27, 24, 46, 8, { p: [-111, 0, 0], gira: oct, plana: true, color: HUESO }); A.cil(27.6, 27.6, 7, 8, { p: [-94, 0, 0], gira: oct, plana: true, color: MORADO }); A.cil(24, 17, 9, 8, { p: [-138.4, 0, 0], gira: oct, plana: true, color: OSCURO }); A.cil(26, 26, 3, 8, { p: [-119, 0, 0], gira: oct, plana: true, color: OSCURO, s: [1, 1.06, 1.06] });
  const perfil = [[3.2, 0], [4.6, 2.5], [6.9, 7], [8.8, 13], [9.6, 18], [9.0, 18], [8.1, 13], [6.2, 7], [3.6, 2.2], [0.05, 1.6]].map(([x, y]) => new THREE.Vector2(x, y));
  for (const [y, z] of [[9.5, 9.5], [9.5, -9.5], [-9.5, 9.5], [-9.5, -9.5]]) { A.pon(new THREE.LatheGeometry(perfil, 22).rotateZ(Math.PI / 2), { p: [-142, y, z], color: 0x6b6470, sup: L }); A.pon(new THREE.CircleGeometry(4.2, 16).rotateY(-Math.PI / 2), { p: [-145.4, y, z], color: 0x201a1e, sup: y > 0 && z > 0 ? SUP.ASCUA : L }); for (let k = 0; k < 3; k++) A.aro(7.4 + k * 0.9, 0.28, 6.283, 0, 0, { p: [-149.6 - k * 3.4, y, z], color: HIERRO, sup: L }); }
  yield;
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, y = Math.cos(a) * 33, z = Math.sin(a) * 33, rota = k === 3; A.pon(new THREE.CapsuleGeometry(7.6, 25, 6, 18).rotateZ(Math.PI / 2), { p: [-113, y, z], color: k % 2 ? 0xb9b6bd : 0xd9d2c2, dano: rota ? (x) => 0.62 * suave(-2, 15, x) : 0 }); for (const x of [-124, -102]) A.viga([x, y * 0.62, z * 0.62], [x, y, z], 2.2, { color: OSCURO, sup: L }); for (const x of [-121, -105]) A.aro(7.9, 0.45, 6.283, 0, 0, { p: [x, y, z], color: HIERRO, sup: L }); }
  for (const s of [-1, 1]) { const rota = s < 0; A.caja(50, 0.8, 58, { p: [-112, 0, s * 58], color: 0x3a3644, sup: SUP.RADIADOR, dano: rota ? 0 : 0 }); for (const x of [-134, -112, -90]) A.viga([x, 0, s * 24], [x, 0, s * (rota ? 70 : 88)], 1.5, { color: HIERRO, sup: L }); A.viga([-137, 0, s * 87.4], [-87, 0, s * 87.4], 1.4, { color: HUESO, sup: L }); }
  A.cil(4.4, 4.4, 146, 12, { p: [-20, 0, 0], color: OSCURO, sup: L }); for (const [y, z, r] of [[6.2, 1.5, 1.2], [-3, 6, 0.9], [-2.6, -6.1, 1.4], [4.4, -5.0, 0.7]]) A.cil(r, r, 128, 8, { p: [-28, y, z], color: rnd.elegir([0xb98a4a, HIERRO, 0x7c8b96]), sup: L });
  yield;
  for (let i = 0; i < 7; i++) { const x = -86 + i * 21.4, roto = i > 4; if (!roto) A.aro(27, 1.15, 6.283, 0, x, { color: HUESO, sup: L }); else { A.aro(27, 1.15, rnd.rango(1.6, 2.7), rnd() * 6, x, { color: HUESO, sup: L }); A.aro(27.6, 1.0, rnd.rango(0.7, 1.4), rnd() * 6, x + 1, { color: OSCURO, sup: L }); } for (let k = 0; k < 4; k++) { if (roto && rnd() < 0.4) continue; const a = k * Math.PI / 2; A.viga([x, Math.cos(a) * 4, Math.sin(a) * 4], [x, Math.cos(a) * 26.6, Math.sin(a) * 26.6], 1.1, { color: OSCURO, sup: L }); } if (i < 6) A.caja(5, 0.5, 0.5, { p: [x + 6, 5.2, -1.5], sup: SUP.EMERGENCIA, color: 0x140604 }); }
  yield;
  for (let k = 0; k < 12; k++) { const a = (k + 0.5) * Math.PI / 6, y = Math.cos(a) * 26.4, z = Math.sin(a) * 26.4, fin = 22 + 28 * rnd(); A.viga([-88, y, z], [fin, y, z], 1.15, { color: HUESO, sup: L }); const u = 1 + 0.5 * rnd(), w = rnd.rango(-9, 9); A.tubo([[fin, y, z], [fin + 7, y * 1.02, z * 1.02], [fin + 14, y * u + w * 0.4, z * u - w * 0.4], [fin + 20, y * (u + 0.25) + w, z * (u + 0.25) - w]], 0.6, { color: HIERRO, lados: 4, tramos: 8 }); }
  yield;
  for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) { if (rnd() < 0.06 + 0.13 * i) continue; const x = -75 + i * 21.4, y = k & 1 ? 10.4 : -10.4, z = k & 2 ? 10.4 : -10.4, c = rnd.elegir(COLORES_CARGA), t = i > 3 ? 0.09 : 0.012, e = new THREE.Euler(rnd.rango(-t, t), rnd.rango(-t, t), rnd.rango(-t, t)), q = new THREE.Quaternion().setFromEuler(e); const m = new THREE.Matrix4().compose(new THREE.Vector3(x + rnd.rango(-t, t) * 14, y, z), q, new THREE.Vector3(1, 1, 1)); const p = (g, d) => A.pon(g, { matriz: m, ...d }); p(new THREE.BoxGeometry(18.2, 11.4, 11.4), { color: c, sup: SUP.CONTENEDOR }); for (const yy of [-5.8, 5.8]) for (const zz of [-5.8, 5.8]) p(new THREE.BoxGeometry(18.8, 0.7, 0.7).translate(0, yy, zz), { color: 0x9a979c, sup: L }); for (const xx of [-9.2, 9.2]) p(new THREE.BoxGeometry(0.6, 12.2, 0.7).translate(xx, 0, 5.8), { color: 0x9a979c, sup: L }); }
  yield;
  A.pon(new THREE.CylinderGeometry(R, R, X1 - X0, 132, 96, true).rotateZ(-Math.PI / 2), { p: [(X0 + X1) / 2, 0, 0], color: HUESO, sup: SUP.CASCO });
  yield;
  for (let i = 0; i < 74; i++) { const a = Math.floor(rnd() * 8) * Math.PI / 4 + oct * 0 + rnd.rango(-0.26, 0.26), x = rnd.rango(-131, -97), rr = 24.6 + (x + 134) * 0.055, h = rnd.rango(0.8, 2.6); A.caja(rnd.rango(1.5, 7), h, rnd.rango(1.5, 6), { p: [x, Math.cos(a) * rr, Math.sin(a) * rr], r: [a, 0, 0], color: rnd.elegir([HUESO, OSCURO, 0xa9a29a, 0x8a8490]), sup: rnd() < 0.5 ? 0 : L }); }
  A.viga([-106, 25, 0], [-106, 47, 0], 1.0, { color: HUESO, sup: L }); A.viga([-106, 40, -5], [-106, 40, 5], 0.6, { color: HUESO, sup: L }); A.caja(2.2, 1.6, 2.2, { p: [-106, 47.4, 0], color: 0x3a1512, sup: L });
  yield;
  const puntas = []; for (let k = 0; k < 9; k++) { const a = rnd() * 6.283, r0 = rnd.rango(4, 23), x0 = rnd.rango(24, 42), y = Math.cos(a) * r0, z = Math.sin(a) * r0, l = rnd.rango(16, 46), c = rnd.esfera(new THREE.Vector3()).multiplyScalar(l * 0.35); const f = [x0 + l, y * 1.25 + c.y, z * 1.25 + c.z]; A.tubo([[x0 - 8, y, z], [x0, y, z], [x0 + l * 0.35, y + c.z * 0.8, z - c.y * 0.7], [x0 + l * 0.72, y * 1.1 - c.y * 0.5, z * 1.1 + c.z], f], rnd.rango(0.28, 0.62), { color: rnd.elegir([0x2c2a33, 0x8a3b2c, 0x3b4a5c, 0xa8853c]), tramos: 26 }); if (k < 5) puntas.push({ p: new THREE.Vector3(...f), a: new THREE.Vector3(x0 + 4, y * 1.05 + rnd.rango(-6, 6), z * 1.05 + rnd.rango(-6, 6)) }); }
  yield; const popa = A.unir(); yield;

  /* ---- proa: cuello roto, cuerpo achaflanado, puente, ventanas, parabólica */
  const B = taller();
  B.pon(new THREE.CylinderGeometry(R * 0.96, R * 0.96, 26, 72, 18, true).rotateZ(-Math.PI / 2), { p: [9, 0, 0], color: HUESO, dano: (x, y, z) => 0.86 * suave(9, -13, x + 5 * Math.sin(Math.atan2(z, y) * 3)) }); for (const x of [2, 12]) B.aro(26, 1.1, x < 6 ? 3.6 : 6.283, 1, x, { color: HUESO, sup: L });
  yield;
  B.cil(26.5, 26.5, 7, 8, { p: [21, 0, 0], gira: oct, plana: true, color: MORADO }); B.cil(4.2, 4.2, 30, 10, { p: [8, 0, 0], color: OSCURO, sup: L });
  const sh = new THREE.Shape([[22, -21], [22, 19], [58, 19], [75, 10], [88, -1], [90, -8], [80, -16], [60, -21]].map(([x, y]) => new THREE.Vector2(x, y)));
  B.pon(new THREE.ExtrudeGeometry(sh, { depth: 34, bevelEnabled: true, bevelThickness: 4.5, bevelSize: 3, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -17), { plana: true, color: HUESO });
  B.caja(40, 5, 44.4, { p: [44, -10, 0], color: MORADO }); B.caja(20, 9, 24, { p: [45, 24.5, 0], color: HUESO }); B.caja(14, 6, 19, { p: [43, 31.5, 0], color: OSCURO }); B.caja(17, 0.8, 27, { p: [44.6, 35, 0], color: HUESO, sup: L });
  for (let i = -3; i <= 3; i++) B.caja(0.5, 3.4, 2.2, { p: [50.1, 31.6, i * 2.65], sup: i === 1 ? SUP.VENTANA : SUP.CRISTAL, color: 0x0a0d14 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.caja(2.3, 3.2, 0.5, { p: [38.4 + i * 3.1, 31.6, s * 9.6], sup: SUP.CRISTAL, color: 0x0a0d14 });
  yield;
  for (const s of [-1, 1]) for (let f = 0; f < 2; f++) for (let i = 0; i < 11; i++) { if (rnd() < 0.18) continue; B.caja(1.5, 1.1, 0.4, { p: [27 + i * 3.6, 12.4 - f * 4.4, s * 21.6], sup: (s > 0 ? i === 7 && f === 1 : i === 3 && f === 0) ? SUP.VENTANA : SUP.CRISTAL, color: 0x0a0d14 }); }
  yield;
  for (let i = 0; i < 64; i++) { const arriba = rnd() < 0.5, s = rnd.signo(); B.caja(rnd.rango(1.2, 6.5), arriba ? rnd.rango(0.8, 2.4) : rnd.rango(1, 4), arriba ? rnd.rango(1, 6) : rnd.rango(0.6, 1.8), { p: arriba ? [rnd.rango(24, 57), s > 0 ? 22.4 : -24.2, rnd.rango(-17, 17)] : [rnd.rango(26, 66), rnd.rango(-19, -14), s * 21.8], color: rnd.elegir([HUESO, OSCURO, 0xa39c96]), sup: rnd() < 0.5 ? 0 : L }); }
  B.viga([31, 22, 9], [29, 37, 11], 1.0, { color: HIERRO, sup: L }); B.pon(new THREE.SphereGeometry(9, 24, 8, 0, 6.283, 0, 0.95).translate(0, -9, 0), { p: [28.6, 39, 11.4], r: [2.5, 0.3, 0.7], color: 0xd6d0c4, sup: L, dano: 0.18 }); for (const [x, z, h] of [[52, -7, 22], [38, -9, 15], [60, 4, 12]]) B.viga([x, 20, z], [x - 1, 22 + h, z], 0.45, { color: HIERRO, sup: L });
  yield; return { popa, proa: B.unir(), puntas };
}
const semillaPecio = (semilla) => (semilla ^ 0x51ed) >>> 0;
/** Va armando por partes el carguero que luego pedirá `crearPecio` con esa semilla. */
export const previoPecio = (semilla) => { const s = semillaPecio(semilla); return adelantar('pecio' + s, () => armar(s)); };

/** → { grupo, popa, proa, radio, baliza (Vector3 mundo), luces, update(dt, vel), chispazo(fn), dispose } en unidades u, centrado en la rotura. */
export function crearPecio(ctx, o = {}) {
  const { U, util, uniformes, sol, glsl } = ctx, sem = semillaPecio(ctx.semilla), rnd = azar(sem + 1), nombre = o.nombre ?? 'Hespérides', forma = tomar('pecio' + sem, () => armar(sem)), puntas = forma.puntas;
  const luces = { pos: { value: [new THREE.Vector4(0, 0, 0, 62 * U), new THREE.Vector4(0, 0, 0, 44 * U), new THREE.Vector4(0, 0, 0, 30 * U)] }, color: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(0.55, 0.13, 0.03)] }, parpadeo: { value: 1 } };
  const matP = materialCasco(ctx, { casco: true, luces, semilla: rnd() }), matR = materialCasco(ctx, { luces });
  const grupo = new THREE.Group(); grupo.scale.setScalar(U);
  const popa = new THREE.Mesh(forma.popa, matP); popa.name = 'pecio-popa'; grupo.add(popa);
  const proa = new THREE.Mesh(forma.proa, matR); proa.name = 'pecio-proa'; proa.position.set(92, 13, -16); proa.rotation.set(0.42, 0.24, 0.13); grupo.add(proa);

  // rótulos: dos en la proa y uno en el bloque de motores
  const tex = rotulo(nombre, rnd), planos = []; const G = (w, h, m) => { const g = new THREE.PlaneGeometry(w, h); g.applyMatrix4(m); planos.push(g); };
  const mz = (x, y, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); G(38, 9.5, mz(47, 1.5, 21.75, 0)); G(38, 9.5, mz(47, 1.5, -21.75, Math.PI));
  const gR = new THREE.BufferGeometry(); { const p = [], n = [], uv = [], ix = []; planos.forEach((g, i) => { p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const k of g.index.array) ix.push(k + i * 4); g.dispose(); }); gR.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gR.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); gR.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gR.setIndex(ix); }
  const letras = new THREE.Mesh(gR, new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.75, metalness: 0.05, color: 0x5c4a86 })); letras.renderOrder = 1; proa.add(letras);

  /* ---- arcos eléctricos en los cables y fuga de gas del depósito roto */
  const NT = 14, NA = 5, NF = 5, NC = NA + NF, pos = [], ix = []; for (let i = 0; i <= NT; i++) { pos.push(-1, i / NT, 0, 1, i / NT, 0); if (i < NT) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const gC = new THREE.InstancedBufferGeometry(); gC.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gC.setIndex(ix); gC.instanceCount = NC;
  const cA = new THREE.InstancedBufferAttribute(new Float32Array(NC * 4), 4), cB = new THREE.InstancedBufferAttribute(new Float32Array(NC * 4), 4); gC.setAttribute('aA', cA); gC.setAttribute('aB', cB);
  for (let i = 0; i < NC; i++) { cA.setW(i, i < NA ? -1e6 : -1); cB.setW(i, rnd()); }
  const dep = new THREE.Vector3(-99, 23.3, -23.3); for (let i = 0; i < NF; i++) { const d = new THREE.Vector3(1, 0.55, -0.55).normalize().addScaledVector(rnd.esfera(new THREE.Vector3()), 0.22).normalize().multiplyScalar(rnd.rango(70, 130)); cA.setXYZ(NA + i, dep.x + rnd.rango(-2, 4), dep.y + rnd.rango(-3, 3), dep.z + rnd.rango(-3, 3)); cB.setXYZ(NA + i, d.x, d.y, d.z); }
  const uC = { uTiempo: uniformes.uTiempo, tRuido: { value: util.texturaRuido2D(256) }, uSol: { value: sol.direccion }, uU: { value: U }, uVis: { value: 1 } };
  const cintas = new THREE.Mesh(gC, new THREE.ShaderMaterial({
    uniforms: uC, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${glsl.logdepth.vertPars}
      attribute vec4 aA, aB; uniform float uTiempo, uU; uniform sampler2D tRuido; varying vec3 vP; varying float vK;
      vec3 eje(float s){
        if (aA.w < -0.5 && aA.w > -2.0) return aA.xyz + aB.xyz * s + vec3(sin(s * 5.0 - uTiempo * 0.7 + aB.w * 9.0), cos(s * 4.0 - uTiempo * 0.6 + aB.w * 5.0), sin(s * 3.0 + aB.w * 20.0)) * 5.0 * s * s;      // fuga
        float q = floor(uTiempo * 26.0) * 0.137 + aB.w; vec3 a = textureLod(tRuido, vec2(s * 0.42 + q, q * 1.7), 0.0).rgb - vec3(0.5, 0.5, 0.42);
        return mix(aA.xyz, aB.xyz, s) + a * 16.0 * sin(3.1416 * s);                                                                                                                                      // arco
      }
      void main(){
        float s = position.y, gas = aA.w < -0.5 && aA.w > -2.0 ? 1.0 : 0.0, ed = uTiempo - aA.w; vK = gas > 0.5 ? 1.0 : (ed < 0.0 || ed > 0.34 ? 0.0 : (1.0 - ed / 0.34) * step(0.3, fract(ed * 17.0 + aB.w)));
        vec3 c = (modelMatrix * vec4(eje(s), 1.0)).xyz, d = (modelMatrix * vec4(eje(s + 0.02), 1.0)).xyz, tg = normalize(d - c), v = c - cameraPosition; float w = (gas > 0.5 ? 0.7 + 15.0 * s : 0.8) * uU;
        vec3 l = cross(tg, v); if (gas > 0.5) vK *= smoothstep(0.08, 0.4, length(l) / length(v)); l /= max(length(l), 1e-4); vP = vec3(position.xy, gas > 0.5 ? aB.w + 2.0 : 0.0);
        gl_Position = vK < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(c + l * w * position.x, 1.0); ${glsl.logdepth.vert}
      }`,
    fragmentShader: /* glsl */`
      ${glsl.logdepth.fragPars}
      uniform sampler2D tRuido; uniform float uTiempo, uVis; varying vec3 vP; varying float vK;
      void main(){
        ${glsl.logdepth.frag}
        float x2 = vP.x * vP.x; vec3 c;
        if (vP.z > 1.5) { float n = texture2D(tRuido, vec2(vP.x * 0.13 + vP.z, vP.y * 0.8 - uTiempo * 0.16)).r, m = texture2D(tRuido, vec2(vP.x * 0.3 + vP.z * 3.0, vP.y * 1.9 - uTiempo * 0.34)).b; c = vec3(0.70, 0.86, 1.0) * exp(-x2 * 3.0) * smoothstep(1.0, 0.5, abs(vP.x)) * (0.2 + 1.1 * n * n + 0.8 * m) * exp(-vP.y * 3.0) * smoothstep(1.0, 0.4, vP.y) * 0.36; }
        else c = (vec3(0.45, 0.68, 1.0) * exp(-x2 * 6.0) * 1.2 + vec3(1.0) * exp(-x2 * 60.0) * 5.0) * smoothstep(1.0, 0.7, abs(vP.x));
        gl_FragColor = vec4(c * vK * uVis, 1.0);
      }`,
  })); cintas.frustumCulled = false; cintas.renderOrder = 5; grupo.add(cintas);

  /* ---- luces vistas de lejos: baliza, piloto de proa, ventana, chispazo */
  const halos = crearHalos(ctx, { n: 5, rayos: 0.6, minPx: 2.2 }); halos.malla.scale.setScalar(1); grupo.add(halos.malla);
  const pB = new THREE.Vector3(-106, 48.6, 0), pV = new THREE.Vector3(50.6, 31.6, 2.65), pP = new THREE.Vector3(86, -2, 0), w = new THREE.Vector3(), w2 = new THREE.Vector3(), qi = new THREE.Quaternion();
  const baliza = new THREE.Vector3(), rotura = new THREE.Vector3(), ejeG = rnd.esfera(new THREE.Vector3()).multiplyScalar(0.35).add(EX).normalize(), ejeP = rnd.esfera(new THREE.Vector3());
  let t = rnd() * 9, tCh = 1.2, quedan = 0, flash = 0, ultima = puntas[0], arco = 0, pulsoB = 0; const giroP0 = proa.quaternion.clone(), p0 = proa.position.clone();

  return {
    grupo, popa, proa, luces, baliza, rotura, nombre, largo: 330, materiales: [matP, matR], material: matR,
    get pulso() { return pulsoB; },
    /** Coloca y mueve el pecio. `alChispear(puntoMundo)` se llama en cada chispazo de los cables. */
    update(dt, vis = 1, alChispear) {
      t += dt; grupo.rotateOnAxis(ejeG, dt * 0.021); proa.quaternion.copy(giroP0).premultiply(qi.setFromAxisAngle(ejeP, Math.sin(t * 0.021) * 0.5)); proa.position.copy(p0).addScaledVector(ejeP, 7 * Math.sin(t * 0.05)); proa.position.x = p0.x + 5 * Math.sin(t * 0.04);
      grupo.updateMatrixWorld(true); const un = matP.userData.uniformes; un.uSolL.value.copy(sol.direccion).applyQuaternion(qi.copy(grupo.quaternion).invert());
      // baliza: doble destello rojo cada 2,4 s; ventana: tubo fluorescente moribundo
      const f = (t % 2.4); pulsoB = Math.exp(-Math.pow((f - 0.14) / 0.09, 2)) + 0.8 * Math.exp(-Math.pow((f - 0.46) / 0.09, 2)); const q = Math.floor(t * 17), a = Math.sin(q * 12.9898) * 43758.5453, az = a - Math.floor(a), rafaga = Math.sin(t * 0.63) + Math.sin(t * 1.71) > 0.2; luces.parpadeo.value = (rafaga ? (az > 0.42 ? 1 : 0.06) : 0.92) * vis;
      baliza.copy(pB).applyMatrix4(popa.matrixWorld); luces.pos.value[0].set(baliza.x, baliza.y, baliza.z, 62 * U); luces.color.value[0].setRGB(3.4, 0.16, 0.10).multiplyScalar(pulsoB * vis);
      rotura.set(30, 0, 0).applyMatrix4(popa.matrixWorld); w.set(4, 6, -2).applyMatrix4(popa.matrixWorld); luces.pos.value[2].set(w.x, w.y, w.z, 30 * U);
      // cables: tandas de chispazos
      tCh -= dt; flash *= Math.exp(-dt * 13); if (tCh < 0) { if (quedan <= 0) { quedan = rnd.entero(2, 6); ultima = rnd.elegir(puntas); } quedan--; tCh = quedan > 0 ? rnd.rango(0.05, 0.22) : rnd.rango(1.0, 3.6); flash = rnd.rango(0.6, 1.2); w.copy(ultima.p).applyMatrix4(popa.matrixWorld); luces.pos.value[1].set(w.x, w.y, w.z, 44 * U); cA.setXYZW(arco, ultima.p.x, ultima.p.y, ultima.p.z, uniformes.uTiempo.value); cB.setXYZW(arco, ultima.a.x, ultima.a.y, ultima.a.z, rnd()); arco = (arco + 1) % NA; cA.needsUpdate = cB.needsUpdate = true; if (vis > 0.1) alChispear?.(w, flash); }
      luces.color.value[1].setRGB(1.5, 2.3, 4.2).multiplyScalar(flash * vis); uC.uVis.value = vis;
      halos.poner(0, pB, 15, 0xff2a1c, 1.5 * pulsoB * vis); halos.poner(1, w2.copy(pV).applyQuaternion(proa.quaternion).add(proa.position), 5, 0xffb15a, 0.35 * luces.parpadeo.value * vis); halos.poner(2, w2.copy(pP).applyQuaternion(proa.quaternion).add(proa.position), 6, 0xbfd8ff, 0.5 * vis * (t % 4 < 0.25 ? 1 : 0.05)); halos.poner(3, ultima.p, 11, 0x9fc4ff, 1.4 * flash * vis);
    },
    dispose() { tex.dispose(); },
  };
}
export { EY };
