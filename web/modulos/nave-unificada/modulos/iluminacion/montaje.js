//# allFunctionsCalledOnLoad
// montaje.js · monta la iluminación nueva en La Malkevnia (extensión de la capa unificada; ver CONTRATO.md).
// También sirve en la nave suelta:  import('…/iluminacion/montaje.js').then(m => m.default(window.Malkevnia))
//
// - No crea renderer, bucle ni luces: viste los materiales de la nave, se cuelga de M.setRender y lee las luces
//   de la escena tal como están, así que M.atenuar() y cualquier módulo que toque una lámpara siguen mandando.
// - El nivel sigue al modo rendimiento (bajo, medio, alto, ultra) y a sus casillas de sombras y postproceso.
// - Si algo falla se quita solo y la nave vuelve a pintar como antes.

import { setupPipeline, conectarRendimiento, conectarCalidad, materiales, GRADACIONES } from './iluminacion.js';
import { holograma, polvo } from './volumetricos.js';
import { planoNave, leerPuertas, vestirNave, SOL_NAVE } from './nave.js';
import { nivel as aNivel } from './niveles.js';

const CLAVE = 'malkevnia.iluminacion';
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } };
const guardar = o => { try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch { /* sin almacenamiento */ } };

export default async function montar(M) {
  const { renderer, scene, camera } = M;
  if (!renderer?.capabilities?.isWebGL2) throw new Error('la iluminación nueva necesita WebGL 2');
  const RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href).catch(() => null);
  const prefs = { activa: true, color: 'sala', ...leer() };
  let montada = null, nodo = null;

  const salaActual = () => {
    const p = M.player; let id = M.lastRoom?.id;
    if (!id && p) for (const r of Object.values(M.rooms)) if (p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1) id = r.id;
    return id || 'pasillo';
  };

  async function encender() {
    if (montada) return montada;
    const a = RP?.ajustes?.(), tier = a?.nombre ?? M.calidad?.() ?? 'alto', enCapa = document.documentElement.classList.contains('mk-telon');
    materiales.setNivel(aNivel(tier));                    // antes de vestir la nave: si no, las texturas se empiezan en una resolución y se repiten en otra
    const soltar = [], traje = vestirNave(M), plano = planoNave(M);
    let p = null;
    const fin = () => {
      M.setRender(null);
      for (const f of soltar.splice(0).reverse()) { try { f(); } catch (e) { console.warn('[iluminación]', e); } }
      p?.dispose(); traje.deshacer(); montada = null;
    };
    try {
      p = setupPipeline(renderer, scene, camera, tier, {
        plano, luces: M.luces, puertas: leerPuertas(plano), claraboya: M.exterior?.claraboya, sol: SOL_NAVE,
        espejo: traje.suelos, sinRebote: traje.sinRebote, estructura: traje.estructura(), sala: salaActual(), hornear: false,
        // la luz rebotada y las fotos de los reflejos vienen hechas con la nave (guardado.js); por los ventanales del puente se ve un planeta
        // distinto en cada viaje, así que las suyas se repiten. A bordo no se rehace nada solo: bastaba con coger tres juegos de la balda
        horno: globalThis.MALKEVNIA_HORNO?.entero?.('luz') ?? null, variables: ['puente'], autoHorno: !enCapa, aPartes: enCapa,
        gradacion: prefs.color === 'sala' ? null : prefs.color,
        mostrarTodo: (si, p) => { const v = M.visibilidad; if (!v) return; if (si) p ? v.fotografiar(...p) : v.pausar(); else v.fotografiando ? v.fotografiar() : v.reanudar(); },
      });
      p.revisar = () => { traje.revisar(); p.motor.escanear(); traje.actualizar(p.rasgos.hdr, p.nivel); };
      soltar.push(RP?.onChange ? conectarRendimiento(p, RP) : conectarCalidad(p, M));

      // cada sala tiene su exposición, su resplandor, su aire y su color
      const alCambiarSala = e => p.setSala(e.detail?.id);
      addEventListener('malkevnia:room', alCambiarSala); soltar.push(() => removeEventListener('malkevnia:room', alCambiarSala));

      // la mesa del puente proyecta un planeta de verdad en vez de la malla de alambre
      const alambre = buscarHolograma(scene);
      if (alambre) {
        const h = holograma({ radio: .34, haz: .3 }); h.position.y = 0; alambre.grupo.add(h);
        for (const o of alambre.viejos) o.visible = false;
        const off = M.onFrame?.(t => h.update(t));
        soltar.push(() => { off?.(); h.removeFromParent(); h.dispose(); for (const o of alambre.viejos) o.visible = true; });
      }
      const motas = polvo(p.motor); scene.add(motas); soltar.push(() => { motas.removeFromParent(); motas.dispose(); });

      // los búferes del composer de la nave no se usan mientras tanto: se devuelve su memoria (se recrean solos)
      for (const rt of [M.composer?.renderTarget1, M.composer?.renderTarget2, M.bloom?.renderTargetBright, ...(M.bloom?.renderTargetsHorizontal || []), ...(M.bloom?.renderTargetsVertical || [])]) rt?.dispose?.();

      let n = 0, malos = 0, tNave = 0;
      const pintar = (dt, t) => {
        tNave = t;
        if (++n % 45 === 1) traje.revisar();
        const hdr = p.rasgos.hdr && !renderer.xr?.isPresenting;
        traje.actualizar(hdr, p.nivel);
        motas.visible = p.nivel >= 2; if (motas.visible) motas.update(t, camera, renderer.domElement.height);
        try { p.frame(dt); malos = 0; }
        catch (e) {
          console.warn('[iluminación] frame', e);
          renderer.setRenderTarget(null); renderer.render(scene, camera);
          if (++malos > 5) { console.error('[iluminación] se desactiva'); fin(); pintarBotones(); }
        }
      };
      // Los shaders nuevos se compilan en segundo plano (si el navegador sabe) antes de cambiar el render. Con el telón de la capa
      // echado no se está pintando nada: no hay que esperar a nadie, los pide ella con toda la nave en su sitio.
      traje.actualizar(p.rasgos.hdr, p.nivel);
      if (!enCapa) {
        M.setRender(() => {});
        await Promise.race([p.preparar().catch(() => {}), new Promise(r => setTimeout(r, 6000))]);
      }
      await p.listo;
      M.setRender(pintar);
      const rehacer = () => p.revisar();
      addEventListener('malkevnia:modules', rehacer); addEventListener('malkevnia:loaded', rehacer);
      soltar.push(() => { removeEventListener('malkevnia:modules', rehacer); removeEventListener('malkevnia:loaded', rehacer); });
      montada = { pipeline: p, traje, fin, get t() { return tNave; } };
      return montada;
    } catch (e) { fin(); throw e; }
  }

  /* ---------- menú de pausa ---------- */
  function pintarBotones() {
    if (!nodo) return;
    nodo.querySelector('input').checked = !!montada;
    nodo.querySelector('select').value = prefs.color; nodo.querySelector('select').disabled = !montada;
  }
  function seccion() {
    if (!M.pausa?.seccion) return () => {};
    const NOMBRES = { sala: 'El de cada sala', 'purpura-chill': 'Púrpura en calma', nebulosa: 'Nebulosa', ambar: 'Ámbar', frio: 'Frío metálico', terminal: 'Terminal', reactor: 'Reactor', cine: 'Cine', descanso: 'Descanso', neutro: 'Sin gradación' };
    nodo = document.createElement('div'); nodo.className = 'il-ajustes';
    nodo.innerHTML = `<style>.il-ajustes{display:grid;gap:10px;font:500 13px/1.4 var(--f-body,sans-serif);color:var(--text,#e9e2ff)}.il-ajustes label{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:32px}.il-ajustes input{width:20px;height:20px;accent-color:var(--accent,#b59bff)}.il-ajustes select{font:inherit;color:inherit;background:var(--panel-denso,#150f2a);border:1px solid var(--line,rgba(170,140,255,.28));border-radius:999px;padding:5px 12px;max-width:60%}.il-ajustes :focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:2px}</style>
      <label><span>Luz y materiales de nueva generación</span><input type="checkbox"></label>
      <label><span>Color de la imagen</span><select>${Object.keys(NOMBRES).filter(k => k === 'sala' || GRADACIONES[k]).map(k => `<option value="${k}">${NOMBRES[k]}</option>`).join('')}</select></label>`;
    nodo.querySelector('input').addEventListener('change', async e => {
      prefs.activa = e.target.checked; guardar(prefs);
      try { if (prefs.activa) await encender(); else montada?.fin(); } catch (x) { console.warn('[iluminación]', x); M.hud?.toast?.('No se ha podido activar la iluminación nueva'); }
      pintarBotones();
    });
    nodo.querySelector('select').addEventListener('change', e => { prefs.color = e.target.value; guardar(prefs); montada?.pipeline.setGradacion(prefs.color === 'sala' ? null : prefs.color); });
    return M.pausa.seccion('Iluminación', nodo);
  }
  const quitarSeccion = seccion();
  if (prefs.activa) await encender();
  pintarBotones();

  return {
    get pipeline() { return montada?.pipeline ?? null; },
    get activa() { return !!montada; },
    materiales,
    /** Viste y alumbra lo que se acabe de montar. Sin nada nuevo no cuesta ni un milisegundo. */
    revisar() { montada?.pipeline.revisar(); },
    /** Enciende o apaga la iluminación nueva en caliente (compara antes y después). */
    async alternar(si = !montada) { if (si) await encender(); else montada?.fin(); pintarBotones(); return !!montada; },
    setNivel: n => montada?.pipeline.setNivel(aNivel(n)),
    dispose() { montada?.fin(); quitarSeccion?.(); materiales.dispose(); },
  };
}

/** Grupo de la mesa holográfica del puente (icosaedro y anillo de alambre), si sigue puesto. */
function buscarHolograma(scene) {
  let g = null;
  scene.traverse(o => { if (!g && o.isMesh && o.material?.wireframe && o.geometry?.type === 'IcosahedronGeometry') g = o.parent; });
  if (!g || g === scene) return null;
  return { grupo: g, viejos: g.children.filter(o => o.isMesh && (o.material?.wireframe || o.geometry?.type === 'SphereGeometry')) };
}
