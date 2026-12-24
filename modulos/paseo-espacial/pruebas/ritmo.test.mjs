// node pruebas/ritmo.test.mjs · comprueba cómo se adapta la resolución con equipos de mentira
globalThis.document = { hidden: false };
const { crearRitmo } = await import('../ritmo.js');
const PX = 2560 * 1440;
/** gpu(escala, muestras) → ms de GPU por fotograma; hz de la pantalla; minimo: ms de freno que no depende de la imagen */
function corre(nombre, calidad, gpu, { hz = 60, minimo = 0, seg = 90, cambio } = {}) {
  const r = crearRitmo(calidad, {}), marca = []; let t = 1000, ult = -1; const paso = 1000 / hz; let suma = 0, n = 0;
  while (t < 1000 + seg * 1000) {
    const g = (cambio && t > 1000 + cambio.t * 1000 ? cambio.gpu : gpu)(r.escala(PX), r.muestras), d = Math.max(paso, Math.ceil(Math.max(g, minimo) / paso - 1e-6) * paso) * (g > paso * 0.97 && g < paso * 1.03 ? 1.3 : 1);
    t += d; r.fotograma(t); if (r.nivel !== ult) { marca.push(`${((t - 1000) / 1000).toFixed(1)}s→${r.nivel}`); ult = r.nivel; } if (t > 1000 + (seg - 10) * 1000) { suma += d; n++; }
  }
  console.log(nombre.padEnd(34), 'peldaño', r.nivel, 'escala', r.escala(PX).toFixed(2), 'fps al final', (1000 * n / suma).toFixed(0).padStart(3), ' ', marca.slice(0, 14).join(' '));
  return { nivel: r.nivel, fps: 1000 * n / suma, cambios: marca.length };
}
const coste = k => (e, m) => k * e * e * (1 + m * 0.08);
const a = corre('gráfica dedicada', 'alta', coste(6));
const b = corre('integrada (28 ms a tope)', 'alta', coste(21));
const c = corre('muy justa (70 ms)', 'alta', coste(53));
const d = corre('30 Hz por ahorro de batería', 'media', coste(5), { hz: 30 });
const e = corre('frena el procesador (30 ms)', 'alta', coste(5), { minimo: 30 });
const f = corre('se calienta a los 30 s', 'media', coste(9), { cambio: { t: 30, gpu: coste(24) } });
const g = corre('pantalla de 144 Hz', 'alta', coste(6), { hz: 144 });
const h = corre('sin tarjeta gráfica (900 ms)', 'media', coste(780));
const ok = h.nivel === 4 && a.nivel === 0 && b.fps > 45 && c.nivel >= 3 && d.nivel <= 1 && e.nivel <= 1 && f.fps > 45 && g.nivel === 0 && [a, b, c, d, e, f, g, h].every(x => x.cambios < 16);
console.log(ok ? 'BIEN' : 'REVISAR'); process.exit(ok ? 0 : 1);
