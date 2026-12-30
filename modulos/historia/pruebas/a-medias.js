// a-medias.js · Se mete en la página antes que nada (lo hace a-medias.cjs). El robot juega el capítulo entero y, al empezar cada paso y al acabar cada parte, aquí se apunta cómo está el sitio y qué hay guardado. Después se vuelve a cada uno de esos momentos como quien lo dejó para otro día, y se compara: lo que `hecho` se haya olvidado de poner sale aquí.
//   con &sigue=1 en la dirección sale y vuelve en el momento, y el robot sigue desde ahí: comprueba que además se puede acabar
(() => {
  const D = ms => new Promise(r => setTimeout(r, ms)), q = new URLSearchParams(location.search), cual = q.get('cap'), SIGUE = q.has('sigue'), DT = 1 / 30, Q = window.AMEDIAS = { apuntes: [], lista: [], vistos: new Set(), retoma: null, repasa: false };
  const teclas = new Set(); let callo = false; addEventListener('keydown', e => { if (!callo) teclas.add(e.code); }, true); addEventListener('keyup', e => { if (!callo) teclas.delete(e.code); }, true);
  const manda = t => { callo = true; for (const c of teclas) window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true })); callo = false; };
  let H = null; Object.defineProperty(window, 'H', { configurable: true, get: () => H, set(h) { H = h; if (h) { let c = h.C; Object.defineProperty(h, 'C', { configurable: true, enumerable: true, get: () => c, set(v) { c = v; if (v && v.cap?.id === cual) engancha(v); } }); } } });
  const nunca = () => new Promise(() => {}), texto = e => String(e?.stack || e).slice(0, 700);
  /** Para al robot mientras dura `p`. De una en una: si dos partes acaban a la vez, la segunda no se mira por separado. */
  const alto = (paso, parte, p) => { const x = p.catch(e => { Q.retoma = null; Q.lista.push({ paso, parte, fallo: texto(e) }); }).finally(() => { if (window.ALTO === x) window.ALTO = null; }); window.ALTO = x; return x; };
  function engancha(C) {
    const { paso, parte } = C;
    C.paso = (id, f, o = {}) => paso(id, async c => {
      c.alPasoDe = o; const r = Q.retoma; if (r) { if (r.paso === id && !r.C) { r.C = c; r.ok(); if (r.parte) return f(c); await r.sigue; } return f(c); }
      const mira = !Q.repasa && Q.vistos.size && !Q.vistos.has(id) && !window.ALTO; Q.vistos.add(id); if (!mira) return f(c);
      if (SIGUE) { alto(id, null, saleYvuelve(c, id, null)); return nunca(); } await alto(id, null, apunta(c, id, null)); return f(c);
    }, o);
    C.parte = async (id, f, o = {}) => {
      const de = C.enPaso, r = await parte(id, f, o), k = de + '/' + id; if (!r || Q.retoma || Q.repasa || Q.vistos.has(k) || window.ALTO) return r; Q.vistos.add(k); await D(0); if (C.enPaso !== de || !C.vive || window.ALTO) return r;
      if (SIGUE) { alto(de, id, saleYvuelve(C, de, id)); return nunca(); } await alto(de, id, apunta(C, de, id)); return r;
    };
  }
  let n = 0; const uno = async () => { const M = H.M; M.avanzar(DT, false); await null; const h = M.hud.habla; if (h && (h.espera || h.opciones)) { if (!h.fin) M.hud._acaba(); if (h.opciones) M.hud.elige(0); else M.hud.sigue(); } if (M.hud.abiertos.size && !M.enPausa) M.hud.cierraPanel(); if (++n % 10 === 0) await D(0); };
  const corre = async s => { for (let t = 0; t < s; t += DT) await uno(); }, r3 = v => typeof v === 'number' ? +v.toFixed(3) : 0;
  /** Lo que hay puesto en el sitio, con números. */
  function foto() {
    const M = H.M, T = M.THREE, R = M.sitio.R, p = new T.Vector3(), g = new T.Quaternion(), e = new T.Vector3(), gato = H.C.cosas.gato?.raiz, sonda = H.C.cosas.sonda?.raiz, se = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; }, suyo = o => { for (let x = o; x; x = x.parent) if (x === gato) return 'Sputnik'; else if (x === sonda) return 'la sonda'; return ''; };
    const de = (o, i, x = {}) => { o.updateWorldMatrix(true, false); o.matrixWorld.decompose(p, g, e); return { i, n: suyo(o) || o.nombre || o.name || '', v: se(o) && !!o.parent, p: p.toArray().map(r3), g: g.toArray().map(r3), e: r3(e.x), ...x }; };
    return {
      moviles: R.moviles.map((r, i) => de(r.grupo, i, { b: r3(r.grupo.brillo ?? 1), t: r.grupo.tinte ? String(r.grupo.tinte.getHexString?.() ?? r.grupo.tinte) : '', c: !!r.grupo.choca, inv: !!r.op.invisible })), propios: R.propios.map((o, i) => de(o, i, { f: typeof o.fuerza === 'number' ? r3(o.fuerza) : undefined })), figuras: R.figuras.map((f, i) => de(f.raiz, i, { v: f.visible && se(f.raiz) })),
      grupos: Object.fromEntries(Object.entries(R.grupos).map(([k, x]) => [k, r3(x.a)])), vivas: R.vivas.map((l, i) => ({ i, f: r3(l.fuerza), p: [l.x, l.y, l.z].map(r3) })), fondos: R.fondos.map((f, i) => ({ i, f: M.sonido.fuentes.has(f) ? r3(f.v) : 0, n: f.tipo })), usables: R.usables.filter(u => u.activo && (!u.cuando || u.cuando())).map(u => u.id + ' · ' + u.texto).sort(),
      musica: M.sonido._musica ? JSON.stringify(M.sonido._musica).slice(0, 160) : null, g: r3(M.capitan.g ?? 0), modo: M.capitan.modo, anda: r3(M.capitan.andar), manda: !!M.manda, atado: !!M.atado, limite: !!M.capitan.limite, rumbo: M.hud.rumboE.hidden ? null : M.hud.rumboE.lastChild.textContent, vacio: !!M.sonido.sinAire, mano: M.enMano ? (M.enMano.id || 'algo') : null,
    };
  }
  // ——— fotos ———
  const an = 320, al = 180, pinta = () => { const M = H.M, r = M.renderer; r.setRenderTarget(M.revelado.rt); r.render(M.escena, M.camara); M.revelado.pinta(); };
  /** Desde dónde se mira: el ojo del capitán, con su arriba (en un mundo redondo no es el de todos) y su delante. */
  function ojo() { const M = H.M, T = M.THREE, c = M.capitan, U = new T.Vector3(0, 1, 0), F = new T.Vector3(0, 0, -1).applyQuaternion(M.camara.quaternion); if (c.girada) U.applyQuaternion(c.base); F.addScaledVector(U, -F.dot(U)); if (F.length() < 0.05) F.set(1, 0, 0).addScaledVector(U, -U.x); return { p: M.camara.position.clone(), U, F: F.normalize() }; }
  function mirando(o, i) { const M = H.M, T = M.THREE, k = M.camara, d = o.F.clone().applyAxisAngle(o.U, i * Math.PI / 2); k.position.copy(o.p); k.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(d.clone().cross(o.U), o.U, d.clone().negate())); k.updateMatrixWorld(); pinta(); }
  function vistas(o) { const l = document.createElement('canvas'); l.width = an * 4; l.height = al; const g = l.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < 4; i++) { mirando(o, i); g.drawImage(H.M.renderer.domElement, i * an, 0, an, al); } return l; }
  // ——— comparar ———
  const giro = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 57.3, lejos = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  /** a, a2: el mismo sitio con un segundo de diferencia, que dice lo que se mueve solo · b, b2: al volver */
  function compara(a, a2, b, b2) {
    const s = [], gato = new Set(); for (const k of ['moviles', 'propios', 'figuras']) { if (a[k].length !== b[k].length) s.push(`${k}: ${a[k].length} → ${b[k].length}`); for (let i = 0; i < Math.min(a[k].length, b[k].length); i++) { const x = a[k][i], y = b[k][i], x2 = a2[k][i], y2 = b2[k][i]; if (!x.v && !y.v) continue; const d = []; if (x.v !== y.v) d.push(y.v ? 'ahora se ve' : 'ya no se ve'); else { const anda = lejos(x.p, x2.p) + lejos(y.p, y2.p), rueda = giro(x.g, x2.g) + giro(y.g, y2.g); if (lejos(x.p, y.p) > 0.04 + anda * 6 && anda < 0.25) d.push(`a ${lejos(x.p, y.p).toFixed(2)} m`); if (giro(x.g, y.g) > 4 + rueda * 6 && rueda < 12) d.push(`girado ${giro(x.g, y.g).toFixed(0)}°`); if (Math.abs(x.e - y.e) > 0.04 * x.e + Math.abs(x.e - x2.e) * 4) d.push(`tamaño ${x.e} → ${y.e}`); if (x.b !== undefined && Math.abs(x.b - y.b) > 0.12 + Math.abs(x.b - x2.b) * 4 + Math.abs(y.b - y2.b) * 4) d.push(`brillo ${x.b} → ${y.b}`); if (x.t !== y.t) d.push(`tinte ${x.t} → ${y.t}`); if (x.f !== undefined && Math.abs(x.f - y.f) > 0.08 + Math.abs(x.f - x2.f) * 4) d.push(`fuerza ${x.f} → ${y.f}`); } if (x.c !== undefined && x.c !== y.c) d.push(`choca ${x.c} → ${y.c}`); if (!d.length) continue; if (x.n === 'Sputnik') { if (/se ve/.test(d[0])) gato.add('Sputnik ' + d[0]); continue; } s.push(`${k}[${i}]${x.n ? ' «' + x.n + '»' : ''}${x.inv ? ' (invisible)' : ''} en ${x.p.map(v => v.toFixed(1))}: ${d.join(', ')}`); } } s.push(...gato);
    for (const k of new Set([...Object.keys(a.grupos), ...Object.keys(b.grupos)])) if (Math.abs((a.grupos[k] ?? 1) - (b.grupos[k] ?? 1)) > 0.03) s.push(`luz «${k}»: ${a.grupos[k]} → ${b.grupos[k]}`);
    for (let i = 0; i < Math.min(a.vivas.length, b.vivas.length); i++) { const x = a.vivas[i], y = b.vivas[i]; if (Math.abs(x.f - y.f) > 0.15 * Math.max(x.f, y.f) + 0.05 + Math.abs(x.f - a2.vivas[i].f) * 4) s.push(`luzViva[${i}] en ${x.p.map(v => v.toFixed(1))}: ${x.f} → ${y.f}`); }
    for (const n of new Set([...a.fondos, ...b.fondos].map(f => f.n))) { const su = l => l.fondos.filter(f => f.n === n && f.f > 0).map(f => f.f).sort(), x = su(a), y = su(b); if (x.length !== y.length || x.some((v, i) => Math.abs(v - y[i]) > 0.04 + 0.2 * v)) s.push(`se oye «${n}»: ${x.join(' ') || 'no'} → ${y.join(' ') || 'no'}`); }
    const quita = a.usables.filter(u => !b.usables.includes(u)), pone = b.usables.filter(u => !a.usables.includes(u)); if (quita.length) s.push('ya no se puede usar: ' + quita.join(' | ')); if (pone.length) s.push('ahora se puede usar: ' + pone.join(' | '));
    for (const k of ['musica', 'g', 'modo', 'anda', 'manda', 'atado', 'limite', 'vacio', 'mano']) if (a[k] !== b[k]) s.push(`${k}: ${a[k]} → ${b[k]}`); return s;
  }
  /** Dónde aparece quien vuelve: ¿metido en algo?, ¿sin suelo?, ¿contra una pared? */
  function donde() {
    const M = H.M, T = M.THREE, S = M.sitio.S, c = M.capitan, s = [], p = c.pos, v = new T.Vector3(); if (!c.girada && c.modo === 'andar') { for (const h of [0.72, 1.1, 1.46]) { v.set(p.x, p.y + h, p.z); if (M.sitio.choques.saca(v, 0.3) && v.distanceTo(new T.Vector3(p.x, p.y + h, p.z)) > 0.06) { s.push(`aparece metido en algo, a ${h} m del suelo`); break; } } const g = S.sueloEn(p.x, p.y + 0.6, p.z, 2); if (!g?.d) s.push('aparece sin suelo'); else if (Math.abs(g.d - 0.6) > 0.3) s.push(`aparece a ${(g.d - 0.6).toFixed(2)} m del suelo`); }
    const o = ojo(), g = M.sitio.choques.rayo(o.p.x, o.p.y, o.p.z, o.F.x, o.F.y, o.F.z, 3); if (g && g.d < 0.9) s.push(`aparece mirando a algo que está a ${g.d.toFixed(2)} m`); return s;
  }
  // ——— apuntar y volver ———
  async function apunta(C, paso, parte) {
    await D(0); const M = H.M, c = M.capitan; manda('keyup'); await corre(1.5); const a = foto(); await corre(1); const a2 = foto(), o = ojo(), va = vistas(o);
    const x = { paso, parte, a, a2, ojo: o, va, P: JSON.stringify(H.P.d), yo: { p: c.pos.toArray(), yaw: c.yaw, pitch: c.pitch, modo: c.modo, base: c.base.clone(), asiento: c.asiento?.id }, linterna: M.conLinterna }; await corre(DT); if (!SIGUE) { Q.apuntes.push(x); manda('keydown'); } return x;
  }
  async function vuelve(x) {
    const M = H.M, c = M.capitan, t0 = performance.now(), { paso, parte } = x; H.P.pon(x.P); const r = Q.retoma = { paso, parte, C: null }, llega = new Promise(ok => { r.ok = ok; }); r.sigue = new Promise(ok => { r.suelta = ok; }); let ya = false; llega.then(() => { ya = true; });
    H.capitulo(cual, { viaje: false }).catch(e => { Q.lista.push({ paso, parte, fallo: 'al volver: ' + texto(e) }); }); while (!ya) { if (M.sitio) await uno(); else await D(12); if (performance.now() - t0 > 150000) throw new Error(`no vuelve a «${paso}»: está en ${H.C?.enPaso}`); }
    await corre(parte ? 2.5 : 2.2); const pone = { p: c.pos.toArray().map(r3), yaw: r3(c.yaw), modo: c.modo, linterna: M.conLinterna }, avisos = donde(), l = document.createElement('canvas'); l.width = an * 4; l.height = al * 4; const g = l.getContext('2d'); pinta(); g.drawImage(M.renderer.domElement, 0, al * 2, an * 2, al * 2); mirando(ojo(), 2); g.drawImage(M.renderer.domElement, an * 2, al * 2, an * 2, al * 2);
    if (x.linterna !== M.conLinterna) M.linterna(x.linterna, true); c.coloca(...x.yo.p, x.yo.yaw, x.yo.pitch); c.base.copy(x.yo.base); c.modo = x.yo.modo === 'flotar' ? 'flotar' : 'andar'; c.enSuelo = true; if (x.yo.asiento) M.usarId(x.yo.asiento); await corre(x.yo.asiento ? 1.6 : 0.6); const b = foto(); await corre(0.6); const b2 = foto(), vb = vistas(x.ojo);
    const A = x.va.getContext('2d').getImageData(0, 0, an * 4, al).data, B = vb.getContext('2d').getImageData(0, 0, an * 4, al).data, dif = [0, 0, 0, 0]; for (let y = 0; y < al; y++) for (let i = 0; i < an * 4; i++) { const k = (y * an * 4 + i) * 4; dif[(i / an) | 0] += Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]); } g.drawImage(x.va, 0, 0); g.drawImage(vb, 0, al); await window.guardaTira?.(`${cual}-${String(++Q.n).padStart(2, '0')}-${paso}${parte ? '-' + parte : ''}`, l.toDataURL('image/jpeg', 0.86));
    const cambia = [...avisos, ...compara(x.a, x.a2, b, b2)], z = { paso, parte, dif: dif.map(v => +(v / (an * al * 3)).toFixed(1)), antes: { p: x.yo.p.map(r3), modo: x.yo.modo, linterna: x.linterna }, vuelve: { ...pone, rumbo: b.rumbo }, cambia, seg: +((performance.now() - t0) / 1000).toFixed(1) }; Q.lista.push(z); await corre(DT); return z;
  }
  Q.n = 0; async function saleYvuelve(C, paso, parte) { const x = await apunta(C, paso, parte); await vuelve(x); manda('keydown'); const r = Q.retoma; Q.retoma = null; r.suelta(); }
  /** Uno de los momentos apuntados: vuelve a él y dice qué ha cambiado. */
  Q.repaso = async i => { Q.repasa = true; const x = Q.apuntes[i]; try { return await vuelve(x); } catch (e) { const z = { paso: x.paso, parte: x.parte, fallo: texto(e) }; Q.lista.push(z); return z; } finally { x.va = x.a = x.a2 = null; Q.retoma = null; } };
})();
