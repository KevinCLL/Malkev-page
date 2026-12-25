//# allFunctionsCalledOnLoad
// Visibilidad por salas: lo que no se ve desde aquí no se dibuja.
//
// Three solo descarta lo que cae fuera del encuadre; los tabiques no tapan nada, así que desde el pasillo se
// dibujaban a la vez los 300 libros, el cine entero y las Kallax. Aquí se reparten las piezas de la escena por
// salas y se pasan tres cribas:
//
//   1. puerta cerrada: la sala de detrás se apaga entera;
//   2. puerta abierta: de la sala de detrás solo se dibuja lo que cae dentro del hueco de la puerta, visto desde la
//      cámara. La cuenta se hace en planta, con ángulos alrededor de la cámara: es barata y vale igual para el
//      reflejo del suelo, que mira desde el mismo sitio pero hacia arriba;
//   3. el exterior (cielo, planeta, lo que pase volando) solo se dibuja si hay una ventana a la vista.
//
// - Se apaga con `layers` malla a malla, no con `visible`: así no se pisa lo que cada módulo haga con su `visible`
//   y las luces siguen contando (si cambiara su número, Three recompilaría los shaders de toda la nave).
// - Lo que tapa una pared en una sala con la puerta abierta conserva la capa de las sombras: su sombra puede verse.
// - Lo que toca dos salas, o asoma por el hueco de una puerta, se dibuja siempre. De la estructura solo entra lo que
//   queda claramente por dentro.
// - Lo que se mueve de sala en sala lleva `userData.movil = true` en la raíz (o en el grupo que contiene a varios,
//   como la tripulación): se mira su posición y se apaga cuando no se ve.
// - Quien necesite la nave entera encendida (hornear luces, verla desde fuera) llama a M.visibilidad.pausar() y al
//   terminar a M.visibilidad.reanudar().

const PREAVISO = 3.4;       // m: se enciende antes de que la puerta empiece a abrirse (a 2,6 m)
const RENDIJA = .012;       // m: a partir de aquí la puerta cuenta como abierta
const HOLGURA = .09;        // rad: lo que la cámara puede girar entre esta cuenta y el dibujo (cabeceo, balanceo)
const RECIENTE = 900;       // ms: ve() sigue diciendo que sí un momento, para no parar y arrancar cosas al girar la cabeza
const SOMBRAS = 1 << 31;    // la capa con la que la iluminación marca lo que da sombra
const MOVILES = new Set(['tripulacion', 'cuerpo-fps:cuerpo']);
const PI2 = Math.PI * 2;

export function crearVisibilidad({ M }) {
  const { THREE: T, scene, player } = M;
  const salas = Object.values(M.rooms || {});
  const S = M.tile || 1.5;
  if (!scene || !salas.length) return null;

  const en = (x, z, m = 0) => salas.find(r => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m) || null;
  const barco = M.layout?.ship || { x: 0, z: 0, width: 67.5, depth: 24 };

  /* ---------- puertas: las hojas llevan userData.s = ±1 ---------- */
  const puertas = [];
  {
    const hojas = scene.children.filter(o => o.isMesh && Math.abs(o.userData?.s) === 1);
    for (const o of hojas) {
      const p = o.geometry?.parameters || {}, eje = (p.width || 0) > (p.depth || 0) ? 'x' : 'z';
      if (puertas.some(d => d.hojas.includes(o))) continue;
      // las hojas se deslizan a lo largo de su eje: el centro del hueco es el punto medio con su pareja (la más cercana)
      const largo = q => Math.abs(eje === 'x' ? q.position.x - o.position.x : q.position.z - o.position.z);
      const par = hojas.filter(q => q.userData.s === -o.userData.s && Math.abs(eje === 'x' ? q.position.z - o.position.z : q.position.x - o.position.x) < .05
        && largo(q) < S * 4 && !puertas.some(d => d.hojas.includes(q))).sort((a, b) => largo(a) - largo(b))[0];
      if (!par) continue;
      const cx = (o.position.x + par.position.x) / 2, cz = (o.position.z + par.position.z) / 2;
      const a = eje === 'x' ? en(cx, cz - S) : en(cx - S, cz), b = eje === 'x' ? en(cx, cz + S) : en(cx + S, cz);
      // el hueco son dos casillas a lo ancho y una de fondo, con las hojas en medio
      const [lx, lz] = eje === 'x' ? [S, S / 2] : [S / 2, S];
      puertas.push({ cx, cz, eje, hojas: [o, par], a, b, x0: cx - lx, x1: cx + lx, z0: cz - lz, z1: cz + lz, p: eje === 'x' ? [cx - S, cz, cx + S, cz] : [cx, cz - S, cx, cz + S] });
    }
  }
  // La nave coloca las hojas en cada fotograma según el jugador y después la tripulación abre las suyas, así que
  // `position` puede no ser la definitiva a estas alturas: también se mira dónde se dibujó la hoja la última vez
  // (matrixWorld; las hojas cuelgan directamente de la escena).
  const abierta = d => {
    const o = d.hojas[0], m = o.matrixWorld.elements;
    const sep = Math.max(Math.abs(d.eje === 'x' ? o.position.x - d.cx : o.position.z - d.cz), Math.abs(d.eje === 'x' ? m[12] - d.cx : m[14] - d.cz)) - S / 2;
    if (Math.abs(sep - (d.sep ?? sep)) > .002) enMarcha = performance.now(); d.sep = sep;
    return sep > RENDIJA || Math.hypot(player.x - d.cx, player.z - d.cz) < PREAVISO;
  };
  let enMarcha = -1e9;
  // sin puertas reconocibles no se puede saber qué tapa qué: mejor no apagar nada
  const fiable = puertas.length >= 5 && puertas.every(d => d.a && d.b);

  /* ---------- ventanas ---------- */
  // Por dónde se ve el exterior: el canto interior de cada ventanal. El puente (que además tiene claraboya), la
  // esclusa y el camarote (con los suyos propios) cuentan enteros.
  const conCielo = new Set(['camarote', 'esclusa', M.layout?.skylight?.room, ...(M.layout?.hatches || []).map(h => h.room)].filter(Boolean)), ventanas = new Map();
  for (const w of M.layout?.windowList || []) {
    if (!ventanas.has(w.room)) ventanas.set(w.room, []);
    const c = w.cara || w.face || '';
    ventanas.get(w.room).push(c === '+x' ? [w.x0, w.z0, w.x0, w.z1] : c === '-x' ? [w.x1, w.z0, w.x1, w.z1] : c === '+z' ? [w.x0, w.z0, w.x1, w.z0] : [w.x0, w.z1, w.x1, w.z1]);
  }
  const sabeVentanas = ventanas.size > 0;

  /* ---------- reparto de la escena ---------- */
  const FUERA = '*', SIEMPRE = '';
  const casa = new WeakMap();          // malla → id de su sala, SIEMPRE o FUERA
  const de = new Map(salas.map(r => [r.id, { mallas: [], modo: -1, sueltas: false }]));   // modo: 0 apagada, 1 tapada, 2 entera, 3 por el hueco
  const exterior = { mallas: [], modo: -1 };
  let moviles = [], todas = new Set();
  const mascaras = new WeakMap();      // malla apagada → máscara que tenía
  const caja = new T.Box3(), v = new T.Vector3(), c3 = new T.Vector3();
  const dibujable = o => o.isMesh || o.isPoints || o.isLine || o.isSprite;

  /** 2 encendida · 1 solo su sombra · 0 apagada. Si otro módulo activa una capa en una malla apagada, se suma a las que tenía. */
  const poner = (o, modo) => {
    const l = o.layers, m = mascaras.get(o);
    if (modo === 2) { if (m !== undefined) { l.mask |= m; mascaras.delete(o); } return; }
    const suma = (m || 0) | l.mask; if (suma !== m) mascaras.set(o, suma);
    l.mask = modo === 1 ? suma & SOMBRAS : 0;
  };

  const cajaDe = o => {
    caja.makeEmpty();
    if (o.isSprite) { o.getWorldPosition(v); o.getWorldScale(c3); caja.expandByPoint(v).expandByScalar(Math.max(c3.x, c3.y) / 2); return caja; }
    if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); if (o.boundingBox) caja.copy(o.boundingBox).applyMatrix4(o.matrixWorld); }
    else if (o.geometry) { const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (g.boundingBox && Number.isFinite(g.boundingBox.min.x)) caja.copy(g.boundingBox).applyMatrix4(o.matrixWorld); }
    return caja;
  };
  const toca = (c, r, m) => c.max.x > r.x0 - m && c.min.x < r.x1 + m && c.max.z > r.z0 - m && c.min.z < r.z1 + m;
  const situar = (o, estructura) => {
    o.updateWorldMatrix(true, false);
    const c = cajaDe(o); if (c.isEmpty() || !Number.isFinite(c.min.x + c.max.x)) return undefined;        // aún sin geometría: ya se verá
    const mx = (c.min.x + c.max.x) / 2, mz = (c.min.z + c.max.z) / 2;
    if (c.max.x - c.min.x > 90 || c.max.z - c.min.z > 90 || mx < barco.x - 6 || mx > barco.x + barco.width + 6 || mz < barco.z - 6 || mz > barco.z + barco.depth + 6) return FUERA;
    if (estructura) { const r = en(mx, mz); return r && c.min.x >= r.x0 + .03 && c.max.x <= r.x1 - .03 && c.min.z >= r.z0 + .03 && c.max.z <= r.z1 - .03 ? r.id : SIEMPRE; }
    // de quién es: de la única sala en la que entra; lo que va pegado al tabique o metido en él, de la más cercana
    const suyas = salas.filter(r => toca(c, r, -.05)); let r = suyas[0];
    if (suyas.length > 1) return SIEMPRE;
    if (!r) {
      const cerca = salas.map(q => [Math.hypot(Math.max(q.x0 - c.max.x, 0, c.min.x - q.x1), Math.max(q.z0 - c.max.z, 0, c.min.z - q.z1)), q]).sort((a, b) => a[0] - b[0]);
      if (cerca[0][0] > S * 1.1 || cerca[1][0] - cerca[0][0] < .3) return SIEMPRE;
      r = cerca[0][1];
    }
    for (const d of puertas) {
      if (!toca(c, d, 0)) continue;
      // asoma al hueco de una puerta: solo vale si no pasa de las hojas, que es lo que la tapa desde el otro lado
      const otra = d.a?.id === r.id ? d.b : d.b?.id === r.id ? d.a : null; if (!otra) return SIEMPRE;
      const lado = d.eje === 'x' ? Math.sign((r.z0 + r.z1) / 2 - d.cz) : Math.sign((r.x0 + r.x1) / 2 - d.cx), lejos = d.eje === 'x' ? (lado < 0 ? c.max.z - d.cz : d.cz - c.min.z) : (lado < 0 ? c.max.x - d.cx : d.cx - c.min.x);
      if (lejos > -.05) return SIEMPRE;
    }
    return r.id;
  };

  /** Vuelve a repartir lo nuevo, lo que ha cambiado y lo que ya no está. */
  function repartir(todo = false) {
    const antes = todas, ahora = new Set();
    for (const e of de.values()) { e.mallas = []; e.modo = -1; }
    exterior.mallas = []; exterior.modo = -1; moviles = [];
    for (const r of scene.children) {
      if (r.isLight || r.isCamera || Math.abs(r.userData.s) === 1) continue;
      if (r.userData.movil || MOVILES.has(r.name)) { moviles.push(r); continue; }
      const estructura = !!r.userData.structural && !r.userData.module;
      r.traverse(o => {
        if (!dibujable(o)) return;
        let c = todo ? undefined : casa.get(o);
        if (c === undefined) { c = situar(o, estructura); if (c === undefined) return; casa.set(o, c); }
        if (c === SIEMPRE) return;
        ahora.add(o); (c === FUERA ? exterior : de.get(c)).mallas.push(o);
      });
    }
    for (const o of antes) if (!ahora.has(o)) poner(o, 2);       // ha salido de la escena o ya no es de ninguna sala
    todas = ahora;
  }

  /* ---------- ángulos en planta ---------- */
  // Todo se mide alrededor de la cámara: 0 es de frente y crece hacia la derecha. Una cuña es [desde, hasta].
  let cx = 0, cz = 0, fx = 0, fz = -1;
  const angulo = (x, z) => { const dx = x - cx, dz = z - cz; return Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz); };
  /** Lo que abarca el encuadre. Mirando muy arriba o muy abajo entra la vertical y entonces se ve en redondo. */
  const encuadre = cam => {
    const e = cam.matrixWorld.elements, p = cam.projectionMatrix.elements, th = 1 / p[0], tv = 1 / p[5];
    const X = [e[0], e[1], e[2]], Y = [e[4], e[5], e[6]], F = [-e[8], -e[9], -e[10]];
    cx = e[12]; cz = e[14];
    const arriba = Math.abs(F[1]) > 1e-4 && Math.abs(X[1] / F[1]) <= th * 1.08 && Math.abs(Y[1] / F[1]) <= tv * 1.08, h = Math.hypot(F[0], F[2]);
    if (arriba || h < 1e-3 || !cam.isPerspectiveCamera) { fx = h > 1e-3 ? F[0] / h : 0; fz = h > 1e-3 ? F[2] / h : -1; return [-Math.PI, Math.PI]; }
    fx = F[0] / h; fz = F[2] / h;
    let a0 = 0, a1 = 0;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const x = F[0] + X[0] * sx * th + Y[0] * sy * tv, z = F[2] + X[2] * sx * th + Y[2] * sy * tv, a = Math.atan2(fx * z - fz * x, fx * x + fz * z);
      if (a < a0) a0 = a; if (a > a1) a1 = a;
    }
    return [Math.max(-Math.PI, a0 - HOLGURA), Math.min(Math.PI, a1 + HOLGURA)];
  };
  /** La parte de la cuña [a0, a1] que deja pasar un hueco. Un hueco a la espalda se parte en dos. */
  const cortar = (p, a0, a1, fn) => {
    let q0 = angulo(p[0], p[1]), q1 = angulo(p[2], p[3]); if (q0 > q1) [q0, q1] = [q1, q0];
    const mete = (d, h) => { const x = Math.max(a0, d), y = Math.min(a1, h); if (y > x) fn(x, y); };
    if (q1 - q0 <= Math.PI) mete(q0, q1); else { mete(q1, Math.PI); mete(-Math.PI, q0); }
  };
  const enCuna = (cunas, x, z, r) => {
    const d = Math.hypot(x - cx, z - cz); if (d <= r + .1) return true;
    const a = angulo(x, z), w = Math.asin(Math.min(1, r / d));
    for (const [a0, a1] of cunas) if ((a + w >= a0 && a - w <= a1) || (a + w - PI2 >= a0) || (a - w + PI2 <= a1)) return true;
    return false;
  };

  /* ---------- qué salas se ven desde aquí ---------- */
  let pausada = 0, tReparto = 0, turno = 0, verFuera = true, todoVisible = true, tEspejo = 0, espejo = null, foto = null;
  const comunicadas = new Set();       // con alguna puerta abierta de por medio: su sombra cuenta
  const cunas = new Map();             // sala → cuñas por las que se ve, o ENTERA
  const ENTERA = [];                   // la del jugador (y la de al lado, en el umbral): ahí basta con el encuadre
  const vista = new Map();             // sala → cuándo se vio por última vez
  const cercaDeEspejo = () => {
    // un espejo enseña lo que hay a la espalda: con él delante, las salas abiertas se dibujan enteras
    if (!espejo?.parent && --tEspejo <= 0) { tEspejo = 120; espejo = scene.getObjectByName('espejo-cuerpo') || null; }
    if (!espejo?.parent) return false;
    const e = espejo.matrixWorld.elements; return Math.hypot(e[12] - player.x, e[14] - player.z) < 6.5;
  };
  const calcular = () => {
    comunicadas.clear(); cunas.clear(); todoVisible = false;
    const todo = () => { todoVisible = true; verFuera = true; for (const r of salas) { comunicadas.add(r.id); cunas.set(r.id, ENTERA); } };
    if (!fiable || pausada) return todo();
    const cam = M.camera, c = cam.position, yo = foto || player;
    if (!foto && (Math.hypot(c.x - player.x, c.z - player.z) > 1.5 || c.y > 3.2 || c.y < 0)) return todo();   // cámara suelta: cinemáticas, exterior
    cam.updateMatrixWorld();
    const ab = puertas.filter(abierta), aqui = en(yo.x, yo.z), inicio = new Set(aqui ? [aqui.id] : []);
    const encima = d => Math.hypot(yo.x - d.cx, yo.z - d.cz) < S * 1.4;                    // en el umbral
    for (const d of ab) if (encima(d)) { inicio.add(d.a.id); inicio.add(d.b.id); }
    if (!inicio.size) return todo();
    // las que se comunican, se vean o no
    let cola = [...inicio];
    while (cola.length) { const id = cola.pop(); if (comunicadas.has(id)) continue; comunicadas.add(id); for (const d of ab) { if (d.a.id === id) cola.push(d.b.id); else if (d.b.id === id) cola.push(d.a.id); } }
    if (!foto && cercaDeEspejo()) { for (const id of comunicadas) cunas.set(id, ENTERA); verFuera = true; return; }
    // y por dónde se ve cada una
    const [v0, v1] = foto ? [-Math.PI, Math.PI] : encuadre(cam); verFuera = false;
    if (foto) { cx = foto.x; cz = foto.z; fx = 0; fz = -1; }
    cola = [];
    const mira = (id, a0, a1, por, salto) => {
      if (!verFuera) { if (conCielo.has(id) || !sabeVentanas) verFuera = true; else for (const w of ventanas.get(id) || []) cortar(w, a0, a1, () => { verFuera = true; }); }
      if (salto < 6) for (const d of ab) { if (d !== por && (d.a.id === id || d.b.id === id)) { const otra = d.a.id === id ? d.b.id : d.a.id; cortar(d.p, a0, a1, (x, y) => cola.push([otra, x, y, d, salto + 1])); } }
    };
    for (const id of inicio) { cunas.set(id, ENTERA); mira(id, v0, v1, null, 0); }
    while (cola.length) {
      const [id, a0, a1, por, salto] = cola.pop(), l = cunas.get(id);
      if (l === ENTERA || l?.some(q => q[0] <= a0 && q[1] >= a1)) continue;
      if (l) l.push([a0, a1]); else cunas.set(id, [[a0, a1]]);
      mira(id, a0, a1, por, salto);
    }
  };

  /* ---------- círculo que ocupa una malla en planta ---------- */
  let px = 0, pz = 0, pr = 0;
  const situarEsfera = o => {
    const e = o.matrixWorld.elements; let b = null;
    if (o.isSprite) { px = e[12]; pz = e[14]; pr = .75 * Math.hypot(e[0], e[1], e[2]); return true; }
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); b = o.boundingSphere; }
    else { const g = o.geometry; if (!g) return false; if (!g.boundingSphere) g.computeBoundingSphere(); b = g.boundingSphere; }
    if (!b || !(b.radius >= 0) || b.radius === Infinity) return false;
    const q = b.center; px = e[0] * q.x + e[4] * q.y + e[8] * q.z + e[12]; pz = e[2] * q.x + e[6] * q.y + e[10] * q.z + e[14];
    pr = b.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
    return true;
  };
  // algo de esta sala que ahora está en otra parte (una caja en la mano, por ejemplo) se queda encendido
  const seHaIdo = (o, r) => situarEsfera(o) && (px < r.x0 - 2.2 || px > r.x1 + 2.2 || pz < r.z0 - 2.2 || pz > r.z1 + 2.2);

  function aplicar() {
    for (const r of salas) {
      const e = de.get(r.id), l = cunas.get(r.id);
      if (l === ENTERA) { if (e.modo !== 2) { e.modo = 2; for (const o of e.mallas) poner(o, 2); } continue; }
      if (!l) {
        const modo = comunicadas.has(r.id) ? 1 : 0; if (e.modo === modo) continue; e.modo = modo;
        for (const o of e.mallas) poner(o, seHaIdo(o, r) ? 2 : modo);
        continue;
      }
      e.modo = 3;
      for (const o of e.mallas) poner(o, !o.frustumCulled || o.isSkinnedMesh || !situarEsfera(o) || enCuna(l, px, pz, pr) || px < r.x0 - 2.2 || px > r.x1 + 2.2 || pz < r.z0 - 2.2 || pz > r.z1 + 2.2 ? 2 : 1);
    }
    const modo = verFuera ? 2 : 0; if (exterior.modo !== modo) { exterior.modo = modo; for (const o of exterior.mallas) poner(o, modo); }
  }

  const estados = new WeakMap();
  function aplicarMoviles(repasa) {
    for (const raiz of moviles) {
      // la raíz puede ser un personaje o el grupo que los contiene: se decide por cada hijo con posición propia
      if (!raiz.children.some(h => h.children.length)) { unMovil(raiz, repasa); continue; }
      for (const h of raiz.children) if (h.userData.movil) for (const q of h.children) unMovil(q, repasa); else unMovil(h, repasa);   // un grupo dentro del grupo (los bocadillos), también uno a uno
    }
  }
  function unMovil(h, repasa) {
    h.getWorldPosition(v); const { x, z } = v, sala = en(x, z, .05);
    let modo = 2;
    if (!todoVisible && sala && !puertas.some(d => Math.hypot(x - d.cx, z - d.cz) < 1.3)) { const l = cunas.get(sala.id); modo = !l ? (comunicadas.has(sala.id) ? 1 : 0) : l === ENTERA || enCuna(l, x, z, 1.4) ? 2 : 1; }
    if (!repasa && estados.get(h) === modo) return;
    estados.set(h, modo); h.traverse(o => { if (dibujable(o)) poner(o, modo); });
  }

  function paso(dt = .016) {
    if ((tReparto += dt) > 2) { tReparto = 0; repartir(); }
    calcular();
    if (!foto) { const t = performance.now(); for (const id of cunas.keys()) vista.set(id, t); }
    aplicar(); aplicarMoviles((turno = (turno + 1) % 8) === 0);
  }

  repartir();
  const off = M.onFrame((t, dt) => paso(dt));
  const alCambiar = () => repartir();
  addEventListener('malkevnia:loaded', alCambiar); addEventListener('malkevnia:modules', alCambiar);

  return {
    fiable, puertas: puertas.length,
    get visibles() { return [...cunas.keys()]; },
    /** ¿Se está moviendo alguna puerta? */
    get moviendo() { return performance.now() - enMarcha < 60; },
    /** ¿Hay alguna ventana a la vista? */
    get exterior() { return verFuera; },
    /** ¿Se ve esta sala desde donde está el jugador (o se veía hace un instante)? Para saltarse animaciones caras cuando no. */
    ve: id => cunas.has(id) || performance.now() - (vista.get(id) ?? -1e9) < RECIENTE,
    /** Enciende la nave entera hasta que se llame a reanudar() tantas veces como a pausar(). */
    pausar() { pausada++; paso(0); },
    reanudar() { pausada = Math.max(0, pausada - 1); paso(0); },
    /** Lo que se vería dando la vuelta entera en (x, z): para la foto de un reflejo. Sin argumentos, vuelve a lo del jugador. */
    fotografiar(x, z) { foto = x === undefined ? null : { x, z }; paso(0); },
    get fotografiando() { return !!foto; },
    /** Decide ya qué se ve desde donde está el jugador, sin esperar al siguiente fotograma. */
    colocar() { paso(0); },
    /** Un módulo ha cambiado muchas piezas de golpe y no quiere esperar al repaso de cada 2 s. */
    actualizar() { repartir(); paso(0); },
    resumen() {
      const o = {}; for (const [id, e] of de) o[id] = e.mallas.length; o.exterior = exterior.mallas.length; o.moviles = moviles.length;
      let n = 0; scene.traverse(q => { if (dibujable(q) && casa.get(q) === SIEMPRE) n++; }); o.siempre = n; return o;
    },
    dispose() { off?.(); removeEventListener('malkevnia:loaded', alCambiar); removeEventListener('malkevnia:modules', alCambiar); scene.traverse(o => { if (dibujable(o)) poner(o, 2); }); },
  };
}
