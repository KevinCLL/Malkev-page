// tipos/cometa.js · Cometa con cola de iones y cola de polvo
// Llega de frente, pasa cerca y se coloca entre la estrella y la nave: así su cola, que siempre apunta en contra de la estrella,
// barre la nave (cruzarCola). El polvo sigue el modelo de fuente: sale hacia la luz y la presión de radiación lo dobla hacia atrás.
import * as THREE from 'three';
import { previoRuido2D } from '../nucleo.js';
import { crearEstelas, crearNubes, crearHalos, quad } from '../particulas.js';
import { geometriaRoca, materialRoca } from '../roca.js';

/** Designación de la UAI para hoy: C/2026 Y3 (la letra es la quincena). */
function designacion(rnd) { const d = new Date(); return `C/${d.getFullYear()} ${'ABCDEFGHJKLMNOPQRSTUVWXY'[d.getMonth() * 2 + (d.getDate() > 15 ? 1 : 0)]}${rnd.entero(1, 9)}`; }
/** Tira a lo largo de Y (0..1) con X = ±1. */
function tira(n) { const p = [], ix = []; for (let i = 0; i <= n; i++) { p.push(-1, i / n, 0, 1, i / n, 0); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }

export default {
  id: 'cometa',
  nombre: 'Cometa',
  defaults: { intensidad: 0.75, duracion: 30, aviso: 9, cruzarCola: null, paso: 540, radioNucleo: 26 },

  /** Trabajo que se puede adelantar por partes (ver nucleo.js, «trabajo repartido»). */
  * previo() { yield* previoRuido2D(); },

  crear(ctx, p) {
    const { grupo, U, nave, util, rnd, glsl, uniformes, sol } = ctx;
    const estado = { fase: 'aviso', intensidad: 0, dentro: false, distancia: null, texto: '' };
    const nombre = `Cometa ${designacion(rnd)} (Malkevnia)`, cruzar = p.cruzarCola ?? p.intensidad >= 0.5;
    const S = sol.direccion.clone(), Sx = new THREE.Vector3(), Sy = new THREE.Vector3(), Sz = new THREE.Vector3(); util.base(S, Sx, Sy, Sz);
    const tRuido = { value: util.texturaRuido2D(256) }, uTiempo = uniformes.uTiempo, uBr = { value: 0 }, uS = { value: S }, uV = { value: new THREE.Vector3() };
    const comun = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

    /* ---- trayectoria: puntos de paso en un marco que acompaña a la nave (a la larga lo sigue, pero no copia sus maniobras) */
    const F = nave.adelante.clone(), D = nave.derecha.clone(), A = nave.arriba.clone(); if (nave.rapidez > 5 * U) F.copy(nave.velocidad).normalize();
    const lado = S.dot(D) >= 0 ? 1 : -1, v3 = (f, d, a) => new THREE.Vector3().addScaledVector(F, f * U).addScaledVector(D, d * U).addScaledVector(A, a * U);
    const T = [0, p.aviso + 3, p.aviso + 10, p.aviso + Math.max(18, p.duracion - 6)], Q = [v3(3500, -lado * 1900, 620), null, null, null], M = [0, 1, 2, 3].map(() => new THREE.Vector3());
    if (cruzar) { Q[2] = S.clone().multiplyScalar(660 * U).addScaledVector(Sx, 26 * U); Q[3] = S.clone().multiplyScalar(2300 * U).addScaledVector(Sx, 260 * U).addScaledVector(Sy, 120 * U); }
    else { Q[2] = v3(-260, lado * 620, 90); Q[3] = v3(-2600, lado * 1500, -200); }
    const pos = (t, out) => {
      if (t >= T[3]) return out.copy(Q[3]).addScaledVector(M[3], t - T[3]); let i = 0; while (i < 2 && t > T[i + 1]) i++;
      const h = T[i + 1] - T[i], s = (t - T[i]) / h, s2 = s * s, s3 = s2 * s;
      return out.copy(Q[i]).multiplyScalar(2 * s3 - 3 * s2 + 1).addScaledVector(M[i], (s3 - 2 * s2 + s) * h).addScaledVector(Q[i + 1], 3 * s2 - 2 * s3).addScaledVector(M[i + 1], (s3 - s2) * h);
    };
    const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
    for (let k = 0; k < 9; k++) {                                                // se abre hacia un lado hasta que nunca pasa a menos de 240 u
      Q[1] = v3(p.paso, lado * (130 + 120 * k), 130 + 50 * k); M[0].subVectors(Q[1], Q[0]).divideScalar(T[1] - T[0]); for (const i of [1, 2]) M[i].subVectors(Q[i + 1], Q[i - 1]).divideScalar(T[i + 1] - T[i - 1]); M[3].subVectors(Q[3], Q[2]).divideScalar(T[3] - T[2]);
      let m = 1e12; for (let i = 0; i <= 60; i++) m = Math.min(m, pos(T[3] * i / 60, tmp).length()); if (m > 240 * U) break;
    }
    // el abanico de polvo se abre de cara a quien lo ve llegar, curvado hacia arriba
    uV.value.crossVectors(S, pos(T[1] * 0.55, tmp)).normalize(); if (uV.value.dot(A) > 0) uV.value.negate();
    const marco = nave.posicion.clone(), velM = nave.velocidad.clone(), C = new THREE.Vector3(), Cant = new THREE.Vector3(), velC = new THREE.Vector3(); pos(0, C).add(marco); Cant.copy(C); estado.foco = C;

    const g = new THREE.Group(); grupo.add(g);
    /* ---- núcleo: roca oscura con hielo en las grietas */
    const nucleo = new THREE.Mesh(geometriaRoca({ semilla: rnd.entero(1, 9999), detalle: ctx.calidad.nivel > 1 ? 5 : 4, alarga: [1.35, 0.85, 0.95], cortes: 7, crateres: 9, rugosidad: 0.16 }), materialRoca(ctx, { color: 0x3a342f, veta: 1, vetaB: 0x9fe8ff, brilloVeta: 0.5 }));
    nucleo.scale.setScalar(p.radioNucleo * U); nucleo.rotation.set(rnd() * 6, rnd() * 6, 0); g.add(nucleo); const ejeN = rnd.esfera(new THREE.Vector3());

    /* ---- cabellera: disco de cara a la cámara, apretado hacia la estrella y abierto hacia la cola */
    const cab = new THREE.Mesh(quad(), new THREE.ShaderMaterial({
      ...comun, uniforms: { uBr, uS, uTiempo, tRuido, uTam: { value: 430 * U } },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        uniform float uTam; uniform vec3 uS; varying vec2 vP, vS; varying float vCerca;
        void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 s = normalize((viewMatrix * vec4(uS, 0.0)).xyz); vS = s.xy; vCerca = smoothstep(uTam * 0.15, uTam * 0.8, -mv.z); mv.xy += position.xy * uTam; gl_Position = projectionMatrix * mv; ${glsl.logdepth.vert} }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uBr, uTiempo; uniform sampler2D tRuido; varying vec2 vP, vS; varying float vCerca;
        void main(){
          ${glsl.logdepth.frag}
          float l = length(vS); vec2 s = l > 1e-3 ? vS / l : vec2(0.0, 1.0), q = vec2(dot(vP, vec2(-s.y, s.x)), dot(vP, s));     // q.y > 0: hacia la estrella
          float r0 = length(vP); if (r0 > 1.0) discard;
          float e = mix(1.0, q.y > 0.0 ? 1.28 : 0.62, l), r = length(vec2(q.x, q.y * e)), a = atan(q.x, q.y);
          vec4 n = texture2D(tRuido, vec2(a / 6.28318 * 2.0 + r * 0.25, r * 0.8 - uTiempo * 0.05)), m = texture2D(tRuido, q * 0.9 - uTiempo * 0.02 * s);
          float g1 = 0.0032 / (r * r + 0.0022), g2 = exp(-r * 7.5), g3 = exp(-r * 3.0) * 0.35;
          float cap = pow(0.5 + 0.5 * cos(r * 62.0 - uTiempo * 1.5 + n.r * 5.0), 3.0) * exp(-r * 8.0) * smoothstep(-0.25, 0.7, cos(a)) * l;                       // capas que se expanden hacia la estrella
          float chorro = pow(n.b * 1.35, 3.0) * exp(-r * 6.0) * smoothstep(-0.4, 0.8, cos(a) + 0.35 * m.g);
          vec3 c = vec3(1.0, 0.97, 0.88) * g1 * 0.9 + vec3(0.42, 1.0, 0.80) * (g2 * (0.55 + 0.7 * m.r) + cap * 0.55 + chorro * 1.1) * 0.75 + vec3(0.18, 0.50, 0.85) * g3 * (0.6 + 0.8 * m.g);
          gl_FragColor = vec4(c * uBr * smoothstep(1.0, 0.45, r0) * vCerca, 1.0);
        }`,
    }));
    cab.geometry.instanceCount = 1; cab.frustumCulled = false; cab.renderOrder = 3; g.add(cab);

    /* ---- colas en cintas de cara a la cámara. Cerca de la cámara se apagan: dentro manda el polvo suelto */
    const LP = 3900, LI = 6400;
    const polvo = new THREE.Mesh(tira(72), new THREE.ShaderMaterial({
      ...comun, uniforms: { uBr, uS, uV, uTiempo, tRuido, uU: { value: U }, uLP: { value: LP * U }, uSem: { value: rnd() } },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        uniform vec3 uS, uV; uniform float uU, uLP; varying vec2 vP; varying float vF;
        vec3 eje(float s){ return -uS * uLP * s - uV * uLP * 0.42 * pow(s, 1.75); }
        void main(){
          float s = pow(position.y, 1.5); vec3 o = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, c = o + eje(s), tg = normalize(eje(s + 0.01) - eje(s)), v = c - cameraPosition;
          float w = (24.0 + 760.0 * pow(s, 0.72)) * uU; vec3 l = cross(tg, v); l /= max(length(l), 1e-4); vP = vec2(position.x, s); float q = length(v), sa = length(cross(tg, v)) / q; vF = smoothstep(0.35, 1.7, q / w) * smoothstep(0.10, 0.42, sa) / (1.0 + 26.0 * w * w / (q * q));
          gl_Position = projectionMatrix * viewMatrix * vec4(c + l * w * position.x, 1.0); ${glsl.logdepth.vert}
        }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uBr, uTiempo, uSem; uniform sampler2D tRuido; varying vec2 vP; varying float vF;
        void main(){
          ${glsl.logdepth.frag}
          float x = vP.x, s = vP.y, b = abs(x);
          float n = texture2D(tRuido, vec2(x * 0.55 + uSem, s * 0.75 - uTiempo * 0.012)).r, f = texture2D(tRuido, vec2(x * 2.3 + uSem * 3.0, s * 0.42 - uTiempo * 0.02)).b;
          float estrias = 0.86 + 0.14 * sin(s * 58.0 + x * 7.0 + n * 3.0) * smoothstep(0.12, 0.4, s), borde = smoothstep(1.0, 0.0, b + (n - 0.5) * 0.30);
          float d = borde * (0.40 + 0.55 * n + 0.50 * f * f) * estrias * (exp(-s * 2.6) * 0.95 + 0.14) * smoothstep(1.0, 0.35, s) * smoothstep(0.0, 0.012, s) * mix(1.0, 0.72 + 0.28 * x, smoothstep(0.1, 0.6, s));
          vec3 c = mix(vec3(1.0, 0.87, 0.60), vec3(0.95, 0.52, 0.42), smoothstep(0.05, 0.85, s + 0.18 * x));
          gl_FragColor = vec4(c * d * uBr * vF * 0.80, 1.0);
        }`,
    }));
    polvo.geometry.instanceCount = 1; polvo.frustumCulled = false; polvo.renderOrder = 1; g.add(polvo);

    const NI = 15, aI = new Float32Array(NI * 4); for (let i = 0; i < NI; i++) aI.set([rnd() * 6.283, i ? 0.15 + 0.85 * rnd() : 0, rnd() * 10, i ? 0.35 + 0.65 * rnd() : 1.2], i * 4);
    const iones = new THREE.Mesh(tira(84), new THREE.ShaderMaterial({
      ...comun, uniforms: { uBr, uS, uSx: { value: Sx }, uSy: { value: Sy }, uTiempo, tRuido, uU: { value: U }, uLI: { value: LI * U } },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        attribute vec4 aI; uniform vec3 uS, uSx, uSy; uniform float uU, uLI, uTiempo; varying vec3 vP; varying float vF, vB;
        vec3 eje(float s){
          float ab = aI.y * uLI * 0.052 * pow(s, 0.85); vec3 l = uSx * cos(aI.x) + uSy * sin(aI.x), k = uSx * sin(s * 17.0 - uTiempo * 1.9 + aI.z) + uSy * cos(s * 13.0 - uTiempo * 1.5 + aI.z * 1.7);
          return -uS * uLI * s + l * ab + k * uU * (8.0 + 95.0 * s) * smoothstep(0.02, 0.35, s);
        }
        void main(){
          float s = pow(position.y, 1.6); vec3 o = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, c = o + eje(s), tg = normalize(eje(s + 0.006) - eje(s)), v = c - cameraPosition;
          float w = (7.0 + 62.0 * s) * uU * (aI.y < 0.01 ? 2.1 : 1.0); vec3 l = cross(tg, v); l /= max(length(l), 1e-4); vP = vec3(position.x, s, aI.z); vB = aI.w; float q = length(v), sa = length(cross(tg, v)) / q, W = w + aI.y * uLI * 0.05 * pow(s, 0.85) + 14.0 * uU; vF = smoothstep(0.6, 5.0, q / w) * smoothstep(0.06, 0.34, sa) / (1.0 + 30.0 * W * W / (q * q)) * mix(0.34, 1.0, smoothstep(0.0, 0.10, s));
          gl_Position = projectionMatrix * viewMatrix * vec4(c + l * w * position.x, 1.0); ${glsl.logdepth.vert}
        }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uBr, uTiempo; uniform sampler2D tRuido; varying vec3 vP; varying float vF, vB;
        void main(){
          ${glsl.logdepth.frag}
          float s = vP.y, n = texture2D(tRuido, vec2(vP.z * 0.37 + vP.x * 0.06, s * 1.9 - uTiempo * 0.16)).b, m = texture2D(tRuido, vec2(vP.z * 0.71, s * 0.7 - uTiempo * 0.09)).r;
          float g = exp(-vP.x * vP.x * 7.0) * 0.8 + exp(-vP.x * vP.x * 2.0) * 0.25 * smoothstep(1.0, 0.6, abs(vP.x));
          float d = g * (0.25 + 1.5 * n) * smoothstep(0.30, 0.62, m + 0.12) * (exp(-s * 4.2) + 0.13) * smoothstep(1.0, 0.35, s) * smoothstep(0.0, 0.008, s);
          gl_FragColor = vec4(mix(vec3(0.50, 0.92, 1.0), vec3(0.20, 0.38, 1.0), smoothstep(0.0, 0.35, s)) * d * vB * vF * uBr * 1.15, 1.0);
        }`,
    }));
    iones.geometry.setAttribute('aI', new THREE.InstancedBufferAttribute(aI, 4)); iones.geometry.instanceCount = NI; iones.frustumCulled = false; iones.renderOrder = 2; g.add(iones);

    /* ---- chorros: surtidores de gas que salen de la cara iluminada y la luz dobla hacia la cola */
    const NC = 7, bocas = Array.from({ length: NC }, () => rnd.esfera(new THREE.Vector3()).addScaledVector(S, 0.75).normalize()), aC = new Float32Array(NC * 4); bocas.forEach((b, i) => aC.set([b.x, b.y, b.z, 30 + 26 * rnd()], i * 4));
    const uRn = { value: p.radioNucleo * U * 0.8 }, chorros = new THREE.Mesh(tira(30), new THREE.ShaderMaterial({
      ...comun, uniforms: { uBr, uS, uV, uTiempo, tRuido, uU: { value: U }, uRn },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        attribute vec4 aC; uniform vec3 uS, uV; uniform float uU, uRn; varying vec3 vP; varying float vF;
        vec3 eje(float t){ return aC.xyz * (uRn + aC.w * uU * t) - uS * 6.2 * uU * t * t - uV * 0.115 * uU * pow(t, 2.75); }
        void main(){
          float t = position.y * 9.0; vec3 o = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, c = o + eje(t), tg = normalize(eje(t + 0.05) - eje(t)), v = c - cameraPosition; float q = length(v), w = (2.6 + 9.5 * t) * uU;
          vec3 l = cross(tg, v); vF = smoothstep(0.08, 0.35, length(l) / q) * smoothstep(0.5, 3.0, q / w); l /= max(length(l), 1e-4); vP = vec3(position.x, position.y, aC.w);
          gl_Position = projectionMatrix * viewMatrix * vec4(c + l * w * position.x, 1.0); ${glsl.logdepth.vert}
        }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uBr, uTiempo; uniform sampler2D tRuido; varying vec3 vP; varying float vF;
        void main(){
          ${glsl.logdepth.frag}
          float s = vP.y, n = texture2D(tRuido, vec2(vP.x * 0.16 + vP.z, s * 0.9 - uTiempo * 0.11)).b, m = texture2D(tRuido, vec2(vP.z * 1.7, s * 0.4 - uTiempo * 0.13)).r;
          float d = exp(-vP.x * vP.x * 4.5) * smoothstep(1.0, 0.5, abs(vP.x)) * (0.35 + 1.3 * n) * (0.5 + m) * exp(-s * 4.2) * smoothstep(1.0, 0.5, s);
          gl_FragColor = vec4(mix(vec3(0.86, 1.0, 0.92), vec3(0.40, 0.86, 0.90), smoothstep(0.0, 0.4, s)) * d * vF * uBr * 0.85, 1.0);
        }`,
    }));
    chorros.geometry.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4)); chorros.geometry.instanceCount = NC; chorros.frustumCulled = false; chorros.renderOrder = 3; g.add(chorros);

    /* ---- granos: cada partícula calcula dónde está según cuándo salió del núcleo */
    const NG = 5200, aG = new Float32Array(NG * 4), aH = new Float32Array(NG * 4);
    for (let i = 0; i < NG; i++) {
      rnd.esfera(tmp); let v = 10 + 30 * Math.pow(rnd(), 1.6); if (i % 5 < 2) { tmp.multiplyScalar(0.16).add(bocas[i % bocas.length]).normalize(); v = 34 + 22 * rnd(); } else tmp.addScaledVector(S, 0.45).normalize();
      aG.set([tmp.x, tmp.y, tmp.z, v], i * 4); aH.set([rnd(), 9 + 17 * rnd(), 0.55 + 0.75 * rnd(), 0.35 + 1.5 * Math.pow(rnd(), 3)], i * 4);
    }
    const granos = new THREE.Mesh(quad(), new THREE.ShaderMaterial({
      ...comun, uniforms: { uBr, uS, uV, uTiempo, uU: { value: U }, uRes: uniformes.uResolucion, uRn },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        attribute vec4 aG, aH; uniform vec3 uS, uV; uniform float uU, uTiempo, uRn; uniform vec2 uRes; varying vec2 vQ; varying vec3 vC;
        void main(){
          float k = fract(uTiempo / aH.y + aH.x), t = k * aH.y; vec3 r = aG.xyz * (uRn + aG.w * uU * t) - uS * 6.2 * uU * aH.z * t * t - uV * 0.115 * uU * aH.z * pow(t, 2.75);
          vec4 mv = modelViewMatrix * vec4(r, 1.0); float z = max(-mv.z, 0.01), px = z * 2.0 / (projectionMatrix[1][1] * uRes.y), tam = aH.w * uU, w = max(tam, px * 0.8);
          float tit = 0.55 + 1.6 * pow(0.5 + 0.5 * sin(uTiempo * (3.0 + 6.0 * aH.x) + aH.x * 90.0), 10.0), vis = min(1.0, tam * tam / (w * w) * 5.0 + 0.10) * smoothstep(0.0, 0.015, k) * pow(1.0 - k, 1.3) * tit * smoothstep(4.0 * uU, 14.0 * uU, z);
          vQ = position.xy; vC = mix(vec3(0.62, 0.95, 1.0), vec3(1.0, 0.84, 0.60), smoothstep(0.02, 0.35, k)) * vis;
          mv.xy += position.xy * w; gl_Position = vis < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv; ${glsl.logdepth.vert}
        }`,
      fragmentShader: `${glsl.logdepth.fragPars}\nuniform float uBr; varying vec2 vQ; varying vec3 vC; void main(){\n${glsl.logdepth.frag}\nfloat a = max(0.0, 1.0 - dot(vQ, vQ)); gl_FragColor = vec4(vC * a * a * uBr * 1.25, 1.0); }`,
    }));
    granos.geometry.setAttribute('aG', new THREE.InstancedBufferAttribute(aG, 4)); granos.geometry.setAttribute('aH', new THREE.InstancedBufferAttribute(aH, 4)); granos.frustumCulled = false; granos.renderOrder = 4; g.add(granos);
    const cuantos = (c) => { granos.geometry.instanceCount = Math.round(NG * (0.2 + 0.8 * c.particulas)); }; cuantos(ctx.calidad);
    const halo = crearHalos(ctx, { n: 1, rayos: 0.8, minPx: 9 }); g.add(halo.malla); const O = new THREE.Vector3();

    /* ---- dentro de la cola: hielo y polvo rozando el escudo */
    const hielo = crearEstelas(ctx, { n: 4200, L: 105, tam: [0.05, 0.24], colorA: 0xffdca8, colorB: 0x9fe6ff, brillo: 0, titila: 0.7, exposicion: 1 / 60, estiraMax: 9 }); grupo.add(hielo.malla); hielo.densidad = 0;
    const bruma = crearNubes(ctx, { n: 46, L: 520, tam: [90, 230], color: 0x6f86b8, colorLuz: 0xffcf96, opacidad: 0 }); grupo.add(bruma.malla);

    // la cola vista desde dentro: el polvo se amontona donde la mirada va a lo largo (hacia el núcleo y hacia el punto opuesto)
    const ud = { uCola: { value: 0 }, uS, uSx: { value: Sx }, uSy: { value: Sy }, uN: { value: new THREE.Vector3() }, uTiempo, tRuido }, domo = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
      ...comun, side: THREE.BackSide, uniforms: ud,
      vertexShader: `${glsl.logdepth.vertPars}\nvarying vec3 vR; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vR = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w;\n${glsl.logdepth.vert}\n}`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uCola, uTiempo; uniform vec3 uS, uSx, uSy, uN; uniform sampler2D tRuido; varying vec3 vR;
        void main(){
          ${glsl.logdepth.frag}
          vec3 rd = normalize(vR); float ct = clamp(dot(rd, uS), -0.9999, 0.9999), st = sqrt(1.0 - ct * ct), l = 0.5 * log((1.0 + ct) / (1.0 - ct)), f = atan(dot(rd, uSy), dot(rd, uSx)) / 6.2831853;
          float w = textureLod(tRuido, vec2(f * 2.0 + 0.05 * l, l * 0.14 + uTiempo * 0.035), 1.0).r, r1 = textureLod(tRuido, vec2(f * 6.0 + w * 0.22, l * 0.07 + uTiempo * 0.10), 1.0).b, r2 = textureLod(tRuido, vec2(f * 15.0, l * 0.06 + uTiempo * 0.22), 1.0).g;
          float largo = 0.17 / (st + 0.17), centro = smoothstep(0.03, 0.30, st), hebra = smoothstep(0.34, 0.80, r1) * (0.35 + 1.1 * smoothstep(0.35, 0.65, w)), fino = pow(max(r2 - 0.42, 0.0) * 2.1, 3.0);
          float e = largo * (0.10 + 1.7 * hebra * centro + 1.3 * fino * centro + 0.55 * (1.0 - centro));
          float nuc = pow(max(dot(rd, uN), 0.0), 26.0);
          vec3 c = mix(vec3(0.24, 0.52, 1.0), vec3(1.0, 0.70, 0.36), smoothstep(0.30, 0.66, texture2D(tRuido, vec2(f * 3.0 + 0.37, l * 0.05)).r + 0.16 * ct)) * e * 0.66 + vec3(0.75, 1.0, 0.92) * nuc * 0.32;
          gl_FragColor = vec4(c * uCola, 1.0);
        }`,
    })); domo.frustumCulled = false; domo.renderOrder = -3; domo.visible = false; grupo.add(domo);

    /* ---- marcha */
    let t = 0, tFin = null, cola = 0, sigHielo = 0, pasado = false, avisado = false, dAnt = 1e12;
    ctx.avisar(`${nombre} a la vista`, 'info', { clave: 'vista', duracion: 4.5 });
    ctx.luego(3.2, () => ctx.avisar('Paso más cercano en {cuenta}', 'info', { clave: 'paso', cuenta: Math.max(1, T[1] + (cruzar ? 1.5 : 1) - t) }));
    /** Densidad de la cola de polvo (0..1) en la nave: distancia al eje curvo, en anchos. */
    function densidadCola() {
      tmp.copy(nave.posicion).sub(C); const s = -tmp.dot(S) / (LP * U); if (s < 0.01 || s > 1) return 0;
      tmp.addScaledVector(S, LP * U * s).addScaledVector(uV.value, LP * U * 0.42 * Math.pow(s, 1.75)); const w = (24 + 760 * Math.pow(s, 0.72)) * U; return util.suave(0.95, 0.15, tmp.length() / w) * util.suave(1, 0.6, s);
    }

    return {
      estado, nombre,
      update(dt) {
        t += dt; const ahora = ctx.tiempo;
        // el marco acompaña a la nave con suavidad
        if (nave.salto) { marco.copy(nave.posicion); velM.copy(nave.velocidad); }
        else { velM.lerp(nave.velocidad, util.amortiguar(0.5, dt)); marco.addScaledVector(velM, dt).lerp(nave.posicion, util.amortiguar(0.3, dt)); }
        pos(t, C).add(marco); if (dt > 0) velC.lerp(tmp.copy(C).sub(Cant).divideScalar(dt), t < 0.1 ? 1 : util.amortiguar(3, dt)); Cant.copy(C);

        const sale = tFin == null ? 1 : 1 - util.suave(0, 7, t - tFin), F2 = 0.6 + 0.55 * p.intensidad, d = C.distanceTo(nave.posicion), base = util.suave(0, 2.2, t) * sale * F2 * (nave.hiperespacio ? 0 : 1);
        uBr.value = base * (0.24 + 0.76 * util.suave(330 * U, 2100 * U, d)); g.position.copy(C); nucleo.rotateOnAxis(ejeN, dt * 0.16);
        halo.poner(0, O, 330 * U, 0xeafff6, base * (0.16 + 0.55 * util.suave(900 * U, 3200 * U, d)));

        const dc = cruzar || d < 2600 * U ? densidadCola() * sale : 0; cola += (dc - cola) * util.amortiguar(2, dt);
        const dentro = cola > 0.22; if (dentro !== estado.dentro) { estado.dentro = dentro; ctx.emitir(dentro ? 'entrar' : 'salir'); if (dentro && !avisado) { avisado = true; ctx.sonido('cometa', { intensidad: 0.9 }); ctx.avisar('Atravesando la cola del cometa', 'info', { clave: 'cola' }); } }
        if (estado.fase === 'aviso' && t > p.aviso) { ctx.fase('activo'); }
        if (!pasado && t > T[1] * 0.7 && d > dAnt) { pasado = true; ctx.quitarAviso('paso'); ctx.sonido('roce', { intensidad: util.clamp(420 * U / d, 0.25, 1), pan: ctx.pan(C) }); ctx.emitir('paso', { distancia: d, punto: C.clone() }); ctx.sacudir(0.14, 1.2); } dAnt = d;
        if (estado.fase === 'activo' && t > T[3] && (cola < 0.12 || t > T[3] + 8)) this.terminar();

        // luz del cometa sobre el casco, brillo y golpecitos de hielo
        const cerca = util.suave(1500 * U, 280 * U, d) * sale; if (cerca > 0.02) ctx.luz(tmp.copy(C).sub(nave.posicion).normalize().multiplyScalar(26 * U).add(nave.posicion), 0xb8fff0, 170 * cerca * U * U, 200 * U);
        hielo.flujo.copy(velC).addScaledVector(S, -70 * U); if (hielo.flujo.length() > 900 * U) hielo.flujo.setLength(900 * U); hielo.densidad = nave.hiperespacio ? 0 : util.clamp(cola * 1.25, 0, 1); hielo.brillo = 4.2 * cola; hielo.update(dt);
        domo.visible = cola > 0.01 && !nave.hiperespacio; if (domo.visible) { domo.position.copy(ctx.camera.position); if (ctx.camera.parent) ctx.camera.getWorldPosition(domo.position); domo.scale.setScalar(Math.min(28000 * U, (ctx.camera.far || 1e5) * 0.8)); ud.uCola.value = cola * F2; ud.uN.value.copy(C).sub(domo.position).normalize(); }
        bruma.flujo.copy(hielo.flujo); bruma.opacidad = 0.085 * cola * p.intensidad; bruma.update(dt);
        if (dentro && ahora > sigHielo && tFin == null) {
          sigHielo = ahora + rnd.rango(0.35, 1.1) / (0.4 + cola); rnd.esfera(tmp2).multiplyScalar(0.8).add(tmp.copy(nave.velocidad).sub(hielo.flujo).normalize()).multiplyScalar(nave.radio * 2).add(nave.posicion);
          if (rnd() < 0.45) ctx.impacto({ punto: tmp2, intensidad: 0.05 + 0.10 * rnd(), color: 0xc8f4ff, material: 'hielo', sacudida: false }); else ctx.escudo.impacto(tmp2, rnd() < 0.5 ? 0xffe6c0 : 0xa8ecff, 0.07 + 0.12 * rnd());
        }
        ctx.escudo.carga(0x9fe8ff, cola * 0.07); ctx.tinte(0x9fd8ff, 0.05 * cola * p.intensidad); ctx.sonido('viento', { nivel: util.clamp(cerca * 0.35 + cola * 0.35, 0, 1), tono: 0.6 }); ctx.sonido('hielo', { nivel: util.clamp(cola * 1.1, 0, 1) });
        ctx.medidor('cola', cola > 0.03 ? cola : null, { etiqueta: 'Polvo de hielo', color: '#a8ecff' });

        estado.intensidad = Math.max(cola, cerca * 0.7, 0.08 * sale); estado.distancia = d; estado.texto = (estado.dentro ? 'Cola · núcleo a ' : 'A ') + util.enKm(d, U);
        if (tFin != null && t - tFin > 7.5) ctx.terminado();
      },
      terminar() { if (estado.fase === 'disipando') return; ctx.fase('disipando'); tFin = t; ctx.quitarAviso('paso'); },
      setCalidad(c) { cuantos(c); hielo.setCalidad(c); bruma.setCalidad(c); },
      dispose() {},
    };
  },
};
