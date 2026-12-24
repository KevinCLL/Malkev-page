// node hoja.cjs salida.png lista.json [opciones.json]   -> hoja de contactos
// con {"tira":true} dibuja un solo planeta en instantes seguidos; con {"tira":true,"caza":true} espera a un relámpago
const fs = require('fs');
const { abrir } = require('./navegador.cjs');
(async () => {
  const [, , salida, listaF, opF] = process.argv;
  const lista = JSON.parse(fs.readFileSync(listaF, 'utf8'));
  const op = opF ? JSON.parse(opF.startsWith('{') ? opF : fs.readFileSync(opF, 'utf8')) : {};
  const n = await abrir('/planetas-procedurales/dev/hoja.html');
  await n.page.waitForFunction('window.listo===true');
  const t = Date.now();
  const r = await n.page.evaluate(([l, o]) => (o.tira ? window.tira(l[0], o) : window.hoja(l, o)), [lista, op]);
  const b64 = await n.page.evaluate(() => document.getElementById('salida').toDataURL('image/png').split(',')[1]);
  fs.writeFileSync(salida, Buffer.from(b64, 'base64'));
  console.log(salida, `${Date.now() - t} ms`, 'programas', r.programas);
  console.log(r.out.map((o) => `${o.seed}:${o.tipo}:${o.ms}ms(h${o.horno})${o.err ? ' ERR' : ''}`).join('  '));
  if (r.errores.length) console.log('ERRORES', r.errores.length, '\n' + r.errores.slice(0, 3).join('\n---\n').slice(0, 4000));
  if (n.consola.length) console.log('CONSOLA', n.consola.length, '\n' + n.consola.slice(0, 4).join('\n').slice(0, 3000));
  await n.cerrar();
})().catch((e) => { console.error(e); process.exit(1); });
