// tipos/nebulosa.js · Nebulosa volumétrica que se atraviesa
// Gas calculado por raymarching: envoltura irregular, filamentos retorcidos, calles de polvo oscuro y estrellas jóvenes que
// iluminan el gas que las rodea. Está fija en el mundo; dentro baja la visibilidad y las motas del gas pasan junto al casco.
import * as THREE from 'three';
import { previoRuido3D } from '../nucleo.js';
import { crearVolumen, muestreador } from '../volumen.js';
import { crearEstelas } from '../particulas.js';

const PALETAS = {
  violeta: { a: [0.30, 0.10, 0.95], b: [1.0, 0.16, 0.58], c: [0.05, 0.62, 0.95], polvo: [0.05, 0.02, 0.08], estrella: [1.0, 0.82, 0.95], hex: 0x9a6bff, motas: [0xd8c2ff, 0xff9ed2] },
  esmeralda: { a: [0.03, 0.55, 0.42], b: [0.55, 0.95, 0.35], c: [0.08, 0.35, 0.95], polvo: [0.01, 0.05, 0.05], estrella: [0.85, 1.0, 0.9], hex: 0x54d9a8, motas: [0xc8ffe6, 0x9ad8ff] },
  rubi: { a: [0.85, 0.08, 0.14], b: [1.0, 0.42, 0.18], c: [0.45, 0.12, 0.85], polvo: [0.07, 0.015, 0.02], estrella: [1.0, 0.86, 0.75], hex: 0xff6a5c, motas: [0xffd0b8, 0xff9aa8] },
  oro: { a: [0.95, 0.42, 0.08], b: [1.0, 0.78, 0.28], c: [0.12, 0.42, 0.85], polvo: [0.06, 0.03, 0.01], estrella: [1.0, 0.95, 0.85], hex: 0xffb85c, motas: [0xffe6b8, 0xffc48a] },
};
const NOMBRES = ['Velo de Aurora', 'Jardín de Nyx', 'Manto de Izaro', 'Aliento del Dragón', 'Cortina de Selene', 'Bruma de Calíope', 'Umbral de Hespérides', 'Corazón de Thalassa', 'Humo de Prometeo', 'Seda de Penélope'];
const NE = 4;

const MEDIO = /* glsl */`
  uniform float uR, uInv, uNace, uFino; uniform vec3 uSem, uCA, uCB, uCC, uPolvo, uCE; uniform mat3 uGiro; uniform vec4 uEst[${NE}];
  vec2 fx_intervalo(vec3 ro, vec3 rd){
    float b = dot(ro, rd), c = dot(ro, ro) - uR * uR, d = b * b - c;
    if (d < 0.0) return vec2(1.0, 0.0); d = sqrt(d); return vec2(-b - d, -b + d);
  }
  vec3 fx_puntos(int i, vec3 ro, vec3 rd, out float ts){
    vec3 v = uEst[i].xyz * uR - ro; ts = dot(v, rd); float h2 = max(dot(v, v) - ts * ts, 0.0);
    float a = uR * 0.0042 * (0.7 + uEst[i].w); if (ts < 0.0) return vec3(0.0);
    float px = ts * uPixel, g = a * a / (h2 + a * a * 0.12 + px * px * 3.0); return uCE * (g * 0.42 + 0.05 * exp(-sqrt(h2) / (a * 7.0))) * uEst[i].w * uNace;
  }
  void fx_medio(vec3 p, float t, vec3 rd, out float sigma, out vec3 em){
    sigma = 0.0; em = vec3(0.0);
    vec3 q = uGiro * (p * uInv); float r2 = dot(q * vec3(1.0, 1.35, 1.0), q * vec3(1.0, 1.35, 1.0)); if (r2 > 1.0) return;
    vec2 w = fx_tex3(q * 0.42 + uSem); vec2 w2 = fx_tex3(q.zxy * 0.42 + uSem.yzx);
    vec3 qq = q + (vec3(w.x, w2.x, w.y) - 0.5) * 0.75;                               // dominio retorcido
    vec2 n1 = fx_tex3(qq * 0.62 + uSem * 1.7);
    float env = 1.0 - r2;
    float d = n1.x * 1.25 + n1.y * 0.30 + env * 0.55 - 1.13;                           // la forma: el borde lo come el ruido, no una esfera
    if (d <= 0.0) return;
    vec2 n2 = fx_tex3(qq * 2.1 + uSem.zxy);
    float hebra = 1.0 - abs(n2.x * 2.0 - 1.0); hebra *= hebra;                         // filamentos
    d = max(d - (1.0 - n2.y) * 0.16, 0.0) * (0.35 + 1.15 * hebra);
    #if NIVEL > 0
      float lejos = smoothstep(0.6, 0.04, t * uInv);
      if (lejos > 0.0 && uFino > 0.0) { vec2 n3 = fx_tex3(p * uInv * 6.1 + w.xyx * 0.5); d *= mix(1.0, 0.12 + 2.1 * n3.x * n3.x * (0.6 + n3.y), lejos * uFino); }
    #endif
    d *= smoothstep(0.0, 0.14, env);
    // calles de polvo: absorben sin emitir
    float polvo = smoothstep(0.50, 0.66, w2.y * 0.62 + n2.y * 0.24 + (1.0 - n1.x) * 0.20);
    float x = clamp(n1.x * 1.7 - 0.45, 0.0, 1.0), tono = x * 0.55 + hebra * 0.30 + (w.y - 0.5) * 0.9;
    vec3 col = mix(uCC, uCA, smoothstep(0.02, 0.30, d + (w2.x - 0.45) * 0.55)); col = mix(col, uCB, smoothstep(0.38, 0.80, tono));
    float luz = 0.0; for (int i = 0; i < 4; i++) { vec3 v = uEst[i].xyz - p * uInv; luz += uEst[i].w / (1.0 + 70.0 * dot(v, v)); }
    float e = d * (0.14 + 2.7 * hebra * hebra * hebra);
    em = col * e * (1.0 - 0.94 * polvo) * (0.42 + 3.4 * luz) + uCE * d * luz * luz * 0.40 * (1.0 - polvo);
    em += uPolvo * polvo * d * (0.5 + 2.0 * luz);
    float k = uInv * 12.0 * uNace;
    sigma = (d * 0.55 + polvo * d * 4.6) * k; em *= k * 0.40;
  }`;

export default {
  id: 'nebulosa',
  nombre: 'Nebulosa',
  defaults: { intensidad: 0.75, duracion: 26, aviso: 8, paleta: 'violeta', radio: null },

  /** Trabajo que se puede adelantar por partes (ver nucleo.js, «trabajo repartido»). */
  * previo() { yield* previoRuido3D(); },

  crear(ctx, p) {
    const { grupo, U, nave, util, rnd } = ctx;
    const pal = PALETAS[p.paleta] || (p.paleta === 'azar' ? PALETAS[rnd.elegir(Object.keys(PALETAS))] : PALETAS.violeta);
    const estado = { fase: 'aviso', intensidad: 0, dentro: false, distancia: null, texto: '' };
    const nombre = rnd.elegir(NOMBRES);
    const R = p.radio ? p.radio * U : Math.max(1750 * U, nave.rapidez * p.duracion / 1.55);
    const centro = p.posicion ? p.posicion.clone() : util.puntoDelante(nave, util.distanciaDeLlegada(nave, p.aviso, 260 * U) + R * 0.78, rnd.rango(-0.12, 0.12) * R, rnd.rango(-0.08, 0.08) * R);

    /* ---- volumen */
    const giro = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rnd.rango(-0.5, 0.5), rnd() * 6.28, rnd.rango(-0.5, 0.5))));
    const est = Array.from({ length: NE }, (_, i) => { const v = rnd.bola(new THREE.Vector3()).multiplyScalar(0.5); return new THREE.Vector4(v.x, v.y * 0.6, v.z, rnd.rango(0.55, 1.15) * (i === 0 ? 1.3 : 1)); });
    // una de las estrellas queda a la vista, por delante del rumbo
    { const f = nave.adelante.clone().multiplyScalar(0.18).addScaledVector(nave.derecha, 0.24).addScaledVector(nave.arriba, 0.13); est[0].set(f.x, f.y, f.z, 1.25); }
    const sem = new THREE.Vector3(rnd(), rnd(), rnd());
    const vol = crearVolumen(ctx, {
      glsl: MEDIO, define: { PUNTOS: NE },
      uniforms: {
        uR: { value: R }, uInv: { value: 1 / R }, uNace: { value: 0 }, uFino: { value: 1 }, uSem: { value: sem }, uGiro: { value: giro }, uEst: { value: est },
        uCA: { value: new THREE.Vector3(...pal.a) }, uCB: { value: new THREE.Vector3(...pal.b) }, uCC: { value: new THREE.Vector3(...pal.c) }, uPolvo: { value: new THREE.Vector3(...pal.polvo) }, uCE: { value: new THREE.Vector3(...pal.estrella) },
      },
    });
    vol.origen.copy(centro); grupo.add(vol.malla);

    // el mismo gas, calculado en la CPU en un punto del mundo (0 = vacío, 1 = muy denso): de él dependen los sensores
    const ruido = muestreador(ctx), w = [0, 0], w2 = [0, 0], n1 = [0, 0], n2 = [0, 0], q = new THREE.Vector3();
    function densidad(punto) {
      q.copy(punto).sub(centro).multiplyScalar(1 / R).applyMatrix3(giro); const r2 = q.x * q.x + q.y * q.y * 1.8225 + q.z * q.z; if (r2 > 1) return 0;
      ruido(q.x * 0.42 + sem.x, q.y * 0.42 + sem.y, q.z * 0.42 + sem.z, w); ruido(q.z * 0.42 + sem.y, q.x * 0.42 + sem.z, q.y * 0.42 + sem.x, w2);
      const x = q.x + (w[0] - 0.5) * 0.75, y = q.y + (w2[0] - 0.5) * 0.75, z = q.z + (w[1] - 0.5) * 0.75;
      ruido(x * 0.62 + sem.x * 1.7, y * 0.62 + sem.y * 1.7, z * 0.62 + sem.z * 1.7, n1); const d = n1[0] * 1.25 + n1[1] * 0.30 + (1 - r2) * 0.55 - 1.13; if (d <= 0) return 0;
      ruido(x * 2.1 + sem.z, y * 2.1 + sem.x, z * 2.1 + sem.y, n2); return Math.min(1, Math.max(d - (1 - n2[1]) * 0.16, 0) * 2.4);
    }

    /* ---- motas que pasan junto a la nave */
    const motas = crearEstelas(ctx, { n: 2600, L: 135, tam: [0.03, 0.14], colorA: pal.motas[0], colorB: pal.motas[1], brillo: 0.9, titila: 0.5 }); grupo.add(motas.malla); motas.densidad = 0;

    // entre varias nubes posibles se queda con la que tiene más gas (y más contraste) en la ruta de la nave
    {
      const pt = new THREE.Vector3(), mejor = new THREE.Vector3(); let nota = -1;
      for (let k = 0; k < 18; k++) {
        if (k) sem.set(rnd(), rnd(), rnd()); let m = 0, m2 = 0; const n = 22;
        for (let i = 0; i < n; i++) { const d = Math.min(0.75, densidad(pt.copy(nave.posicion).addScaledVector(nave.adelante, Math.max(0, nave.posicion.distanceTo(centro) - R * 0.8) + R * 1.6 * (i + 0.5) / n))); m += d / n; m2 += d * d / n; }
        const v = Math.min(m, 0.42) + 0.6 * Math.sqrt(Math.max(0, m2 - m * m)); if (v > nota) { nota = v; mejor.copy(sem); }
      }
      sem.copy(mejor);
    }

    let t = 0, tDentro = null, tFin = null, opacidad = 0, dentroSuave = 0, gas = 0, avisado = false; const tmp = new THREE.Vector3(), M3 = new THREE.Vector3();
    ctx.avisar(`Nebulosa «${nombre}» en el rumbo · entrada en {cuenta}`, 'info', { clave: 'entrada', cuenta: Math.max(1, (nave.posicion.distanceTo(centro) - R * 0.78) / Math.max(nave.rapidez, 20 * U)) });
    const radioNorm = () => { M3.copy(nave.posicion).sub(centro).multiplyScalar(1 / R).applyMatrix3(giro); M3.y *= 1.35; return M3.length(); };

    return {
      estado, nombre: `Nebulosa «${nombre}»`,
      update(dt) {
        t += dt;
        const r = radioNorm(), dist = tmp.copy(nave.posicion).sub(centro).length();
        const dentro = r < 0.8;
        if (dentro !== estado.dentro) {
          estado.dentro = dentro; ctx.emitir(dentro ? 'entrar' : 'salir');
          if (dentro && estado.fase !== 'disipando') { if (estado.fase === 'aviso') { ctx.fase('activo'); tDentro = t; ctx.quitarAviso('entrada'); } if (!avisado) { avisado = true; ctx.avisar('Entrando en la nebulosa · sensores degradados', 'info', { clave: 'dentro' }); } }
          else if (!dentro && estado.fase === 'activo') { ctx.avisar('Nebulosa atrás. Sensores recuperados.', 'info', { clave: 'dentro' }); this.terminar(true); }
        }
        if (estado.fase === 'activo' && t - tDentro > p.duracion * 1.5) this.terminar();
        if (estado.fase === 'aviso' && t > p.aviso + p.duracion * 1.4) this.terminar();
        const obj = estado.fase === 'disipando' ? 0 : 1; opacidad += (obj - opacidad) * util.amortiguar(estado.fase === 'disipando' ? 0.75 : 0.9, dt);
        dentroSuave += (util.suave(0.95, 0.6, r) * opacidad - dentroSuave) * util.amortiguar(1.6, dt);
        const hiper = nave.hiperespacio;
        let g = 0; if (r < 1.05) for (let i = 0; i < 4; i++) g += densidad(tmp.copy(nave.posicion).addScaledVector(nave.adelante, R * 0.07 * i)) * (0.4 - 0.1 * i);
        gas += (g * opacidad - gas) * util.amortiguar(1.3, dt);                               // gas alrededor y delante de la nave
        // el gas aparece creciendo desde dentro, no de golpe
        vol.u.uNace.value = opacidad * (0.55 + 0.6 * p.intensidad) * util.lerp(1, 0.62, dentroSuave); vol.activo = !hiper && opacidad > 0.004;
        vol.curva = util.lerp(1, 0.3, util.suave(1.15, 0.8, dist / R)); vol.profundidad = Math.max(60 * U, dist > R ? dist - R * 0.5 : util.lerp(R * 0.2, R * 0.5, dist / R));
        motas.densidad = hiper ? 0 : dentroSuave * (0.25 + 0.75 * util.suave(0, 0.5, gas)); motas.brillo = 0.35 + 0.75 * dentroSuave; motas.update(dt);

        const vis = 1 - (0.10 * dentroSuave + 0.72 * util.suave(0, 0.75, gas)) * (0.55 + 0.45 * p.intensidad) * (0.96 + 0.04 * Math.sin(t * 1.7));
        ctx.medidor('visibilidad', estado.fase === 'aviso' || dentroSuave < 0.03 ? null : vis, { etiqueta: 'Visibilidad', color: '#c9b3ff' });
        ctx.tinte(pal.hex, (0.08 * dentroSuave + 0.26 * util.suave(0, 0.7, gas)) * p.intensidad);
        if (gas > 0.02) ctx.luz(tmp.copy(nave.posicion).addScaledVector(nave.arriba, 15 * U).addScaledVector(nave.derecha, 9 * U), pal.hex, 210 * gas * U * U, 140 * U);   // el gas tiñe el casco
        ctx.sonido('viento', { nivel: 0.2 * dentroSuave + 0.5 * util.suave(0, 0.7, gas), tono: 0.35 });
        estado.intensidad = Math.max(dentroSuave * 0.25, util.suave(0, 0.6, gas)); estado.distancia = Math.max(0, dist - R * 0.8);
        estado.texto = estado.fase === 'aviso' ? 'A ' + util.enKm(estado.distancia, U) : estado.fase === 'activo' ? 'Visibilidad ' + Math.round(vis * 100) + ' %' : 'Quedando atrás';
        if (tFin != null && t - tFin > 7) ctx.terminado();
      },
      terminar() { if (estado.fase !== 'disipando') { ctx.fase('disipando'); tFin = t; } },
      setCalidad(c) { vol.setCalidad(c); motas.setCalidad(c); },
      dispose() { vol.dispose(); },
    };
  },
};
