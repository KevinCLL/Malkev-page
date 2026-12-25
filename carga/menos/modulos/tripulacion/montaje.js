// Montaje de los personajes de a bordo en La Malkevnia unificada.
// Extensión según malkevnia-unificada/CONTRATO.md (§2 y §7): export default async function montar(M) → { dispose }.
// Usa la escena, el bucle (M.onFrame), la rejilla (M.grid, M.tile), las interacciones (M.addInteract)
// y el audio compartido (M.audio) de la nave. Emite malkevnia:cat y malkevnia:crew.
import { initPorPartes } from './tripulacion.js';

const PUERTA = 4, ALTO_PANEL = 2.3 / 2;

export default async function montar(M, opciones = {}) {
  if (!M?.scene || !Array.isArray(M.grid) || typeof M.onFrame !== 'function') {
    throw new Error('Tripulación: la nave no expone scene, grid u onFrame');
  }
  const T = M.tile || 1.5;
  const salas = Object.values(M.rooms || {});
  if (!salas.length) throw new Error('Tripulación: la nave no expone sus salas (M.rooms)');
  // la lista viva de colisiones de la nave: los muebles de otros módulos llegan tarde y el motor rehace la rejilla
  const colliders = M.colliders || window.__nave?.colliders || [];
  const listaInteract = M.interact || window.__nave?.interact || null;
  const emitir = (nombre, detalle) => {
    if (M.bus?.emit) M.bus.emit(nombre, detalle);
    else if (M.emit) M.emit(nombre, detalle);
    else dispatchEvent(new CustomEvent('malkevnia:' + nombre, { detail: detalle }));
  };

  const crew = await initPorPartes(M.scene, { rooms: salas }, {
    grid: M.grid, tile: T, colliders,
    calidad: M.calidad?.() || 'alta',
    bocadillos: 'mundo',
    medirApoyo: crearMedidor(M),
    salaVisible: id => { const v = M.visibilidad; return v?.ve ? v.ve(id) : true; },
    onEvento: emitir,
    ...opciones,
  });

  // E / «Usar» junto a un personaje: el motor mueve x/z/r/label de cada interacción en cada frame
  const registradas = crew.interacciones.map(it => M.addInteract(it) || it);

  // voces: solo con el audio compartido de la nave (respeta el interruptor «Sonido»)
  let conAudio = false;
  const conectarAudio = () => {
    if (conAudio || !M.audio?.context) return;
    try {
      const ctx = M.audio.context();
      if (!ctx) return;
      crew.setAudio({ context: ctx, destino: M.audio.bus?.('efectos') || ctx.destination });
      conAudio = true;
    } catch (e) { console.warn('Tripulación: audio', e); }
  };

  // el capitán de guardia «existe» para los personajes desde que pulsa EMBARCAR
  let embarcado = document.getElementById('start')?.hidden === true;
  const alEmbarcar = () => { embarcado = true; conectarAudio(); };
  addEventListener('malkevnia:start', alEmbarcar);
  if (embarcado) conectarAudio();

  // la cama del gato que publique la sala de máquinas (M.puntos.camaGato / accesoGato), si existe
  let firmaCama = '';
  const revisarCama = () => {
    const c = M.puntos?.camaGato;
    if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.z)) return;
    const a = M.puntos.accesoGato;
    const firma = [c.x, c.y, c.z, a?.x, a?.z].join();
    if (firma === firmaCama) return;
    firmaCama = firma;
    crew.setPunto('cama-reactor', {
      sala: 'maquinas', tipo: 'descanso', para: ['gato'], peso: 6, texto: 'durmiendo sobre la consola del reactor',
      x: c.x, y: Number.isFinite(c.y) ? c.y : 1.05, z: c.z,
      desde: a && Number.isFinite(a.x) ? [a.x, a.z] : [c.x + 1, c.z],
    });
  };
  revisarCama();
  const alCargar = () => { revisarCama(); crew.reconstruir(); };   // las salas ya tienen sus muebles definitivos
  addEventListener('malkevnia:loaded', alCargar);
  addEventListener('malkevnia:modules', alCargar);
  let tCama = 0, vigilaCama = 60;

  // puertas: la nave solo las abre para el jugador. Este gancho corre después de su bucle de puertas
  // y abre también las que tienen un personaje cerca (sin tocar su estado: lo recalcula cada frame).
  const puertas = buscarPuertas(M, T);

  // la cámara dice a quién se ve y qué tamaño necesitan los bocadillos; en VR basta con la posición de la cabeza
  const cabeza = M.camera?.position?.clone?.() || null, extra = { camara: null, observador: null, escala: 1, ocupado: false, letreros: [], aviso: null };
  // los letreros, avisos y botones de la nave, y el aviso de la E: van por encima del 3D, y los bocadillos los esquivan
  const cajas = que => [...document.querySelectorAll(que)].filter(e => e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true })).map(e => e.getBoundingClientRect()).filter(r => r.width);
  const mirarLetreros = () => { extra.letreros = cajas('#room,#mini,#sound,#mk-barra,#mk-pildoras>*,#mk-toasts>*,.lg-aviso,.smq-pildora,.smq-aviso,.cm-btn,.cm-ghost,.cm-base'); extra.aviso = cajas('#prompt')[0] || null; };
  let tOcupado = 0;
  const off = M.onFrame((t, dt) => {
    if (!crew) return;
    const vr = !!M.renderer?.xr?.isPresenting;
    extra.camara = vr ? null : M.camera || null; extra.escala = M.renderer?.getPixelRatio?.() || 1;
    extra.observador = vr && cabeza ? M.camera.getWorldPosition(cabeza) : null;
    if ((tOcupado -= dt) <= 0) { tOcupado = .4; extra.ocupado = !!(M.player?.seated || M.modal); if (!vr) mirarLetreros(); }   // sentado, jugando o leyendo: no se le interrumpe
    crew.update(dt, embarcado ? M.player : null, extra);
    if (vigilaCama > 0 && (tCama += dt) > 1) { tCama = 0; vigilaCama -= 1; revisarCama(); }
    for (const d of puertas) {
      const cerca = crew.isNear(d.cx, d.cz, 2.3);
      d.abierta += ((cerca ? 1 : 0) - d.abierta) * Math.min(1, dt * 6);
      if (d.abierta < .005) continue;
      for (const p of d.paneles) {
        const s = p.userData.s;
        const ahora = d.eje === 'x' ? p.position.x - d.cx : p.position.z - d.cz;
        const nave = (Math.abs(ahora) - T / 2) / (T * .92);
        const desp = s * (T / 2 + Math.max(nave, d.abierta) * T * .92);
        if (d.eje === 'x') p.position.x = d.cx + desp; else p.position.z = d.cz + desp;
      }
    }
  });

  // para otros módulos (ordenador, logros): dónde está cada uno y qué hace
  const publico = {
    personajes: crew.personajes, estado: () => crew.estado(), cercano: (x, z, r) => crew.cercano(x, z, r),
    hablar: id => crew.hablar(id), decir: (id, texto, op) => crew.decir(id, texto, op),
  };
  try { if (!M.tripulacion) M.tripulacion = publico; } catch {}

  return {
    crew, puertas,
    dispose() {
      off?.();
      removeEventListener('malkevnia:start', alEmbarcar);
      removeEventListener('malkevnia:loaded', alCargar);
      removeEventListener('malkevnia:modules', alCargar);
      if (listaInteract) for (const it of registradas) { const i = listaInteract.indexOf(it); if (i >= 0) listaInteract.splice(i, 1); }
      else for (const it of registradas) it.r = 0;
      try { if (M.tripulacion === publico) delete M.tripulacion; } catch {}
      crew.dispose();
    },
  };
}

// Altura del mueble que hay de verdad en (x, z), o 0 si no hay donde tumbarse. Las salas cambian de muebles según los
// módulos que lleguen, y Sputnik duerme encima. Mira también las piezas de las salas que la capa tiene apagadas.
// Se pregunta por varios sitios seguidos: la escena se recorre una vez para todos y se olvida al acabar la tanda.
function crearMedidor(M) {
  const T3 = M.THREE; if (!T3?.Raycaster) return undefined;
  const ray = new T3.Raycaster(), abajo = new T3.Vector3(0, -1, 0), desde = new T3.Vector3(), esfera = new T3.Sphere();
  const firme = o => [].concat(o.material || []).some(m => m.visible !== false && m.blending !== T3.AdditiveBlending && !(m.transparent && m.opacity < .9));
  let tanda = null;
  const reunir = () => {
    tanda = { piezas: [], sabidas: new Map() }; queueMicrotask(() => { tanda = null; });
    const mirar = o => {
      if (!o.visible || o.userData.movil || o.name === 'tripulacion') return;
      if (o.isMesh && o.geometry && firme(o)) {
        if (o.isInstancedMesh) tanda.piezas.push({ o, x: 0, z: 0, r: Infinity });
        else {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          esfera.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
          tanda.piezas.push({ o, x: esfera.center.x, z: esfera.center.z, r: esfera.radius + .3 });
        }
      }
      for (const h of o.children) mirar(h);
    };
    M.scene.updateMatrixWorld();
    for (const o of M.scene.children) mirar(o);
  };
  const medir = (x, z) => {
    const cerca = tanda.piezas.filter(p => Math.hypot(p.x - x, p.z - z) < p.r).map(p => p.o);
    // con su caja hecha, una malla que no pase por debajo se descarta sin mirar sus triángulos
    for (const o of cerca) if (!o.isInstancedMesh && !o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const alturas = [[0, 0], [.14, 0], [-.14, 0], [0, .14], [0, -.14]].map(([dx, dz]) => {
      ray.set(desde.set(x + dx, 1.7, z + dz), abajo);
      const toques = []; for (const o of cerca) { try { o.raycast(ray, toques); } catch {} }
      return toques.reduce((y, t) => Math.max(y, t.point.y), 0);
    });
    return alturas.filter(y => Math.abs(y - alturas[0]) < .07).length >= 4 ? alturas[0] : 0;   // solo si es llano
  };
  return (x, z) => {
    if (!tanda) reunir();
    const clave = x + ' ' + z; if (!tanda.sabidas.has(clave)) tanda.sabidas.set(clave, medir(x, z));
    return tanda.sabidas.get(clave);
  };
}

// Agrupa las casillas de puerta de la rejilla y les asigna los paneles que mueve la nave
// (mallas con userData.s = ±1 a media altura de puerta, alineadas con el hueco).
function buscarPuertas(M, T) {
  const g = M.grid, vistas = new Set(), puertas = [];
  for (let z = 0; z < g.length; z++) for (let x = 0; x < g[z].length; x++) {
    if (g[z][x] !== PUERTA || vistas.has(z * 1000 + x)) continue;
    const casillas = [[x, z]]; vistas.add(z * 1000 + x);
    if (g[z][x + 1] === PUERTA) { casillas.push([x + 1, z]); vistas.add(z * 1000 + x + 1); }
    else if (g[z + 1]?.[x] === PUERTA) { casillas.push([x, z + 1]); vistas.add((z + 1) * 1000 + x); }
    const eje = casillas.length > 1 && casillas[1][0] !== casillas[0][0] ? 'x' : 'z';
    const cx = casillas.reduce((s, c) => s + (c[0] + .5) * T, 0) / casillas.length;
    const cz = casillas.reduce((s, c) => s + (c[1] + .5) * T, 0) / casillas.length;
    puertas.push({ cx, cz, eje, paneles: [], abierta: 0 });
  }
  for (const o of M.scene.children) {
    const s = o.userData?.s;
    if (!o.isMesh || (s !== 1 && s !== -1) || Math.abs(o.position.y - ALTO_PANEL) > .06) continue;
    let mejor = null, md = .12;
    for (const d of puertas) {
      const perp = d.eje === 'x' ? Math.abs(o.position.z - d.cz) : Math.abs(o.position.x - d.cx);
      const largo = d.eje === 'x' ? o.position.x - d.cx : o.position.z - d.cz;
      if (perp < md && Math.sign(largo) === s && Math.abs(largo) >= T / 2 - .05 && Math.abs(largo) <= T * 1.42 + .05) { md = perp; mejor = d; }
    }
    if (mejor) mejor.paneles.push(o);
  }
  return puertas.filter(d => d.paneles.length === 2);
}
