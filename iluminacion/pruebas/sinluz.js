// Materiales de a bordo a los que no les ha llegado la luz de la iluminación (o la oclusión, o el tope de brillo): otro parche se llevó por delante el sitio donde se mete.
const gl = M.renderer.getContext(), de = new Map(); const camino = o => { const l = []; for (let q = o; q && l.length < 5; q = q.parent) if (q.name || q.userData?.modulo) l.push(q.name || q.userData.modulo); return l.join(' < ') || o.type; };
M.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && !de.has(m)) de.set(m, camino(o)); });
const mal = [], cuenta = { con: 0, sinPrograma: 0, propias: 0 };
for (const [m, donde] of de) {
  if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial)) continue;
  if (m.userData?.ilumIgnorar) { cuenta.propias++; continue; }
  const pr = M.renderer.properties.get(m).currentProgram; if (!pr) { cuenta.sinPrograma++; continue; }
  const s = gl.getAttachedShaders(pr.program).find(s => gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER), t = gl.getShaderSource(s), f = [];
  if (!/int iSala = ilumSala/.test(t)) f.push('luz'); if (!p.motor.materiales.has(m)) f.push('sin parchear');
  if (p.nivel !== 'bajo' && p.nivel !== 'medio' && !/uPantPar\.z/.test(t.slice(t.indexOf('void mkMain') < 0 ? t.indexOf('void main') : t.indexOf('void mkMain')))) f.push('oclusión');
  if (f.length) mal.push([f.join('+'), m.type, m.name || '', '#' + m.color?.getHexString(), donde].join(' · ')); else cuenta.con++;
}
return { nivel: p.nivel, cuenta, mal };
