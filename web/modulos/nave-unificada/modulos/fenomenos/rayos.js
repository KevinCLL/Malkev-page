// rayos.js · relámpagos ramificados en GPU (tormenta iónica, chispazos de los restos)
//   const r = crearRayos(ctx, { max: 2600 }); grupo.add(r.malla);
//   const d = r.lanzar(a, b, { grosor, brillo, color, ramas, pegado });   // a y b en el mundo; d = { t0, vida, h }
//   r.update();                                                             // cada fotograma
//   pulso(uTiempo - d.t0, d.h)                                              // brillo del relámpago, para luces y nubes
// Cada relámpago es una quebrada fractal con ramas. La CPU solo la genera al lanzarla: crecer, parpadear y apagarse lo hace la GPU.
import * as THREE from 'three';
import { quad, CAPSULA } from './particulas.js';

const GOLPES = (h) => [[0, 1], [0.055 + 0.05 * h[0], 0.45 + 0.5 * h[1]], [0.135 + 0.07 * h[1], 0.25 + 0.75 * h[2]], [0.25 + 0.1 * h[2], 0.6 * h[0]]];
/** Brillo 0..1+ de un relámpago a los `t` segundos de nacer: descarga principal y hasta tres reactivaciones. */
export function pulso(t, h) { if (t < 0) return 0; let s = 0; for (const [tk, a] of GOLPES(h)) if (t >= tk) s = Math.max(s, a * Math.exp(-(t - tk) / 0.052)); return s; }

export function crearRayos(ctx, o = {}) {
  const { U, nave, rnd, uniformes, glsl } = ctx; const N = o.max ?? 2600;
  const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const geo = quad(), aA = mk(4), aB = mk(4), aT = mk(4), aH = mk(4), aC = mk(4);
  for (let i = 0; i < N; i++) aT.array[i * 4] = -1e6;
  geo.setAttribute('aA', aA); geo.setAttribute('aB', aB); geo.setAttribute('aT', aT); geo.setAttribute('aH', aH); geo.setAttribute('aC', aC); geo.instanceCount = N;
  const u = { uTiempo: uniformes.uTiempo, uRes: uniformes.uResolucion, uVel: { value: new THREE.Vector3() }, uVisib: { value: (o.visibilidad ?? 900) * U }, uCerca: { value: 1.2 * U } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,   // máximo: sin cuentas brillantes en las uniones
    vertexShader: /* glsl */`
      ${glsl.logdepth.vertPars}
      attribute vec4 aA, aB, aT, aH, aC;          // aA: inicio y radio · aB: fin y brillo · aT: nacimiento, vida, llegada 0..1, tiempo del líder · aH: azar ×3 y sujeción del inicio a la nave · aC: color y sujeción del final
      uniform float uTiempo, uVisib, uCerca; uniform vec2 uRes; uniform vec3 uVel;
      varying vec2 vQ; varying float vMedio, vHalo; varying vec3 vCol, vNucleo;
      ${CAPSULA}
      float golpe(float t, float tk, float a){ return t < tk ? 0.0 : a * exp(-(t - tk) / 0.052); }
      void main(){
        float e = uTiempo - aT.x; vQ = vec2(0.0); vMedio = 0.0; vHalo = 1.0; vCol = vNucleo = vec3(0.0);
        if (e < aT.z * aT.w || e > aT.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 h = aH.xyz;
        float br = max(max(golpe(e, 0.0, 1.0), golpe(e, 0.055 + 0.05 * h.x, 0.45 + 0.5 * h.y)), max(golpe(e, 0.135 + 0.07 * h.y, 0.25 + 0.75 * h.z), golpe(e, 0.25 + 0.1 * h.z, 0.6 * h.x)));
        float pa = aH.w, pb = aC.w;
        vec3 a = (modelViewMatrix * vec4(aA.xyz - uVel * e * (1.0 - pa), 1.0)).xyz, b = (modelViewMatrix * vec4(aB.xyz - uVel * e * (1.0 - pb), 1.0)).xyz;
        float z = max(-0.5 * (a.z + b.z), 0.01), px = z * 2.0 / (projectionMatrix[1][1] * uRes.y);
        float r = max(aA.w, px * 0.55), R = max(r * 7.0, px * 5.0);
        br *= aB.w * exp(-z / uVisib) * smoothstep(uCerca, uCerca * 4.0, min(-a.z, -b.z));
        if (br < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vHalo = R / r; vCol = aC.rgb * br; vNucleo = mix(aC.rgb * aC.rgb, vec3(1.0), 0.8 * smoothstep(0.06, 0.55, br / max(aB.w, 1e-3))) * br * min(1.0, aA.w / (px * 0.55) * 1.4 + 0.25);
        gl_Position = projectionMatrix * vec4(fx_capsula(a, b, R, position.xy, vQ, vMedio), 1.0);
        ${glsl.logdepth.vert}
      }`,
    fragmentShader: /* glsl */`
      ${glsl.logdepth.fragPars}
      varying vec2 vQ; varying float vMedio, vHalo; varying vec3 vCol, vNucleo;
      void main(){
        ${glsl.logdepth.frag}
        float d = length(vec2(vQ.x, max(abs(vQ.y) - vMedio, 0.0))); if (d > 1.0) discard;
        float n = d * vHalo, borde = 1.0 - d;
        gl_FragColor = vec4(vNucleo * 9.0 * exp(-n * n * 0.9) + vCol * (1.5 * exp(-n * 0.9) + 0.30 * borde * borde * borde), 1.0);
      }`,
  });
  const malla = new THREE.Mesh(geo, mat); malla.frustumCulled = false; malla.renderOrder = o.renderOrder ?? 5; malla.name = 'rayos';

  /* ---- trazado */
  let cab = 0; const color = new THREE.Color(), v = new THREE.Vector3(), w = new THREE.Vector3(), n1 = new THREE.Vector3();
  /** Quebrada fractal entre a y b: `niveles` divisiones por la mitad; `rug` = desplazamiento respecto a la longitud del tramo. */
  function quebrada(a, b, niveles, rug, fijar) {
    let pts = [a.clone(), b.clone()];
    for (let l = 0; l < niveles; l++) {
      const sig = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1], q = pts[i], m = p.clone().add(q).multiplyScalar(0.5); v.subVectors(q, p); const len = v.length();
        rnd.esfera(n1); n1.addScaledVector(v, -n1.dot(v) / Math.max(1e-9, len * len)); m.addScaledVector(n1, len * rug * (0.5 + rnd())); if (fijar) fijar(m); sig.push(m, q);
      }
      pts = sig;
    }
    return pts;
  }
  function emitir(pts, e) {   // e: { t0, vida, h, r0, r1, b0, b1, k0, k1, lider, peg0, peg1 }
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const j = cab * 4, f = i / n, f2 = (i + 1) / n, r = e.r0 + (e.r1 - e.r0) * f, b = e.b0 + (e.b1 - e.b0) * f; cab = (cab + 1) % N;
      aA.array.set([pts[i].x, pts[i].y, pts[i].z, r], j); aB.array.set([pts[i + 1].x, pts[i + 1].y, pts[i + 1].z, b], j);
      aT.array.set([e.t0, e.vida, e.k0 + (e.k1 - e.k0) * f, e.lider], j);
      const pa = e.peg0 + (e.peg1 - e.peg0) * f, pb = e.peg0 + (e.peg1 - e.peg0) * f2;
      aH.array.set([e.h[0], e.h[1], e.h[2], pa], j); aC.array.set([color.r, color.g, color.b, pb], j);
    }
  }
  return {
    malla, u,
    /**
     * o: { grosor (u, núcleo), brillo, color, ramas 0..1, niveles, rugosidad, lider (s que tarda en crecer), retraso, vida,
     *      pegado: 'fin' (el final va con la nave) | 'todo' (todo va con la nave) | nada (fijo en el mundo), proyectar(p) }
     * Con `pegado:'todo'` a y b son relativos a la nave (ejes del mundo). → { t0, vida, h }
     */
    lanzar(a, b, op = {}) {
      const todo = op.pegado === 'todo', A = todo ? a.clone() : a.clone().sub(nave.posicion), B = todo ? b.clone() : b.clone().sub(nave.posicion);
      const h = [rnd(), rnd(), rnd()], t0 = uniformes.uTiempo.value + (op.retraso ?? 0), vida = op.vida ?? 0.55, lider = op.lider ?? 0.035, r = (op.grosor ?? 0.5) * U, br = op.brillo ?? 1;
      const niveles = op.niveles ?? 6, rug = op.rugosidad ?? 0.24, ramas = op.ramas ?? 0.6; color.set(op.color ?? 0x8fb4ff);
      const pts = quebrada(A, B, niveles, rug, op.proyectar), n = pts.length - 1, largo = A.distanceTo(B), com = { t0, vida, h, lider, peg0: todo ? 1 : 0, peg1: todo || op.pegado === 'fin' ? 1 : 0 };
      emitir(pts, { ...com, r0: r, r1: r * 0.85, b0: br, b1: br, k0: 0, k1: 1 });
      if (ramas > 0) {
        w.subVectors(B, A).normalize();
        const rama = (p, dir, len, k, prof, rr, bb, peg) => {
          rnd.esfera(n1); n1.addScaledVector(dir, -n1.dot(dir)).normalize(); const d2 = dir.clone().multiplyScalar(0.78).addScaledVector(n1, 0.35 + 0.55 * rnd()).normalize();
          const fin = p.clone().addScaledVector(d2, len), q = quebrada(p, fin, prof === 0 ? 4 : 3, rug * 1.05, op.proyectar);
          const kf = Math.min(1, k + len / Math.max(largo, 1e-6)); emitir(q, { ...com, peg0: peg, peg1: todo ? 1 : peg * 0.5, r0: rr, r1: rr * 0.3, b0: bb, b1: bb * 0.12, k0: k, k1: kf });
          if (prof < 1) for (let i = 3; i < q.length - 3; i++) if (rnd() < 0.16 * ramas) rama(q[i], d2, len * (0.25 + 0.35 * rnd()), k + (kf - k) * i / q.length, prof + 1, rr * 0.6, bb * 0.55, todo ? 1 : peg * (1 - 0.5 * i / (q.length - 1)));
        };
        const cada = 0.16 * ramas * 64 / n;
        for (let i = 2; i < n - 2; i++) if (rnd() < cada) rama(pts[i], w, largo * (1 - i / n) * (0.18 + 0.5 * rnd()), i / n, 0, r * 0.5, br * (0.35 + 0.35 * rnd()), com.peg0 + (com.peg1 - com.peg0) * i / n);
      }
      for (const x of [aA, aB, aT, aH, aC]) x.needsUpdate = true;
      return { t0, vida, h };
    },
    update() { malla.position.copy(nave.posicion); u.uVel.value.copy(nave.velocidad); },
  };
}
