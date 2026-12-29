// arreglos.cjs CARPETA · pone mis arreglos en los ficheros del hilo de la historia, sobre como estén hoy en CARPETA (una copia de modulos/historia)
const fs = require('fs'), path = require('path'), D = process.argv[2]; let mal = 0;
const c = (f, l) => { const x = path.join(D, f); let s = fs.readFileSync(x, 'utf8'); for (const [a, b, n = 1] of l) { const k = s.split(a).length - 1; if (!k && s.includes(b.slice(0, 60)) ) { console.log('  ya estaba:', f, a.slice(0, 50)); continue; } if (k !== n) { mal++; console.log('NO CASA', f, k + ' veces:', a.slice(0, 90)); continue; } s = s.split(a).join(b); } fs.writeFileSync(x, s); };
// 1 · una promesa que no llega, compartida por todos, guarda a cada uno que la espera (y con él, el sitio del que se ha salido)
c('historia/guion.js', [
  ["const NUNCA = new Promise(() => {}), V =", "// `nunca()`: una promesa que no llega. Nueva cada vez: a una sola para todos se le quedarían apuntados los que esperan, y con ellos el sitio entero del que se ha salido\nconst nunca = () => new Promise(() => {}), V ="],
  ["vive && e === era ? v : NUNCA", "vive && e === era ? v : nunca()"], ["vive ? v : NUNCA", "vive ? v : nunca()"], ["if (!vive) return NUNCA;", "if (!vive) return nunca();", 2], ["if (!r) return NUNCA;", "if (!r) return nunca();"],
]);
// 2 · lo que el motor no soltaba al quitar un sitio: las texturas de los materiales sueltos y los huesos de las figuras
c('motor/motor.js', [
  ["  function quitar() { if (!sitio) return; const s = sitio; sitio = null; zona = null;", "  /** Las texturas de un material suelto. three no las suelta con él, y en cada cambio de sitio se quedaban las del anterior: el cielo, el mar, las nubes. Las del motor son de todos. Las que pinta la tarjeta (un `WebGLRenderTarget`) las suelta quien las hizo, con `S.alAcabar`. */\n  const sueltaTexturas = m => { for (const v of [...Object.values(m.uniforms || {}).flatMap(u => u?.value ?? []), ...Object.values(m)]) if (v?.isTexture && !v.isRenderTargetTexture && v !== ruido && v !== detalle) v.dispose(); };\n  function quitar() { if (!sitio) return; const s = sitio; sitio = null; zona = null;"],
  ["for (const m of [].concat(x.material || [])) m.dispose?.(); }); s.materia.suelta();", "for (const m of [].concat(x.material || [])) { sueltaTexturas(m); m.dispose?.(); } }); for (const f of s.R.figuras) f.hueso?.dispose(); s.materia.suelta();"],
  // 3 · la pausa del cuarto decía dos veces «El cuarto de escucha»
  ["texto: sitio.ficha.nombre + (M.subtitulo ? ` · ${M.subtitulo}` : ''),", "texto: sitio.ficha.nombre + (M.subtitulo && M.subtitulo !== sitio.ficha.nombre ? ` · ${M.subtitulo}` : ''),"],
]);
// 4 · el cuarto seguía escuchando al motor después de irse, y con eso se quedaba entero en memoria
c('historia/cuarto.js', [
  ["  M.on?.('sitio', e => { if (!C.vive || e.id !== 'sillon') return;", "  S.alAcabar(M.on('sitio', e => { if (e.id !== 'sillon') return;"],
  ["S.luces.poner('lampara', 1, 1.2); } });\n", "S.luces.poner('lampara', 1, 1.2); } }));   // quien escucha al motor tiene que dejar de hacerlo al irse: si no, el cuarto entero se queda en memoria\n"],
]);
// 5 · la malla que da la sombra en el mundo de papel no se soltaba
c('sitios/reves/vista.js', [["this.escSol.traverse(o => o.material?.dispose()); }", "this.escSol.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }"]]);
// 6 · la portada de pie: la imagen ocupa lo que deje el texto, y no al revés. En un móvil pequeño el título caía sobre el dial encendido y no se leía
c('index.html', [
  ["@media(max-width:900px) and (orientation:portrait){#portada img{height:55%;object-position:84% 40%}#portada::before{background:linear-gradient(180deg,rgba(7,5,15,0) 0,rgba(7,5,15,0) 30%,rgba(7,5,15,.86) 48%,#07050f 55%)}.lado{align-self:end}.lado>p{margin-top:12px}ol{margin-top:20px}.fila{margin-top:18px}.mandos,.lado .nota{margin-top:16px}}",
   "@media(max-width:900px) and (orientation:portrait){#portada{grid-template-rows:minmax(22vh,1fr) auto}#portada picture{grid-row:1;position:relative;display:block}#portada img{height:calc(100% + 60px);object-position:84% 40%}#portada::before{display:none}#portada picture::after{content:\"\";position:absolute;inset:0 0 -61px;background:linear-gradient(180deg,rgba(7,5,15,0) 45%,rgba(7,5,15,.8) 78%,#07050f 97%)}.lado{grid-row:2;align-self:end;padding-top:14px}.lado>p{margin-top:12px}ol{margin-top:20px}.fila{margin-top:18px}.mandos,.lado .nota{margin-top:16px}}\n@media(max-width:430px){.fila{gap:8px}button{padding-inline:15px}button.pri{min-width:126px}}"],
]);
console.log(mal ? mal + ' sin poner' : 'puestos'); process.exit(mal ? 1 : 0);
