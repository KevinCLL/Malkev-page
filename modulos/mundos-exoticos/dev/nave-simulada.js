// nave-simulada.js · Lo justo de la nave para probar montaje.js sin ella: el bus, la pausa y un modos.entrar que hace lo mismo y en el mismo orden que el
// de malkevnia-unificada/unificada/capa.js, con sus fundidos de 600 ms. `log` guarda [ms, qué] desde la última llamada a `cero()`.
// `directo(modo, id)` es embarcar con un destino (ir.js): negro en el acto con html.mk-negro, y el viaje se abre debajo sin esperar al fundido.
export function naveSimulada({ calidad = 'alta', conModos = true, demora = 0 } = {}) {
  const log = []; let t0 = performance.now(); const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const apunta = (x) => log.push([Math.round(performance.now() - t0), x]), emit = (ev, d) => { apunta(ev + ':' + (d?.mode ?? d?.type ?? '')); dispatchEvent(new CustomEvent('malkevnia:' + ev, { detail: d })); };
  const velo = document.createElement('div'); velo.id = 'fade'; velo.style.cssText = 'position:fixed;inset:0;z-index:40;background:#000;opacity:0;transition:opacity .6s;pointer-events:none'; document.body.appendChild(velo);
  document.head.append(Object.assign(document.createElement('style'), { textContent: 'html.mk-negro #fade{opacity:1!important}' })); const raiz = document.documentElement.classList;
  const fundido = async (v) => { apunta('fundido:' + v); velo.style.opacity = v; if (v && getComputedStyle(velo).opacity === '1') return; await wait(600); }, modos = { actual: 'nave' };
  const directo = (modo, id) => { addEventListener('malkevnia:modeready', () => raiz.remove('mk-negro'), { once: true }); const t = velo.style.transition; velo.style.transition = 'none'; raiz.add('mk-negro'); void velo.offsetWidth; velo.style.transition = t; emit('destino', { modo, id }); };
  modos.entrar = (id, op = {}) => new Promise(async (resolver, rechazar) => {
    if (modos.actual !== 'nave') return rechazar(new Error('ya hay un modo abierto: ' + modos.actual));
    await fundido(1); modos.actual = id; emit('mode', { mode: id });
    const wrap = document.createElement('div'); wrap.className = 'mk-modo'; wrap.style.cssText = 'position:fixed;inset:0;z-index:30;background:#000'; document.body.appendChild(wrap);
    let inst = null, fuera = false;
    const salir = async () => {
      if (fuera) return; fuera = true; await fundido(1); inst?.stop?.(); await inst?.dispose?.(); wrap.remove(); modos.actual = 'nave'; emit('mode', { mode: 'nave' }); await fundido(0); resolver();
    };
    try { if (demora) await wait(demora); inst = await op.crear({ contenedor: wrap, salir, calidad }); inst?.start?.(); emit('modeready', { mode: id }); } catch (e) {
      apunta('fallo:' + e.message); fuera = true; wrap.remove(); modos.actual = 'nave'; emit('mode', { mode: 'nave' }); await fundido(0); return rechazar(e);
    }
    await fundido(0);
  });
  return {
    log, cero() { log.length = 0; t0 = performance.now(); }, apunta, suspend() { apunta('suspend'); }, resume() { apunta('resume'); }, calidad: () => calidad, bus: { emit }, directo,
    pausa: { seccion(t) { apunta('pausa:' + t); } }, planetasProcedurales: { registerPlanetTypes() {} }, ...(conModos ? { modos } : {}),
  };
}
