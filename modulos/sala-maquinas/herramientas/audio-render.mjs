// Renderiza cada sonido de audio.js con OfflineAudioContext, lo mide y lo guarda como WAV de 16 bits.
// Uso (desde sm/): node herramientas/audio-render.mjs [--solo nombre1,nombre2] [--salida pruebas/audio] [--informe] [--volumen 1]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const solo = opt('solo', null)?.split(','), salida = opt('salida', 'pruebas/audio'), volumen = +opt('volumen', 1);
mkdirSync(salida, { recursive: true });

// Qué se renderiza: nombre de fichero, segundos y pasos [segundo, método, argumentos…]
const R = { x: 0, y: 1.5, z: -1.4 };
const S = (nombre, dur, p = {}, archivo = nombre) => ({ archivo, tipo: 'suelto', dur, pasos: [[0, 'disparar', nombre, p]] });
const B = (nombre, nivel, p = {}, archivo = nombre, dur = 6) => ({ archivo: 'bucle-' + archivo, tipo: 'bucle', nivel, dur: dur + 2.5, hasta: dur, pasos: [[0, 'bucle', nombre, nivel, p], [dur, 'bucle', nombre, 0, p]] });
const giro = []; for (let i = 0; i < 26; i++) giro.push([0.1 * i, 'disparar', 'valvula-giro', { ...R, velocidad: 1 }]);
const LISTA = [
  S('valvula-agarrar', 1.6, R), S('valvula-giro', 1.2, R), { archivo: 'valvula-giro-seguido', tipo: 'suelto', dur: 4, pasos: giro }, S('valvula-soltar', 1.8, R),
  S('sellado-paso', 2.6, R), S('sellado-ok', 3.6),
  S('anillo-fijado', 5, { ...R, indice: 0 }, 'anillo-fijado-0'), S('anillo-fijado', 5, { ...R, indice: 1 }, 'anillo-fijado-1'), S('anillo-fijado', 5, { ...R, indice: 2 }, 'anillo-fijado-2'), S('anillo-fallo', 2, R),
  S('bomba-rearme', 4.2, R), S('bomba-rearme', 3, { ...R, progreso: 0.33 }, 'bomba-rearme-intento'),
  S('aviso', 3.2), S('critico', 4), S('averia', 3, R), S('scram', 7, R), S('arranque', 12.5, R), S('turno-inicio', 5), S('turno-fin', 6.5, { exito: true }, 'turno-fin-exito'), S('turno-fin', 5.5, { exito: false }, 'turno-fin-sin-exito'),
  S('demanda', 1.8), S('boton', 0.9), S('chispa', 1.2, R),
  B('fuga', 0.7, R), B('fuga', 0.25, R, 'fuga-suave', 4), B('alivio', 1, R), B('plasma', 0.2, { ...R, inestabilidad: 0.05 }, 'plasma-estable'), B('plasma', 0.9, { ...R, inestabilidad: 0.9 }, 'plasma-inestable'),
  B('bomba', 0.6, { ...R, rpm: 0.5 }), B('bomba', 0.27, { ...R, rpm: 0.08 }, 'bomba-atascada', 4), B('arcos', 0.7, R), B('alarma', 0.7, {}, 'alarma', 8),
  B('reactor', 0.67, { ...R, potencia: 0.54, temperatura: 0.48 }, 'reactor', 8), B('reactor', 1, { ...R, potencia: 0.9, temperatura: 0.95 }, 'reactor-caliente', 8), B('reactor', 0.35, { ...R, potencia: 0.15, temperatura: 0.25 }, 'reactor-frio', 6),
].filter(x => !solo || solo.some(s => x.archivo.includes(s)));

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
const errores = [];
pagina.on('console', m => { if (['error', 'warning'].includes(m.type())) errores.push(m.text()); });
pagina.on('pageerror', e => errores.push(e.message));
await pagina.goto('http://127.0.0.1:8765/package.json');
const filas = [];
for (const caso of LISTA) {
  const r = await pagina.evaluate(async ({ caso, volumen, v }) => {
    const { crearSonidos } = await import('/audio.js?v=' + v);
    const sr = 48000, off = new OfflineAudioContext(2, Math.round(sr * caso.dur), sr);
    const s = crearSonidos({ contexto: off, volumen, semilla: 7 });
    s.oyente({ x: 0, y: 1.65, z: 0, yaw: 0 });
    for (const [t, metodo, ...a] of caso.pasos) {
      if (t === 0) s[metodo](...a);
      else off.suspend(Math.round(t * sr / 128) * 128 / sr).then(() => { s[metodo](...a); off.resume(); });
    }
    const t0 = performance.now(), buf = await off.startRendering(), ms = performance.now() - t0;
    const L = buf.getChannelData(0), D = buf.getChannelData(1), n = L.length;
    // medidas
    let pico = 0, nan = 0, suma = 0; for (let i = 0; i < n; i++) { const a = L[i], b = D[i]; if (a !== a || b !== b || Math.abs(a) > 1e6) nan++; const m = Math.max(Math.abs(a), Math.abs(b)); if (m > pico) pico = m; suma += a + b; }
    let fin = n - 1, ini = 0; const umbral = pico * 0.001; while (fin > 0 && Math.abs(L[fin]) < umbral && Math.abs(D[fin]) < umbral) fin--; while (ini < n && Math.abs(L[ini]) < umbral && Math.abs(D[ini]) < umbral) ini++;
    // tramo útil: hasta donde baja 30 dB para siempre (bucles: la parte estable)
    let f30 = n - 1; while (f30 > 0 && Math.abs(L[f30]) < pico * 0.0316 && Math.abs(D[f30]) < pico * 0.0316) f30--;
    const a0 = caso.tipo === 'bucle' ? Math.min(n, 2 * sr) : ini, a1 = caso.tipo === 'bucle' ? Math.min(n, caso.hasta * sr) : f30;
    let e = 0; for (let i = a0; i < a1; i++) e += L[i] * L[i] + D[i] * D[i]; const rms = Math.sqrt(e / 2 / Math.max(1, a1 - a0));
    // sonoridad momentánea máxima (BS.1770, ventana de 0,4 s)
    const k = x => { const y = new Float64Array(n); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0, w1 = 0, w2 = 0; for (let i = 0; i < n; i++) { const p = x[i], q = 1.53512485958697 * p - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2; x2 = x1; x1 = p; y2 = y1; y1 = q; const w = q - 2 * u1 + u2 + 1.99004745483398 * w1 - 0.99007225036621 * w2; u2 = u1; u1 = q; w2 = w1; w1 = w; y[i] = w * w; } return y; };
    const kl = k(L), kd = k(D); let mejor = -99; const vent = Math.round(0.4 * sr), paso = Math.round(0.05 * sr);
    for (let i = 0; i + 1 < n; i += paso) { let q = 0; const f = Math.min(n, i + vent); for (let j = i; j < f; j++) q += kl[j] + kd[j]; mejor = Math.max(mejor, -0.691 + 10 * Math.log10(q / vent + 1e-12)); }
    // chasquidos: primera y última muestra, y salto máximo entre muestras en los 3 ms del principio
    let salto = 0; for (let i = ini + 1; i < ini + 144 && i < n; i++) salto = Math.max(salto, Math.abs(L[i] - L[i - 1]));
    const pcm = new Int16Array(n * 2); for (let i = 0; i < n; i++) { pcm[2 * i] = Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767))); pcm[2 * i + 1] = Math.max(-32768, Math.min(32767, Math.round(D[i] * 32767))); }
    const bytes = new Uint8Array(pcm.buffer); let txt = ''; for (let i = 0; i < bytes.length; i += 32768) txt += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return { pcm: btoa(txt), pico, rms, lufs: mejor, dur: (fin - ini) / sr, d30: (f30 - ini) / sr, nan, dc: suma / 2 / n, primera: Math.max(Math.abs(L[0]), Math.abs(D[0])), ultima: Math.max(Math.abs(L[n - 1]), Math.abs(D[n - 1])), salto, ms, nodos: s.estado().nodos };
  }, { caso, volumen, v: Date.now() });
  const pcm = Buffer.from(r.pcm, 'base64'), cab = Buffer.alloc(44); delete r.pcm;
  cab.write('RIFF', 0); cab.writeUInt32LE(36 + pcm.length, 4); cab.write('WAVEfmt ', 8); cab.writeUInt32LE(16, 16); cab.writeUInt16LE(1, 20); cab.writeUInt16LE(2, 22); cab.writeUInt32LE(48000, 24); cab.writeUInt32LE(192000, 28); cab.writeUInt16LE(4, 32); cab.writeUInt16LE(16, 34); cab.write('data', 36); cab.writeUInt32LE(pcm.length, 40);
  writeFileSync(join(salida, caso.archivo + '.wav'), Buffer.concat([cab, pcm]));
  filas.push({ archivo: caso.archivo, tipo: caso.tipo, seg: caso.dur, ...r });
  const f = (x, d = 3) => x.toFixed(d);
  console.log(`${caso.archivo.padEnd(24)} pico ${f(r.pico)}  rms ${f(r.rms, 4)}  ${f(r.lufs, 1).padStart(6)} LUFS  dur ${f(r.dur, 2)} s  (−30 dB ${f(r.d30, 2)})  nan ${r.nan}  dc ${r.dc.toExponential(1)}  ini ${r.primera.toExponential(1)} fin ${r.ultima.toExponential(1)}  salto ${f(r.salto)}  ${f(r.ms / caso.dur / 10, 2)} % CPU`);
}
await navegador.close();
if (args.includes('--informe')) writeFileSync(join(salida, 'medidas.json'), JSON.stringify(filas, null, 1));
console.log(errores.length ? errores.join('\n') : '(sin errores en consola)');
