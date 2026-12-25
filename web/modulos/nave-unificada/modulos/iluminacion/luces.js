//# allFunctionsCalledOnLoad
// luces.js · registro de luces del motor.
//
// Las luces siguen siendo las de Three (PointLight, SpotLight…) y mandan ellas: cualquier módulo puede
// cambiarles la intensidad, el color o la posición (M.atenuar incluido) y aquí se copian tal cual cada frame
// a una textura de datos que leen todos los shaders. A Three se le ocultan (con una capa, sin tocar `visible`)
// para que no las calcule otra vez: con 19 luces, cada píxel de la nave hacía 19 cálculos completos y además
// la luz atravesaba los muros. Aquí cada sala tiene su lista corta de luces que de verdad le llegan.
import * as THREE from 'three';
import { MAX_VIS } from './plano.js';
import { CAPAS } from './parches.js';

export const MAX_LUCES = 48, MAX_SALAS = 28, MAX_SONDAS = 36, COLS_TEX = 8, LUCES_SALA = 16;
export const FILA_SALAS = MAX_LUCES, FILA_SONDAS = MAX_LUCES + MAX_SALAS;
const CAPA_OCULTA = 31;
const TIPO = { punto: 0, foco: 1, direccional: 2, panel: 3 };
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
const luma = (r, g, b) => r * 0.2126 + g * 0.7152 + b * 0.0722;
const sano = x => (Number.isFinite(x) ? x : 0);          // una intensidad o un color rotos de otro módulo apagan su luz, no la nave

export function crearLuces(scene, plano) {
  const filas = MAX_LUCES + MAX_SALAS + MAX_SONDAS;
  const d = new Float32Array(COLS_TEX * filas * 4);
  const tex = new THREE.DataTexture(d, COLS_TEX, filas, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  tex.userData = { rendimiento: { ignorar: true } };
  // Copia compacta para los niveles bajo y medio: tres vec4 por luz en uniformes (leer una textura de coma flotante por
  // cada luz y píxel es lo más caro en una gráfica modesta) y las cuatro luces que más pintan en cada casilla.
  const rapidas = new Float32Array(MAX_LUCES * 12), nCeldas = plano.COLS * plano.ROWS, celdas = new Uint8Array(nCeldas * 4), fuera = new THREE.Vector4();
  const texCeldas = new THREE.DataTexture(celdas, plano.COLS, plano.ROWS, THREE.RGBAFormat, THREE.UnsignedByteType);
  texCeldas.minFilter = texCeldas.magFilter = THREE.NearestFilter; texCeldas.generateMipmaps = false; texCeldas.needsUpdate = true; texCeldas.userData = { rendimiento: { ignorar: true } };
  const salasDe = Array.from({ length: nCeldas }, (_, c) => {            // salas que pisan cada casilla
    const cx = c % plano.COLS, cz = (c / plano.COLS) | 0, t = plano.W / plano.COLS, r = [];
    for (let j = 0; j < t; j++) for (let i = 0; i < t; i++) { const s = plano.mapa[(cz * t + j) * plano.W + cx * t + i]; if (s && !r.includes(s)) r.push(s); }
    return r;
  });
  const sucias = new Set(); let conCeldas = false, espera = 0;
  const poner = (x, fila, a, b, c, e) => { const k = (fila * COLS_TEX + x) * 4; d[k] = a; d[k + 1] = b; d[k + 2] = c; d[k + 3] = e; };

  // tabla puerta → sala cuya fila lleva su abertura (la usa el reiluminado de sondas)
  for (const p of plano.puertas) { const s = plano.salas.find(q => q && q.puerta === p); if (p.i < MAX_SALAS) poner(6, FILA_SALAS + p.i, s ? s.i : 0, 0, 0, 0); }

  const entradas = new Map();            // Light → entrada
  const huecos = new Array(MAX_LUCES).fill(null);
  const capasVis = new Array(MAX_VIS).fill(null);
  let maxPorSala = 14;
  const cambiadas = new Set();           // salas cuya luz ha cambiado desde la última vez que se miró

  /** Adopta una luz. info: { sala, tipo:'techo'|…, radio, espec, sombra } */
  function adoptar(luz, info = {}) {
    if (entradas.has(luz) || luz.userData.ilumIgnorar) return entradas.get(luz) || null;
    const i = huecos.indexOf(null);
    if (i < 0) return null;
    const tipo = luz.isDirectionalLight ? TIPO.direccional : luz.isSpotLight ? TIPO.foco : (info.tipo === 'techo' || luz.isRectAreaLight) ? TIPO.panel : TIPO.punto;
    const e = {
      luz, i, tipo, capas: luz.layers.mask, techo: tipo === TIPO.panel, radio: info.radio ?? (tipo === TIPO.panel ? 0.5 : 0.07),
      espec: info.espec ?? 1, sombra: info.sombra ?? (tipo === TIPO.panel), info,
      pos: new THREE.Vector3(), dir: new THREE.Vector3(0, -1, 0), r: 0, g: 0, b: 0, lum: 0, alcance: 0, sala: 0, activa: false,
      capa: -1, visPos: new THREE.Vector3(1e9, 0, 0), visAlc: 0, llega: null, hueco: -1, fSombra: 0,
    };
    huecos[i] = e; entradas.set(luz, e);
    luz.layers.set(CAPA_OCULTA);
    if (tipo !== TIPO.direccional) { const c = capasVis.indexOf(null); if (c >= 0) { e.capa = c; capasVis[c] = e; } }
    return e;
  }
  function soltar(e) {
    e.luz.layers.mask = e.capas; entradas.delete(e.luz); huecos[e.i] = null;
    if (e.capa >= 0) capasVis[e.capa] = null;
    for (let x = 0; x < COLS_TEX; x++) poner(x, e.i, 0, 0, 0, 0);
    marcar(e);
  }

  /** Busca luces nuevas en la escena y suelta las que ya no están. `extra` = M.luces de la nave. */
  function escanear(extra = []) {
    const vivas = new Set();
    const infoDe = new Map(extra.map(e => [e.luz, e]));
    scene.traverse(o => {
      if (!o.isLight) return;
      // Las que se quedan en manos de Three tienen que verse también en los pases de profundidad (sombras y oclusión), que sólo miran
      // la capa de lo opaco. Si no, el número de luces cambia de un pase a otro y Three rehace los parámetros de todos los materiales
      // con luz en cada fotograma: 100 y pico en alto, 0,3 MB de basura. Allí no cuestan nada: ese material no lleva luces.
      if (o.isAmbientLight || o.isHemisphereLight || o.isLightProbe || o.userData.ilumIgnorar) { if (!o.castShadow) o.layers.enable(CAPAS.OPACO); return; }
      vivas.add(o); adoptar(o, infoDe.get(o) || o.userData.ilum || {});
    });
    for (const e of [...entradas.values()]) if (!vivas.has(e.luz)) soltar(e);
    return entradas.size;
  }

  function marcar(e) { sucias.add(e.sala); if (e.llega) for (let i = 1; i < e.llega.length; i++) if (e.llega[i] > .03) sucias.add(i); cambiadas.add(e.sala); if (e.llega) for (let i = 1; i < e.llega.length; i++) if (e.llega[i] > .03) cambiadas.add(i); }
  const visibleDeVerdad = o => { for (let q = o; q; q = q.parent) { if (!q.visible) return false; if (q === scene) return true; } return false; };

  /** Copia el estado de las luces y arma la lista de cada sala. Devuelve cuánto ha cambiado la luz (0..1). */
  function actualizar({ maxVis = 2 } = {}) {
    let cambio = 0, calculadas = 0;
    for (const e of entradas.values()) {
      const l = e.luz;
      _p.setFromMatrixPosition(l.matrixWorld);
      e.pos.copy(_p);
      if (!Number.isFinite(_p.x + _p.y + _p.z)) _p.set(0, -1e3, 0);
      const I = sano(l.intensity), on = I > 0.0005 && visibleDeVerdad(l);
      const r = on ? sano(l.color.r * I) : 0, g = on ? sano(l.color.g * I) : 0, b = on ? sano(l.color.b * I) : 0;
      const lum = luma(r, g, b), dif = Math.abs(lum - e.lum) / (Math.max(lum, e.lum) + 0.05);
      if (dif > cambio) cambio = dif;
      e.acum = (e.acum || 0) + dif;
      if (e.acum > 0.015) { e.acum = 0; marcar(e); }
      e.r = r; e.g = g; e.b = b; e.lum = lum; e.activa = on;
      const decay = l.isDirectionalLight ? 0 : (l.decay ?? 2);
      // sin `distance`, el alcance es donde la luz ya no se nota
      const alc = l.isDirectionalLight ? 1e4 : l.distance > 0 ? l.distance : Math.min(20, Math.max(3, Math.pow(Math.max(I, .01) / 0.05, 1 / Math.max(decay, .5))));
      e.alcance = alc;
      if (l.isDirectionalLight || l.isSpotLight) {
        _q.setFromMatrixPosition(l.target.matrixWorld);
        e.dir.copy(_q).sub(_p).normalize();
      }
      // visibilidad en planta: sólo si la luz se ha movido o su alcance ha crecido
      if (e.capa >= 0 && on && calculadas < maxVis && (e.visPos.distanceToSquared(_p) > 0.0225 || alc > e.visAlc * 1.25)) {
        const v = plano.visibilidad({ x: _p.x - plano.origen[0], z: _p.z - plano.origen[2], radio: Math.max(e.radio, .12), alcance: alc }, e.capa);
        e.visPos.copy(_p); e.visAlc = alc; e.sala = v.sala; e.llega = v.llega; calculadas++; cambio = 1; marcar(e);
      } else if (e.capa < 0 && !l.isDirectionalLight) e.sala = plano.salaEn(_p.x - plano.origen[0], _p.z - plano.origen[2]);
      const px = _p.x - plano.origen[0], py = _p.y - plano.origen[1], pz = _p.z - plano.origen[2];
      const fuera = px < 0 || pz < 0 || px > plano.ancho || pz > plano.fondo || py > plano.H + .75 || py < -.4;
      if (fuera || l.isDirectionalLight) e.sala = 0;
      poner(0, e.i, _p.x, _p.y, _p.z, alc);
      poner(1, e.i, r, g, b, decay);
      poner(2, e.i, e.dir.x, e.dir.y, e.dir.z, e.tipo);
      const cosI = l.isSpotLight ? Math.cos(l.angle * (1 - l.penumbra)) : 1, cosE = l.isSpotLight ? Math.cos(l.angle) : 0;
      poner(3, e.i, cosI, cosE, e.sala && e.capa >= 0 ? e.capa : -1, e.sala);
      poner(4, e.i, e.hueco, e.radio, e.techo ? -e.espec : e.espec, e.fSombra);     // brillo negativo: la lámpara se ve (ver motor.js)
      if (conCeldas) {
        const k = e.i * 12; rapidas[k] = _p.x; rapidas[k + 1] = _p.y; rapidas[k + 2] = _p.z; rapidas[k + 3] = alc;
        rapidas[k + 4] = r; rapidas[k + 5] = g; rapidas[k + 6] = b; rapidas[k + 7] = decay;
        rapidas[k + 8] = e.tipo | (e.sala << 2) | ((e.sala && e.capa >= 0 ? e.capa + 1 : 0) << 7) | ((e.hueco + 1) << 13);
        rapidas[k + 9] = cosE; rapidas[k + 10] = 1 / Math.max(cosI - cosE, .001); rapidas[k + 11] = empaquetar(e.dir);
      }
    }
    if (conCeldas && sucias.size && --espera <= 0) { espera = 12; repartirCeldas(); }
    // puertas y listas por sala
    for (const s of plano.salas) {
      const i = s ? s.i : 0; if (i >= MAX_SALAS) break;
      const cand = [];
      for (const e of entradas.values()) {
        if (!e.activa) continue;
        if (e.sala === i) { cand.push([e, e.lum * 4]); continue; }
        if (!i || !e.sala || !e.llega) continue;
        const v = e.llega[i]; if (v < 0.03) continue;
        const paso = (s.puerta ? s.puerta.abierta : 1) * (plano.salas[e.sala]?.puerta ? plano.salas[e.sala].puerta.abierta : 1);
        if (paso < 0.01) continue;
        const dx = Math.max((s.x0) - (e.pos.x - plano.origen[0]), 0, (e.pos.x - plano.origen[0]) - s.x1), dz = Math.max(s.z0 - (e.pos.z - plano.origen[2]), 0, (e.pos.z - plano.origen[2]) - s.z1);
        const dd = dx * dx + dz * dz; if (dd > e.alcance * e.alcance) continue;
        cand.push([e, e.lum * v * paso / (1 + dd * .15)]);
      }
      cand.sort((a, b) => b[1] - a[1]);
      const n = Math.min(cand.length, maxPorSala, LUCES_SALA), f = FILA_SALAS + i;
      poner(0, f, n, s?.sol ? 1 : 0, 0, 0);
      const p = s?.puerta;
      if (p && !plano.generico) poner(1, f, p.abierta, p.eje === 'x' ? 0 : 1, p.plano, plano.altoPuerta); else poner(1, f, 1, 0, 0, 0);
      for (let k = 0; k < LUCES_SALA; k++) d[((f * COLS_TEX) + 2 + (k >> 2)) * 4 + (k & 3)] = k < n ? cand[k][0].i : 0;
    }
    tex.needsUpdate = true;
    return cambio;
  }

  // dirección en 24 bits (octaedro), que un float de 32 guarda exacta
  function empaquetar(v) {
    const m = Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) || 1; let x = v.x / m, z = v.z / m;
    if (v.y < 0) { const a = x; x = (1 - Math.abs(z)) * (a >= 0 ? 1 : -1); z = (1 - Math.abs(a)) * (z >= 0 ? 1 : -1); }
    return Math.round((x * .5 + .5) * 4095) * 4096 + Math.round((z * .5 + .5) * 4095);
  }
  /** Elige las cuatro luces que más se notan en cada casilla de las salas que han cambiado. Donde dos se relevan pintan lo mismo, así que no se ve el corte. */
  function repartirCeldas() {
    const S = plano.S, vivas = []; for (const e of entradas.values()) if (e.activa) vivas.push(e);
    const mejor = [0, 0, 0, 0], peso = [0, 0, 0, 0];
    const meter = (i, w) => { if (w <= peso[3]) return; let k = 3; while (k > 0 && w > peso[k - 1]) { peso[k] = peso[k - 1]; mejor[k] = mejor[k - 1]; k--; } peso[k] = w; mejor[k] = i + 1; };
    for (let c = 0; c < nCeldas; c++) {
      const ss = salasDe[c]; if (!ss.length || !ss.some(s => sucias.has(s))) continue;
      const x = (c % plano.COLS + .5) * S + plano.origen[0], z = (((c / plano.COLS) | 0) + .5) * S + plano.origen[2];
      mejor.fill(0); peso.fill(0);
      for (const e of vivas) {
        if (e.tipo === TIPO.direccional || !e.sala) continue;
        const d2 = (e.pos.x - x) ** 2 + (e.pos.z - z) ** 2, a2 = e.alcance * e.alcance; if (d2 >= a2) continue;
        let v = 0;
        for (const s of ss) {
          if (s === e.sala) { v = 1; break; }
          const l = e.llega ? e.llega[s] : 0; if (l < .03) continue;
          v = Math.max(v, l * (plano.salas[s].puerta ? plano.salas[s].puerta.abierta : 1) * (plano.salas[e.sala]?.puerta ? plano.salas[e.sala].puerta.abierta : 1));
        }
        if (v < .01) continue;
        const f = 1 - (d2 / a2) ** 2; meter(e.i, e.lum * v * f * f / Math.pow(d2 + 1, (e.luz.decay ?? 2) / 2));
      }
      const sol = ss.some(s => plano.salas[s].sol) ? 128 : 0;
      for (let k = 0; k < 4; k++) celdas[c * 4 + k] = mejor[k] | (k ? 0 : sol);
    }
    mejor.fill(0); peso.fill(0); for (const e of vivas) if (!e.sala) meter(e.i, e.lum); fuera.set(...mejor);
    sucias.clear(); texCeldas.needsUpdate = true;
  }

  return {
    tex, entradas, rapidas, texCeldas, fuera, sucias,
    /** Mantiene al día la copia compacta (sólo la leen los niveles bajo y medio). */
    set conCeldas(v) { if (v && !conCeldas) { for (const s of plano.salas) sucias.add(s ? s.i : 0); espera = 0; } conCeldas = v; }, get conCeldas() { return conCeldas; }, adoptar, soltar, escanear, actualizar, poner, cambiadas,
    get lista() { return [...entradas.values()]; },
    set maxPorSala(n) { maxPorSala = n; }, get maxPorSala() { return maxPorSala; },
    /** ¿Quedan mapas de visibilidad por calcular? */
    pendientes() { let n = 0; for (const e of entradas.values()) if (e.capa >= 0 && e.activa && e.visPos.x > 1e8) n++; return n; },
    dispose() { for (const e of [...entradas.values()]) soltar(e); tex.dispose(); texCeldas.dispose(); },
  };
}
