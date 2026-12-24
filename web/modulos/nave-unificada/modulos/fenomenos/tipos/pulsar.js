// tipos/pulsar.js · Púlsar: estrella de neutrones cuyos haces barren la nave
// Está anclado al cielo de la nave. El eje de giro se elige para que uno de los dos haces pase por la nave una vez por vuelta:
// entonces la burbuja se enciende, las pantallas se llenan de estática y un viento de partículas cruza el casco.
import * as THREE from 'three';
import { previoRuido2D } from '../nucleo.js';
import { crearEstelas, crearHalos, quad } from '../particulas.js';

const RAD = Math.PI / 180;

export default {
  id: 'pulsar',
  nombre: 'Púlsar',
  defaults: { intensidad: 0.75, duracion: 30, aviso: 6, periodo: 2.6, direccion: null, distancia: 9000, apertura: 4.6 },

  /** Trabajo que se puede adelantar por partes (ver nucleo.js, «trabajo repartido»). */
  * previo() { yield* previoRuido2D(); },

  crear(ctx, p) {
    const { grupo, U, nave, util, rnd, glsl, uniformes } = ctx;
    const estado = { fase: 'aviso', intensidad: 0, dentro: false, distancia: null, texto: '' };
    const num = (n, k) => String(Math.floor(n)).padStart(k, '0');
    const nombre = `PSR J${num(rnd() * 24, 2)}${num(rnd() * 60, 2)}${rnd() < 0.5 ? '+' : '−'}${num(rnd() * 90, 2)}`, coma = (x, d = 1) => x.toFixed(d).replace('.', ',');
    const P = Math.max(1.2, p.periodo), DIST = p.distancia * U, tan = Math.tan(p.apertura * RAD);

    /* ---- dirección (nave → estrella) y geometría del giro */
    const dirE = new THREE.Vector3();
    if (p.direccion) (Array.isArray(p.direccion) ? dirE.fromArray(p.direccion) : dirE.copy(p.direccion)).normalize();
    else { const a = (rnd() < 0.68 ? -1 : 1) * rnd.rango(17, 29) * RAD, e = rnd.rango(9, 17) * RAD; dirE.copy(nave.adelante).multiplyScalar(Math.cos(a) * Math.cos(e)).addScaledVector(nave.derecha, Math.sin(a) * Math.cos(e)).addScaledVector(nave.arriba, Math.sin(e)).normalize(); }
    const haciaNave = dirE.clone().negate(), inc = rnd.rango(58, 68) * RAD;                    // inclinación del haz respecto al eje de giro
    const lado = new THREE.Vector3().crossVectors(nave.arriba, haciaNave).normalize(), alto = new THREE.Vector3().crossVectors(haciaNave, lado).normalize();
    const tumba = rnd.rango(14, 34) * RAD * rnd.signo(), perp = alto.multiplyScalar(Math.cos(tumba)).addScaledVector(lado, Math.sin(tumba));
    const W = haciaNave.clone().multiplyScalar(Math.cos(inc)).addScaledVector(perp, Math.sin(inc)).normalize();
    const E1 = haciaNave.clone().addScaledVector(W, -Math.cos(inc)).normalize(), E2 = new THREE.Vector3().crossVectors(W, E1);
    const haz = (fi, out) => out.copy(W).multiplyScalar(Math.cos(inc)).addScaledVector(E1, Math.sin(inc) * Math.cos(fi)).addScaledVector(E2, Math.sin(inc) * Math.sin(fi));

    const astro = new THREE.Group(); grupo.add(astro); estado.foco = astro.position;
    const tRuido = { value: util.texturaRuido2D(256) }, uI = { value: 0 }, uPulso = { value: 0 }, uTiempo = uniformes.uTiempo;
    const comun = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

    /* ---- haces: se resuelven en un domo alrededor de la cámara (distancia rayo–eje), sin recortes ni polígonos */
    const uh = { uCE: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3(0, 1, 0) }, uB1: { value: new THREE.Vector3(0, 1, 0) }, uB2: { value: new THREE.Vector3(0, 1, 0) }, uTan: { value: tan }, uR0: { value: 26 * U }, uL: { value: DIST }, uI, uTiempo, tRuido };
    const domo = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
      ...comun, side: THREE.BackSide, uniforms: uh, defines: { ESTELA: ctx.calidad.nivel > 0 ? 1 : 0 },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        varying vec3 vR;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vR = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; ${glsl.logdepth.vert} }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform vec3 uCE, uB, uB1, uB2; uniform float uTan, uR0, uL, uI, uTiempo; uniform sampler2D tRuido; varying vec3 vR;
        // brillo del semihaz que sale de la estrella en la dirección a, visto a lo largo del rayo rd (uCE = cámara − estrella)
        vec3 semihaz(vec3 rd, vec3 a, float ancho, float detalle){
          float b = dot(rd, a), D = max(1.0 - b * b, 1e-5), d0 = dot(rd, uCE), e0 = dot(a, uCE);
          float s = max((e0 - b * d0) / D, 0.0), t = b * s - d0;
          if (t < 0.0) { t = 0.0; s = max(e0, 0.0); }
          vec3 w = uCE + rd * t - a * s; float r = uR0 + s * uTan * ancho, q = length(w) / r; if (q > 2.6) return vec3(0.0);
          float k = s / uL, columna = pow(min(1.0 / sqrt(D), 0.62 / uTan), 1.35) * 0.72, cae = 1.0 / (0.30 + 2.1 * k) + 1.6 * exp(-k * 9.0);
          float nucleo = exp(-q * q * 7.5), cuerpo = exp(-q * q * 1.7), anillo = exp(-pow((q - 0.82) * 6.0, 2.0));
          float lat = dot(w, normalize(cross(a, rd) + 1e-6)) / r;                                      // lado del haz, para que el plasma no salga simétrico
          float n = 1.0;
          if (detalle > 0.5) { float l = log(k * 14.0 + 0.6); n = texture2D(tRuido, vec2(lat * 0.21 + 0.13, l * 0.55 - uTiempo * 0.42)).b * 1.5 + texture2D(tRuido, vec2(lat * 0.5 - l * 0.12, l * 1.7 - uTiempo * 0.95)).r * 0.75 - 0.10; }
          vec3 col = vec3(0.74, 0.87, 1.0) * nucleo * (0.4 + 0.75 * n) * 1.9 + vec3(0.16, 0.30, 1.0) * cuerpo * n * 0.72 + vec3(0.40, 0.20, 1.0) * anillo * n * 0.40;
          // con la cámara dentro del haz la luz se ve a lo largo del eje (hacia la estrella y en contra), no como una niebla uniforme
          float dentro = 1.0 - smoothstep(0.35, 1.5, length(uCE - a * e0) / (uR0 + max(e0, 0.0) * uTan * ancho)); if (e0 < 0.0) dentro = 0.0;
          col = mix(col, col * vec3(0.55, 0.78, 1.25) * (0.10 + 1.15 * pow(abs(b), 5.0)), dentro);
          return col * cae * columna * 0.062;
        }
        void main(){
          ${glsl.logdepth.frag}
          vec3 rd = normalize(vR);
          vec3 c = semihaz(rd, uB, 1.0, 1.0) + semihaz(rd, -uB, 1.0, 1.0);
          #if ESTELA
            c += (semihaz(rd, uB1, 1.5, 0.0) + semihaz(rd, -uB1, 1.5, 0.0)) * vec3(0.20, 0.17, 0.26) + (semihaz(rd, uB2, 2.1, 0.0) + semihaz(rd, -uB2, 2.1, 0.0)) * vec3(0.07, 0.05, 0.12);   // estela del barrido
          #endif
          c *= uI; float m = max(c.r, max(c.g, c.b)); if (m < 0.0015) discard;
          gl_FragColor = vec4(c / (1.0 + m * 0.10), 1.0);
        }`,
    }));
    domo.frustumCulled = false; domo.renderOrder = -3; grupo.add(domo);

    /* ---- toro del viento de la estrella (plano ecuatorial) */
    const RT = 1500 * U;
    const toro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      ...comun, uniforms: { uI, uTiempo, tRuido, uPulso, uFi: { value: 0 } },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        varying vec2 vP; varying float vDop;
        void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vec3 tang = normalize((modelMatrix * vec4(-position.y, position.x, 0.0, 0.0)).xyz + 1e-5); vDop = dot(tang, normalize(cameraPosition - w.xyz)); gl_Position = projectionMatrix * viewMatrix * w; ${glsl.logdepth.vert} }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uI, uTiempo, uPulso, uFi; uniform sampler2D tRuido; varying vec2 vP; varying float vDop;
        void main(){
          ${glsl.logdepth.frag}
          float r = length(vP); if (r > 1.0) discard; float a = atan(vP.y, vP.x), g = a / 6.28318;
          float n = texture2D(tRuido, vec2(g * 2.0 + r * 0.35, r * 0.9 - uTiempo * 0.035)).r, m = texture2D(tRuido, vec2(g * 5.0 - r * 0.8, r * 2.3 - uTiempo * 0.08)).b;
          float rr = r + (n - 0.5) * 0.10;
          float aro = exp(-pow((rr - 0.30) * 21.0, 2.0)) * 1.25 + exp(-pow((rr - 0.49) * 17.0, 2.0)) * 0.72 + exp(-pow((rr - 0.72) * 12.0, 2.0)) * 0.38;
          float ola = exp(-pow((fract(rr * 2.4 - uTiempo * 0.23) - 0.5) * 7.0, 2.0)) * smoothstep(0.12, 0.3, r) * smoothstep(1.0, 0.45, r) * 0.30;     // ondas que se alejan
          float disco = exp(-r * 4.2) * 0.35, dop = pow(1.0 + 0.62 * clamp(vDop, -1.0, 1.0), 2.4);
          float espiral = pow(0.5 + 0.5 * cos(a - uFi + r * 9.0), 8.0) * smoothstep(0.08, 0.25, r) * smoothstep(0.95, 0.3, r) * 0.28;                    // viento rayado que arrastra el giro
          vec3 col = mix(vec3(0.62, 0.80, 1.0), vec3(0.42, 0.30, 1.0), smoothstep(0.2, 0.9, r)) * (aro * (0.35 + 1.3 * m) + ola + disco + espiral) * dop;
          gl_FragColor = vec4(col * uI * (0.62 + 0.35 * uPulso) * smoothstep(1.0, 0.82, r), 1.0);
        }`,
    }));
    toro.scale.setScalar(RT); toro.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), W); toro.renderOrder = -2; toro.frustumCulled = false; astro.add(toro);

    /* ---- chorros polares: cinta de cara a la cámara a lo largo del eje de giro */
    const chorros = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 40), new THREE.ShaderMaterial({
      ...comun, uniforms: { uI, uTiempo, tRuido, uW: { value: W }, uLar: { value: 2300 * U }, uAn: { value: 210 * U } },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        uniform vec3 uW; uniform float uLar, uAn, uTiempo; varying vec2 vP;
        void main(){
          vP = position.xy; float k = abs(position.y); vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + uW * position.y * uLar;
          vec3 l = normalize(cross(uW, c - cameraPosition)); c += l * uAn * (position.x * (0.18 + 0.82 * k) + 0.55 * k * sin(k * 7.0 - uTiempo * 1.1 + step(0.0, position.y) * 1.7));
          gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.0); ${glsl.logdepth.vert}
        }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uI, uTiempo; uniform sampler2D tRuido; varying vec2 vP;
        void main(){
          ${glsl.logdepth.frag}
          float k = abs(vP.y), x = vP.x, n = texture2D(tRuido, vec2(x * 0.22 + 0.4 * step(0.0, vP.y), k * 1.3 - uTiempo * 0.22)).b * 1.6 + texture2D(tRuido, vec2(x * 0.5, k * 3.1 - uTiempo * 0.5)).r * 0.6;
          float g = exp(-x * x * 9.0) * 0.9 + exp(-x * x * 2.6) * 0.35;
          gl_FragColor = vec4(mix(vec3(0.70, 0.86, 1.0), vec3(0.50, 0.32, 1.0), k) * g * n * smoothstep(1.0, 0.25, k) * smoothstep(1.0, 0.7, abs(x)) * uI * 0.55, 1.0);
        }`,
    }));
    chorros.frustumCulled = false; chorros.renderOrder = -2; astro.add(chorros);

    /* ---- resto de supernova: velo tenue con filamentos, siempre de cara a la cámara */
    const velo = new THREE.Mesh(quad(), new THREE.ShaderMaterial({
      ...comun, uniforms: { uI, uTiempo, tRuido, uTam: { value: 3700 * U }, uSem: { value: rnd() } },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        uniform float uTam; varying vec2 vP;
        void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * uTam; gl_Position = projectionMatrix * mv; ${glsl.logdepth.vert} }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uI, uTiempo, uSem; uniform sampler2D tRuido; varying vec2 vP;
        void main(){
          ${glsl.logdepth.frag}
          vec2 q = vP; float a = texture2D(tRuido, q * 0.23 + uSem).r; q += (vec2(a, texture2D(tRuido, q * 0.23 + uSem + 0.37).g) - 0.5) * 0.7;
          float r = length(q * vec2(0.88, 1.12)); if (r > 1.15) discard;
          vec4 n = texture2D(tRuido, q * 0.42 + uSem * 3.0), m = texture2D(tRuido, q * 1.15 - uSem * 2.0 + uTiempo * 0.0015);
          float hilo = pow(1.0 - abs(n.r * 2.0 - 1.0), 7.0) * (0.35 + m.b * 1.5) + pow(1.0 - abs(m.g * 2.0 - 1.0), 12.0) * 0.5, capa = smoothstep(1.05, 0.62, r) * smoothstep(0.05, 0.75, r);
          vec3 col = vec3(0.95, 0.30, 0.34) * hilo * capa * 0.50 + vec3(0.36, 0.72, 0.62) * pow(1.0 - abs(m.r * 2.0 - 1.0), 14.0) * capa * 0.40 + vec3(0.17, 0.22, 0.75) * exp(-r * r * 3.2) * (0.35 + 0.75 * n.g) * 0.42;
          gl_FragColor = vec4(col * uI * 0.34 * smoothstep(1.0, 0.55, length(vP)), 1.0);
        }`,
    }));
    velo.geometry.instanceCount = 1; velo.frustumCulled = false; velo.renderOrder = -4; astro.add(velo);

    /* ---- líneas del campo magnético: giran con los haces */
    const campo = new THREE.Group(); astro.add(campo);
    {
      const pos = [], s = []; const nAz = 14, K = 36;
      for (const L of [430, 760, 1180]) for (let i = 0; i < nAz; i++) {
        const az = (i + (L === 760 ? 0.5 : 0)) / nAz * 6.28318; let ant = null;
        for (let k = 0; k <= K; k++) { const th = (0.10 + 0.80 * k / K) * Math.PI, r = L * U * Math.sin(th) ** 2, v = [r * Math.sin(th) * Math.cos(az), r * Math.cos(th), r * Math.sin(th) * Math.sin(az)]; if (ant) { pos.push(...ant, ...v); s.push((k - 1) / K, L / 1180, k / K, L / 1180); } ant = v; }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 2));
      const lin = new THREE.LineSegments(g, new THREE.ShaderMaterial({
        ...comun, uniforms: { uI, uTiempo },
        vertexShader: `${glsl.logdepth.vertPars}\nattribute vec2 aS; varying vec2 vS; void main(){ vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n${glsl.logdepth.vert}\n}`,
        fragmentShader: /* glsl */`
          ${glsl.logdepth.fragPars}
          uniform float uI, uTiempo; varying vec2 vS;
          void main(){
            ${glsl.logdepth.frag}
            float polo = pow(abs(vS.x - 0.5) * 2.0, 2.0), corre = pow(0.5 + 0.5 * sin((abs(vS.x - 0.5) * 9.0 + uTiempo * 5.0 + vS.y * 4.0)), 10.0);
            gl_FragColor = vec4(mix(vec3(0.30, 0.42, 1.0), vec3(0.75, 0.88, 1.0), polo) * (0.10 + 0.32 * polo + 0.55 * corre) * uI * mix(0.75, 0.28, vS.y), 1.0);
          }`,
      }));
      lin.frustumCulled = false; lin.renderOrder = -1; campo.add(lin);
    }
    const base = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(E2, haz(0, new THREE.Vector3()), new THREE.Vector3().crossVectors(E2, haz(0, new THREE.Vector3())))), giro = new THREE.Quaternion();

    /* ---- la estrella y el viento de partículas */
    const halos = crearHalos(ctx, { n: 2, rayos: 1.1, minPx: 14 }); halos.malla.renderOrder = -1; astro.add(halos.malla); const O = new THREE.Vector3();
    const viento = crearEstelas(ctx, { n: 1500, L: 150, tam: [0.03, 0.12], colorA: 0xcfe2ff, colorB: 0x9a86ff, brillo: 0, exposicion: 1 / 26, estiraMax: 70 }); grupo.add(viento.malla);

    /* ---- marcha */
    const alfa = p.apertura * RAD; let t = 0, tFin = null, vueltas = -1, pulsos = 0, golpe = 0, lejos = 2.6; const B = new THREE.Vector3(), tmp = new THREE.Vector3();
    const fi0 = -(p.aviso % P) / P;                                                         // el primer pulso cae justo al terminar el aviso
    ctx.avisar(`Púlsar ${nombre} detectado · periodo ${coma(P)} s`, 'precaucion', { clave: 'detectado', duracion: 5 });
    ctx.luego(Math.min(3, p.aviso * 0.5), () => ctx.avisar('Primer barrido en {cuenta}: los sistemas pueden parpadear', 'info', { clave: 'barrido', cuenta: Math.max(1, p.aviso - t) }));

    function pulsoRecibido(F) {
      pulsos++; golpe = 1; tmp.copy(nave.posicion).addScaledVector(dirE, nave.radio * 2);
      ctx.escudo.impacto(tmp, 0xbcd2ff, 0.9 * F); ctx.destello(0x4f7dff, 0.12 + 0.26 * F, 0.34); ctx.sacudir(0.16 + 0.22 * F);
      ctx.luego(0.05, () => ctx.interferencia(0.28 + 0.45 * F, 0.16 + 0.14 * F)); ctx.sonido('pulso', { intensidad: 0.45 + 0.55 * F, pan: ctx.pan(astro.position) });
      ctx.emitir('pulso', { n: pulsos, intensidad: F });
    }

    return {
      estado, nombre: `Púlsar ${nombre}`,
      update(dt) {
        t += dt; const ahora = ctx.tiempo;
        const entra = util.suave(0.2, p.aviso * 0.75, t), sale = tFin == null ? 1 : 1 - util.suave(0, 5.5, t - tFin), F = p.intensidad * sale;
        lejos = util.lerp(2.6, 1, 1 - Math.pow(1 - util.clamp(t / p.aviso, 0, 1), 3)) + (tFin == null ? 0 : Math.pow(util.clamp((t - tFin) / 6, 0, 1), 2) * 1.6);
        const fi = (t / P + fi0) * 2 * Math.PI, v = Math.floor(t / P + fi0 + 1e-6);
        astro.position.copy(nave.posicion).addScaledVector(dirE, DIST * lejos);
        haz(fi, B); uh.uB.value.copy(B); haz(fi - 0.13, uh.uB1.value); haz(fi - 0.30, uh.uB2.value);
        uh.uCE.value.copy(ctx.camera.position).sub(astro.position); uh.uL.value = DIST * lejos; uh.uI.value = 1;
        uI.value = entra * sale * (0.55 + 0.6 * p.intensidad) * (nave.hiperespacio ? 0 : 1);
        domo.position.copy(ctx.camera.position); domo.scale.setScalar(Math.min(28000 * U, ctx.camera.far * 0.8));
        campo.quaternion.copy(giro.setFromAxisAngle(W, fi)).multiply(base); toro.material.uniforms.uFi.value = -fi;

        // paso del haz por la nave
        const ang = Math.acos(util.clamp(B.dot(haciaNave), -1, 1)), cerca = Math.exp(-((ang / (alfa * 1.25)) ** 2)), aura = Math.exp(-((ang / (alfa * 4.2)) ** 2));
        if (v !== vueltas) { const primera = vueltas === -1 && v < 0; vueltas = v; if (!primera && t > 0.8 && !nave.hiperespacio && sale > 0.15) { if (estado.fase === 'aviso' && t >= p.aviso - 0.1) { ctx.fase('activo'); estado.dentro = true; ctx.emitir('entrar'); ctx.quitarAviso('barrido'); } if (estado.fase !== 'aviso') pulsoRecibido(F); } }
        if (estado.fase === 'aviso' && t > p.aviso + P * 1.2) { ctx.fase('activo'); estado.dentro = true; ctx.emitir('entrar'); }
        if (estado.fase === 'activo' && t > p.aviso + p.duracion) this.terminar();
        golpe = Math.max(0, golpe - dt * 1.9); uPulso.value = golpe;
        const luz = Math.max(cerca, aura * 0.35, golpe * golpe * 0.55) * F * entra;
        if (luz > 0.01) ctx.luz(tmp.copy(nave.posicion).addScaledVector(dirE, 28 * U), 0xb9ccff, 2800 * luz * U * U, 220 * U);
        halos.poner(0, O, 1150 * U, 0xcfe0ff, uI.value * (0.62 + 1.9 * Math.max(aura, golpe * 0.6) + 0.06 * Math.sin(ahora * 31))); halos.poner(1, O, 3000 * U, 0x5a6aff, uI.value * (0.02 + 0.42 * aura));

        viento.flujo.copy(haciaNave).multiplyScalar((260 + 620 * golpe) * U); viento.brillo = F * entra * (0.10 + 2.3 * Math.max(cerca, golpe * golpe)); viento.densidad = nave.hiperespacio ? 0 : 1; viento.update(dt);
        ctx.escudo.carga(0xaec4ff, F * Math.max(cerca * 0.6, golpe * 0.4)); ctx.tinte(0x7f8dff, F * entra * (0.10 + 0.25 * golpe));
        ctx.sonido('zumbido', { nivel: F * entra * (0.08 + 0.4 * aura), tono: 0.2 + 0.7 * aura });
        const falta = (Math.ceil(t / P + fi0) - (t / P + fi0)) * P;
        ctx.medidor('pulso', estado.fase === 'activo' ? 1 - falta / P : null, { etiqueta: 'Próximo pulso', color: '#c2d3ff', formato: () => coma(falta) + ' s' });

        estado.intensidad = F * entra * (0.45 + 0.55 * Math.max(aura, golpe)); estado.distancia = DIST * lejos;
        estado.texto = estado.fase === 'activo' ? `Pulsos: ${pulsos} · periodo ${coma(P)} s` : estado.fase === 'aviso' ? `Periodo ${coma(P)} s` : 'Alejándose';
        if (tFin != null && t - tFin > 6.2) ctx.terminado();
      },
      terminar() { if (estado.fase === 'disipando') return; ctx.fase('disipando'); tFin = t; if (estado.dentro) { estado.dentro = false; ctx.emitir('salir'); ctx.avisar(`Fuera del alcance de ${nombre}. Sistemas estables.`, 'info', { clave: 'fin' }); } },
      setCalidad(c) { viento.setCalidad(c); const e = c.nivel > 0 ? 1 : 0; if (domo.material.defines.ESTELA !== e) { domo.material.defines.ESTELA = e; domo.material.needsUpdate = true; } },
      dispose() {},
    };
  },
};
