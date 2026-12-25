// De quién es la E cuando hay un tripulante cerca. La nave se la da a lo más cercano y a quien se mira de frente, así que con Tuerca al
// lado de una avería servía para hablar con él y el reactor se paraba.
// Lleva a Tuerca junto a cada mando (a los lados del capitán, delante, a su espalda o al otro lado del mando) y lee qué ofrece la nave.
//   node pruebas/tripulacion.mjs <carpeta de la nave con el módulo dentro>
import { abrir, servir } from './navegador.mjs';
import { resolve } from 'node:path';
const S = await servir([resolve(process.argv[2] || '../nave')], { three: resolve(process.env.THREE || '/opt/node-tools/node_modules/three') });
const b = await abrir(), p = await (await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' })).newPage();
await p.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); });
p.on('pageerror', e => console.log('ERROR', e.message));
await p.goto(S.url + '/index.html?intro=0');
await p.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 180000 });
await p.waitForFunction(() => window.Malkevnia?.extensiones?.tripulacion?.crew && window.Malkevnia.reactor && document.getElementById('start')?.hidden, null, { timeout: 180000 });
await p.evaluate(() => { const M = window.Malkevnia; M.setRender(() => { M.scene.updateMatrixWorld(); M.camera.updateMatrixWorld(); }); });
await p.waitForTimeout(1500);
const casos = await p.evaluate(async () => {
  const M = window.Malkevnia, R = M.reactor, J = window.__nave.player, crew = M.extensiones.tripulacion.crew, nav = crew.navegacion, l = [];
  const cuadros = n => new Promise(ok => { const f = () => (--n < 0 ? ok() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  const aviso = () => { const q = document.getElementById('prompt'); return q.hidden ? '—' : q.textContent.trim().replace(/^E/, ''); };
  const sala = M.rooms.maquinas, quien = id => crew.personajes.find(q => q.id === id);
  J.x = sala.cx; J.z = sala.z0 + 1; await cuadros(3);
  const fijo = Object.fromEntries(R.interactions.map(i => [i.id, [i.x, i.z]]));          // con el capitán lejos, cada mando está en su sitio
  // desde dónde se usa: a 0,95 m, del lado en que se cabe de pie
  const sitioDe = id => { const [x, z] = fijo[id]; let m = null; for (let k = 0; k < 24; k++) { const g = k / 24 * Math.PI * 2, X = x + Math.sin(g) * .95, Z = z + Math.cos(g) * .95; if (window.__nave.hits(X, Z)) continue; const lejos = Math.hypot(X - sala.cx, Z - sala.cz) + (nav.libreEn(X, Z, .3) ? .5 : 0); if (!m || lejos > m.lejos) m = { X, Z, lejos }; } return m; };
  const llevar = (x, z) => { crew.llevar('tuerca', x, z); for (let i = 0; i < 2600; i++) { crew.update(1 / 30, null, {}); const t = quien('tuerca'); if (Math.hypot(t.x - x, t.z - z) < .2) return true; } return false; };
  async function caso(id, donde, estado) {
    const s = sitioDe(id), [mx, mz] = fijo[id], d = Math.hypot(mx - s.X, mz - s.Z), ux = (mx - s.X) / d, uz = (mz - s.Z) / d;
    // alrededor del capitán: grados respecto a lo que mira, y metros
    const [g, r] = SITIO[donde], c = Math.cos(g * Math.PI / 180), n = Math.sin(g * Math.PI / 180), T = [s.X + (ux * c - uz * n) * r, s.Z + (uz * c + ux * n) * r];
    J.x = 40; J.z = 12; const cabe = nav.libreEn(T[0], T[1], .25) && llevar(T[0], T[1]);
    if (!cabe) return;
    J.x = s.X; J.z = s.Z; J.yaw = Math.atan2(-(mx - s.X), -(mz - s.Z)); J.pitch = 0;
    // la mira, al centro del mando
    let mejor = null; for (let q = -1.3; q <= 1.3; q += .05) { J.pitch = q; await cuadros(1); if (R.apuntado === id) { mejor ??= []; mejor.push(q); } }
    if (mejor) J.pitch = mejor[mejor.length >> 1]; await cuadros(3);
    const t = quien('tuerca'); l.push({ estado, id, donde, mira: R.apuntado || 'nada', tuerca: +Math.hypot(t.x - J.x, t.z - J.z).toFixed(2), mando: +d.toFixed(2), ofrece: aviso(), bien: !/Tuerca/.test(aviso()) });
  }
  const SITIO = { 'a la derecha': [90, .65], 'a la izquierda': [-90, .65], 'delante, a la derecha': [48, .75], 'delante, a la izquierda': [-48, .75], 'delante': [16, 1.5], 'detrás del mando': [0, 1.9], espalda: [180, .7] }, lados = Object.keys(SITIO);
  for (const id of ['v-refrigerante', 'v-inyector', 'contencion', 'bomba', 'consola']) for (const d of lados) await caso(id, d, 'reposo');
  for (const [tipo, id] of [['contencion', 'contencion'], ['sobrecalentamiento', 'bomba'], ['fuga', 'fuga']]) {
    R.forzarAveria(tipo); await cuadros(2); const a = R.state.averias.find(q => q.tipo === tipo); const cual = tipo === 'fuga' ? 'fuga-' + a.lugar.slice(-1) : id;
    for (const d of lados) { await caso(cual, d, 'avería'); R.state.temperatura = .5; R.state.contencion = Math.max(.6, R.state.contencion); }
    R.state.averias.length = 0; R.state.bomba.atascada = false; for (const q of R.state.anillos) q.desalineacion = 0;
  }
  // de guardia, las válvulas tampoco esperan
  R.sim.accion('turno', 'iniciar'); await cuadros(2);
  for (const id of ['v-inyector', 'v-refrigerante', 'v-reserva', 'v-alivio']) for (const d of lados) { R.state.temperatura = .5; R.state.averias.length = 0; await caso(id, d, 'guardia'); }
  R.sim.accion('turno', 'terminar'); await cuadros(2);
  // y al revés: sin prisas, quien se mira a la cara contesta aunque haya un mando detrás
  const frente = async (id, re, nombre) => { const t = quien(id), sitio = []; for (let k = 0; k < 24; k++) { const g = k / 24 * Math.PI * 2, X = t.x + Math.sin(g) * 1.25, Z = t.z + Math.cos(g) * 1.25; if (!window.__nave.hits(X, Z)) sitio.push([X, Z]); }
    for (const [X, Z] of sitio.slice(0, 3)) { J.x = X; J.z = Z; J.yaw = Math.atan2(-(quien(id).x - X), -(quien(id).z - Z)); J.pitch = -.35; await cuadros(3); J.yaw = Math.atan2(-(quien(id).x - J.x), -(quien(id).z - J.z)); await cuadros(2);
      l.push({ estado: 'a la cara', id: nombre, donde: '', mira: R.apuntado || 'nada', tuerca: +Math.hypot(quien(id).x - J.x, quien(id).z - J.z).toFixed(2), mando: 0, ofrece: aviso(), bien: re.test(aviso()) }); } };
  J.x = 40; J.z = 12; for (let i = 0; i < 400; i++) crew.update(1 / 30, null, {});
  await frente('gato', /Sputnik/, 'el gato');
  J.x = 40; J.z = 12; llevar(...(() => { const [x, z] = fijo['v-inyector']; return [x + (x - sala.cx) * .45, z + (z - sala.cz) * .45]; })()); await frente('tuerca', /Tuerca/, 'Tuerca');
  return l;
});
let mal = 0; for (const c of casos) { if (!c.bien) mal++; console.log(c.bien ? 'bien' : 'MAL ', c.estado.padEnd(9), c.id.padEnd(15), c.donde.padEnd(24), `${c.mando ? `Tuerca a ${c.tuerca} m, el mando a ${c.mando}` : `a ${c.tuerca} m`}, mira a ${c.mira}`.padEnd(58), '→', c.ofrece); }
console.log(`${casos.length - mal} de ${casos.length} como deben`);
await b.close(); S.cerrar(); process.exit(mal ? 1 : 0);
