// tipos/tormenta.js · Tormenta iónica con relámpagos
// Un frente de nubes cargadas envuelve a la nave: masas oscuras calculadas por raymarching, venas de plasma, relámpagos que las
// iluminan desde dentro, rayos ramificados entre nubes y descargas sobre el escudo que dejan los sistemas parpadeando.
import * as THREE from 'three';
import { previoRuido3D } from '../nucleo.js';
import { crearVolumen } from '../volumen.js';
import { crearEstelas, crearChispas } from '../particulas.js';
import { crearRayos, pulso } from '../rayos.js';

const NF = 4;                                    // fogonazos simultáneos dentro de las nubes
const PASOS = [18, 28, 42, 58];

const MEDIO = /* glsl */`
  uniform vec3 uEje, uLat, uD1, uD2, uSolD, uSolC, uAmb, uVena; uniform float uFrente, uSalida, uAlc, uRC, uK1, uK2, uU, uCarga;
  uniform vec4 uFl[${NF}]; uniform vec3 uFC;
  // p: relativo a la nave. La tormenta es un cilindro ancho alrededor de la ruta, entre el plano de entrada y el de salida
  vec2 fx_intervalo(vec3 ro, vec3 rd){
    float s0 = dot(ro, uEje), c = dot(rd, uEje), a = uFrente - 210.0 * uU, b = uSalida + 210.0 * uU, t0 = 0.0, t1 = 1e9;
    if (abs(c) < 1e-4) { if (s0 < a || s0 > b) return vec2(1.0, 0.0); }
    else { float ta = (a - s0) / c, tb = (b - s0) / c; t0 = max(t0, min(ta, tb)); t1 = max(ta, tb); }
    vec3 o = ro - uEje * s0 + uLat, d = rd - uEje * c; float A = dot(d, d), B = dot(o, d), C = dot(o, o) - uRC * uRC;
    if (A < 1e-6) { if (C > 0.0) return vec2(1.0, 0.0); }
    else { float D = B * B - A * C; if (D < 0.0) return vec2(1.0, 0.0); D = sqrt(D); t0 = max(t0, (-B - D) / A); t1 = min(t1, (-B + D) / A); }
    return vec2(t0, min(t1, t0 + uAlc));
  }
  float forma(vec3 p, out vec2 n1){
    float s = dot(p, uEje); vec3 lat = p - uEje * s + uLat; n1 = fx_tex3(p * uK1 + uD1);
    float b = smoothstep(0.0, 150.0 * uU, s - uFrente + (n1.x - 0.5) * 420.0 * uU) * smoothstep(0.0, 190.0 * uU, uSalida - s + (n1.y - 0.5) * 420.0 * uU);
    return b * (1.0 - smoothstep(0.55, 0.98, length(lat) / uRC + (n1.x - 0.5) * 0.8));
  }
  void fx_medio(vec3 p, float t, vec3 rd, out float sigma, out vec3 em){
    sigma = 0.0; em = vec3(0.0); vec2 n1; float b = forma(p, n1); if (b <= 0.002) return;
    vec2 n2 = fx_tex3(p * uK2 + uD2 + (n1.xyx - 0.5) * 0.4);
    float grueso = n1.x * 1.15 + n1.y * 0.55 - 0.70, d = grueso * b - (1.0 - n2.y) * 0.22 * (1.2 - b * 0.4) - (0.5 - n2.x) * 0.12;
    float vena = 1.0 - abs(n2.x * 2.0 - 1.0); vena = pow(max(vena, 0.0), 14.0) * smoothstep(-0.10, 0.10, d + 0.06) * b;
    d = clamp(d * 3.2, 0.0, 1.0);
    // relieve: luz de la estrella según lo que hay hacia ella
    float lum = 0.5;
    #if NIVEL > 0
      vec2 m1 = fx_tex3((p + uSolD * 46.0 * uU) * uK1 + uD1); lum = clamp(0.42 + (n1.x * 1.15 + n1.y * 0.55 - m1.x * 1.15 - m1.y * 0.55) * 3.4, 0.0, 1.0);
    #endif
    vec3 luz = uAmb * (0.45 + 1.1 * n2.y) + uSolC * lum * lum * (0.3 + n2.y);
    float fo = 0.0; for (int i = 0; i < ${NF}; i++) { vec3 v = uFl[i].xyz - p; float r2 = dot(v, v) / (uU * uU); fo += uFl[i].w * exp(-sqrt(r2) * 0.0055) / (1.0 + r2 * 0.00016); }
    luz += uFC * fo * (0.35 + 0.65 * n2.y);
    sigma = d * 0.030 / uU; em = luz * sigma;
    em += uVena * vena * (0.35 + 0.65 * sin(uTiempo * 2.3 + n1.x * 37.0) * sin(uTiempo * 5.1 + n1.y * 23.0)) * uCarga * 0.0105 / uU;
    if (sigma < 1e-7 && vena > 0.01) sigma = 2e-7;
  }`;

export default {
  id: 'tormenta',
  nombre: 'Tormenta iónica',
  defaults: { intensidad: 0.7, duracion: 30, aviso: 6.5, descargasPorMinuto: 9, radio: 1500, viento: 26 },

  /** Trabajo que se puede adelantar por partes (ver nucleo.js, «trabajo repartido»). */
  * previo() { yield* previoRuido3D(); },

  crear(ctx, p) {
    const { grupo, U, nave, util, rnd, sol } = ctx;
    const estado = { fase: 'aviso', intensidad: 0, dentro: false, distancia: null, texto: '' };
    const AZUL = 0x86b4ff, VIOLETA = 0xa98bff, CIAN = 0xa8ecff;

    /* ---- región: planos de entrada y salida relativos a la nave, a lo largo de su rumbo inicial */
    const eje = nave.adelante.clone(); if (nave.rapidez > 5 * U) eje.copy(nave.velocidad).normalize();
    const viento = eje.clone().multiplyScalar(-p.viento * U).addScaledVector(nave.derecha, 9 * U).addScaledVector(nave.arriba, 4 * U);
    const cierre = () => Math.max(12 * U, nave.velocidad.dot(eje) - viento.dot(eje));
    let frente = Math.max(430 * U, cierre() * p.aviso), salida = frente + Math.max(1500 * U, cierre() * p.duracion); const lat = new THREE.Vector3(), prev = nave.posicion.clone();
    const esc1 = 1 / (1450 * U), esc2 = 1 / (330 * U), base1 = new THREE.Vector3(rnd(), rnd(), rnd()), base2 = new THREE.Vector3(rnd(), rnd(), rnd()), arrastre = nave.posicion.clone().negate();
    const fr = (x) => x - Math.floor(x), RC = Math.max(p.radio * U, cierre() * 6.5);      // cuanto más rápido se llega, más ancha se ve desde lejos

    /* ---- nubes */
    const fl = Array.from({ length: NF }, () => new THREE.Vector4());
    const vol = crearVolumen(ctx, {
      glsl: MEDIO, pasos: PASOS,
      uniforms: {
        uEje: { value: eje }, uLat: { value: lat }, uD1: { value: new THREE.Vector3() }, uD2: { value: new THREE.Vector3() }, uSolD: { value: sol.direccion }, uSolC: { value: new THREE.Vector3(0.026, 0.030, 0.070) },
        uAmb: { value: new THREE.Vector3(0.0045, 0.0050, 0.021) }, uVena: { value: new THREE.Vector3(0.10, 0.30, 0.85) }, uFrente: { value: frente }, uSalida: { value: salida }, uAlc: { value: 880 * U }, uRC: { value: RC },
        uK1: { value: esc1 }, uK2: { value: esc2 }, uU: { value: U }, uCarga: { value: 1 }, uFl: { value: fl }, uFC: { value: new THREE.Vector3(1.5, 1.9, 4.2) },
      },
    });
    grupo.add(vol.malla);

    /* ---- rayos, lluvia de iones y chispas */
    const rayos = crearRayos(ctx, { max: 2800, visibilidad: 1000 }); grupo.add(rayos.malla);
    const iones = crearEstelas(ctx, { n: 2400, L: 125, tam: [0.025, 0.1], colorA: 0x9fd4ff, colorB: 0x9b86ff, brillo: 1.1, titila: 0.7, exposicion: 1 / 30 }); grupo.add(iones.malla); iones.densidad = 0; iones.flujo.copy(viento).multiplyScalar(1.6);
    const chispas = crearChispas(ctx, { max: 260 }); grupo.add(chispas.malla);

    /* ---- fogonazos: brillo dentro de las nubes y sobre el casco */
    const fogonazos = []; const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), dir = new THREE.Vector3();
    function fogonazo(pos, fuerza, d, color = AZUL) { fogonazos.push({ pos: pos.clone(), fuerza, t0: d.t0, h: d.h, color }); if (fogonazos.length > 9) fogonazos.shift(); }
    /** Punto de la tormenta por delante de la nave (a veces a los lados), dentro de los planos. */
    function puntoNube(d0, d1, abre, out) {
      const r = d0 + (d1 - d0) * rnd(), a = rnd() * 6.283, s = Math.tan(Math.min(1.35, abre * Math.sqrt(rnd())));
      dir.copy(nave.adelante).addScaledVector(nave.derecha, Math.cos(a) * s).addScaledVector(nave.arriba, Math.sin(a) * s * 0.75).normalize(); out.copy(dir).multiplyScalar(r * U);
      const e = out.dot(eje); if (e < frente + 30 * U) out.addScaledVector(eje, frente + (30 + 260 * rnd()) * U - e); if (out.dot(eje) > salida - 40 * U) out.addScaledVector(eje, salida - 40 * U - out.dot(eje));
      return out.add(nave.posicion);
    }
    const lejania = (q) => util.clamp(q.distanceTo(nave.posicion) / (900 * U), 0, 1);

    function relampagoInterior() {                                                   // solo la nube se enciende
      const q = puntoNube(160, 760, 0.95, new THREE.Vector3()), f = 0.35 + 0.65 * rnd();
      fogonazo(q, f * 0.9, { t0: ctx.tiempo, h: [rnd(), rnd(), rnd()] }, rnd() < 0.35 ? VIOLETA : AZUL);
      if (rnd() < 0.5) ctx.sonido('rayo', { intensidad: 0.35 * f, distancia: 0.55 + 0.45 * lejania(q), pan: ctx.pan(q) });
    }
    function rayoNube(cerca) {
      const a = puntoNube(cerca ? 120 : 220, cerca ? 260 : 620, 0.7, new THREE.Vector3()); rnd.esfera(dir); dir.addScaledVector(nave.adelante, -dir.dot(nave.adelante) * 0.75).normalize();
      const largo = (cerca ? rnd.rango(120, 260) : rnd.rango(220, 520)) * U, b = a.clone().addScaledVector(dir, largo * 0.5); a.addScaledVector(dir, -largo * 0.5);
      const e = Math.min(a.clone().sub(nave.posicion).dot(eje), b.clone().sub(nave.posicion).dot(eje)); if (e < frente) { a.addScaledVector(eje, frente - e + 40 * U); b.addScaledVector(eje, frente - e + 40 * U); }
      const d = rayos.lanzar(a, b, { grosor: cerca ? 0.42 : 0.6, brillo: 1.1, color: rnd() < 0.3 ? VIOLETA : AZUL, ramas: 0.9, niveles: 6 });
      tmp.addVectors(a, b).multiplyScalar(0.5); fogonazo(tmp, 1.25, d); const k = lejania(tmp);
      ctx.sonido('rayo', { intensidad: 1 - 0.55 * k, distancia: k, pan: ctx.pan(tmp) }); if (k < 0.35) { ctx.destello(0xa9bcff, 0.16 * (1 - k), 0.16); ctx.sacudir(0.12); }
      ctx.emitir('rayo', { punto: tmp.clone(), distancia: tmp.distanceTo(nave.posicion) });
    }
    let descargas = 0, brasa = 0; const golpe = new THREE.Vector3(0, 1, 0);
    function descarga() {
      // desde una nube, por delante y a un lado, hasta el escudo
      const a = rnd() * 6.283, r = rnd.rango(110, 200) * U; dir.copy(nave.adelante).multiplyScalar(0.75).addScaledVector(nave.derecha, Math.cos(a)).addScaledVector(nave.arriba, Math.abs(Math.sin(a)) * 0.9 + 0.25).normalize();
      const origen = nave.posicion.clone().addScaledVector(dir, r), c = ctx.colision(origen, 500 * U) || { punto: nave.posicion.clone().addScaledVector(dir, nave.radio) };
      const d = rayos.lanzar(origen, c.punto, { grosor: 0.3, brillo: 1.7, color: CIAN, ramas: 1, niveles: 7, lider: 0.03, pegado: 'fin' });
      rayos.lanzar(origen, c.punto, { grosor: 0.13, brillo: 0.9, color: VIOLETA, ramas: 0.3, niveles: 6, rugosidad: 0.32, lider: 0.03, pegado: 'fin', retraso: 0.03 });
      tmp.copy(nave.posicion).addScaledVector(dir, 150 * U).addScaledVector(nave.adelante, 60 * U); fogonazo(tmp, 1.25, d, CIAN);
      descargas++; brasa = 1; golpe.copy(c.punto).sub(nave.posicion).normalize();
      ctx.impacto({ punto: c.punto, intensidad: 0.5 + 0.35 * p.intensidad, color: CIAN, material: 'electrico' });
      ctx.destello(0xd6f2ff, 0.34, 0.2); ctx.onda(0.35); ctx.luego(0.17, () => ctx.interferencia(0.7, 0.5));      // primero el rayo; la estática, justo después ctx.sonido('descarga', { intensidad: 0.9, pan: ctx.pan(c.punto) });
      ctx.sonido('rayo', { intensidad: 1, distancia: 0, pan: ctx.pan(c.punto) });
      ctx.avisar('Descarga sobre el casco. Los sistemas parpadean y vuelven.', 'peligro', { clave: 'descarga', duracion: 2.6 }); ctx.emitir('descarga', { punto: c.punto.clone(), n: descargas });
      chispas.lanzar(42, { p: c.punto, v: nave.velocidad, dir: tmp2.copy(golpe), cono: 0.9, rapidez: [14, 60], vida: [0.25, 0.8], tam: [0.03, 0.09], color: 0xbfeaff, arrastre: 1.6, brillo: 1.3 });
      for (let i = 0; i < 11; i++) ctx.luego(0.1 + 1.5 * Math.pow(i / 11, 1.5) + rnd() * 0.08, () => arco(0.5 + 0.5 * rnd()));
    }
    /** Arco que repta sobre el escudo (fuego de San Telmo). */
    const inv = new THREE.Quaternion(), sobre = (v) => { const q = v.applyQuaternion(inv).sub(nave.centro), k = 1.03 / Math.max(1e-4, Math.sqrt((q.x / nave.radios.x) ** 2 + (q.y / nave.radios.y) ** 2 + (q.z / nave.radios.z) ** 2)); return v.multiplyScalar(k).add(nave.centro).applyQuaternion(nave.cuaternion); };
    function arco(fuerza) {
      inv.copy(nave.cuaternion).invert(); const a = golpe.clone().multiplyScalar(nave.radio), b = a.clone(); rnd.esfera(dir); a.addScaledVector(dir, nave.radio * 1.1); rnd.esfera(dir); b.addScaledVector(dir, nave.radio * 1.7);
      rayos.lanzar(sobre(a), sobre(b), { grosor: 0.06, brillo: 1.1 * fuerza, color: CIAN, ramas: 0.5, niveles: 5, rugosidad: 0.2, lider: 0.05, vida: 0.3, pegado: 'todo', proyectar: sobre });
    }

    /* ---- marcha */
    let t = 0, tFin = null, dentroSuave = 0, sigRayo = 0.5, sigInterior = 0.2, sigDescarga = null, avisadoFin = false, brilloCasco = 0;
    ctx.avisar('Tormenta iónica en el rumbo · contacto en {cuenta}', 'precaucion', { clave: 'contacto', cuenta: Math.max(1, frente / cierre()) });

    return {
      estado,
      update(dt) {
        t += dt; const ahora = ctx.tiempo;
        tmp.copy(nave.posicion).sub(prev); prev.copy(nave.posicion); if (nave.salto) tmp.set(0, 0, 0);
        tmp.addScaledVector(viento, -dt); arrastre.sub(tmp);                              // avance de la nave respecto a la tormenta
        const av = tmp.dot(eje); frente -= av; salida -= av; lat.add(tmp).addScaledVector(eje, -av);
        const u = vol.u; u.uFrente.value = frente; u.uSalida.value = salida; vol.origen.copy(nave.posicion);
        u.uD1.value.set(fr(base1.x - arrastre.x * esc1), fr(base1.y - arrastre.y * esc1), fr(base1.z - arrastre.z * esc1));
        u.uD2.value.set(fr(base2.x - arrastre.x * esc2), fr(base2.y - arrastre.y * esc2 + t * 0.011), fr(base2.z - arrastre.z * esc2));

        const dl = lat.length() / RC, dentro = frente < 0 && salida > 0 && dl < 0.92;
        if (dentro !== estado.dentro) { estado.dentro = dentro; ctx.emitir(dentro ? 'entrar' : 'salir'); }
        if (estado.fase === 'aviso' && frente <= 0) { ctx.fase('activo'); ctx.quitarAviso('contacto'); sigDescarga = ahora + 2.2; }
        if (estado.fase === 'activo' && (salida < cierre() * 2.5 || dl > 0.95 || t > p.aviso + p.duracion * 2)) this.terminar();
        if (estado.fase === 'aviso' && (t > p.aviso * 2.5 + 12 || dl > 1.2)) this.terminar();
        const obj = dentro && !nave.hiperespacio ? util.suave(0, 220 * U, -frente) * util.suave(0, 260 * U, salida) : 0; dentroSuave += (obj - dentroSuave) * util.amortiguar(2.2, dt);
        const apagado = tFin == null ? 1 : 1 - util.suave(3.5, 8.5, t - tFin);

        // relámpagos
        const F = p.intensidad * apagado;
        if (!nave.hiperespacio && salida > 60 * U) {
          if (ahora > sigInterior) { relampagoInterior(); sigInterior = ahora + rnd.rango(0.25, 1.1) / (0.45 + F); }
          if (ahora > sigRayo) { rayoNube(estado.dentro && rnd() < 0.35); sigRayo = ahora + rnd.rango(0.7, 2.3) / (0.5 + F); }
          if (sigDescarga != null && estado.fase === 'activo' && ahora > sigDescarga) { descarga(); sigDescarga = ahora + 60 / Math.max(0.5, p.descargasPorMinuto) * rnd.rango(0.6, 1.4) / (0.5 + 0.7 * p.intensidad); }
        }
        if (estado.dentro && rnd() < dt * 0.9 * p.intensidad) { rnd.esfera(golpe); arco(0.5); }              // chisporroteo suelto dentro de la nube

        // brillo de los fogonazos en las nubes (los cuatro más fuertes) y sobre el casco (el más fuerte)
        for (const f of fogonazos) f.b = f.fuerza * pulso(ahora - f.t0, f.h) * (nave.hiperespacio ? 0 : 1);
        fogonazos.sort((a, b) => b.b - a.b); while (fogonazos.length && fogonazos[fogonazos.length - 1].b < 0.002 && ahora - fogonazos[fogonazos.length - 1].t0 > 0.6) fogonazos.pop();
        for (let i = 0; i < NF; i++) { const f = fogonazos[i]; if (f && f.b > 0.002) { tmp.copy(f.pos).sub(nave.posicion); fl[i].set(tmp.x, tmp.y, tmp.z, f.b); } else fl[i].w = 0; }
        const m = fogonazos[0]; brilloCasco = 0;
        if (m && m.b > 0.01) { tmp.copy(m.pos).sub(nave.posicion); const dist = tmp.length(); brilloCasco = m.b / (1 + (dist / (260 * U)) ** 2); ctx.luz(tmp.normalize().multiplyScalar(26 * U).add(nave.posicion), m.color, 3400 * brilloCasco * U * U, 200 * U); }

        vol.activo = !nave.hiperespacio && apagado > 0.01 && salida > -400 * U; u.uGlobal.value = apagado * util.suave(0, 1.6, t);
        vol.curva = util.lerp(1, 0.32, util.suave(120 * U, -60 * U, frente)); const dc = ctx.camera.position.distanceTo(nave.posicion);
        vol.profundidad = Math.max(dc * 1.6 + nave.radio * 2.2, Math.min(frente * 0.9, 3000 * U));
        u.uCarga.value = 0.5 + 0.7 * p.intensidad;
        rayos.update(); iones.densidad = dentroSuave; iones.brillo = 0.5 + 0.9 * dentroSuave + brilloCasco; iones.update(dt);

        brasa = Math.max(0, brasa - dt / 1.9); const temb = 0.55 + 0.45 * Math.sin(ahora * 41) * Math.sin(ahora * 23.7);
        ctx.escudo.carga(CIAN, Math.max(brasa * temb * 0.95, dentroSuave * 0.13 * p.intensidad));
        ctx.tinte(0x2a3cff, 0.26 * dentroSuave * p.intensidad); ctx.sonido('zumbido', { nivel: 0.16 + 0.5 * dentroSuave * apagado, tono: 0.3 + brasa * 0.5 });
        ctx.medidor('carga', estado.fase === 'aviso' ? null : util.clamp(0.18 + 0.5 * dentroSuave + 0.32 * Math.max(brasa, brilloCasco * 0.6), 0, 1) * Math.max(dentroSuave, 0.1), { etiqueta: 'Carga del casco', color: '#8fd2ff' });

        estado.intensidad = Math.max(dentroSuave * (0.6 + 0.4 * p.intensidad), 0.1 * apagado); estado.distancia = Math.max(0, frente);
        estado.texto = estado.fase === 'aviso' ? 'A ' + util.enKm(estado.distancia, U) : estado.fase === 'activo' ? (descargas ? 'Descargas recibidas: ' + descargas : 'Atravesando el frente') : 'Alejándose';
        if (tFin != null && t - tFin > 9) ctx.terminado();
      },
      terminar() { if (estado.fase === 'disipando') return; ctx.fase('disipando'); tFin = t; ctx.quitarAviso('contacto'); if (estado.dentro && !avisadoFin) { avisadoFin = true; ctx.avisar('Saliendo de la tormenta iónica', 'info', { clave: 'salida' }); } },
      setCalidad(c) { vol.setCalidad(c); iones.setCalidad(c); },
      dispose() { vol.dispose(); },
    };
  },
};
