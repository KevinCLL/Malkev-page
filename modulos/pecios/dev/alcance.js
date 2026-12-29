// alcance: ¿se puede usar cada cosa desde algún sitio donde quepa el capitán? Guion para foto.cjs, vale para cualquier pecio.
const m = window.motor || sitio.motor, R = m.sitio.R, V = m.camara.position.constructor, r = {}, malas = [], c = m.capitan || m.quien; const p = new V(), t0 = performance.now();
const visto = new Set(); for (const u of [...R.usables]) {
  if (u.cuando && !u.cuando()) { r[u.id] = 'ahora no'; continue; } const o = u.en; o.isObject3D ? o.getWorldPosition(p) : o.isMatrix4 ? p.setFromMatrixPosition(o) : p.copy(o); if (o.isObject3D && o.userData.centro) p.add(o.userData.centro); let n = 0, ve = 0; const otros = {}, flota = sitio.estado().modo === 'flotar', T = u.texto;
  for (const y0 of flota ? [p.y - 1.65, p.y - 1.2, p.y - 2] : [null]) for (const d of [.7, 1.05, 1.4]) for (let k = 0; k < 14; k++) {
    const a = Math.PI * 2 * k / 14, x = p.x + d * Math.sin(a), z = p.z + d * Math.cos(a), g = y0 === null ? [1, .25, -.25].map(h => { const q = m.sitio.choques.rayo(x, p.y + h, z, 0, -1, 0, 3); return q ? p.y + h - q.d : 9e9; }).find(h => h < p.y - .02 && h > p.y - 2.4) : null; if (g === undefined) continue; const y = y0 ?? g, dy = p.y - (y + 1.65); sitio.poner(x, y, z, a, Math.atan2(dy, d)); m.avanzar(1 / 60, false); const e = sitio.estado(); if (Math.hypot(e.pos[0] - x, e.pos[2] - z) > .12 || Math.abs(e.pos[1] - y) > .3) continue; m.avanzar(1 / 60, false); n++; const q = sitio.estado().mirando; if (q === T) ve++; else otros[q] = (otros[q] || 0) + 1; }
  if (!ve || ve < n * .25) malas.push([u.id, T, `${ve} de ${n}`, JSON.stringify(otros)]); r[u.id] = `${ve}/${n}`;
}
console.log('ALCANCE ' + JSON.stringify(r)); for (const x of malas) console.log('DIFÍCIL ' + x.join(' · ')); return Math.round(performance.now() - t0) + ' ms';
