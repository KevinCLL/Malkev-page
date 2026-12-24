// Fotos de los muebles de retoques.js desde varios sitios de cada sala. SALAS=juegos,biblioteca… elige; POSES=llegada solo la llegada.
//   node humo/visita.cjs <url> --preset medio --guion humo/guiones/muebles.cjs --out humo/visita-muebles
const VISTAS = {
  juegos: [['llegada', 16.5, 16, Math.PI, -.12], ['mesa', 13.6, 19.9, -Math.PI / 4 - .15, -.42], ['aparador', 18.6, 17.0, Math.PI / 2 + .35, -.1], ['banco', 14.2, 16.4, -Math.PI / 2 - .35, -.05], ['kallax', 16.5, 19.7, Math.PI, .02]],
  biblioteca: [['llegada', 27, 16, 2.3, -.05], ['estanteria', 28.3, 18.4, -Math.PI / 2, -.02], ['rincon', 25.4, 18.8, Math.PI + .75, -.18], ['globo', 26.4, 18.6, Math.PI - .62, -.2], ['librosreales', 26.6, 17.6, Math.PI / 2 + .3, 0]],
  ordenador: [['llegada', 37.5, 16, Math.PI, -.1], ['mesa', 35.6, 17.2, Math.PI + .75, -.3], ['ruta', 36.6, 18.0, Math.PI / 2, 0], ['esquema', 38.6, 18.0, -Math.PI / 2, 0]],
  bitacora: [['llegada', 37.5, 8, 0, -.05], ['mesa', 36.4, 4.6, -.55, -.35]],
  puente: [['llegada', 54.9, 12, -Math.PI / 2, -.05], ['sillon', 59.2, 10.2, -Math.PI * .72, -.25], ['delante', 63.2, 13.3, Math.PI / 2 - .3, -.15]],
};
module.exports = async ({ page, foto, pasos, espera }) => {
  const quiero = (process.env.SALAS || Object.keys(VISTAS).join(',')).split(',');
  const info = await page.evaluate(() => { const M = window.Malkevnia, r = {}; for (const [k, g] of Object.entries(M.muebles || {})) { let t = 0; const l = []; g.traverse(o => { if (o.isMesh) { t += o.geometry.attributes.position.count / 3; l.push(o); } }); r[k] = { mallas: l.length, triangulos: Math.round(t) }; } return r; });
  console.log('muebles', JSON.stringify(info));
  for (const s of quiero) for (const [n, x, z, yaw, pitch] of VISTAS[s] || []) {
    if (process.env.POSES && !process.env.POSES.split(',').includes(n)) continue;
    await page.evaluate(([x, z, yaw, pitch]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = pitch; }, [x, z, yaw, pitch]);
    await pasos(+process.env.PASOS || 5); await espera(60); await pasos(1);
    await page.evaluate(([x, z, yaw, pitch]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = pitch; }, [x, z, yaw, pitch]); await pasos(1);
    await foto(`${s}-${n}`);
  }
};
