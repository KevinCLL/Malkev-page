// Ir a cualquier sitio desde fuera, esté como esté la nave: la web cambia de página sin volver a cargarla.
//
//   Malkevnia.ir('sala=juegos' | 'modo=universo&planeta=izaro' | 'museo=thalassa' | 'sistema-duna' | 'plano' | '')
//
// Entiende los mismos enlaces que la dirección (enlaces.js). Antes de embarcar solo cambia el destino del botón EMBARCAR. A bordo pone la
// pantalla en negro en el acto, para que no se vea el sitio anterior, cierra lo que haya encima (pausa, panel, plano, lector, butaca), sale
// del viaje abierto y va; el negro se quita ya en el sitio nuevo. Con '' o un enlace que no existe se queda donde está: solo cierra la pausa.
// La promesa se cumple al llegar, con los avisos a la web (`room`, `mode`) ya entregados.
import { leerDestino } from './enlaces.js';

const $ = id => document.getElementById(id), raiz = document.documentElement;
const espera = ms => new Promise(r => setTimeout(r, ms));
const hasta = async (f, ms) => { for (const t = performance.now(); !f() && performance.now() - t < ms;) await espera(40); return f(); };
const tecla = () => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }));
// de golpe, sin el fundido de 0,6 s
const apagar = () => { const f = $('fade'); if (f) f.style.transition = 'none'; raiz.classList.add('mk-negro'); if (f) { void f.offsetWidth; f.style.transition = ''; } };
// el universo, el vuelo libre y los museos son de la nave base: de ellos solo se sale por su botón
const SALIDA = '#uniWrap [data-k="exit"], #uniWrap [data-a="exit"], #surf .s-back';

export function crearIr({ M, N, modos, pausa, hayModal, aBordo, cambiarDestino, cumplir }) {
  const salir = () => { if (modos.actual === 'intro') tecla(); else if (modos.salir) modos.salir(); else document.querySelector(SALIDA)?.click(); };
  const despejar = async () => {
    pausa.cerrar();
    if ($('panel') && !$('panel').hidden) $('pClose')?.click();
    // el botón de salir de un viaje de la nave base no existe hasta que ha cargado: se insiste
    // El modo cambia antes de que el viaje se dé por cerrado, y hasta entonces no hace caso si se le pide otro sitio suyo: eran 20 s en negro
    if (await hasta(() => modos.actual === 'nave' || salir(), 20000)) { await Promise.race([modos.cerrado, espera(1000)]); await espera(0); }
    // la cinemática devuelve los mandos un momento después de cambiar de modo
    await hasta(() => !raiz.classList.contains('mk-cine') || raiz.classList.contains('mk-cine-sale'), 4000);
    for (let i = 0; i < 4 && hayModal(); i++) { tecla(); await espera(120); }
  };
  const leer = enlace => (enlace?.vacio === undefined ? leerDestino({ search: '', hash: '#' + String(enlace ?? '').replace(/^#/, '') }) : enlace);   // o ya leído, el de la dirección (capa.js)
  const ir = async d => {
    if (!aBordo()) return cambiarDestino(d);
    if (d.vacio) return pausa.cerrar();
    apagar();
    try {
      await despejar();
      const sitio = d.sala && M.layout?.rooms?.find(r => r.id === d.sala)?.spawn;
      if (sitio) { M.teleport(sitio.x, sitio.z, sitio.yaw); M.player.pitch = 0; await hasta(() => N.lastRoom?.id === d.sala, 1500); }
      // el panel es para decir que no se ha podido abrir; las recreativas se juegan en su sala, sin salir de la nave
      // `entro`: con la página ocupada, un Esc llega antes que la mirada siguiente, y al volver a mirar ya se está otra vez en la nave: eran 20 s en negro
      else {
        let entro = false; const no = M.bus.on('mode', m => { entro ||= m?.mode !== 'nave'; });
        cumplir(d); if (!d.plano) await hasta(() => entro || !$('panel').hidden || (d.modo === 'recreativas' && N.lastRoom?.id === 'recreativa'), 20000); no();
      }
      await espera(120);
    } finally { raiz.classList.remove('mk-negro'); }
  };
  // de uno en uno: si llegan dos seguidos, el segundo espera al primero. Lo negro no espera
  let ultimo = Promise.resolve();
  // Un enlace que no existe no apaga nada: no habría quien volviera a encender
  return enlace => { const d = leer(enlace); if (aBordo() && !d.vacio) apagar(); return (ultimo = ultimo.catch(() => {}).then(() => ir(d))); };
}
