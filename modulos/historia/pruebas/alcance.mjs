#!/usr/bin/env node
// alcance.mjs · ¿Se llega andando a todo lo que se usa? Recorre un sitio entero, de medio metro en medio metro, con el cuerpo de verdad del capitán y sin saltar, y dice qué letreros no se alcanzan desde la entrada.
//   node modulos/historia/pruebas/servir.mjs 8123 &   node modulos/historia/pruebas/alcance.mjs http://127.0.0.1:8123 /modulos/historia/sitios/telmo.js [otro.js …] [contra=/modulos/historia/motor/otro-capitan.js]
// Con `contra=`, lo hace también con ese otro `capitan.js` y dice qué ha cambiado: lo que se alcanza de más o de menos, y los rincones a los que ya no se entra. Sin capítulo, todo lo que abre la historia (puertas, trampillas) está como al llegar.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [, , BASE = 'http://127.0.0.1:8123', ...resto] = process.argv, contra = resto.find(x => x.startsWith('contra='))?.slice(7), sitios = resto.filter(x => !x.includes('=')); let mal = 0;
for (const s of sitios) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 160, height: 90 } }); p.on('pageerror', e => console.log('  [ERROR]', String(e.stack || e).slice(0, 300)));
  try {
    await p.goto(`${BASE}/modulos/historia/banco.html?prueba=1&limpio=1&calidad=bajo&sinluz=1&sitio=${s}`); await p.waitForFunction(() => window.fallo || window.listo, null, { timeout: 170000 });
    const r = await p.evaluate(async ({ contra }) => {
      if (window.fallo) throw new Error(window.fallo.slice(0, 200)); const M = window.motor, T = M.sitio, ch = T.choques, F = T.ficha, C0 = M.capitan, L = 0.5, OJO = 1.65; ch.refresca(); if (C0.andares) return { raro: true }; if ((F.gravedad ?? 1) <= 0.02) return { flota: true };
      const inunda = async url => {
        const { Capitan } = await import(url), c = new Capitan(C0.camara.clone()), t0 = performance.now(); c.gravedad(C0.g); c.andar = 3.1; c.fondo = F.fondo ?? -60; c.limite = C0.limite; let cae = 0; c.cae = () => { cae = 1; };
        const e = F.entrada || {}, vistos = new Map(), clave = (x, y, z) => Math.round(x / L) + ',' + Math.round(y / 0.35) + ',' + Math.round(z / L), cola = [], pon = q => { const k = clave(q.x, q.y, q.z); if (!vistos.has(k)) { vistos.set(k, q); cola.push(q); } };
        c.coloca(e.x || 0, (e.y || 0) + 0.02, e.z || 0); c.enSuelo = true; for (let i = 0; i < 10; i++) c.paso(1 / 30, { x: 0, y: 0, corre: false, salta: false, sube: 0 }, ch); pon({ x: c.pos.x, y: c.pos.y, z: c.pos.z }); let n = 0, y0 = performance.now();
        while (cola.length && vistos.size < 60000 && performance.now() - t0 < 75000) {
          const q = cola.shift(); for (let d = 0; d < 8; d++) {
            const a = d * Math.PI / 4, r = d & 1 ? L * Math.SQRT2 : L, X = Math.round(q.x / L) * L + Math.round(Math.sin(a) * r / L) * L, Z = Math.round(q.z / L) * L + Math.round(Math.cos(a) * r / L) * L; let ya = false; for (let k = -1; k <= 1 && !ya; k++) ya = vistos.has(Math.round(X / L) + ',' + (Math.round(q.y / 0.35) + k) + ',' + Math.round(Z / L)); if (ya) continue;
            cae = 0; c.coloca(q.x, q.y, q.z, 0); c.enSuelo = true; for (let k = 0; k < 14 && !cae; k++) { const dx = X - c.pos.x, dz = Z - c.pos.z; if (dx * dx + dz * dz < 0.02) break; c.yaw = Math.atan2(-dx, -dz); c.paso(1 / 30, { x: 0, y: 1, corre: false, salta: false, sube: 0 }, ch); } for (let k = 0; k < 40 && !c.enSuelo && !cae; k++) c.paso(1 / 30, { x: 0, y: 0, corre: false, salta: false, sube: 0 }, ch);
            if (!cae && c.enSuelo && Math.hypot(c.pos.x - X, c.pos.z - Z) < 0.36) pon({ x: c.pos.x, y: c.pos.y, z: c.pos.z });
          } if (++n % 24 === 0 && performance.now() - y0 > 40) { await new Promise(r => setTimeout(r, 0)); y0 = performance.now(); }
        }
        const V3 = C0.pos.constructor, en = new V3(), usos = T.R.usables.map(u => { const o = u.en; if (o.isMatrix4) en.setFromMatrixPosition(o); else if (o.isObject3D) o.getWorldPosition(en); else en.set(o.x, o.y, o.z); let mejor = 1e9, llega = false; for (const q of vistos.values()) { const dx = en.x - q.x, dy = en.y - q.y - OJO, dz = en.z - q.z, d = Math.hypot(dx, dy, dz); if (d < mejor) mejor = d; if (!llega && d <= u.radio + 0.75 && (d <= 0.5 || u.atraves || ch.libre(q.x, q.y + OJO, q.z, dx / d, dy / d, dz / d, d - Math.min(u.margen ?? 0.32, d * (u.margen ? 0.6 : 0.4))))) llega = true; } return { id: u.id || u.texto, llega, d: +mejor.toFixed(2), en: [en.x, en.y, en.z].map(v => +v.toFixed(1)), activo: !!u.activo }; });
        return { vistos, usos, ms: Math.round(performance.now() - t0), entero: !cola.length };
      };
      const a = await inunda('/modulos/historia/motor/capitan.js'), o = contra ? await inunda(contra) : null, sale = { celdas: a.vistos.size, ms: a.ms, entero: a.entero, usos: a.usos.length, no: a.usos.filter(u => !u.llega) }; if (!o) return sale;
      sale.antes = { celdas: o.vistos.size, ms: o.ms, entero: o.entero }; sale.pierde = a.usos.filter((u, i) => !u.llega && o.usos[i].llega); sale.gana = a.usos.filter((u, i) => u.llega && !o.usos[i].llega);
      const junta = (A, B) => { const F2 = [...A.values()].filter(q => { for (let i = -1; i <= 1; i++) if (B.has(Math.round(q.x / L) + ',' + (Math.round(q.y / 0.35) + i) + ',' + Math.round(q.z / L))) return false; return true; }), G = []; for (const q of F2) { let g = G.find(g => g.some(w => Math.hypot(w.x - q.x, w.z - q.z) < 0.9 && Math.abs(w.y - q.y) < 0.6)); if (g) g.push(q); else G.push([q]); } return G.map(g => ({ n: g.length, x: +(g.reduce((a, q) => a + q.x, 0) / g.length).toFixed(1), y: +(g.reduce((a, q) => a + q.y, 0) / g.length).toFixed(2), z: +(g.reduce((a, q) => a + q.z, 0) / g.length).toFixed(1) })).sort((a, b) => b.n - a.n); };
      sale.cerrado = junta(o.vistos, a.vistos).filter(g => g.n > 2).slice(0, 14); sale.abierto = junta(a.vistos, o.vistos).filter(g => g.n > 2).slice(0, 8); return sale;
    }, { contra });
    const nombre = s.split('/').pop().replace('.js', ''); if (r.raro || r.flota) { console.log(nombre.padEnd(12), r.raro ? 'anda a su manera: no se mira aquí' : 'se flota: no se mira aquí'); await b.close(); continue; }
    console.log(nombre.padEnd(12), `${r.celdas} casillas en ${(r.ms / 1000).toFixed(0)} s${r.entero ? '' : ' (sin terminar)'} · ${r.usos} letreros${r.no.length ? ` · ${r.no.length} no se alcanzan: ${r.no.map(u => `${u.id} (${u.d} m)`).join(', ')}` : ', todos se alcanzan'}`);
    if (contra) { if (r.pierde.length) { mal++; console.log('   ANTES SÍ Y AHORA NO:', JSON.stringify(r.pierde)); } if (r.gana.length) console.log('   ahora sí:', r.gana.map(u => u.id).join(', ')); console.log(`   antes, ${r.antes.celdas} casillas${r.antes.entero ? '' : ' (sin terminar)'}; ya no se entra en:`, r.cerrado.map(g => `${g.n} en (${g.x}, ${g.y}, ${g.z})`).join(' · ') || 'ninguna parte', r.abierto.length ? '· nuevo: ' + r.abierto.map(g => `${g.n} en (${g.x}, ${g.y}, ${g.z})`).join(' · ') : ''); }
  } catch (e) { mal++; console.log(s, 'FALLO', String(e.message).slice(0, 300)); } await b.close();
}
process.exit(mal ? 1 : 0);
