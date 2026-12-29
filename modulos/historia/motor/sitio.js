// sitio.js · La S que recibe cada sitio (ver CONTRATO-SITIOS.md). Aquí se apunta lo que pide; motor.js lo pone en marcha.
// Funciona también sin página, en el horno: entonces solo cuentan las piezas, las luces y las zonas, y lo demás no hace nada.
import * as THREE from 'three';
import { Obra, PALETA, lineal, matriz, material, tejerMovil } from './obra.js';
import { GLSL, glslRayos, RAYOS_MAX } from './materia.js';
import { crearHaz, crearSombra, crearDestellos } from './efectos.js';
import { ponerLibelula } from './libelula.js';
import { crearMusgo } from './musgo.js';
import { crearMarNiebla } from './niebla.js';
import { crearCielo } from './cielo.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = t => t * t * (3 - 2 * t);
/** Azar con semilla: r() de 0 a 1, r.entre(a, b), r.entero(a, b), r.uno(lista), r.si(probabilidad). */
export function azar(semilla) {
  let h = 1779033703 ^ String(semilla).length; for (const c of String(semilla)) { h = Math.imul(h ^ c.codePointAt(0), 3432918353); h = h << 13 | h >>> 19; } let s = h >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.entre = (a, b) => a + r() * (b - a); r.entero = (a, b) => Math.floor(r.entre(a, b + 1)); r.uno = l => l[Math.floor(r() * l.length)]; r.si = p => r() < p; return r;
}

/** El papel donde van todas las láminas de un sitio: una sola textura. `lado`: un número (cuadrado) o [ancho, alto].
 *  Lleva el perfil de lo ya ocupado y pone cada lámina en el hueco más bajo donde quepa, contando lo que deja tapado: apenas se pierde sitio, vengan en el orden que vengan. */
class Papel {
  constructor(lado) { [this.ancho, this.alto] = Array.isArray(lado) ? lado : [lado, lado]; this.tope = this.alto; this.perfil = [{ x: 4, y: 4, w: this.ancho - 8 }]; this.c = null; }
  sitio(w0, h0) {
    const G = 6, w = Math.min(w0 + G, this.ancho - 8), h = h0 + G, P = this.perfil; let m = null;
    for (let i = 0; i < P.length && P[i].x + w0 + 4 <= this.ancho; i++) {
      let y = 0, falta = w, j = i, tapa = 0; for (; j < P.length && falta > 0; j++) { y = Math.max(y, P[j].y); falta -= P[j].w; } if (y + h0 + 4 > this.tope) continue;
      falta = w; for (let k = i; k < j; k++) { const a = Math.min(falta, P[k].w); tapa += (y - P[k].y) * a; falta -= P[k].w; }
      const p = y + h + tapa / w * 0.6; if (!m || p < m.p - 1e-6) m = { p, x: P[i].x, y };
    }
    if (!m) throw new Error(`no caben más láminas (${w0}×${h0})`);
    const n = [], b = m.x + w; for (const s of P) { const z = s.x + s.w; if (s.x === m.x) n.push({ x: m.x, y: m.y + h, w }); if (z <= m.x || s.x >= b) n.push(s); else if (z > b) n.push({ x: b, y: s.y, w: z - b }); }
    this.perfil = n.reduce((l, s) => { const u = l[l.length - 1]; if (u && u.y === s.y) u.w += s.w; else l.push({ ...s }); return l; }, []); return [m.x, m.y];
  }
  ctx() { if (!this.c) { this.c = document.createElement('canvas'); this.c.width = this.ancho; this.c.height = this.alto; this.g = this.c.getContext('2d', { willReadFrequently: true }); this.g.fillStyle = '#fff'; this.g.fillRect(0, 0, this.ancho, this.alto); } return this.g; }
  /** Con todo ya pintado, tira lo que sobra por abajo: en un sitio con cuatro carteles eran más de 30 MB en blanco. Devuelve cuántas veces cabe lo que queda en el alto de antes, que es lo que corrige el sombreador. */
  recorta() { const usa = Math.min(this.alto, Math.ceil((Math.max(...this.perfil.map(s => s.y)) + 4) / 64) * 64); if (!this.c || usa > this.alto * 0.85) return 1; const c = document.createElement('canvas'); c.width = this.ancho; c.height = usa; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(this.c, 0, 0); this.c.width = this.c.height = 1; this.c = c; this.g = g; this.tope = usa; return this.alto / usa; }
}

export function crearS({ ficha, motor = null, estado = {}, guardar = () => {}, respiro = async () => {}, progreso = () => {} }) {
  const vivo = !!motor, obra = new Obra({ finura: ficha.finura ?? 0.5, celda: ficha.celda ?? 30 }), papel = new Papel(ficha.papel ?? 2048);
  const R = { obra, papel, moviles: [], vivas: [], usables: [], zonas: [], sondeos: [], propios: [], oidos: new Map(), pantallas: [], tareas: new Set(), asientos: [], fondos: [], niebla: null, salidas: [], flotantes: [], grupos: { base: { v: 1, a: 1, s: 1 } }, haces: [], sombras: [], alAcabar: [], rayos: [], huecos: [], figuras: [], alumbra: null, alPisar: null, alTrasladar: [], alLuz: [], horneados: 0 };
  const nada = () => {}, S = { ficha, paleta: PALETA, estado, guardar, glsl: (ficha.faro ? '#define FARO\n' : '') + (ficha.rayos ? GLSL + glslRayos(Math.min(ficha.rayos, RAYOS_MAX)) : GLSL), uniformes: motor?.uniformes ?? {}, ruido: motor?.ruido ?? null, calidad: motor?.calidad ?? 'alto', azar, respiro, progreso, lineal, matriz, THREE, horno: !vivo };

  // ——— geometría ———
  S.pieza = (g, m, op = {}) => obra.pieza(g, m, op); S.cristal = (g, op = {}) => obra.cristal(g, op); S.choque = (g, op = {}) => obra.choque(g, op);
  S.movil = (g, m, op = {}) => {
    const partes = Array.isArray(g) ? g : [[g, m]]; if (Array.isArray(g) && m && !op.en && (m.en || m.choca !== undefined || m.zona || m.flota)) op = m;
    const grupo = new THREE.Group(); matriz(op.en).decompose(grupo.position, grupo.quaternion, grupo.scale); grupo.userData.zona = op.zona || ''; grupo.choca = !!op.choca; grupo.brillo = 1; grupo.tinte = null; grupo.nombre = op.id || '';
    const hor = op.hornea ? { n: ++R.horneados, M0: matriz(op.en), grupo } : null; if (hor) for (const [q, mt, en, o] of partes) { const l = matriz(en); obra.pieza(q, mt, { en: new THREE.Matrix4().multiplyMatrices(hor.M0, l), local: l, movil: hor, choca: false, fino: o?.fino ?? op.fino, sombra: o?.sombra ?? op.sombra, zona: op.zona }); }
    if (vivo) { const r = { grupo, partes, op, hor, mat: null, choque: null, sonda: 0 }; R.moviles.push(r); if (op.flota) R.flotantes.push({ g: grupo, vel: V3(), giro: V3(), radio: op.radio ?? 0.25, q0: grupo.quaternion.clone(), quieto: false, k: Math.random() * 9 }); } else if (!hor) for (const [q, mt] of partes) obra.grupo(material(mt).grupo);
    return grupo;
  };
  /** Un personaje articulado, en una o dos llamadas de dibujo. `raiz`: Object3D con sus huesos colgando; lo que se ve va en `hueso.userData.partes = [[geometría, material, en], …]` (o en mallas con `userData.m`, su material).
   *  Mueve los huesos como quieras: se leen en cada fotograma. `hueso.userData.brillo` y `.tono` valen 1 si no se tocan; un hueso con `visible = false` no se ve. `sombra`: radio de la mancha del suelo; `choca`: { r, alto }. */
  S.figura = (raiz, { zona = '', radio = 1, sombra = 0, fuerzaSombra = 0.5, choca = null, ojo = 0.5 } = {}) => {
    const f = { raiz, zona, radio, ojo, visible: true, huesos: [], sombra: null, tope: null }; raiz.traverse(o => { let p = o.userData.partes; if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && !o.userData.queda) { if (!p && o.isMesh && o.userData.m) p = [[o.geometry, o.userData.m, null]]; o.isMesh = o.isLine = o.isPoints = o.isSprite = false; } if (p?.length) f.huesos.push({ o, partes: p }); });
    if (vivo) { R.figuras.push(f); if (sombra) { f.sombra = S.sombra(sombra, fuerzaSombra); f.sombra.fuerza0 = fuerzaSombra; } if (choca) f.tope = S.movil([[new THREE.CylinderGeometry(choca.r, choca.r, choca.alto, 12).translate(0, choca.alto / 2 + (choca.y || 0), 0), 'goma']], null, { choca: true, invisible: true }); } else for (const h of f.huesos) for (const [, m] of h.partes) obra.grupo(material(m).grupo); return f;
  };
  /** Material con dibujo: `pintar(ctx, w, h)` en píxeles. La geometría lo recibe por su `uv` (0,0 abajo a la izquierda). */
  S.lamina = (w, h, pintar, extra = {}) => {
    const [x, y] = papel.sitio(w, h), A = papel.ancho, L = papel.alto; if (vivo) { const g = papel.ctx(); g.save(); g.beginPath(); g.rect(x - 2, y - 2, w + 4, h + 4); g.clip(); g.translate(x, y); if (extra.color) { g.fillStyle = extra.color; g.fillRect(-2, -2, w + 4, h + 4); } pintar(g, w, h); g.restore(); }
    return { rugosidad: 0.9, ...extra, color: extra.tinte ?? '#ffffff', lamina: { sitio: [(x + 0.5) / A, (y + h - 0.5) / L, (w - 1) / A, -(h - 1) / L], x, y, w, h } };
  };
  const plano = (a, h, doblado = 0) => { const g = new THREE.PlaneGeometry(a, h, doblado ? 6 : 1, 1); if (doblado) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, doblado * (1 - Math.pow(p.getX(i) / a * 2, 2))); g.computeVertexNormals(); } return g; };
  /** Cartel o papel con texto. en: centro; mira a +Z. */
  S.rotulo = ({ texto, ancho = 0.6, alto = 0.2, en, color = '#e9e2ff', fondo = '#1c1436', letra = '600 {}px "Exo 2", system-ui, sans-serif', px = 220, brillo = 0, zona, tam = 0.62, marco = 0, dobla: d = 0, alinea = 'center', mate = {} }) => {
    const w = Math.max(24, Math.min(900, Math.round(ancho * px))), h = Math.max(16, Math.min(900, Math.round(alto * px))), lineas = String(texto).split('\n');
    const m = S.lamina(w, h, g => { if (fondo) { g.fillStyle = fondo; g.fillRect(-2, -2, w + 4, h + 4); } if (marco) { g.strokeStyle = color; g.lineWidth = Math.max(1.5, w * 0.006); g.strokeRect(w * 0.025, w * 0.025, w * 0.95, h - w * 0.05); } let t = h * tam / lineas.length; g.textBaseline = 'middle'; g.textAlign = alinea; const pon = () => { g.font = letra.replace('{}', t.toFixed(1)); }; pon(); const mx = Math.max(...lineas.map(l => g.measureText(l).width)); if (mx > w * 0.9) { t *= w * 0.9 / mx; pon(); } g.fillStyle = color; lineas.forEach((l, i) => g.fillText(l, alinea === 'center' ? w / 2 : w * 0.05, h / 2 + (i - (lineas.length - 1) / 2) * t * 1.28)); }, { brillo, rugosidad: 0.85, ...mate });
    S.pieza(plano(ancho, alto, d), m, { en, zona, choca: false, fino: 9, sombra: false });
  };
  S.pantalla = ({ ancho, alto, en, pintar, cadaMs = 250, px = 220, brillo = 1.1, zona, mate = {} }) => { const w = Math.round(ancho * px), h = Math.round(alto * px), m = S.lamina(w, h, (g, a, b) => pintar(g, a, b, 0), { brillo, rugosidad: 0.25, ...mate }); S.pieza(plano(ancho, alto), m, { en, zona, choca: false, fino: 9, sombra: false }); const p = { m: m.lamina, pintar, cada: cadaMs / 1000, t: 0, en: matriz(en), activa: true, repinta: false }; R.pantallas.push(p); return p; };
  /** Las pantallas del sitio, por si una lámina con otra forma quiere repintarse como ellas: { m, pintar, cada, t, en, activa, repinta }. */
  S.pantallas = R.pantallas;
  S.propio = (o, op = {}) => { if (!vivo) return o; o.userData.zona = op.zona || ''; R.propios.push(o); if (op.cubre) o.traverse(x => { x.renderOrder = -50 + (x.renderOrder % 10); x.frustumCulled = false; x.userData.cubre = true; }); return o; };

  // ——— luz ———
  S.luz = ({ x = 0, y = 0, z = 0, color = '#fff1dc', fuerza = 1, alcance = 8, grupo = 'base', radio = 0.1, cono = null, hacia = [0, -1, 0], sinSombra = false, lejos = false }) => { const h = V3(...hacia).normalize(); obra.luces.push({ clase: 'luz', x, y, z, rgb: lineal(color), fuerza, alcance, g: obra.grupo(grupo), radio, sinSombra, ...(lejos ? { lejos } : {}), ...(cono ? { cono: [Math.cos(cono[1]), Math.cos(cono[0])], hacia: [h.x, h.y, h.z] } : {}) }); R.grupos[grupo] ||= { v: 1, a: 1, s: 1 }; };
  S.sol = ({ dir, color = '#fff4dc', fuerza = 2, grosor = 1, grupo = 'base' }) => { const d = V3(...(Array.isArray(dir) ? dir : [dir.x, dir.y, dir.z])).normalize(); obra.luces.push({ clase: 'sol', dir: [d.x, d.y, d.z], rgb: lineal(color), fuerza, grosor, g: obra.grupo(grupo) }); R.grupos[grupo] ||= { v: 1, a: 1, s: 1 }; if (vivo) { motor.uniformes.uSolDir.value.copy(d); motor.uniformes.uSolColor.value.set(...lineal(color)).multiplyScalar(fuerza); } };
  S.ambiente = ({ cielo = '#8f7bff', suelo = '#2a2140', fuerza = 0.5, grupo = 'base', minimo = null }) => { obra.luces.push({ clase: 'ambiente', cielo: lineal(cielo), suelo: lineal(suelo), fuerza, g: obra.grupo(grupo) }); R.grupos[grupo] ||= { v: 1, a: 1, s: 1 }; if (vivo) { motor.uniformes.uAmbCielo.value.set(...lineal(cielo)).multiplyScalar(fuerza); motor.uniformes.uAmbSuelo.value.set(...lineal(suelo)).multiplyScalar(fuerza); if (minimo != null) motor.uniformes.uAmbMin.value.set(...lineal(cielo)).multiplyScalar(minimo); } };
  S.luzViva = o => { const l = { x: 0, y: 0, z: 0, fuerza: 1, alcance: 6, color: '#fff1dc', ...o, k: 0 }; l.rgb = lineal(l.color); R.vivas.push(l); return l; };
  S.luces = { poner(g, v, seg = 0.6) { const q = R.grupos[g] ||= { v: 1, a: 1, s: 1 }; q.a = v; q.s = seg; if (seg <= 0) q.v = v; }, vale: g => R.grupos[g]?.v ?? 0 };
  S.niebla = o => { R.niebla = o; if (vivo) motor.niebla(o); }; S.exposicion = (min, max) => { R.expo = [min, max]; };
  S.haz = (o, op = {}) => { if (!vivo) return new THREE.Group(); const h = crearHaz(o, motor.uniformes, motor.ruido); matriz(op.en).decompose(h.position, h.quaternion, h.scale); h.userData.zona = op.zona || ''; R.haces.push(h); R.propios.push(h); return h; };
  S.sombra = (radio, fuerza) => { const s = crearSombra(radio, fuerza); if (vivo) R.propios.push(s); return s; };
  S.faro = o => { if (vivo) motor.faro(o); };
  /** Un rayo de sol suelto: alumbra de lleno lo que toca y se corta donde choca. Pide `rayos: n` (hasta 6) en la ficha.
   *  `desde` y `dir` son tuyos: muévelos cuando quieras. `corta(r)`: distancia a la que choca, si no lo puede saber el motor. `rebote`: luz que devuelve lo que toca. Cada fotograma deja en `toca` dónde da: { d, punto, normal, movil, cuerpo }. */
  S.rayo = ({ desde, dir, hacia = null, radio = 0.3, abre = 0.0113, largo = 80, color = '#fff0dd', fuerza = 4, activo = true, corta = null, cuerpo = true, rebote = 0, alcance = 7 }) => {
    const r = { desde: V3(desde.x, desde.y, desde.z), dir: V3(0, 0, -1), radio, abre, largo, fuerza, activo, corta, cuerpo, rebote, luz: null, toca: { d: 0, punto: V3(), normal: V3(0, 1, 0), movil: null, cuerpo: false }, get color() { return r._c; }, set color(c) { r._c = c; r.rgb = [...lineal(c)]; }, mira(p) { r.dir.set(p.x - r.desde.x, p.y - r.desde.y, p.z - r.desde.z).normalize(); return r; } };
    r.color = color; if (dir) r.dir.set(dir.x, dir.y, dir.z).normalize(); else if (hacia) r.mira(hacia); if (!ficha.rayos) throw new Error(`«${ficha.id}» usa S.rayo: ponle rayos: n en la ficha`); if (R.rayos.length >= Math.min(ficha.rayos, RAYOS_MAX)) throw new Error(`no caben más de ${Math.min(ficha.rayos, RAYOS_MAX)} rayos`);
    R.rayos.push(r); if (rebote) r.luz = S.luzViva({ fuerza: 0, alcance, color }); return r;
  };
  /** Luz tuya para lo que se mueve y para el ojo: `f(p, amb, dir)` llena los seis colores (+x −x +y −y +z −z) y la dirección, y devuelve true. */
  S.alumbra = f => { R.alumbra = f; };
  /** Luz horneada en un punto, para lo que pintes con tu propio material: llena seis colores (Vector3: +x −x +y −y +z −z) y la dirección (Vector4). */
  S.luzEn = (p, amb, d) => { if (vivo) return motor.luzEn(p, amb, d); for (const a of amb) a.set(0.4, 0.4, 0.45); d?.set(0, 1, 0, 0.2); return amb; };
  /** Cuando la luz ya está: `f({ obra, luz })`, antes del primer dibujo. Para llevar la luz horneada de una pieza a un dibujo propio (ejemplo: la hierba de sitios/casa/hierba.js). */
  S.alLuz = f => { R.alLuz.push(f); };
  /** Andar tuyo: `f(dt, o, c)` mueve `c.pos` y `c.vel`, gira `c.base` si el suelo se curva y dice si pisa (`c.enSuelo`, `c.rapidez`). null: el de siempre. */
  S.andares = f => { if (vivo) { motor.capitan.andares = f; motor.capitan.girada = !!f; if (!f) motor.capitan.base.identity(); } };
  /** Aviso de cada pisada: `f({ quien: 'capitan' | 'gato', en, yaw, pie: −1 | 1, fuerza, suelo })`. Para dejar huellas propias. */
  S.alPisar = f => { R.alPisar = f; };
  /** Lleva al capitán de un sitio a otro que se ve igual, en plena marcha y sin que se note: `de` y `a` son la misma pieza en los dos sitios ({ x, y, z, ry } o Matrix4). El gato va con él, o se le pone al lado si se había quedado atrás. */
  S.traslada = ({ de, a }) => vivo && motor.traslada(new THREE.Matrix4().multiplyMatrices(matriz(a), matriz(de).clone().invert()));
  /** Para lo que tenga que seguir al capitán en un traslado: `f(T, dondeEstaba)`. */
  S.alTrasladar = f => { R.alTrasladar.push(f); };
  /** Para los pies del capitán (sigue mirando). Quien ata, desata. */
  S.atar = si => { if (vivo) motor.atado = !!si; };
  S.manda = f => { if (vivo) motor.manda = f ? { f, dx: 0, dy: 0, v: { x: 0, y: 0, dx: 0, dy: 0 } } : null; }; S.campo = (grados, seg = 0.6) => { if (vivo) motor.campo(grados, seg); };
  /** Quita o pone el aire en marcha: sin él, todo suena sordo y se oye la respiración del casco. */
  S.vacio = si => { if (vivo) motor.sonido.vacio(!!si); };
  S.pisa = d => R.alPisar?.(d); S.tiempo = () => motor?.tiempo ?? 0;
  /** Cosas ya hechas que sirven en más de un sitio. En el horno no pintan nada. */
  S.libelula = op => ponerLibelula(S, op);
  S.cielo = o => { if (!vivo) return null; const c = crearCielo(o, motor.uniformes); S.propio(c.grupo, { cubre: true }); return c; };
  S.marNiebla = (o, op = {}) => { if (!vivo) return { luz: 0 }; return S.propio(crearMarNiebla(o, motor.uniformes, motor.ruido), op); };
  S.musgo = (o, op = {}) => { if (!vivo) return { cargas: [], matas: o.matas, carga: 0, alumbra: nada, llena: nada, paso: nada }; const m = S.propio(crearMusgo(o, motor), op); R.tareas.add(m); return m; };
  S.destellos = (n, color, op = {}) => { if (!vivo) return { pon: nada }; return S.propio(crearDestellos(n, color), op); };

  // ——— zonas y límites ———
  S.zona = (id, o) => { const c = o.caja, z = { id, eco: 0.25, exterior: false, ...o, a: V3(...c[0]), b: V3(...c[1]) }; z.vol = (z.b.x - z.a.x) * (z.b.y - z.a.y) * (z.b.z - z.a.z); R.zonas.push(z); return z; };
  /** Una rejilla de sondas de luz aparte de las zonas, para lo que se mueve en un rincón pequeño de una zona enorme. No cambia qué se dibuja ni dónde se está. */
  S.sondeo = (caja, op = {}) => { R.sondeos.push({ caja, exterior: !!op.exterior }); };
  /** Un hueco entre dos zonas (puerta, ventana, escotilla). Con ellos, cada fotograma solo se dibujan las zonas que se ven de verdad. `en`: su centro, mirando a ±Z; `abierto()`: false si algo lo tapa del todo. */
  S.hueco = ({ entre: [a, b], en, ancho = 1, alto = 2.2, abierto = null }) => { const M = matriz(en), x = ancho / 2 + 0.06, y = alto / 2 + 0.06, h = { a, b, abierto, centro: V3().setFromMatrixPosition(M), cerca: (Math.hypot(ancho, alto) / 2 + 0.45) ** 2, esquinas: [[-x, -y], [x, -y], [x, y], [-x, y]].map(([i, j]) => V3(i, j, 0).applyMatrix4(M)) }; R.huecos.push(h); return h; };
  S.limite = o => { const l = o && { ...o, centro: V3(o.centro.x, o.centro.y, o.centro.z) }; if (vivo) motor.capitan.limite = l; return l; };
  S.gravedad = (g, seg = 0) => { if (vivo) motor.gravedad(g, seg); };

  // ——— usar cosas ———
  S.usar = o => { const u = { radio: 1.7, mantener: 0, activo: true, cuando: null, tol: 0.34, ...o, k: 0 }; if (u.en && !u.en.isObject3D && !u.en.isVector3 && !u.en.isMatrix4) u.en = V3(u.en.x, u.en.y, u.en.z); if (vivo) R.usables.push(u); return u; };
  S.quitar = u => { const i = R.usables.indexOf(u); if (i >= 0) R.usables.splice(i, 1); };
  S.nota = ({ id, en, titulo, texto, firma, boton, radio = 1.6, texto_accion = 'Leer la nota', alLeer = null, zona, papel: hoja = null }) => {
    if (hoja) S.pieza(plano(hoja.ancho ?? 0.15, hoja.alto ?? 0.2, 0.004), { tipo: 'papel', color: hoja.color ?? '#efe6d2', rugosidad: 0.95, dosCaras: true, translucido: 0.3 }, { en: hoja.en ?? en, choca: false, zona, fino: 9 });
    const u = S.usar({ id, en: en?.isMatrix4 ? V3().setFromMatrixPosition(en) : en, radio, texto: texto_accion, async hacer() { S.emitir('nota', { id, titulo, texto }); await motor.leer({ titulo, texto, firma, boton }); alLeer?.(); } }); return u;
  };
  S.salida = ({ en, radio = 2, texto = 'Volver a la Libélula', cuando = null }) => { const u = S.usar({ id: 'salida', en, radio, texto, cuando, hacer() { motor.salir(); } }); R.salidas.push(u); return u; };
  S.asiento = ({ id, en, mira = null, texto = 'Sentarse', radio = 1.7, alto = 0.78, alSentarse = null, alLevantarse = null }) => {
    if (Array.isArray(mira)) mira = V3(...mira); const obj = en?.isObject3D ? en : null, base = obj ? V3(0, alto, 0) : V3(en.x, en.y + alto, en.z), a = { id, objeto: obj, punto(p) { p.copy(base); if (obj) obj.localToWorld(p); return p; }, gira: obj ? q => { obj.getWorldQuaternion(q); const e = giroSolo(q); return e; } : null, alLevantarse() { S.emitir('levantarse', { id }); alLevantarse?.(); } };
    const u = S.usar({ id, en: obj || V3(en.x, en.y + 0.25, en.z), radio, texto, margen: 0.75, cuando: () => !motor.capitan.sentado, hacer() { if (mira) { const p = a.punto(V3()), m = mira.isObject3D ? mira.getWorldPosition(V3()) : mira; motor.mirarA(...motor.rumbo(m.x - p.x, m.y - p.y, m.z - p.z), 0.6); } motor.capitan.sienta(a); S.emitir('sentarse', { id }); alSentarse?.(); } }); u.asiento = a; R.asientos.push(a); return u;
  };
  S.escala = ({ abajo, arriba, texto = 'Trepar', hacia = null, radio = 1.5, alSoltar = null, id = 'escala' }) => {
    const A = V3(abajo.x, abajo.y, abajo.z), B = V3(arriba.x, arriba.y, arriba.z), h = hacia ? V3(hacia.x, 0, hacia.z).normalize() : V3(0, 0, -1), e = { abajo: A, arriba: B, hacia: h, k: 0, alSoltar };
    for (const [p, t] of [[V3(A.x, A.y + 1.35, A.z).addScaledVector(h, 0.2), texto], [V3(B.x, B.y + 0.35, B.z).addScaledVector(h, 0.1), 'Bajar por la escala']]) S.usar({ id, en: p, radio, texto: t, cuando: () => motor.capitan.modo === 'andar', hacer() { motor.capitan.trepa(e); if (p.y > A.y + 2) motor.mirarA(motor.capitan.yaw, -0.9, 0.5); } }); return e;
  };
  S.puerta = ({ id = 'puerta', en, ancho = 1, alto = 2.1, grueso = 0.07, tipo = 'corredera', material: mt = 'casco', cerrada = null, sola = false, texto = 'Abrir la puerta', textoCerrar = 'Cerrar la puerta', zona, partes = null, sonido = 'metal', velocidad = 1.6, abierta = false, alAbrir = null }) => {
    const M = matriz(en), base = V3().setFromMatrixPosition(M), q = new THREE.Quaternion().setFromRotationMatrix(M), dx = V3(1, 0, 0).applyQuaternion(q), hojas = [], hacer = (w, x, gozne) => { const g = new THREE.BoxGeometry(w, alto, grueso); g.translate(gozne ? w / 2 : 0, alto / 2, 0); const m = S.movil(partes ? partes(w, alto, x) : [[g, mt]], null, { en: { x: 0, y: 0, z: 0 }, choca: true, zona, id }); m.quaternion.copy(q); m.position.copy(base).addScaledVector(dx, x); hojas.push({ m, x }); };
    if (tipo === 'doble') { hacer(ancho / 2, -ancho / 4); hacer(ancho / 2, ancho / 4); } else if (tipo === 'batiente') hacer(ancho, -ancho / 2, true); else hacer(ancho, 0);
    const p = { id, k: abierta ? 1 : 0, a: abierta ? 1 : 0, cerrada, hojas, centro: base.clone().add(V3(0, 1.2, 0)), get abierta() { return p.a > 0.5; }, abrir() { if (p.a < 1) { p.a = 1; motor?.sonido.golpe({ tipo: sonido, en: p.centro, fuerza: 0.8 }); S.emitir('puerta', { id, abierta: true }); alAbrir?.(); } }, cerrar() { if (p.a > 0) { p.a = 0; motor?.sonido.golpe({ tipo: sonido, en: p.centro, fuerza: 0.6 }); S.emitir('puerta', { id, abierta: false }); } },
      paso(dt) { if (sola && !p.cerrada) { const c = motor.capitan.pos, d = Math.hypot(c.x - base.x, c.z - base.z) + Math.abs(c.y - base.y) * 0.5; if (d < 2.1) p.abrir(); else if (d > 3.2) p.cerrar(); } if (p.k === p.a) return; p.k = p.a > p.k ? Math.min(p.a, p.k + dt * velocidad) : Math.max(p.a, p.k - dt * velocidad); p.pon(); },
      pon() { const k = suave(p.k); hojas.forEach((h, i) => { if (tipo === 'batiente') { h.m.quaternion.copy(q).multiply(giro.setFromAxisAngle(ejeY, k * 1.75)); } else h.m.position.copy(base).addScaledVector(dx, h.x + (tipo === 'doble' ? (i ? 1 : -1) * ancho * 0.48 : ancho * 0.98) * k); }); } };
    p.pon(); if (vivo) { R.tareas.add(p); if (!sola || cerrada) p.usar = S.usar({ id, en: p.centro, radio: 1.9, texto, tol: 0.5, cuando: () => !(sola && !p.cerrada), get texto_() { return ''; }, hacer() { if (p.cerrada) { motor.aviso(typeof p.cerrada === 'function' ? p.cerrada() : p.cerrada); motor.sonido.golpe({ tipo: sonido, en: p.centro, fuerza: 0.4 }); S.emitir('puerta-cerrada', { id }); } else p.abierta ? p.cerrar() : p.abrir(); } }); if (p.usar) Object.defineProperty(p.usar, 'texto', { get: () => p.abierta ? textoCerrar : texto, set() {} }); } return p;
  };
  S.objeto = ({ id, partes, en, texto = 'Cogerlo', titulo = '', nota = '', llevar = false, textoLlevar = 'Guardarlo', textoDejar = 'Dejarlo', radio = 1.6, zona, tam = null, alSoltar = null, alLlevar = null, alCoger = null, flota = false, cerca = 0.5, inclina = 0.15 }) => {
    const g = S.movil(partes, null, { en, zona, flota, id }), o = { id, grupo: g, titulo, nota, llevar, cerca, tam, inclina, casa: null, enMano: false, llevado: false, textoLlevar, textoDejar, alSoltar() { S.emitir('soltar', { id }); alSoltar?.(o); }, alLlevar() { S.emitir('llevar', { id }); alLlevar?.(o); } };
    o.usar = S.usar({ id, en: g, radio, texto, cuando: () => !o.enMano && !o.llevado && g.visible, hacer() { S.emitir('coger', { id }); alCoger?.(o); motor.coger(o); } }); return o;
  };

  // ——— hablar con la historia ———
  S.emitir = (evento, d = {}) => { if (vivo) motor.emite('sitio', { sitio: ficha.id, evento, ...d }); };
  S.oir = (n, f) => { let l = R.oidos.get(n); if (!l) R.oidos.set(n, l = []); l.push(f); }; S.aviso = t => { if (vivo) motor.aviso(t); };
  S.cada = f => { const t = { paso: f }; R.tareas.add(t); return () => R.tareas.delete(t); };
  /** Mueve un número de a a b en `seg` segundos. Promesa. */
  S.anima = (seg, f, curva = suave) => new Promise(ok => { if (!vivo) return ok(); let t = 0; const q = { paso(dt) { t += dt / Math.max(seg, 1e-3); f(curva(lim(t)), lim(t)); if (t >= 1) { R.tareas.delete(q); ok(); } } }; R.tareas.add(q); });
  S.espera = seg => S.anima(seg, nada); S.alAcabar = f => R.alAcabar.push(f);
  S.sonido = vivo ? { tono: o => motor.sonido.tono(o), campana: o => motor.sonido.campana(o), golpe: o => motor.sonido.golpe(o), ruido: o => motor.sonido.ruido(o), fondo: o => { const f = motor.sonido.fondo(o); R.fondos.push(f); return f; }, musica: o => motor.sonido.musica(o), maullido: o => motor.sonido.maullido(o), ronroneo: o => motor.sonido.ronroneo(o) } : { tono: nada, campana: nada, golpe: nada, ruido: nada, fondo: () => ({ fuerza: nada, para: nada }), musica: nada, maullido: nada, ronroneo: nada };
  /** Quién está hablando ahora mismo (el `quien` que se le pasó a la conversación), o null. */
  S.quienHabla = () => { const h = motor?.hud.habla; return h && !h.fin ? h.quien : null; }; /** Saca una bola de radio `r` de paredes y muebles: mueve `p` y dice si tocaba algo. */ S.saca = (p, r, n = V3()) => !!(vivo && motor.sitio?.choques.saca(p, r, n)); S.sueloEn = (x, y, z, baja = 3) => { if (!vivo || !motor.sitio) return y; const g = motor.sitio.choques.rayo(x, y, z, 0, -1, 0, baja); return g ? g : null; };
  S.capitan = vivo ? motor.quien : { pos: V3(), vel: V3(), mira: V3(0, 0, -1), sentado: false }; S.camara = motor?.camara; /** ¿Lleva el capitán la linterna encendida? */ S.linterna = () => !!motor?.conLinterna; return { S, R };
}
const giro = new THREE.Quaternion(), ejeY = V3(0, 1, 0), eu = new THREE.Euler(0, 0, 0, 'YXZ');
/** De un giro cualquiera, solo lo que inclina: el capitán sigue mirando a donde quiera, y la silla lo mece. */
function giroSolo(q) { eu.setFromQuaternion(q, 'YXZ'); const y = eu.y; eu.y = 0; const r = giro.setFromEuler(eu).clone(), a = new THREE.Quaternion().setFromAxisAngle(ejeY, y); return q.copy(a).multiply(r).multiply(a.invert()); }
