// tipos/erupcion.js · Erupción solar y frente de radiación
// La estrella del sistema (ctx.sol) fulgura, lanza una burbuja de plasma que crece hasta tragarse la nave y, durante un rato, el
// viento solar pasa rozando los escudos: arco de choque, radiación, tirones de sistemas y partículas de alta energía.
import * as THREE from 'three';
import { previoRuido2D, previoRuido3D } from '../nucleo.js';
import { crearEstelas, crearHalos, quad } from '../particulas.js';

export default {
  id: 'erupcion',
  nombre: 'Erupción solar',
  defaults: { intensidad: 0.75, duracion: 18, aviso: 11, clase: null },

  /** Trabajo que se puede adelantar por partes (ver nucleo.js, «trabajo repartido»). */
  * previo() { yield* previoRuido2D(); yield* previoRuido3D(); },

  crear(ctx, p) {
    const { grupo, U, nave, util, rnd, glsl, uniformes, sol } = ctx;
    const estado = { fase: 'aviso', intensidad: 0, dentro: false, distancia: null, texto: '' };
    const clase = p.clase || `X${(1.2 + 8.6 * p.intensidad * rnd.rango(0.7, 1.15)).toFixed(1).replace('.', ',')}`;
    const tRuido = { value: util.texturaRuido2D(256) }, uTiempo = uniformes.uTiempo;
    const comun = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

    /* ---- la estrella: posición real si el anfitrión la da; si queda muy lejos se acerca lo que se dibuja, a escala */
    const S = new THREE.Vector3(), dirS = new THREE.Vector3(), tmp = new THREE.Vector3(); let Ds = 40000 * U, Rs = 900 * U;
    function leerEstrella() {
      dirS.copy(sol.direccion); let d = 40000 * U, r = sol.radio ?? 900 * U; if (sol.posicion) { d = Math.max(1, tmp.copy(sol.posicion).sub(nave.posicion).length()); }
      const k = Math.min(1, 40000 * U / d); Ds = d * k; Rs = util.clamp(r * k, Ds * 0.006, Ds * 0.25); S.copy(nave.posicion).addScaledVector(dirS, Ds);
    }
    leerEstrella(); estado.foco = S;

    /* ---- domo: burbuja de plasma (tres capas esféricas centradas en la estrella) y viento solar una vez dentro */
    const ud = {
      uCS: { value: new THREE.Vector3() }, uLen: { value: Ds }, uDif: { value: new THREE.Vector3(1, 1, 1) }, uR: { value: new THREE.Vector3(1, 1, 1) }, uFrente: { value: 0 }, uViento: { value: 0 }, uPaso: { value: 0 },
      uSolD: { value: dirS }, uE1: { value: new THREE.Vector3() }, uE2: { value: new THREE.Vector3() }, uU: { value: U }, uTiempo, tRuido, tRuido3D: { value: util.texturaRuido3D(64) }, uSem: { value: rnd() }, uAv: { value: 0 },
    };
    const domo = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
      ...comun, side: THREE.BackSide, uniforms: ud, defines: { CAPAS: ctx.calidad.nivel > 0 ? 3 : 2 },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        varying vec3 vR;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vR = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; ${glsl.logdepth.vert} }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        ${glsl.ruido3DTex}
        uniform vec3 uCS, uDif, uR, uSolD, uE1, uE2; uniform float uLen, uFrente, uViento, uPaso, uU, uTiempo, uSem, uAv; uniform sampler2D tRuido; varying vec3 vR;
        vec3 paleta(float x){ return x < 0.5 ? mix(vec3(0.55, 0.03, 0.22), vec3(1.0, 0.24, 0.10), x * 2.0) : mix(vec3(1.0, 0.24, 0.10), vec3(1.0, 0.76, 0.38), x * 2.0 - 1.0); }
        // luz de la capa i en el punto a distancia t del rayo
        vec3 plasma(vec3 rd, float t, float R, float fi){
          vec3 n = (uCS + rd * t) / R; float mu = abs(dot(n, rd)), limbo = min(1.0 / (mu + 0.10), 7.0);
          vec2 a = fx_tex3(n * 1.15 + uSem + fi * 0.31 + vec3(0.0, uAv * 0.05, 0.0));
          vec2 b = fx_tex3(n * 3.1 + (vec3(a.x, a.y, a.x * a.y) - 0.5) * 0.75 + uSem * 2.0 + fi * 0.17 - vec3(uAv * 0.03));
          float cerca = exp(-t / (5200.0 * uU));
          if (cerca > 0.02) { vec2 c = fx_tex3((n * uLen * 0.00016 / uU) + (a.xyx - 0.5) * 0.35 + uTiempo * 0.035); b = mix(b, b * 0.35 + c * 0.75, cerca * 0.8); }     // detalle fino cuando la pared está encima
          float hilo = pow(1.0 - abs(b.x * 2.0 - 1.0), 5.0), masa = smoothstep(0.35, 0.85, a.x * 0.7 + b.y * 0.55);
          float e = (hilo * (0.35 + 1.5 * masa) + masa * masa * 0.42) * (0.25 + 0.75 * limbo) + pow(limbo / 7.0, 3.0) * 1.2;
          return mix(paleta(clamp(hilo * 0.75 + masa * 0.45 - fi * 0.16 + 0.10, 0.0, 1.0)), vec3(0.95, 0.90, 0.85), fi < 0.5 ? pow(limbo / 7.0, 2.0) * 0.7 : 0.0) * e;
        }
        vec3 capa(vec3 rd, float R, float dif, float fi){
          float b = dot(rd, uCS); vec3 c = vec3(0.0);
          float lib = smoothstep(0.0, 0.22, dif / uLen);                             // vista desde lejos, la burbuja tiene bultos y lenguas en el borde
          if (lib > 0.0 && b < 0.0) { vec3 m = uCS - rd * b; float ro = length(m) / R; if (ro > 0.35 && ro < 1.35) { vec2 g = fx_tex3(m / (ro * R) * 0.42 + uSem + fi * 0.23 + uAv * 0.006); float k = ((g.x - 0.5) * 0.46 + (g.y - 0.55) * 0.10) * lib * smoothstep(0.35, 0.9, ro); R *= 1.0 + k; dif = uLen - R; } }
          float D = b * b - dif * (uLen + R);
          if (D <= 0.0) { if (b < 0.0) { float h = sqrt(max(uLen * uLen - b * b, 0.0)) - R; c = vec3(1.0, 0.42, 0.20) * exp(-h / (0.035 * R)) * 0.85 * smoothstep(0.0, 0.30, -b / uLen); } return c; }      // halo por fuera del borde
          float q = sqrt(D), t1 = -b - q, t2 = -b + q;
          if (t1 > 0.0) c += plasma(rd, t1, R, fi); if (t2 > 0.0) c += plasma(rd, t2, R, fi) * (t1 > 0.0 ? 0.30 : 1.0);
          return c;
        }
        void main(){
          ${glsl.logdepth.frag}
          vec3 rd = normalize(vR), c = vec3(0.0);
          if (uFrente > 0.002) {
            c += capa(rd, uR.x, uDif.x, 0.0) * 0.60 + capa(rd, uR.y, uDif.y, 1.0) * 0.42;
            #if CAPAS > 2
              c += capa(rd, uR.z, uDif.z, 2.0) * 0.30;
            #endif
            c *= uFrente; c += vec3(1.0, 0.55, 0.25) * uPaso * (0.35 + 0.65 * pow(0.5 + 0.5 * dot(rd, uSolD), 2.0));
          }
          if (uViento > 0.002) {                                                   // túnel de viento solar: de la estrella al punto opuesto
            float ct = clamp(dot(rd, uSolD), -0.9999, 0.9999), st = sqrt(1.0 - ct * ct), l = 0.5 * log((1.0 + ct) / (1.0 - ct)), f = atan(dot(rd, uE2), dot(rd, uE1)) / 6.2831853;
            float w = textureLod(tRuido, vec2(f * 2.0 + 0.03 * l, l * 0.10 + uTiempo * 0.10), 1.0).r;
            float r1 = textureLod(tRuido, vec2(f * 9.0 + w * 0.15, l * 0.055 + uTiempo * 0.36), 1.0).b, r2 = textureLod(tRuido, vec2(f * 23.0, l * 0.09 + uTiempo * 0.75), 1.0).g;
            float e = pow(r1, 2.2) * 1.5 * smoothstep(0.35, 0.75, w) + pow(max(r2 - 0.45, 0.0) * 2.0, 4.0) * 1.1;
            e *= smoothstep(0.0, 0.45, st) * (0.45 + 0.55 * smoothstep(-0.9, 0.7, ct));
            c += mix(vec3(0.85, 0.10, 0.32), vec3(1.0, 0.55, 0.20), clamp(e * 1.2 + 0.25 * ct, 0.0, 1.0)) * e * uViento * 0.62 + vec3(1.0, 0.45, 0.18) * pow(max(ct, 0.0), 7.0) * uViento * 0.16;
          }
          float m = max(c.r, max(c.g, c.b)); if (m < 0.0015) discard;
          gl_FragColor = vec4(c / (1.0 + m * 0.12), 1.0);
        }`,
    }));
    domo.frustumCulled = false; domo.renderOrder = -3; grupo.add(domo);

    /* ---- la fulguración sobre la estrella: arcos de plasma, corona y destello */
    const QF = 11, angF = rnd() * 6.283;                                        // semilado del panel en radios de la estrella
    const uf = { uTiempo, tRuido, uTam: { value: 1 }, uFulgor: { value: 0 }, uT: { value: 0 }, uAng: { value: angF }, uSem: { value: rnd() } };
    const fulg = new THREE.Mesh(quad(), new THREE.ShaderMaterial({
      ...comun, uniforms: uf,
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        uniform float uTam; varying vec2 vP;
        void main(){ vP = position.xy * ${QF.toFixed(1)}; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xyz *= 1.0 - uTam * 0.12 / max(length(mv.xyz), 1.0); mv.xy += position.xy * uTam * ${QF.toFixed(1)}; gl_Position = projectionMatrix * mv; ${glsl.logdepth.vert} }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uTiempo, uFulgor, uT, uAng, uSem; uniform sampler2D tRuido; varying vec2 vP;                 // vP en radios de la estrella
        void main(){
          ${glsl.logdepth.frag}
          float r = length(vP), a = atan(vP.y, vP.x); vec3 c = vec3(0.0); float cuadro = smoothstep(${QF.toFixed(1)}, ${(QF * 0.55).toFixed(1)}, r);
          float ra = texture2D(tRuido, vec2(a / 6.28318 * 3.0, r * 0.035 - uTiempo * 0.06 + uSem)).r, rb = texture2D(tRuido, vec2(a / 6.28318 * 11.0, r * 0.02 - uTiempo * 0.10)).b;
          c += vec3(1.0, 0.55, 0.25) * smoothstep(0.35, 1.0, ra * 0.8 + rb * 0.6) * exp(-max(r - 1.0, 0.0) * 0.55) * (0.10 + 1.1 * uFulgor);
          c += vec3(1.0, 0.72, 0.45) * exp(-max(r - 1.0, 0.0) * 1.6) * (0.05 + 0.9 * uFulgor);
          // arcos coronales que nacen en el borde y acaban soltándose
          vec2 e = vec2(cos(uAng), sin(uAng)), tg = vec2(-e.y, e.x), q = vec2(dot(vP, tg), dot(vP, e) - 0.92);
          for (int i = 0; i < 3; i++) {
            float fi = float(i), h = (0.55 + fi * 0.55) * (0.35 + min(uT * (0.42 + 0.10 * fi), 2.4 + fi)), sube = max(uT - 2.4 - fi * 0.5, 0.0) * (0.9 + 0.35 * fi);
            vec2 k = q - vec2((fi - 1.0) * 0.38, h * 0.55 + sube); k += (vec2(texture2D(tRuido, k * 0.16 + fi * 0.3 + uTiempo * 0.02).r, texture2D(tRuido, k * 0.16 - uTiempo * 0.03).g) - 0.5) * (0.9 + 0.35 * uT);
            float d = abs(length(k * vec2(1.35, 0.85)) - h), n = texture2D(tRuido, k * 0.55 + uTiempo * 0.12).b;
            c += mix(vec3(1.0, 0.18, 0.12), vec3(1.0, 0.70, 0.35), n) * (exp(-d * (13.0 - 3.0 * fi)) * (0.5 + 1.6 * n) + exp(-d * 3.4) * 0.18) * smoothstep(-0.35, 0.05, q.y) * exp(-uT * 0.17) * smoothstep(0.0, 0.5, uT) * 1.5;
          }
          float foco = length(vP - e * 0.85); c += vec3(1.0, 0.88, 0.74) * (0.10 / (foco * foco + 0.05)) * uFulgor * uFulgor * 1.4;
          c += vec3(1.0, 0.62, 0.36) * exp(-abs(vP.y) * 6.0) * exp(-abs(vP.x) * 0.45) * uFulgor * uFulgor * 0.8;          // trazo horizontal de lente
          gl_FragColor = vec4(c * cuadro, 1.0);
        }`,
    }));
    fulg.geometry.instanceCount = 1; fulg.frustumCulled = false; fulg.renderOrder = -2; grupo.add(fulg);

    /* ---- arco de choque: el viento solar se abre alrededor de la nave */
    const arcoG = new THREE.SphereGeometry(1, 56, 40, 0, Math.PI * 2, 0, Math.PI * 0.80), ua = { uTiempo, tRuido3D: ud.tRuido3D, uI: { value: 0 }, uU: { value: U }, uGolpe: { value: 0 } };
    const arco = new THREE.Mesh(arcoG, new THREE.ShaderMaterial({
      ...comun, uniforms: ua,
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        varying vec3 vL, vN, vV; varying float vZ;
        vec3 forma(vec3 q){ float k = smoothstep(0.55, -0.85, q.y); q.xz *= 1.0 + 0.85 * k * k; q.y -= k * k * 1.15; return q; }      // cola abierta en el lado opuesto a la estrella
        void main(){
          vec3 q = forma(position), t1 = normalize(cross(position, vec3(0.13, 0.05, 0.99))), t2 = cross(position, t1);
          vec3 n = cross(forma(normalize(position + 0.02 * t1)) - q, forma(normalize(position + 0.02 * t2)) - q);
          vL = q; vec4 mv = modelViewMatrix * vec4(q, 1.0); vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz); vZ = -mv.z; gl_Position = projectionMatrix * mv; ${glsl.logdepth.vert}
        }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        ${glsl.ruido3DTex}
        uniform float uTiempo, uI, uU, uGolpe; varying vec3 vL, vN, vV; varying float vZ;
        void main(){
          ${glsl.logdepth.frag}
          float co = abs(dot(normalize(vN), normalize(vV))), fr = pow(1.0 - co, 2.0) * smoothstep(0.0, 0.42, co) * 1.5;           // se apaga en la silueta: plasma, no pompa de jabón
          vec2 a = fx_tex3(vec3(vL.x, vL.y + uTiempo * 0.95, vL.z) * vec3(0.55, 0.20, 0.55)), b = fx_tex3(vec3(vL.x, vL.y + uTiempo * 1.7, vL.z) * vec3(1.35, 0.32, 1.35) + a.xyx * 0.2);
          float hilo = pow(1.0 - abs(b.x * 2.0 - 1.0), 6.0), proa = smoothstep(-0.2, 1.0, vL.y), cola = smoothstep(-2.0, -0.2, vL.y);
          float e = (fr * (0.30 + 1.2 * a.y) + hilo * (0.16 + 0.55 * proa) + pow(proa, 5.0) * (0.06 + 0.45 * uGolpe)) * smoothstep(0.0, 0.30, co);
          vec3 c = mix(vec3(0.95, 0.12, 0.38), vec3(1.0, 0.62, 0.26), clamp(proa * 0.9 + hilo * 0.4, 0.0, 1.0)) * e * cola * uI * smoothstep(3.0 * uU, 13.0 * uU, vZ);
          if (max(c.r, c.b) < 0.002) discard; gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    arco.frustumCulled = false; arco.renderOrder = 9; grupo.add(arco); const rA = Math.max(nave.radios.x, nave.radios.y, nave.radios.z), EJE = new THREE.Vector3(0, 1, 0);

    /* ---- partículas de alta energía y brillo de la estrella */
    const part = crearEstelas(ctx, { n: 3000, L: 150, tam: [0.03, 0.13], colorA: 0xffd9a0, colorB: 0xff6a5a, brillo: 0, exposicion: 1 / 26, estiraMax: 60 }); grupo.add(part.malla);
    const halo = crearHalos(ctx, { n: 1, rayos: 1.2, minPx: 10 }); halo.malla.renderOrder = -1; grupo.add(halo.malla); const O = new THREE.Vector3();

    /* ---- marcha */
    const T0 = 1.4, TI = Math.max(6, p.aviso); let t = 0, tFin = null, cruzado = false, radiacion = 0, golpe = 0, sigTiron = 0, sigChispa = 0, paso = 0, av = 0;
    ctx.sonido('llamarada', { intensidad: 0.6 + 0.4 * p.intensidad, pan: ctx.pan(S) });
    ctx.avisar(`Fulguración de clase ${clase} en la estrella`, 'precaucion', { clave: 'fulgor', duracion: 4.2 });
    ctx.destello(0xffd2a0, 0.10 + 0.14 * p.intensidad, 0.9);
    ctx.luego(T0 + 1.1, () => ctx.avisar('Frente de radiación: impacto en {cuenta}. Escudos al frente.', 'peligro', { clave: 'frente', cuenta: TI - t }));

    function cruce() {
      cruzado = true; golpe = 1; paso = 1; ctx.fase('activo'); estado.dentro = true; ctx.emitir('entrar'); ctx.quitarAviso('frente'); ctx.quitarAviso('fulgor'); const F = p.intensidad;
      tmp.copy(nave.posicion).addScaledVector(dirS, nave.radio * 2);
      ctx.impacto({ punto: tmp, intensidad: 0.45 + 0.4 * F, color: 0xff9a4a, material: 'plasma', normal: dirS.clone() });
      ctx.destello(0xff7a35, 0.26 + 0.2 * F, 0.55); ctx.onda(0.6 + 0.4 * F); ctx.sacudir(0.2 + 0.2 * F, 4.5); ctx.luego(0.25, () => ctx.interferencia(0.4 + 0.4 * F, 0.7));
      ctx.sonido('rugido', { intensidad: 0.6 + 0.4 * F }); ctx.luego(1.0, () => ctx.avisar('Dentro del frente: radiación sobre los escudos', 'peligro', { clave: 'dentro', duracion: 4 })); ctx.emitir('frente', { clase });
    }

    return {
      estado, nombre: `Erupción solar ${clase}`,
      update(dt) {
        t += dt; av += dt; leerEstrella(); const F = p.intensidad, hiper = nave.hiperespacio, cam = ctx.camera.position;

        // burbuja: sale de la estrella en T0 y alcanza la nave en TI
        const tau = (t - T0) / (TI - T0), k = tau < 0 ? 0 : tau < 1 ? Math.pow(tau, 1.25) : 1 + (tau - 1) * 1.25 * 0.55; const R0 = Math.max(Rs * 1.05, Ds * k);
        ud.uCS.value.copy(cam).sub(S); const len = ud.uCS.value.length(); ud.uLen.value = len;
        const R1 = Math.max(Rs, R0 * 0.945 - Ds * 0.01), R2 = Math.max(Rs * 0.9, R0 * 0.86 - Ds * 0.02); ud.uR.value.set(R0, R1, R2); ud.uDif.value.set(len - R0, len - R1, len - R2); ud.uAv.value = av;
        const lejana = 1 - util.suave(1.12, 1.55, R0 / Ds); ud.uFrente.value = hiper ? 0 : util.suave(0, 0.08, tau) * lejana * (0.45 + 0.65 * F) * (cruzado ? 0.62 : 0.55 + 0.30 * util.clamp(k, 0, 1));
        if (!cruzado && R0 >= Ds) cruce();
        paso = Math.max(0, paso - dt * 1.7); golpe = Math.max(0, golpe - dt * 0.8); ud.uPaso.value = paso * paso * (0.16 + 0.26 * F);

        // fulguración sobre la estrella
        const fulgor = util.suave(0, 0.35, t) * Math.exp(-Math.max(0, t - 0.5) / 4.2) * (0.6 + 0.6 * F); uf.uFulgor.value = fulgor; uf.uT.value = t; uf.uTam.value = Rs;
        fulg.position.copy(S); fulg.visible = !hiper && t < 34; halo.malla.position.copy(S); halo.poner(0, O, Rs * 9, 0xffd8b0, hiper ? 0 : 0.25 * fulgor + 1.5 * fulgor * fulgor);
        if (fulgor > 0.05) ctx.luz(tmp.copy(nave.posicion).addScaledVector(dirS, 30 * U), 0xffc08a, 1500 * fulgor * fulgor * U * U, 260 * U);

        // ya dentro: radiación, arco de choque, viento
        const ta = t - TI, sale = tFin == null ? 1 : 1 - util.suave(0, 6, t - tFin), dentro = cruzado && !hiper ? util.suave(-0.2, 0.7, ta) * sale : 0, pico = cruzado ? 0.45 + 0.55 * Math.exp(-Math.max(0, ta - 3) / (p.duracion * 0.45)) : 0;
        const rafaga = 0.78 + 0.22 * Math.sin(t * 2.1) * Math.sin(t * 0.83 + 1.3), W = dentro * pico * rafaga * (0.55 + 0.5 * F);
        radiacion += ((cruzado ? W * 0.98 : util.suave(0.35, 1, k) * 0.22) * (tFin == null ? 1 : 0.6) - radiacion) * util.amortiguar(1.7, dt);
        ud.uViento.value = W; util.base(dirS, ud.uE1.value, ud.uE2.value, tmp);
        domo.position.copy(cam); domo.scale.setScalar(Math.min(29000 * U, ctx.camera.far * 0.8)); domo.visible = ud.uFrente.value > 0.002 || W > 0.002;
        ua.uI.value = W * 0.95; ua.uGolpe.value = golpe; arco.visible = W > 0.003;
        arco.position.copy(nave.posicion).addScaledVector(dirS, rA * 0.28); arco.quaternion.setFromUnitVectors(EJE, dirS); arco.scale.set(rA * 1.75, rA * 1.75, rA * 1.75);
        part.flujo.copy(dirS).multiplyScalar(-(520 + 900 * golpe) * U); part.brillo = 1.9 * W + golpe * 0.8; part.densidad = cruzado && !hiper ? Math.max(0.15, dentro) : 0; part.update(dt);

        if (dentro > 0.05) {
          ctx.luz(tmp.copy(nave.posicion).addScaledVector(dirS, 26 * U), 0xff8a4a, (900 * W + 2600 * golpe * golpe) * U * U, 220 * U);
          if (t > sigTiron && tFin == null) { sigTiron = t + rnd.rango(1.6, 4.2) / (0.5 + F); ctx.interferencia(0.15 + 0.35 * W * rnd(), 0.14 + 0.2 * rnd()); ctx.sacudir(0.10 + 0.14 * W, 0.5); }
          if (t > sigChispa && W > 0.2) {                                        // impactos de partículas sobre la cara iluminada del escudo
            sigChispa = t + rnd.rango(0.25, 0.9) / (0.4 + F); rnd.esfera(tmp); if (tmp.dot(dirS) < 0) tmp.negate(); tmp.addScaledVector(dirS, 0.8).multiplyScalar(nave.radio * 2).add(nave.posicion); ctx.escudo.impacto(tmp, rnd() < 0.5 ? 0xffb066 : 0xff6a7a, (0.18 + 0.4 * rnd()) * W);
          }
        }
        ctx.escudo.carga(0xff8a4a, Math.max(W * 0.55, golpe * golpe * 0.7)); ctx.tinte(0xff6a3a, 0.30 * W + 0.12 * golpe);
        ctx.sonido('geiger', { nivel: util.clamp(radiacion * 1.1, 0, 1) }); ctx.sonido('plasma', { nivel: util.clamp(W * 0.8 + (cruzado ? 0 : util.suave(0.55, 1, k) * 0.3), 0, 1), tono: 0.3 + 0.4 * golpe });
        ctx.medidor('radiacion', t < T0 + 0.6 ? null : util.clamp(radiacion, 0, 1), { etiqueta: 'Radiación', color: '#ffb36a' });

        if (cruzado && tFin == null && ta > p.duracion) this.terminar();
        estado.intensidad = cruzado ? Math.max(W, 0.05) : 0.15 + 0.45 * util.clamp(k, 0, 1); estado.distancia = cruzado ? 0 : Math.max(0, Ds - R0);
        estado.texto = estado.fase === 'aviso' ? (t < T0 + 1 ? 'Clase ' + clase : `Impacto en ${Math.max(0, Math.ceil(TI - t))} s`) : 'Radiación ' + Math.round(util.clamp(radiacion, 0, 1) * 100) + ' %';
        if (tFin != null && t - tFin > 7) ctx.terminado();
      },
      terminar() {
        if (estado.fase === 'disipando') return; ctx.fase('disipando'); tFin = t; ctx.quitarAviso('frente'); ctx.quitarAviso('dentro');
        if (estado.dentro) { estado.dentro = false; ctx.emitir('salir'); ctx.luego(2.4, () => ctx.avisar('Radiación en niveles seguros', 'info', { clave: 'fin' })); }
      },
      setCalidad(c) { part.setCalidad(c); const n = c.nivel > 0 ? 3 : 2; if (domo.material.defines.CAPAS !== n) { domo.material.defines.CAPAS = n; domo.material.needsUpdate = true; } },
      dispose() {},
    };
  },
};
