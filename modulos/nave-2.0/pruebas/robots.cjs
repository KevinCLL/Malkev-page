// robots.cjs · Lo que comparten las pruebas que juegan con los robots de la historia (modulos/historia/pruebas/).
const fs = require('fs'), path = require('path'), HIST = ['../../historia/pruebas', '../comun/pruebas'].map(d => path.join(__dirname, d)).find(d => fs.existsSync(d + '/robot.js')), ROBOT = fs.readFileSync(HIST + '/robot.js', 'utf8');
/** Los pasos de un robot: [nombre, lo que hace]. Los módulos de la historia que mira se los da `__trae`: los mismos que está usando el juego. */
const trozos = f => fs.readFileSync(`${HIST}/${f}.js`, 'utf8').split(/^---$/m).map((t, i) => [(t.match(/^\s*\/\/ (\S+)$/m) || [])[1] || 'trozo ' + i, t.replace("await import('/modulos/historia/pruebas/robot.js')", 'window.__robot').replace(/import\('\/modulos\/([^']+)'\)/g, "window.__trae('$1')")]);
/** Con la historia abierta, deja en la página `H`, su robot `R` y `__trae`, que saca un módulo del paquete en el que viaja (empaqueta.py) o, con la nave montada --suelta, de su fichero. */
const pon = page => page.evaluate(async src => {
  window.H = window.Malkevnia.modos.instancia.historia; window.__robot = window.__robot || await import(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); window.R = window.__robot.crearRobot(window.H);
  window.__trae = async r => { const u = f => new URL('modulos/' + f, document.baseURI).href, m = await import(u('historia/abordo.js')); return m.$hay$?.[r] ? m.$pide$(r) : import(u(r)); };
}, ROBOT);
module.exports = { HIST, ROBOT, trozos, pon };
