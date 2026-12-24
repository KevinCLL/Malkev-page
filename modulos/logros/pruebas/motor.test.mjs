// Pruebas del motor y del contenido en Node:  node --test pruebas/motor.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLogros, ICONOS } from '../logros.js';
import { contenido, SALAS, MUNDOS, ORDENES, HUEVOS } from '../logros-malkevnia.js';
import { contraste, completar, svgNave, NOMBRES_MOTIVO } from '../pintura.js';

const nuevo = (op = {}) => {
  let t = Date.parse('2026-12-24T12:00:00Z');
  const l = createLogros({ storage: null, reloj: false, avisos: false, sonido: false, dedupeMs: 0, ahora: () => t, ...contenido(op.contenido), ...op });
  return Object.assign(l, { avanzar: (s) => { t += s * 1000; } });
};
const hecho = (l, id) => l.get(id)?.hecho;

/** Una partida completa: todo lo que el capitán puede hacer a bordo. */
function partida(l) {
  l.track('start'); for (const id of SALAS) l.track('room', { id });
  l.track('teleport', { id: 'puente', via: 'mapa' });
  for (let i = 0; i < 130; i++) l.track('tiempo', { segundos: 15 });
  for (const dia of ['a', 'b', 'c']) l.track('sesion', { dia, id: dia });
  for (const id of ['pulcro', 'tuerca', 'vega', 'ada', 'gato']) l.track('crew', { id, name: id });
  l.track('cat', { room: 'maquinas', accion: 'encontrar' }); l.track('cat', { room: 'maquinas', accion: 'acariciar' });
  for (const dream of ['thalassa', 'cryptid', 'babel', 'abismo', 'dados', 'estrellas']) { l.track('sleep', { phase: 'start', dream: null }); l.track('sleep', { phase: 'dream', dream }); l.track('sleep', { phase: 'wake', dream }); }
  for (let i = 0; i < 25; i++) l.track('post', { id: i ? 'p' + i : 'proyecto-arca-29-la-cancion-de-las-estrellas', year: [2010, 2011, 2012, 2017, 2018][i % 5], title: 't' + i });
  l.track('mode', { mode: 'universo' });
  for (const m of MUNDOS) { l.track('planet', { id: m.universo, name: m.nombre, type: 'rocoso', system: 'malkevnia' }); l.track('land', { id: m.id, name: m.nombre }); l.track('landmark', { planet: m.id, id: 'h1', name: 'Hito 1' }); l.track('landmark', { planet: m.id, id: 'h2', name: 'Hito 2' }); }
  for (let i = 0; i < 20; i++) l.track('jump', { from: 'a', to: 'b' + i });
  for (let i = 0; i < 10; i++) l.track('scan', { seed: 'S' + i, name: 'Mundo ' + i, type: 'helado', exotico: i < 5 });
  l.track('mode', { mode: 'vuelo' }); l.track('mode', { mode: 'paseo' });
  for (const s of ['x', 'y', 'z']) l.track('sistema', { seed: s, name: 'Sistema ' + s, type: 'Enana roja' });
  l.track('mode', { mode: 'orbitas' }); l.track('orbita', { id: 'A-g', name: 'Nasridrim' }); l.track('eclipse', { id: 'A-f-5|A-f', name: 'Miadi Prime' });
  for (const type of ['asteroides', 'cometa', 'nebulosa', 'pulsar', 'erupcion', 'tormenta', 'chatarra']) for (const phase of ['start', 'enter', 'exit', 'end']) l.track('phenomenon', { type, phase });
  for (const name of [...ORDENES, ...HUEVOS]) l.track('command', { name, args: [] });
  for (const tipo of ['sobrecalentamiento', 'fuga', 'contencion']) { l.track('reactor', { evento: 'averia', tipo }); l.track('reactor', { evento: 'reparada', tipo, motivo: 'jugador', segundos: 20 }); }
  l.track('reactor', { evento: 'turno', fase: 'inicio' }); l.track('reactor', { evento: 'turno', fase: 'fin', resultado: { razon: 'fin', estable: .91, rango: 'Guardia impecable' } });
  l.track('tarea', { id: 'modulo', name: 'Cambiar el módulo' }); l.track('regreso', { completadas: 4, total: 4, tiempo: 500 });
  for (let i = 0; i < 5; i++) { l.track('exotico', { seed: 'coralino--a' + i, name: 'Coral ' + i, type: 'Coralino', system: 'atlas' }); l.track('land', { id: 'p' + i, seed: 'p' + i, name: 'Playa ' + i, type: 'Oceánico', system: 'a pie' }); }
  l.track('reactor', { evento: 'scram', motivo: 'x' }); l.track('reactor', { evento: 'arranque' }); l.track('reactor', { evento: 'reactivado' });
  for (let i = 0; i < 10; i++) l.track('item', { kind: 'juego', id: 'j' + i, title: 'j' + i });
  for (let i = 0; i < 5; i++) l.track('item', { kind: i % 2 ? 'manga' : 'libro', id: 'l' + i, title: 'l' + i });
  l.track('screening', { id: 'peli', title: 'Peli' });
  for (const game of ['cinturon', 'kallax', 'flipper', 'pulsar', 'carrera', 'atraque']) l.track('arcade', { game, name: game, score: 9000, record: game === 'pulsar' });
  l.track('marca', { id: 'pulsar', nombre: 'MKV', puntos: 9000, puesto: 0 });
  for (let i = 1; i <= 7; i++) l.track('premio', { color: 'c' + i, total: i });
}

test('una partida completa consigue todos los logros, todas las misiones y todas las piezas del hangar', () => {
  const l = nuevo(); partida(l);
  l.track('room', { id: 'puente' });
  const faltan = l.list({ hecho: false }).map((x) => x.id);
  assert.deepEqual(faltan, ['las-tantas']);   // el único que depende de la hora
  assert.deepEqual(l.missions().filter((m) => !m.hecho).map((m) => m.id), []);
  assert.deepEqual(l.hangar.list().filter((u) => !u.desbloqueado).map((u) => u.id), []);
  assert.equal(l.summary().siguiente, null, 'se llega al rango más alto');
});

test('las tantas: solo entre las dos y las cinco, hora local', () => {
  for (const [h, si] of [[1, false], [2, true], [4, true], [5, false]]) {
    const d = new Date(2026, 11, 24, h, 30).getTime(); const l = createLogros({ storage: null, reloj: false, avisos: false, dedupeMs: 0, ahora: () => d, ...contenido() });
    l.track('room', { id: 'puente' }); assert.equal(hecho(l, 'las-tantas'), si, h + ' h');
  }
});

test('con los módulos mínimos no queda nada imposible y el rango más alto sigue al alcance', () => {
  const l = nuevo({ contenido: { modulos: [] } }); const ids = l.list().map((x) => x.id);
  for (const id of ['polizon', 'cabezada', 'unica-ficha', 'de-nada', 'noventa-metros', 'solo-ventanilla', 'a-lapiz', 'apagar-y-encender']) assert.ok(!ids.includes(id), id);
  partida(l); assert.deepEqual(l.list({ hecho: false }).map((x) => x.id), ['las-tantas']);
  assert.deepEqual(l.hangar.list().filter((u) => !u.desbloqueado).map((u) => u.id), []);
  assert.equal(l.summary().rango.nombre, 'Capitán de honor');
});

test('la misión de reparaciones se adapta a lo que haya montado', () => {
  assert.equal(nuevo({ contenido: { modulos: ['sala-maquinas'] } }).get('salir-a-arreglar').pasos.length, 3);
  assert.equal(nuevo({ contenido: { modulos: ['paseo-espacial'] } }).get('salir-a-arreglar').pasos.length, 3);
  assert.equal(nuevo({ contenido: { modulos: ['paseo-espacial', 'sala-maquinas'] } }).get('salir-a-arreglar').pasos.length, 5);
});

test('un turno abandonado o una avería reparada por los drones no cuentan', () => {
  const l = nuevo();
  l.track('reactor', { evento: 'turno', fase: 'fin', resultado: { razon: 'abandono', estable: 1 } });
  l.track('reactor', { evento: 'reparada', tipo: 'fuga', motivo: 'drones' });
  assert.equal(hecho(l, 'guardia-impecable'), false); assert.equal(hecho(l, 'de-nada'), false);
  assert.equal(l.get('salir-a-arreglar').pasos.filter((p) => p.hecho).length, 0);
});

test('el contenido cumple la guía de estilo', () => {
  const c = contenido(); const ids = new Set();
  for (const d of [...c.logros, ...c.misiones, ...c.desbloqueables]) { assert.ok(!ids.has(d.id), 'repetido ' + d.id); ids.add(d.id); }
  for (const d of c.logros) {
    assert.ok(d.nombre.length <= 40, d.nombre); assert.ok(d.descripcion.length <= 80 && d.descripcion.endsWith('.'), d.descripcion);
    assert.ok(d.frase.length <= 80 && /[.»]$/.test(d.frase), `${d.frase.length}: ${d.frase}`); assert.ok(d.icono in ICONOS, d.icono);
    assert.ok(c.categorias.some((x) => x.id === d.categoria)); if (d.oculto) assert.ok(d.pista?.length <= 80, d.id);
  }
  for (const m of c.misiones) { assert.match(m.nombre.split(' ')[0], /[aei]r$/); assert.ok(m.cierre && m.duracion && m.lugar && m.icono in ICONOS); assert.ok(new Set(m.pasos.map((p) => p.id)).size === m.pasos.length); for (const p of m.pasos) assert.ok(p.texto.length <= 80 && !p.texto.endsWith('.'), p.texto); }
  for (const u of c.desbloqueables) assert.ok(u.descripcion.length <= 100, u.descripcion);
  const todo = JSON.stringify(c, (k, v) => (typeof v === 'function' ? undefined : v));
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(todo), 'sin emojis'); assert.ok(!/["“”]/.test(todo.replace(/\\?"/g, '')), 'comillas angulares');
  assert.ok(!/\bpost\b|\bcomando\b|\bcapitana\b/i.test(todo.replace(/"evento":(\[[^\]]*\]|"[^"]*")/g, '')), 'vocabulario de a bordo');
  for (const r of c.logros.concat(c.misiones).flatMap((d) => [].concat(d.recompensa ?? []))) assert.ok(c.desbloqueables.some((u) => u.id === r), r);
});

test('temas del HUD y rótulos del casco con contraste suficiente', () => {
  const c = contenido(), plano = (v) => (v.startsWith('#') ? v : '#' + v.match(/\d+/g).slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join(''));
  const claves = Object.keys(c.desbloqueables.find((u) => u.id === 'hud:cian').css);
  for (const u of c.desbloqueables.filter((x) => x.css)) {
    assert.deepEqual(Object.keys(u.css), claves);
    for (const f of ['--hull', '--void', '--panel-denso']) for (const [t, min] of [['--text', 7], ['--muted', 4.5], ['--accent', 4.5], ['--glow', 4.5]]) assert.ok(contraste(plano(u.css[t]), plano(u.css[f])) >= min, `${u.id} ${t} sobre ${f}`);
    assert.ok(contraste(u.css['--void'], u.css['--accent']) >= 4.5, u.id + ' botón');
  }
  for (const u of c.desbloqueables.filter((x) => x.paleta)) { const p = completar(u.paleta); assert.ok(contraste(p.rotulo, p.casco) >= 4.5, `${u.id} ${contraste(p.rotulo, p.casco).toFixed(1)}`); if (p.motivo) assert.ok(NOMBRES_MOTIVO.includes(p.motivo)); assert.ok(!/NaN|undefined/.test(svgNave(u.paleta, 'x')), u.id); }
});

test('exportar, importar y fusionar', () => {
  const a = nuevo(), b = nuevo(); partida(a); b.track('scan', { seed: 'solo-b', name: 'B', type: 'gaseoso' }); b.diario.note('semilla:solo-b', 'Mi nota');
  const r = b.importJSON(a.exportJSON()); assert.ok(r.nuevos > 40);
  assert.equal(b.diario.get('semilla:solo-b').nota, 'Mi nota'); assert.ok(b.diario.get('thalassa'));
  assert.equal(b.list({ hecho: true }).length, a.list({ hecho: true }).length);
  assert.throws(() => b.importJSON('{"hola":1}'), /no es un progreso/); assert.throws(() => b.importJSON('nada'), /no es un progreso/);
  b.reset(); assert.equal(b.summary().logros, 0); assert.equal(b.diario.list().length, 0);
  const s = JSON.parse(a.exportJSON()); s.estado.u.polizon = 'ayer'; s.estado.diario.push({ k: 5, nota: { x: 1 } }, null, 'x'); s.estado.c = [];
  assert.doesNotThrow(() => nuevo().importJSON(s));   // un fichero tocado a mano no rompe nada
});

test('se guarda solo y otra sesión lo recupera', () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const a = nuevo({ storage }); a.track('start'); a.track('cat', { accion: 'encontrar', room: 'puente' }); a.hangar.equip('casco:bigotes'); a.save(); a.dispose();
  const b = nuevo({ storage }); assert.ok(hecho(b, 'polizon')); assert.equal(b.hangar.equipped('casco').id, 'casco:bigotes');
  assert.equal(b.hangar.equip('casco:leyenda'), false, 'lo bloqueado no se equipa');
});

test('diario: visitas, semillas, sistemas y deduplicado', () => {
  const l = nuevo(); l.track('planet', { id: 'izaro', name: 'Izaro', type: 'desertico', system: 'malkevnia' }); l.avanzar(60); l.track('planet', { id: 'izaro', name: 'Izaro' });
  l.track('landmark', { planet: 'izaro', id: 'a', name: 'La estantería' }); l.track('sistema', { seed: 'mkv-7', name: 'Tarsis', type: 'Enana naranja', tono: 28 });
  const e = l.diario.get('izaro'); assert.equal(e.visitas, 2); assert.deepEqual(e.hitos, ['La estantería']); assert.equal(e.tipo, 'desertico'); assert.equal(e.historial.length, 3);
  assert.equal(l.diario.get('sistema:mkv-7').clase, 'sistema'); assert.equal(l.stats().mundos, 1); assert.equal(l.stats().sistemas, 1);
  const d = nuevo({ dedupeMs: 900 }); d.track('jump', { from: 'a', to: 'b' }); d.track('jump', { from: 'a', to: 'b' }); assert.equal(d.stats().saltos, 1);
});

test('un logro nuevo recoge lo que ya se había hecho', () => {
  const l = createLogros({ storage: null, reloj: false, avisos: false, dedupeMs: 0 }); for (let i = 0; i < 6; i++) l.track('post', { id: 'p' + i });
  l.define({ id: 'cinco', nombre: 'Cinco', evento: 'post', contar: 'distintos', objetivo: 5 }); assert.ok(hecho(l, 'cinco'));
});
