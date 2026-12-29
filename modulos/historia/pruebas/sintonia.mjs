// sintonia.mjs [SINTONIA.js] · Una mano de persona (con pulso y con pausas) se sienta a la radio y busca. ¿Coge lo que buscaba, o se le cruza otra que ya estaba vista?
import { pathToFileURL } from 'url'; const { crearSintonia, MODOS } = await import(process.argv[2] ? pathToFileURL(process.argv[2]).href : new URL('../historia/sintonia.js', import.meta.url).href);
const L = [['farolillo', .42, 'parte'], ['paciencia', .14, 'parte'], ['marea', .63, 'callada'], ['cometa', .28, 'deriva'], ['polilla', .9, 'repite'], ['lirio', .05, 'cerrada'], ['errante', .5, 'garabato'], ['duermevela', .71, 'dormida'], ['nana', .35, 'entera'], ['grulla', .21, 'reves'], ['linterna', .79, 'lejos'], ['vigia', .56, 'parte'], ['sextante', .97, 'corrige']];
let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, dt = 1 / 60;
const senales = (abiertas, vistas) => L.map(([id, dial, modo]) => ({ id, dial, modo, abierta: abiertas.includes(id), vista: vistas.includes(id) }));
// 1 · sentarse y no tocar nada, con la aguja donde se quedó
console.log('— sentarse y no tocar nada diez segundos, con la aguja en la última que se cogió, ya vista');
for (const [id, dial] of L) { const n = L.findIndex(x => x[0] === id), v = L.slice(0, n + 1).map(x => x[0]), ab = L.slice(0, Math.min(13, n + 3)).map(x => x[0]), X = crearSintonia(senales(ab, v), { d: dial }); let t = 0; while (t < 10 && !X.fija) { X.paso(dt, 0); t += dt; } console.log(' ', id.padEnd(11), X.fija ? `coge sola ${X.fija} a los ${t.toFixed(1)} s` : `no coge nada; la aguja descansa en ${X.d.toFixed(3)}, señal ${X.senal?.id ?? 'ninguna'} ${X.k.toFixed(2)}`); }
// 2 · buscar cada una con todas las demás ya vistas: la mano va hacia ella, se pasa un poco, corrige y suelta
console.log('— buscar una, con las demás ya vistas (40 manos distintas por sonda)');
function mano(objetivo, abiertas, vistas, d0) {
  const X = crearSintonia(senales(abiertas, vistas), { d: d0 }), O = X.senales.find(q => q.id === objetivo), modo = L.find(q => q[0] === objetivo)[2]; let t = 0, v = 0, espera = 0.6 + az() * 1.6, para = 0, meta = O.dial + (az() - .5) * .02, sg = 1, mal = 0, meta2 = null;
  while (t < 60 && !X.fija) {
    t += dt; let giro = 0; const e = meta - X.d, suya = X.senal?.id === objetivo && (X.k > .74 || (modo === 'lejos' && Math.abs(X.d - O.x) < .008)), ronda = modo === 'deriva' && Math.abs(X.d - O.x) < .1;
    if (espera > 0) espera -= dt; else if (modo === 'garabato') { meta2 ??= .06 + az() * .88; if (X.senal?.id !== objetivo && t < 4) giro = Math.max(-.16, Math.min(.16, (meta2 - X.d) * 2.4)) * dt; }                         // se cansa de buscar y suelta
    else if (suya || (ronda && para < 6)) { para += dt; v = 0; } else {
      if (Math.abs(e) < .003) { meta = O.dial + (az() - .5) * .012; } para = 0; v += (Math.max(-.16, Math.min(.16, e * 2.4)) - v) * .12; const antes = X.d; giro = sg * v * dt + (az() - .5) * .0004; X.paso(dt, giro); if ((X.d - antes) * v < -1e-7) { if ((mal += dt) > .15) { sg = -sg; mal = 0; } } else mal = Math.max(0, mal - dt); continue;   // si la aguja va al revés, tarda un tercio de segundo en darse cuenta
    }
    X.paso(dt, giro);
  }
  return { fija: X.fija, t };
}
for (const [id, dial] of L) { const otras = L.map(x => x[0]).filter(x => x !== id), c = {}; let tt = 0, n = 0; for (let i = 0; i < 40; i++) { const de = L[Math.floor(az() * 13)][1]; const r = mano(id, L.map(x => x[0]), otras, de); c[r.fija ?? 'nada'] = (c[r.fija ?? 'nada'] || 0) + 1; if (r.fija === id) { tt += r.t; n++; } } console.log(' ', id.padEnd(11), Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '), n ? `(${(tt / n).toFixed(1)} s)` : ''); }
// 3 · igual, en el orden del cuento y saliendo de la última
console.log('— en el orden del cuento, saliendo de la última vista (40 manos)');
const cuenta = (id, ab, v, d, con) => { const c = {}; let tt = 0, n = 0; for (let i = 0; i < 40; i++) { const r = con(id, ab, v, d); c[r.fija ?? 'nada'] = (c[r.fija ?? 'nada'] || 0) + 1; if (r.fija === id) { tt += r.t; n++; } } console.log(' ', id.padEnd(11), Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '), n ? `(${(tt / n).toFixed(1)} s)` : ''); return c[id] || 0; };
/** Las que se oyen con esas ya vistas (historia/partida.js). */
const oye = v => { const II = L.slice(1, 6).map(x => x[0]), III = L.slice(6, 10).map(x => x[0]), n = l => l.filter(x => v.includes(x)).length, pre = n(III) >= 2 && n(II) === 5; return L.map(x => x[0]).filter(id => v.includes(id) || id === 'farolillo' || (v.includes('farolillo') && (II.includes(id) || (III.includes(id) ? n(II) >= 3 : id === 'linterna' ? pre : id === 'vigia' ? pre && v.includes('linterna') : pre && v.includes('vigia'))))); };
for (let j = 1; j < 13; j++) { const v = L.slice(0, j).map(x => x[0]); cuenta(L[j][0], oye(v), v, L[j - 1][1], mano); }
// 4 · con el ratón, a empujones: se empuja, se levanta la mano, se vuelve a empujar. Y dejando para luego lo que toca: con el acto III abierto quedan dos del II, y la del revés está en medio del dial
function raton(objetivo, abiertas, vistas, d0) {
  const X = crearSintonia(senales(abiertas, vistas), { d: d0 }), O = X.senales.find(q => q.id === objetivo), modo = L.find(q => q[0] === objetivo)[2]; let t = 0, espera = 0.5 + az(), sg = 1, falta = 0, v = 0, de = null; const pasa = g => { X.paso(dt, g); t += dt; };
  while (t < 60 && !X.fija) {
    if (espera > 0) { espera -= dt; pasa(0); continue; } if (modo === 'garabato') { pasa(0); continue; }
    if ((X.senal?.id === objetivo && (X.k > .74 || (modo === 'lejos' && Math.abs(X.d - O.x) < .008))) || (modo === 'deriva' && Math.abs(X.d - O.x) < .09)) { espera = 0.6; pasa(0); continue; }
    const e = O.dial - X.d; falta = Math.min(Math.abs(e) * (0.75 + az() * .4), .06 + az() * .12); v = Math.max(.02, Math.min(.35, falta * 3.4)); de = X.d; let manda = Math.sign(e), hecho = 0, mal = 0; while (hecho < falta && !X.fija) { const a = X.d; pasa(manda * sg * v * dt); hecho += v * dt; if ((X.d - a) * manda < 0 && (mal += dt) > .22) { sg = -sg; mal = 0; } }   // ve que la aguja va para el otro lado y, un quinto de segundo después, empuja al revés
    espera = 0.16 + az() * .25;
  }
  return { fija: X.fija, t };
}
for (const quedan of [['polilla', 'lirio'], ['paciencia', 'cometa'], ['cometa', 'lirio'], ['paciencia', 'lirio']]) { const v = L.slice(0, 6).map(x => x[0]).filter(x => !quedan.includes(x)), ab = oye(v); console.log(`— con el ratón, a empujones; vistas: ${v.join(', ')} (40 manos)`); for (const id of ab.filter(x => !v.includes(x))) cuenta(id, ab, v, L.find(x => x[0] === v.at(-1))[1], raton); }
