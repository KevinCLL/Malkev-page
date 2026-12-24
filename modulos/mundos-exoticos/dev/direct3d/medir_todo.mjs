// node dev/direct3d/medir_todo.mjs <carpeta de volcar.mjs> [filas] : compila cada sombreador con el Direct3D de Windows (con Wine) y dice cuáles tardan más.
// El compilador lo prepara modulos/superficies/pruebas/direct3d/montar.sh; D3D = carpeta donde lo dejó. Guarda lo medido en D3D/ms_mx.json, así que repetir sale gratis.
// Los ms son de procesador, así que no dependen de lo ocupada que esté la máquina. Cada copia de snoise son unas 60 instrucciones y 100 ms: el arreglo es llamarla desde menos sitios.
import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const dir = path.resolve(process.argv[2]), filas = +(process.argv[3] || 40), D = process.env.D3D || '/tmp/direct3d', J = D + '/ms_mx.json', ESTRICTO = 0xe000, NORMAL = 0xc000;
const ms = fs.existsSync(J) ? JSON.parse(fs.readFileSync(J)) : {}, I = JSON.parse(fs.readFileSync(dir + '/indice.json')), wine = ['/usr/lib/wine/wine64', '/usr/bin/wine64', '/usr/bin/wine'].find((f) => fs.existsSync(f)), HILOS = +(process.env.HILOS || 4), malas = [];
const EXE = D + '/bin/fxc_mx.exe', FUENTE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fxc.c'); if (!fs.existsSync(EXE) || fs.statSync(EXE).mtimeMs < fs.statSync(FUENTE).mtimeMs) execFileSync('x86_64-w64-mingw32-gcc', ['-O2', '-o', EXE, FUENTE]);
const corre = (cmd, a, o = {}) => new Promise((r) => { const p = spawn(cmd, a, o); let t = ''; p.stdout.on('data', (d) => (t += d)); p.stderr.on('data', (d) => (t += d)); p.on('close', (c) => r([c, t])); });
const cola = async (L, n, fn) => { const q = L.slice(); await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }, H = (f) => f.split('.')[0];
const pend = fs.readdirSync(dir).filter((f) => /^[a-z0-9]+\.(frag|vert)$/.test(f) && !ms[H(f)]);
await cola(pend, HILOS, async (f) => { // GLSL de WebGL → SPIR-V → HLSL. gl_PointCoord y gl_PointSize no pasan el conversor: se cambian por una entrada y una salida corrientes
  const e = f.split('.')[1], g = `${dir}/${f}`; let s = fs.readFileSync(g, 'utf8').replace(/^#version 300 es/, '#version 450').replace(/^#extension .*$/gm, '').replace(/\bgl_PointCoord\b/g, '_pc').replace(/\bgl_PointSize\b/g, '_ps'); if (!s.startsWith('#version')) s = '#version 450\n' + s;
  if (/\b_pc\b/.test(s)) s = s.replace('precision highp int;', 'precision highp int;\nin vec2 _pc;'); if (/\b_ps\b/.test(s)) s = s.replace('precision highp int;', 'precision highp int;\nout float _ps;'); fs.writeFileSync(`${g}._t.${e}`, s);
  let r = await corre('glslangValidator', ['-G', '--aml', '--amb', '-S', e, '-o', g + '.spv', `${g}._t.${e}`]); if (r[0]) { malas.push('glslang ' + f + ' ' + (r[1].match(/ERROR.*/) || [''])[0].slice(0, 160)); return; }
  r = await corre('spirv-cross', [g + '.spv', '--hlsl', '--shader-model', '50', '--output', g + '.hlsl']); if (r[0]) { malas.push('cross ' + f + ' ' + r[1].slice(0, 160)); return; } fs.writeFileSync(g + '.hlsl', fs.readFileSync(g + '.hlsl', 'utf8').replace(/ : register\([a-z0-9]+\)/g, '')); fs.rmSync(g + '.spv'); fs.rmSync(`${g}._t.${e}`);
});
await cola(pend.filter((f) => fs.existsSync(`${dir}/${f}.hlsl`)).sort((a, b) => fs.statSync(`${dir}/${b}.hlsl`).size - fs.statSync(`${dir}/${a}.hlsl`).size), HILOS, async (f) => {
  const op = /\bisnan\(/.test(fs.readFileSync(`${dir}/${f}`, 'utf8')) ? ESTRICTO : NORMAL; // ANGLE compila con aritmética estricta lo que usa isnan
  const r = await corre(wine, [EXE, f.endsWith('frag') ? 'ps_5_0' : 'vs_5_0', f + '.hlsl'], { cwd: dir, env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', WINEPREFIX: D + '/pref', WINEDEBUG: '-all', FXC_FLAGS: String(op) } }), m = /^\s*(\d+) ms\s+(-?\d+) instr\s+(\d+) bytes\s+(\S+)\s*(FALLA)?/m.exec(r[1]);
  if (m && !m[5]) ms[H(f)] = [+m[1], +m[2]]; else malas.push(f + ' ' + r[1].slice(0, 260)); });
fs.writeFileSync(J, JSON.stringify(ms));
const L = Object.keys(I).map((h) => [ms[h]?.[0] ?? -1, ms[h]?.[1] ?? 0, h, fs.existsSync(`${dir}/${h}.frag`) ? 'frag' : 'vert', Object.entries(I[h]).map(([k, s]) => `${k} (${s})`)]).sort((a, b) => b[1] - a[1]), T = {};
for (const q of L) for (const u of q[4]) { const t = u.split('/')[0]; (T[t] ||= []).push(q); }
console.log(`${L.length} sombreadores · sin medir ${L.filter((q) => q[0] < 0).length} · más de 1 s: ${L.filter((q) => q[0] >= 1000).length} · más de 500 ms: ${L.filter((q) => q[0] >= 500).length} · suma ${(L.reduce((s, q) => s + Math.max(0, q[0]), 0) / 1000).toFixed(1)} s · peor de cada tipo, de media ${Math.round(Object.values(T).reduce((s, q) => s + Math.max(...q.map((x) => x[0])), 0) / Object.keys(T).length)} ms`);
for (const q of L.slice(0, filas)) console.log(String(q[0]).padStart(6), 'ms', String(q[1]).padStart(6), 'instr', q[3], q[2].padEnd(8), q[4].slice(0, 3).join(' · ') + (q[4].length > 3 ? ` y ${q[4].length - 3} más` : '')); if (malas.length) console.log('con error:', malas.length, '\n ' + malas.slice(0, 8).join('\n '));
