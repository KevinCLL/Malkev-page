// De un viaje a otro con los enlaces de la web (Malkevnia.ir), también al mismo y nada más salir de él: que se abra, que la pantalla no se quede en negro
// y que el ratón no lo tenga la nave, que ya no se ve.
//   PARES='modo=sistema>sistema-duna modo=atlas>modo=universo'   VUELTA=0,300 (ms desde que se ha vuelto a la nave; vacío, solo de uno a otro)
module.exports = async ({ page, pasos, espera }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a);
  // Con el ratón cogido de verdad, el navegador de pruebas se inventa movimientos sin parar. Este candado es de mentira y se concede siempre, a los 20 ms,
  // como hace Chrome cuando lo ha soltado la propia página
  await ev(() => {
    document.exitPointerLock(); let quien = null; const avisa = () => document.dispatchEvent(new Event('pointerlockchange'));
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => quien });
    Element.prototype.requestPointerLock = function () { return new Promise(r => setTimeout(() => { quien = this; avisa(); r(); }, 20)); };
    document.exitPointerLock = () => { if (quien) { quien = null; setTimeout(avisa); } };
  });
  const hasta = async (f, a, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await ev(f, a)) return true; await pasos(1); await espera(20); } return false; };
  const correr = ms => hasta(() => false, null, ms);
  // los tres viajes de la nave base no avisan con `modeready`: su modo cambia cuando ya se ven
  const va = async enlace => {
    const n = await ev(e => { window.__llega = 0; const t = performance.now(); window.Malkevnia.ir(e).then(() => { window.__llega = performance.now() - t; }); return window.__ev.filter(x => x[0] === 'modeready').length; }, enlace);
    await hasta(() => window.__llega, null, 45000);
    const abierto = await hasta(([n, base]) => base ? window.Malkevnia.modos.actual !== 'nave' : window.__ev.filter(x => x[0] === 'modeready').length > n, [n, /universo|vuelo|museo/.test(enlace)], 30000);
    await correr(1500); return { abierto, ...await ev(() => ({ negro: +(window.__llega / 1000).toFixed(1), raton: document.pointerLockElement?.id === 'c' ? 'lo tiene la nave' : 'libre' })) };
  };
  const mira = (que, r) => di(r.abierto && r.negro < 12 && r.raton === 'libre', que, JSON.stringify(r));
  const pares = (process.env.PARES || 'modo=sistema>sistema-duna modo=atlas>modo=atlas modo=orbitas>modo=orbitas modo=paseo>modo=paseo superficie-vergel--rocio>superficie-desierto--duna modo=sistema>modo=universo').split(/\s+/);
  const vueltas = (process.env.VUELTA ?? '0,300').split(',').filter(Boolean).map(Number);
  for (const par of pares) {
    const [uno, dos] = par.split('>');
    await va(uno); mira(`de ${uno} a ${dos}`, await va(dos));
    for (const ms of vueltas) {
      if (await ev(() => window.Malkevnia.modos.actual === 'nave')) await va(uno);
      // del universo, el vuelo libre y los museos, que son de la nave base, se sale por su botón
      await ev(() => { const { salir } = window.Malkevnia.modos; if (salir) salir(); else document.querySelector('#uniWrap [data-k="exit"], #uniWrap [data-a="exit"], #surf .s-back')?.click(); }); await hasta(() => window.Malkevnia.modos.actual === 'nave', null, 20000); if (ms) await correr(ms);
      mira(`${dos}, ${ms} ms después de volver a la nave`, await va(dos));
    }
  }
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};
