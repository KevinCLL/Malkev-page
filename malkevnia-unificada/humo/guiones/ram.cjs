// ¿Crece la memoria al estar quieto en un sitio? Memoria de los procesos del navegador cada N fotogramas.
//   SALA=puente  VUELTAS=8  N=30  ESPERAR=0 (como antes: sin esperar a la tarjeta gráfica en cada fotograma)
const { execSync } = require('child_process');
module.exports = async ({ page, pasos, seg }) => {
  await page.evaluate(() => window.Malkevnia.preparada);
  await page.evaluate(([s, e]) => { const M = window.Malkevnia, p = M.layout.rooms.find(r => r.id === s).spawn; window.__sinEsperar = e === '0'; M.teleport(p.x, p.z, p.yaw); }, [process.env.SALA || 'puente', process.env.ESPERAR || '1']);
  const ram = () => execSync("ps -eo rss,args | grep -v grep | grep 'type=gpu-process\\|type=renderer' | awk '{n=$0 ~ /gpu-process/ ? \"gráfica\" : \"página\"; printf \"%s %d MB  \", n, $1/1024}'").toString();
  console.log(seg(), 'al llegar', ram());
  for (let k = 1; k <= +(process.env.VUELTAS || 8); k++) { const n = +(process.env.N || 30), t = Date.now(); await pasos(n); console.log(seg(), k * n, 'fotogramas', ram(), `${((Date.now() - t) / n).toFixed(0)} ms cada uno`, 'JS', await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB')); }
};
