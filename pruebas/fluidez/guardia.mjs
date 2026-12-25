// Un turno de guardia entero en la sala de máquinas, jugado como una persona y al ritmo de la pantalla: anda hasta cada mando, lo mira y pulsa E.
// Gira válvulas hasta la marca del panel, sella fugas, rearma la bomba y fija los anillos. Al acabar deja que el núcleo se pase de temperatura,
// salta la parada de emergencia y lo vuelve a arrancar. Va con el sonido encendido, que las averías también lo usan. Unos cinco minutos.
//
//   npm run recorrido -- guardia
//
// Cada cosa que hace se cuenta aparte («guardia: una fuga»), así que recorrido.mjs dice en cuál llega tarde un fotograma y por qué.

/** Lo que hace falta dentro de la página: queda en `__guardia`. */
function enLaPagina() {
  const P = window.__piloto, M = window.Malkevnia, S = M.reactor, j = M.player;
  const cadaCuadro = (f) => new Promise((bien) => { let antes = 0; const g = (t) => { const dt = antes ? Math.min(0.1, (t - antes) / 1000) : 0.016; antes = t; if (f(dt) === true) bien(); else requestAnimationFrame(g); }; requestAnimationFrame(g); });
  const tecla = (code, baja) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(baja ? 'keydown' : 'keyup', { code, key: code.slice(3).toLowerCase(), bubbles: true, cancelable: true }));
  const vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mando = (id) => S.controles().find((c) => c.id === id);
  S.on('scram', (d) => { window.__guardia.porQue ??= d.motivo; });
  window.__guardia = {
    estado() {
      const e = S.state;
      return { averias: e.averias.map((a) => ({ tipo: a.tipo, lugar: a.lugar })), turno: !!e.turno?.activo, resultado: e.turno?.resultado, calor: e.temperatura, presion: e.presion, nivel: e.refrigerante, parada: e.enParada, modo: S.modo };
    },
    /** Anda hasta el mando y lo pone en el centro de la vista. Devuelve a qué distancia se queda, qué mando tiene delante y qué ofrece la nave con la E. */
    async hasta(id) {
      const c = mando(id), t0 = performance.now(), ojos = M.camera?.position.y ?? 1.65;
      if (Math.hypot(c.x - j.x, c.z - j.z) > 1.1) await P.ir(c.x, c.z);
      await cadaCuadro((dt) => {
        const dx = c.x - j.x, dz = c.z - j.z, k = 1 - Math.exp(-dt / 0.14), giro = vuelta(Math.atan2(-dx, -dz) - j.yaw), alza = Math.atan2(c.y - ojos, Math.hypot(dx, dz)) - j.pitch;
        j.yaw += giro * k; j.pitch += alza * k;
        return (Math.abs(giro) < 0.03 && Math.abs(alza) < 0.03) || performance.now() - t0 > 20_000;
      });
      await P.esperar(250);
      const aviso = document.getElementById('prompt');
      return { lejos: +Math.hypot(c.x - j.x, c.z - j.z).toFixed(2), apuntado: S.apuntado, aviso: aviso?.hidden ? 'nada' : aviso?.textContent.trim() };
    },
    /** Con la válvula cogida, mantiene la tecla hasta que la barra llega a la marca del panel, pero sin cerrarla por debajo de `minimo` (%). */
    async girar(minimo) {
      const n = document.querySelector('.smq-medidor'), barra = n?.querySelector('i'), marca = n?.querySelector('b');
      if (!n) return false;
      const falta = () => Math.max(minimo, parseFloat(marca.style.left.replace('calc(', ''))) - parseFloat(barra.style.width), t0 = performance.now(), code = falta() > 0 ? 'KeyD' : 'KeyA', lado = Math.sign(falta());
      if (Math.abs(falta()) > 2) { tecla(code, true); await cadaCuadro(() => S.modo !== 'valvula' || falta() * lado < 1 || performance.now() - t0 > 4000); tecla(code, false); }
      return true;
    },
    /** En el panel de los anillos, pulsa cuando la marca pasa por la ventana. Se cierra solo al fijar el último. */
    async anillos() {
      const t0 = performance.now(); let ultima = t0;
      await cadaCuadro(() => {
        if (S.modo !== 'calibracion') return true;
        const a = S.state.anillos.find((x) => x.desalineacion > 0), ya = performance.now();
        if (a && ya - ultima > 450 && Math.abs(vuelta(a.fase)) < S.sim.VENTANA_ANILLO * 0.4) { ultima = ya; tecla('KeyE', true); tecla('KeyE', false); }
        return ya - t0 > 30_000;
      });
    },
    /** Descuida el reactor: con el núcleo tres segundos por encima del límite salta la parada de emergencia. */
    async alLimite() { const e = S.state, t0 = performance.now(); await cadaCuadro(() => { if (e.enParada || performance.now() - t0 > 15_000) return true; e.temperatura = Math.max(e.temperatura, 1.02); }); return e.enParada; },
    /** El rato que tarda en enfriarse, deprisa: hasta que se puede volver a arrancar. */
    async enfriar() {
      S.sim.accion('valvula', { id: 'refrigerante', valor: 0.9 }); S.sim.accion('valvula', { id: 'reserva', valor: 1 });
      const t0 = performance.now(); await cadaCuadro(() => { for (let i = 0; i < 20; i++) S.sim.paso(0.1, { presente: true }); return S.sim.puedeArrancar().ok || performance.now() - t0 > 30_000; });
      return S.sim.puedeArrancar();
    },
    porQue: null,
    async sonido() { const b = document.getElementById('sound'); if (/no$/i.test(b?.textContent ?? '')) b.click(); await P.esperar(2500); return b?.textContent; },
  };
}

const AVERIA = { fuga: ['una fuga', (a) => `fuga-${a.lugar.slice(-1)}`], sobrecalentamiento: ['la bomba', () => 'bomba'], contencion: ['los anillos', () => 'contencion'] };
const explica = (d) => `a ${d.lejos} m, mirando a ${d.apuntado}, y la nave ofrece «${d.aviso}»`;
const PRISA = ['contencion', 'sobrecalentamiento', 'fuga']; // cuál se arregla antes si hay varias: sin campo, el reactor se para solo
const RONDA = ['refrigerante', 'inyector', 'reserva', 'alivio'], MINIMO = { refrigerante: 45 }; // con la del refrigerante casi cerrada, una avería larga acaba en parada
/** La válvula que toca: la que pide el panel y, si no pide ninguna, la siguiente de la ronda. */
const toca = (e, n) => (e.calor > 0.62 ? 'refrigerante' : e.presion > 0.8 ? 'alivio' : e.nivel < 0.6 ? 'reserva' : RONDA[n % RONDA.length]);

/** `p`, la página; `en`, cómo se llama lo que venga ahora; `esperar`, milisegundos; `recoger`, guarda los saltos que apunta la nave. */
export async function guardia({ p, en, esperar, recoger }) {
  await p.evaluate(enLaPagina);
  const G = (f, x) => p.evaluate(([n, y]) => window.__guardia[n](y), [f, x]), E = () => p.keyboard.press('KeyE'), notas = [], hechas = {};
  await en('preparar'); await p.evaluate(() => window.Malkevnia.irASala('maquinas')); await esperar(1500); const sonido = await G('sonido');

  /** Va a la avería y la arregla, mientras `sigue` diga que hace falta. Devuelve su nombre y lo que había al llegar. */
  const arreglar = async (a, sigue) => {
    const [nombre, mando] = AVERIA[a.tipo]; await en(`guardia: ${nombre}`);
    const d = await G('hasta', mando(a));
    if (a.tipo === 'contencion') { await E(); await esperar(500); await G('anillos'); await esperar(1200); } else for (let i = 0; i < 6 && sigue(await G('estado')); i++) { await E(); await esperar(650); }
    return [nombre, d];
  };

  await en('guardia: empezar'); await G('hasta', 'consola'); await E(); await esperar(1200);
  if (!(await G('estado')).turno) throw new Error('el turno de guardia no empieza');
  let ronda = 0, atascos = 0;
  for (let e = await G('estado'); e.turno && atascos < 6; e = await G('estado')) {
    const a = e.averias.sort((x, y) => PRISA.indexOf(x.tipo) - PRISA.indexOf(y.tipo))[0];
    if (!a) {
      const v = toca(e, ronda++); await en(`guardia: válvula de ${v}`);
      const d = await G('hasta', `v-${v}`); await E(); await esperar(400);
      if (await G('girar', MINIMO[v] ?? 0)) { await esperar(300); await E(); } else if ((await G('estado')).turno) { atascos++; notas.push(`no coge la válvula de ${v}: ${explica(d)}`); }
      await esperar(500); continue;
    }
    const [nombre, d] = await arreglar(a, (x) => x.turno && x.averias.some((y) => y.tipo === a.tipo)); // si el turno acaba, la E cerraría el resumen
    const y = await G('estado');
    if (y.turno && y.averias.some((x) => x.tipo === a.tipo && x.lugar === a.lugar)) { atascos++; notas.push(`${nombre} sin reparar: ${explica(d)}`); } else if (y.turno) hechas[nombre] = (hechas[nombre] ?? 0) + 1;
  }
  const { resultado } = await G('estado');
  await en('guardia: el resumen'); await esperar(3000); await E(); await esperar(800); await recoger();

  await en('guardia: al límite'); const salta = await G('alLimite'); if (!salta) notas.push('la parada de emergencia no salta');
  await en('guardia: la parada'); await esperar(3000); if ((await G('estado')).modo) { await E(); await esperar(500); }
  await p.evaluate(() => window.__piloto.mirar(Math.PI * 0.8, 5000));
  // con una avería pendiente no arranca
  for (const a of (await G('estado')).averias) { const queda = (x) => x.averias.some((y) => y.tipo === a.tipo), [nombre, d] = await arreglar(a, queda); if (queda(await G('estado'))) notas.push(`${nombre} sin reparar en la parada: ${explica(d)}`); }
  await en('preparar'); const frio = await G('enfriar'); if (!frio.ok) notas.push(`no se puede arrancar: ${frio.motivo}`);
  await en('guardia: arrancar'); await G('hasta', 'consola'); await E(); await esperar(9000);
  if ((await G('estado')).parada) notas.push('el reactor no arranca');
  await en(''); await recoger();
  console.log(`  guardia: ${resultado?.rango ?? 'sin acabar'}, ${resultado?.puntos ?? 0} puntos; ${Object.entries(hechas).map(([k, n]) => `${k} ×${n}`).join(', ') || 'ninguna avería'}; ${(sonido ?? '').toLowerCase()}${notas.length ? `. OJO: ${notas.join('; ')}` : ''}`);
}
