//# allFunctionsCalledOnLoad
/**
 * Montaje de logros y misiones en La Malkevnia (versión unificada, ver CONTRATO.md).
 *
 *   export default async function montar(M) → { logros, tablero, vitrina, dispose() }
 *
 * - Vitrina en el mamparo de popa del puente: una medalla por logro, el rango, la misión en curso y la maqueta de la
 *   nave con la pintura equipada. Se consulta con E.
 * - Tecla L: tablero holográfico (misiones, logros, diario, hangar y registro). En móvil se abre desde la píldora de la
 *   misión, la vitrina o el menú de pausa.
 * - Píldora con la misión en curso (M.hud.pildora) y bloque «Logros y misiones» en el menú de pausa (M.pausa.seccion).
 * - Avisos propios al conseguir algo; las entradas nuevas del diario salen por M.hud.toast. Los del embarque esperan a
 *   que se vea la nave, y los de una cabezada, a que despiertes.
 * - Los temas del HUD cambian las variables de la hoja común (y la pantalla del ordenador); la pintura del casco, la
 *   maqueta y las naves del viaje por el universo y del vuelo libre.
 *
 * El contenido va por paquetes: al llegar `malkevnia:loaded` se añaden los logros de los módulos que sí han montado, así
 * que nunca hay un logro imposible. No hace falta para arrancar: si falla, la nave sigue igual.
 */
import { createLogros } from './logros.js';
import { contenido } from './logros-malkevnia.js';
import { crearVitrinaPorPartes } from './vitrina.js';
import { repintarNave } from './pintura.js';

// pared de popa del puente, a babor de la puerta del pasillo; la vitrina mira a proa (+X)
const SITIO = { sala: 'puente', x: 54.06, y: 1.62, z: 19.8, giro: Math.PI / 2 };
const CERCA = 11;                       // metros a los que la vitrina se anima
const CASCO_FABRICA = 'casco:perla', HUD_FABRICA = 'hud:purpura';

export default async function montar(M) {
  const $ = (id) => document.getElementById(id), bus = M.bus, T = M.i18n?.t;
  const quitar = [];
  const oir = (n, f) => {
    const off = bus?.on ? bus.on(n, f) : (() => { const h = (e) => f(e.detail); addEventListener('malkevnia:' + n, h); return () => removeEventListener('malkevnia:' + n, h); })();
    if (typeof off === 'function') quitar.push(off);
  };
  const intento = (f) => { try { return f(); } catch (e) { console.warn('logros', e); return undefined; } };
  const jugando = () => $('start')?.hidden !== false;
  const enNave = () => (M.modos?.actual ?? 'nave') === 'nave';
  const enPausa = () => $('pause')?.hidden === false;
  const montados = new Set();
  const definicion = () => contenido({ modulos: [...montados], salas: Object.keys(M.rooms || {}), planetas: M.planetas?.lista });

  /* ── el motor ── */
  // desde el vuelo libre los planetas llegan con su id de vuelo, que coincide con el canónico de otro mundo: se apunta
  // el mundo del museo al que se baja, con su nombre
  const canonico = (n, d) => {
    const p = n === 'land' && d?.system === 'vuelo-libre' ? intento(() => M.planetas?.deVuelo?.(d.id)) : null;
    return p?.id && p.nombre === d.name ? { ...d, id: p.id, canon: p.id } : d;
  };
  const logros = createLogros({
    ...definicion(),
    bus, audio: M.audio, t: T, aplicarHud: true, transformar: canonico,
    eventosExtra: { 'recreativas:premio': 'premio', 'recreativas:record': 'marca' },
    avisos: { max: M.TOUCH ? 1 : 2, diario: (e, texto) => M.hud?.toast?.(texto, { ms: 3600 }) },
    calma: () => M.calma === true,
    oirAlmacen: jugando() ? null : 'start',   // mientras se carga la nave, no: pararía la página
  });

  /* ── tablero ── */
  let origen = 'nave';   // de dónde se abre, para volver ahí al cerrar: la nave, el menú de pausa o el teclado del ordenador
  const tablero = logros.board(document.body, {
    tecla: 'KeyL',
    puede: () => jugando() && enNave() && !M.modal,
    onToggle(abierto) {
      if (abierto) {
        origen = enPausa() ? 'pausa' : document.activeElement?.id === 'termIn' ? 'ordenador' : 'nave';
        if (origen === 'nave') { M.suspend?.(); M.movil?.setEnabled?.(false); }
        return;
      }
      const de = origen; origen = 'nave';
      if (de === 'nave' && enNave()) { M.movil?.setEnabled?.(true); M.resume?.(); }
    },
    rumbo: { puede: (e) => !!destino(e), ir: (e) => destino(e)?.() },
  });
  /** Cómo volver a un mundo del diario: el viaje del universo, el museo de una afición o la cartografía estelar. */
  function destino(e) {
    if (e.sistema === 'atlas') return e.semilla && M.exoticos?.abrir ? () => M.exoticos.abrir(e.semilla) : null;
    if (e.clase === 'sistema') return e.semilla && M.sistemasEstelares?.abrir ? () => M.sistemasEstelares.abrir(e.semilla) : null;
    if (e.semilla != null && !e.id) return null;
    const P = M.planetas; if (!P) return null;
    const p = P.porId?.[e.id] || P.lista?.find((x) => x.id === e.id) || P.deUniverso?.(e.rumbo ?? e.id);
    if (!p) return null;
    if (e.aterrizajes && p.museo && M.descender) return () => M.descender(p.museo);
    if (p.universo && M.openUniverse) return () => M.openUniverse(p.universo);
    return p.museo && M.descender ? () => M.descender(p.museo) : null;
  }
  const abrir = (pestana, id) => (jugando() && enNave() && (enPausa() || !M.modal) ? tablero.open(pestana, id) : false);

  const alPulsar = (e) => {
    if (e.code !== 'KeyL' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !jugando() || !enNave() || M.modal || tablero.isOpen) return false;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable) return false;
    tablero.open(); return true;
  };
  if (M.captures?.push) {
    M.captures.push(alPulsar);
    quitar.push(() => { const i = M.captures.indexOf(alPulsar); if (i >= 0) M.captures.splice(i, 1); });
  } else {
    const h = (e) => { if (alPulsar(e)) e.preventDefault(); };
    addEventListener('keydown', h); quitar.push(() => removeEventListener('keydown', h));
  }

  /* ── píldora de la misión y menú de pausa ── */
  const pildora = logros.tracker(null, { compacto: true, tecla: M.TOUCH ? '' : 'L', onClick: () => abrir('misiones', logros.currentMission()?.id) });
  if (pildora && M.hud?.pildora) { const off = M.hud.pildora('logros', pildora.el); quitar.push(() => { off?.(); pildora.dispose(); }); }
  if (M.pausa?.seccion) {
    const caja = document.createElement('div'); caja.style.cssText = 'display:grid;gap:10px';
    const texto = document.createElement('p'); texto.style.cssText = 'margin:0;color:var(--muted);font-size:14px;line-height:1.45';
    const boton = document.createElement('button'); boton.type = 'button'; boton.className = 'btn'; boton.style.justifySelf = 'start'; boton.textContent = 'Abrir el tablero';
    boton.addEventListener('click', () => abrir('misiones'));
    const pintar = () => {
      const r = logros.summary(), m = logros.currentMission();
      texto.textContent = `${r.rango.nombre}. ${r.logros} de ${r.totalLogros} logros${m ? ` y una misión en curso: «${m.nombre}».` : ' y ninguna misión pendiente.'}`;
    };
    caja.append(texto, boton); pintar(); quitar.push(logros.onChange(pintar), M.pausa.seccion('Logros y misiones', caja));
  }

  /* ── temas del HUD en la pantalla del ordenador de a bordo ── */
  const temaTerminal = (u) => { if (u?.terminal) intento(() => M.modules?.terminal?.setTheme?.(u.terminal)); };
  const temaInicial = () => { const u = logros.hangar.equipped('hud'); if (u && u.id !== HUD_FABRICA) temaTerminal(u); };
  quitar.push(logros.onEquip(({ slot, item }) => { if (slot === 'hud') temaTerminal(item); }));

  /* ── la pintura en las naves de los otros modos ── */
  function pintarNaves(d) {
    const u = logros.hangar.equipped('casco'); if (!u?.paleta || u.id === CASCO_FABRICA) return 0;
    const i = d?.instancia; if (!i) return 0;
    const raiz = i.ship || i.nave || i.scene; if (!raiz?.traverse) return 0;
    return intento(() => repintarNave(M.THREE, raiz, u.paleta)) || 0;
  }

  /* ── lo que pasa dentro de otros modos y no viaja por el bus ── */
  let sonda = 0, colgados = [];
  const soltarModo = () => { clearInterval(sonda); sonda = 0; colgados.splice(0).forEach((f) => intento(f)); };
  // la cartografía y el atlas dejan cambiar de semilla sin salir: se mira de vez en cuando qué hay delante
  function vigilar(leer, evento) {
    let visto = null;
    const mirar = () => { const x = intento(leer); if (!x?.seed || x.seed === visto) return; visto = x.seed; logros.track(evento, x); };
    mirar(); sonda = setInterval(mirar, 2000);
  }
  const MODOS = {
    sistema: (i) => vigilar(() => {
      const s = i.sistema?.spec || i.sistema, clase = s?.estrellas?.[0]?.claseNombre;
      return s?.seed != null && { seed: String(s.seed), name: s.nombre, type: s.estrellas?.length > 1 ? s.arquitecturaNombre || clase : clase };
    }, 'sistema'),
    atlas: (i) => vigilar(() => { const v = i.visor, m = v?.meta; return m && { seed: `${m.tipo}--${m.seed}`, name: m.nombre, type: m.tipoNombre, system: 'atlas' }; }, 'exotico'),
    paseo: (i) => {
      const t = i.paseo?.tasks; if (!t?.on) return;
      colgados.push(t.on('tarea', (x) => logros.track('tarea', { id: x.id, name: x.titulo })), t.on('regreso', (x) => logros.track('regreso', { ...x })));
    },
    // en el planetario casi siempre hay alguna sombra cruzando: solo cuenta la que se sigue más despacio de lo normal, unos diez segundos
    orbitas: () => {
      const o = M.orbitas?.sim, visto = new Map(); if (!o?.eclipses) return;
      let t = o.t;
      sonda = setInterval(() => intento(() => {
        const lento = o.t !== t && Math.abs(o.escalaTiempo) < .03, ahora = new Set(); t = o.t;
        for (const e of o.eclipses()) { const k = `${e.ocultador}|${e.receptor}`; ahora.add(k); visto.set(k, (visto.get(k) ?? 0) + (lento ? 1 : 0)); }
        for (const k of visto.keys()) if (!ahora.has(k)) visto.delete(k);
        const k = [...visto].find(([, n]) => n >= 10)?.[0]; if (!k) return;
        const [por, en] = k.split('|').map((id) => (id === 'nave' ? 'La Malkevnia' : o.cuerpo(id)?.nombre));
        clearInterval(sonda); logros.track('eclipse', { id: k, name: en, por });
      }), 1000);
    },
  };
  // un viaje del planetario puede acabar con la pantalla cerrada: se escucha siempre
  let orbitas = false;
  const oirOrbitas = () => {
    const o = M.orbitas?.sim; if (orbitas || !o?.on) return; orbitas = true;
    quitar.push(o.on('llegada', (x) => logros.track('orbita', { id: x.destino, name: intento(() => o.cuerpo(x.destino)?.nombre) })));
  };
  oir('modeready', (d) => { pintarNaves(d); soltarModo(); if (d?.instancia) intento(() => MODOS[d.mode]?.(d.instancia)); });
  oir('mode', (d) => { if ((d?.mode || 'nave') === 'nave') soltarModo(); });
  quitar.push(soltarModo);

  /* ── cuándo enseñar los avisos ── */
  // esperan mientras dura la cinemática, mientras duermes y un momento al embarcar, para que lo primero que se vea sea la nave
  let salaVista = false, cinematica = false, duerme = false, hasta = 0, reloj = 0;
  const revisar = () => {
    clearTimeout(reloj); const resta = hasta - performance.now();
    logros.hold(cinematica || duerme || resta > 0 || !jugando());
    if (!cinematica && !duerme && resta > 0) reloj = setTimeout(revisar, resta + 30);
  };
  const esperar = (ms) => { hasta = Math.max(hasta, performance.now() + ms); revisar(); };
  oir('room', () => { salaVista = true; });
  oir('start', () => {
    esperar(2600);
    // la nave emite `room` al cambiar de sala; en la primera, según la versión, puede no hacerlo
    setTimeout(() => { if (!salaVista && M.lastRoom?.id) logros.track('room', { id: M.lastRoom.id, prev: null }); }, 900);
  });
  oir('mode', (d) => { const antes = cinematica; cinematica = d?.mode === 'intro'; if (antes && !cinematica) esperar(2600); else revisar(); });
  oir('sleep', (d) => { duerme = !!d && d.phase !== 'wake'; esperar(duerme ? 0 : 1400); });
  quitar.push(() => clearTimeout(reloj)); revisar();

  /* ── los paquetes de cada módulo ── */
  const ampliar = (ids) => { oirOrbitas(); let n = 0; for (const id of ids || []) if (id && !montados.has(id)) { montados.add(id); n++; } if (n) logros.define(definicion()); temaInicial(); };
  oir('loaded', (d) => ampliar(d?.ok ?? Object.keys(M.extensiones || {})));
  oir('modules', temaInicial);
  ampliar(Object.keys(M.extensiones || {}));

  /* ── vitrina ── */
  let vitrina = null;
  const fina = () => !M.TOUCH && (intento(() => M.calidad?.()) ?? 'alta') !== 'baja';
  if (M.registerModule && M.rooms?.[SITIO.sala]) await intento(() => M.registerModule(SITIO.sala, {
    async mount(ctx) {
      vitrina = await crearVitrinaPorPartes(ctx.THREE || M.THREE, logros, { detalle: fina() ? 1 : .6 });
      const g = vitrina.group; g.position.set(SITIO.x, SITIO.y, SITIO.z); g.rotation.y = SITIO.giro;
      (ctx.scene || M.scene).add(g);
      ctx.addCollider?.(54, SITIO.z - .5, 54.32, SITIO.z + .5);
      ctx.addInteract?.({ x: SITIO.x + 1.24, z: SITIO.z, r: 1.7, label: 'Consultar la vitrina de logros', run: () => abrir('logros') });
    },
    update(t) {
      if (!vitrina || !enNave() || M.visibilidad?.ve?.(SITIO.sala) === false) return;
      const p = M.player; if (p && Math.hypot(p.x - SITIO.x, p.z - SITIO.z) > CERCA) return;
      vitrina.update(t);
    },
    unmount() { vitrina?.group.parent?.remove(vitrina.group); vitrina?.dispose(); vitrina = null; },
  }, { replace: false }));

  M.logros = logros;
  return {
    logros, tablero, get vitrina() { return vitrina; }, abrir, pintarNaves,
    dispose() { quitar.splice(0).forEach((f) => intento(f)); vitrina?.group.parent?.remove(vitrina.group); vitrina?.dispose(); vitrina = null; logros.dispose(); if (M.logros === logros) delete M.logros; },
  };
}
