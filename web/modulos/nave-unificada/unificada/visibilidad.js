// Visibilidad por salas: lo que queda detrás de una puerta cerrada no se dibuja.
//
// Three solo descarta lo que cae fuera del encuadre; los tabiques no tapan nada, así que desde el pasillo se
// dibujaban a la vez los 300 libros, el cine entero y las Kallax. Aquí se reparten las piezas de la escena por
// salas y, según dónde esté el jugador y qué puertas haya abiertas, se apagan las de las salas que no se ven.
//
// - Se apaga con `layers` malla a malla, no con `visible`: así no se pisa lo que cada módulo haga con su `visible`
//   y las luces siguen contando (si cambiara su número, Three recompilaría los shaders de toda la nave).
// - Solo entran las raíces de la escena que caben enteras en una sala. Los tabiques, las puertas y todo lo que
//   toca el borde o pasa de una sala a otra se dibuja siempre.
// - Lo que se mueve de sala en sala lleva `userData.movil = true` en la raíz (o en el grupo que contiene a varios,
//   como la tripulación): se mira su posición y se apaga solo cuando su sala no se ve.
// - Quien necesite la nave entera encendida (hornear luces, verla desde fuera) llama a M.visibilidad.pausar() y al
//   terminar a M.visibilidad.reanudar().

const MARGEN = .4;          // lo que puede sobresalir una raíz de su sala (marcos, zócalos)
const PREAVISO = 3.4;       // m: se enciende antes de que la puerta empiece a abrirse (a 2,6 m)
const RENDIJA = .012;       // m: a partir de aquí la puerta cuenta como abierta
const MOVILES = new Set(['tripulacion', 'cuerpo-fps:cuerpo']);

export function crearVisibilidad({ M }) {
  const { THREE: T, scene, player } = M;
  const salas = Object.values(M.rooms || {});
  const S = M.tile || 1.5;
  if (!scene || !salas.length) return null;

  const en = (x, z, m = 0) => salas.find(r => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m) || null;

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
      puertas.push({ cx, cz, eje, hojas: [o, par], a, b });
    }
  }
  // La nave coloca las hojas en cada fotograma según el jugador y después la tripulación abre las suyas, así que
  // `position` puede no ser la definitiva a estas alturas: también se mira dónde se dibujó la hoja la última vez
  // (matrixWorld; las hojas cuelgan directamente de la escena).
  const abierta = d => {
    const o = d.hojas[0], m = o.matrixWorld.elements;
    const sep = Math.max(Math.abs(d.eje === 'x' ? o.position.x - d.cx : o.position.z - d.cz), Math.abs(d.eje === 'x' ? m[12] - d.cx : m[14] - d.cz)) - S / 2;
    return sep > RENDIJA || Math.hypot(player.x - d.cx, player.z - d.cz) < PREAVISO;
  };
  // sin puertas reconocibles no se puede saber qué tapa qué: mejor no apagar nada
  const fiable = puertas.length >= 5 && puertas.every(d => d.a && d.b);

  /* ---------- reparto de la escena ---------- */
  const raices = new Map();      // raíz → { sala, mallas, x, y, z } | { movil: true, grupos } | { fija: true }
  const mascaras = new WeakMap();// malla apagada → máscara que tenía
  const caja = new T.Box3(), pieza = new T.Box3(), v = new T.Vector3();
  const dibujable = o => o.isMesh || o.isPoints || o.isLine || o.isSprite;

  const medir = raiz => {
    caja.makeEmpty();
    raiz.updateWorldMatrix(true, true);
    raiz.traverse(o => {
      if (!dibujable(o)) return;
      if (o.isSprite) { caja.expandByPoint(o.getWorldPosition(v)); return; }
      if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); if (o.boundingBox) caja.union(pieza.copy(o.boundingBox).applyMatrix4(o.matrixWorld)); return; }
      const g = o.geometry; if (!g) return;
      if (!g.boundingBox) g.computeBoundingBox();
      if (g.boundingBox && Number.isFinite(g.boundingBox.min.x)) caja.union(pieza.copy(g.boundingBox).applyMatrix4(o.matrixWorld));
    });
    return caja;
  };
  const mallasDe = raiz => { const l = []; raiz.traverse(o => { if (dibujable(o)) l.push(o); }); return l; };

  // Otro módulo puede activar una capa en una malla apagada (la iluminación marca así lo opaco): esa capa se suma a
  // las que tenía y vuelve con ella, en vez de dejar la malla a medias.
  const apagar = o => { if (o.layers.mask !== 0) { mascaras.set(o, (mascaras.get(o) || 0) | o.layers.mask); o.layers.mask = 0; } };
  const encender = o => { const m = mascaras.get(o); if (m !== undefined) { o.layers.mask |= m; mascaras.delete(o); } };

  const clasificar = raiz => {
    if (raiz.isLight || raiz.isCamera || Math.abs(raiz.userData.s) === 1) return { fija: true };
    if (raiz.userData.movil || MOVILES.has(raiz.name)) return { movil: true, mallas: null };
    const c = medir(raiz); if (c.isEmpty()) return { fija: true, vacia: true };
    c.getCenter(v); const sala = en(v.x, v.z);
    if (!sala || !cabe(c, sala, raiz)) return { fija: true };
    return { sala: sala.id, mallas: mallasDe(raiz) };
  };
  // de la estructura (userData.structural), solo lo que queda claramente por dentro: nada que haga de pared
  const cabe = (c, r, raiz) => { const m = raiz.userData.module ? MARGEN : raiz.userData.structural ? -.03 : .12; return c.min.x >= r.x0 - m && c.max.x <= r.x1 + m && c.min.z >= r.z0 - m && c.max.z <= r.z1 + m; };
  const sigueEnSuSala = (raiz, e) => { const c = medir(raiz); return c.isEmpty() || cabe(c, M.rooms[e.sala], raiz); };

  /** Vuelve a repartir lo nuevo, lo que ha cambiado y lo que ya no está. */
  function repartir(todo = false) {
    const vivos = new Set(scene.children);
    for (const [r, e] of raices) if (todo || !vivos.has(r)) { e.mallas?.forEach(encender); raices.delete(r); }
    for (const r of scene.children) {
      const e = raices.get(r);
      if (!e || e.vacia) raices.set(r, clasificar(r));
      else if (e.sala) {
        // un módulo puede colgar piezas nuevas de su grupo sin avisar (portadas, cajas…)
        const ahora = mallasDe(r);
        if (ahora.length !== e.mallas.length || (!visibles.has(e.sala) && ahora.length < 80 && !sigueEnSuSala(r, e))) { e.mallas.forEach(encender); raices.set(r, clasificar(r)); }
      }
    }
    clave = '';
  }

  /* ---------- qué salas se ven desde aquí ---------- */
  let clave = '', pausada = 0, visibles = new Set(salas.map(r => r.id)), turno = 0, tReparto = 0;
  const calcular = () => {
    const todas = new Set(salas.map(r => r.id));
    if (!fiable || pausada) return todas;
    const c = M.camera.position;
    if (Math.hypot(c.x - player.x, c.z - player.z) > 1.5 || c.y > 3.2 || c.y < 0) return todas;   // cámara suelta: cinemáticas, exterior
    const ab = puertas.filter(abierta), hechas = new Set(), cola = [];
    const aqui = en(player.x, player.z);
    if (aqui) cola.push(aqui.id);
    for (const d of ab) if (Math.hypot(player.x - d.cx, player.z - d.cz) < S * 1.2) cola.push(d.a.id, d.b.id);   // en el umbral
    if (!cola.length) return todas;
    while (cola.length) {
      const id = cola.pop(); if (hechas.has(id)) continue; hechas.add(id);
      for (const d of ab) { if (d.a.id === id && !hechas.has(d.b.id)) cola.push(d.b.id); else if (d.b.id === id && !hechas.has(d.a.id)) cola.push(d.a.id); }
    }
    return hechas;
  };

  const aplicarMovil = (raiz, todas) => {
    // la raíz puede ser un personaje o el grupo que los contiene: se decide por cada hijo con posición propia
    const hijos = raiz.children.some(h => h.children.length) ? raiz.children : [raiz];
    for (const h of hijos) {
      h.getWorldPosition(v); const { x, z } = v;
      const sala = en(x, z, .05), umbral = puertas.some(d => Math.hypot(x - d.cx, z - d.cz) < 1.3);
      const ver = todas || !sala || umbral || visibles.has(sala.id);
      h.traverse(o => { if (dibujable(o)) ver ? encender(o) : apagar(o); });
    }
  };

  function paso(dt = .016) {
    if ((tReparto += dt) > 2) { tReparto = 0; repartir(); }
    const v2 = calcular(), k = [...v2].sort().join();
    const cambia = k !== clave;
    if (cambia) {
      clave = k; visibles = v2;
      for (const [r, e] of raices) {
        if (!e.sala) continue;
        if (visibles.has(e.sala)) { e.mallas.forEach(encender); e.apagada = false; continue; }
        if (e.apagada) continue;
        // si ha salido de su sala (algo que acompaña al jugador, por ejemplo) no es mobiliario: se queda encendida
        if (!sigueEnSuSala(r, e)) { e.mallas.forEach(encender); raices.set(r, { fija: true, vacia: true }); continue; }
        e.mallas.forEach(apagar); e.apagada = true;
      }
    }
    if (cambia || (turno = (turno + 1) % 8) === 0) {
      const todas = visibles.size === salas.length;
      for (const [r, e] of raices) if (e.movil) aplicarMovil(r, todas);
    }
  }

  repartir();
  const off = M.onFrame((t, dt) => paso(dt));
  const alCambiar = () => repartir();
  addEventListener('malkevnia:loaded', alCambiar); addEventListener('malkevnia:modules', alCambiar);

  return {
    fiable, puertas: puertas.length,
    get visibles() { return [...visibles]; },
    /** ¿Se ve esta sala desde donde está el jugador? Para saltarse animaciones caras cuando no. */
    ve: id => visibles.has(id),
    /** Enciende la nave entera hasta que se llame a reanudar() tantas veces como a pausar(). */
    pausar() { pausada++; paso(0); },
    reanudar() { pausada = Math.max(0, pausada - 1); paso(0); },
    /** Decide ya qué se ve desde donde está el jugador, sin esperar al siguiente fotograma. */
    colocar() { paso(0); },
    /** Un módulo ha cambiado muchas piezas de golpe y no quiere esperar al repaso de cada 2 s. */
    actualizar() { repartir(); paso(0); },
    resumen() { const o = {}; for (const e of raices.values()) { const k = e.sala || (e.movil ? 'móviles' : 'siempre'); (o[k] ||= { raices: 0, mallas: 0 }); o[k].raices++; o[k].mallas += e.mallas?.length || 0; } return o; },
    dispose() { off?.(); removeEventListener('malkevnia:loaded', alCambiar); removeEventListener('malkevnia:modules', alCambiar); for (const e of raices.values()) e.mallas?.forEach(encender); scene.traverse(encender); raices.clear(); },
  };
}
