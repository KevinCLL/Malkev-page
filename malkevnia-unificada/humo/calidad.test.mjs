// La memoria de la calidad automática (unificada/calidad.js), sin navegador:   node --test humo/calidad.test.mjs
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const almacen = new Map();
Object.assign(globalThis, { localStorage: { getItem: k => almacen.get(k) ?? null, setItem: (k, v) => void almacen.set(k, v) }, innerWidth: 3440, innerHeight: 1440, devicePixelRatio: 1, document: { hidden: false } });
const { vigilar, recordado, anotar, enAuto, techo, pantalla, NIVELES } = await import('../unificada/calidad.js');

const RTX = { gpu: 'NVIDIA GeForce RTX 3090', motivo: 'GPU dedicada de gama alta', recomendado: 'ultra' };
const RARA = { gpu: 'desconocida', motivo: 'El navegador oculta la GPU', recomendado: 'medio' };
/** Una visita de `seg` segundos a `fps` y con esa resolución. Devuelve lo que queda apuntado para la próxima. */
function visita(t, { info = RTX, nivel, escala = 1, fps = 60, seg = 60, minima = .6, prefs = { preset: 'auto' }, aBordo = () => true, pausado = false }) {
  let cambio = null;
  const v = vigilar({
    info, aBordo, cambiarYa: n => { cambio = n; },
    RP: { preferencias: () => prefs, ajustes: () => ({ nombre: nivel, escalaMin: minima }), escala: () => escala },
    afinador: () => ({ fps, pausado, objetivoEfectivo: 60 }),
  });
  t.mock.timers.tick(seg * 1000); v.parar();
  return { ...recordado(info.gpu), cambio };
}
const limpio = t => { almacen.clear(); t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.UTC(2026, 11, 24) }); };

test('la tarjeta que va bien se queda donde está', t => { limpio(t); const r = visita(t, { nivel: 'ultra' }); assert.equal(r.nivel, 'ultra'); assert.equal(r.cambio, null); assert.ok(!r.vetos); });
test('un nivel que se quedó corto sube en la visita siguiente, de uno en uno', t => {
  limpio(t); anotar(RTX.gpu, { nivel: 'medio', escala: 1 });
  let r = visita(t, { nivel: 'medio' }); assert.equal(r.nivel, 'alto'); assert.equal(r.cambio, null);
  r = visita(t, { nivel: 'alto' }); assert.equal(r.nivel, 'ultra');
  r = visita(t, { nivel: 'ultra' }); assert.equal(r.nivel, 'ultra');
});
test('si no puede con el nivel, baja en la visita siguiente y no vuelve a probarlo en quince días', t => {
  limpio(t); let r = visita(t, { nivel: 'ultra', escala: .6, fps: 41 }); assert.equal(r.nivel, 'alto'); assert.equal(r.cambio, null, 'a bordo no se recompila');
  r = visita(t, { nivel: 'alto' }); assert.equal(r.nivel, 'alto', 'vetado');
  t.mock.timers.tick(16 * 864e5); r = visita(t, { nivel: 'alto' }); assert.equal(r.nivel, 'ultra', 'pasados quince días se prueba otra vez');
});
test('a trompicones baja ya', t => { limpio(t); const r = visita(t, { nivel: 'alto', escala: .6, fps: 14 }); assert.equal(r.cambio, 'medio'); assert.equal(r.nivel, 'medio'); });
test('en el nivel más bajo no hay a dónde bajar', t => { limpio(t); const r = visita(t, { nivel: 'bajo', escala: .5, minima: .5, fps: 12 }); assert.equal(r.cambio, null); assert.equal(r.nivel, 'bajo'); });
test('un tirón suelto no cuenta', t => { limpio(t); visita(t, { nivel: 'ultra', escala: .6, fps: 30, seg: 12 }); const r = visita(t, { nivel: 'ultra', seg: 30 }); assert.equal(r.nivel, 'ultra'); assert.ok(!r.vetos); });
test('con la pausa puesta, la pestaña escondida o el nivel elegido a mano no se decide nada', t => {
  for (const caso of [{ aBordo: () => false }, { pausado: true }, { prefs: { preset: 'ultra' } }, { prefs: { preset: 'auto', dinamica: false } }]) { limpio(t); const r = visita(t, { nivel: 'ultra', escala: .6, fps: 10, ...caso }); assert.equal(r.nivel, undefined, JSON.stringify(caso)); assert.equal(r.cambio, null); t.mock.timers.reset(); }
  limpio(t); document.hidden = true; try { assert.equal(visita(t, { nivel: 'ultra', escala: .6, fps: 1 }).nivel, undefined); } finally { document.hidden = false; }
});
test('cada pantalla lleva su cuenta, y estirar un poco la ventana no la cambia', t => {
  limpio(t); visita(t, { nivel: 'ultra', escala: .6, fps: 41 }); assert.equal(recordado(RTX.gpu).nivel, 'alto');
  for (const [w, h] of [[3440, 1290], [2900, 1390]]) { innerWidth = w; innerHeight = h; assert.equal(recordado(RTX.gpu)?.nivel, 'alto', `${w}×${h}`); }
  innerWidth = 1920; innerHeight = 1080; assert.equal(recordado(RTX.gpu), null); anotar(RTX.gpu, { nivel: 'medio' }); innerHeight = 940; assert.equal(recordado(RTX.gpu).nivel, 'medio');
  innerWidth = 3440; innerHeight = 1440; assert.equal(recordado(RTX.gpu).nivel, 'alto'); assert.ok(pantalla() > 2.3);
});
test('hasta dónde se deja subir', () => {
  assert.equal(techo(RTX), 'ultra'); assert.equal(techo(RARA), 'alto'); assert.equal(techo({ ...RARA, movil: true }), 'medio'); assert.equal(techo({ software: true, recomendado: 'bajo' }), 'bajo');
  assert.equal(techo({ gpu: 'Adreno 610', motivo: 'Móvil', recomendado: 'bajo' }), 'bajo'); assert.deepEqual(NIVELES, ['bajo', 'medio', 'alto', 'ultra']);
});
test('el almacenamiento roto o de otra versión no estorba', t => {
  limpio(t); almacen.set('malkevnia.equipo.v2', '{mal'); assert.equal(recordado(RTX.gpu), null); almacen.set('malkevnia.equipo.v2', '[1]'); assert.equal(recordado(RTX.gpu), null);
  anotar(RTX.gpu, { nivel: 'pésimo' }); assert.equal(recordado(RTX.gpu), null); anotar(RTX.gpu, { nivel: 'alto' }); assert.equal(recordado(RTX.gpu).nivel, 'alto');
  for (let i = 0; i < 20; i++) { t.mock.timers.tick(1000); anotar('tarjeta ' + i, { nivel: 'bajo' }); } assert.equal(Object.keys(JSON.parse(almacen.get('malkevnia.equipo.v2'))).length, 8);
});
test('en automático o a mano', () => { const RP = p => ({ preferencias: () => p }); assert.ok(enAuto(RP({}))); assert.ok(enAuto(RP({ preset: 'auto' }))); assert.ok(!enAuto(RP({ preset: 'medio' }))); assert.ok(!enAuto(RP({ preset: 'auto', dinamica: false }))); });
