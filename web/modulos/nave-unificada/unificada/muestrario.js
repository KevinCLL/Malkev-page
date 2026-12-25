// Muestrario: lo que Chrome tiene que preparar la primera vez que pinta un lienzo 2D, hecho cuando nadie lo nota.
//
// Para pintar un lienzo con la tarjeta, Chrome compila un programa suyo por cada clase de dibujo: una línea fina, un círculo con degradado, un
// arco con sombra… Mientras lo hace no enseña fotogramas, aunque la página esté libre. Los guarda en su caché, así que solo pasa en la primera
// visita y al actualizarse Chrome o el controlador; pero caían todos en los primeros segundos a bordo, cuando las recreativas se ponen en marcha.
//
// Aquí se pinta un muestrario con dibujos de esas mismas clases nada más abrirse la página, mientras se descarga lo demás: la tarjeta no tiene
// otra cosa que hacer. Más tarde no sirve, porque esperaría detrás de los sombreadores de la nave. Este fichero no importa nada, para llegar el
// primero. Como Chrome los guarda, se hace una vez y se apunta: en las demás visitas no cuesta nada. Los paneles tienen su ensayo en paneles.js.
//
// Tiene que ser corto: la nave no puede crear su lienzo 3D hasta que la tarjeta acaba con esto. Por eso los dibujos parecen elegidos al azar. Se
// quitaron de uno en uno, y se quedó fuera cada uno que no aportaba ningún programa de los que la nave usa en alguna sala. Al pintar, Chrome junta
// dibujos vecinos, así que quitar, añadir o cambiar de orden puede cambiar otros. Si hay que añadir uno, lo que sigue saliendo a la vista lo cuenta
// humo/a-bordo.cjs, con el dibujo y el módulo de donde viene.

const TAU = Math.PI * 2, W = 640, H = 480;
const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
/** Un contexto de los que pinta la tarjeta. Hay que decirlo: mientras se carga, los de la nave los pinta el procesador (lienzos.js). */
const conTarjeta = c => c.getContext('2d', { willReadFrequently: false });

/** Las tandas del muestrario. Cada una va en su lienzo y en su propio turno, para que entre medias pase lo que tenga prisa. */
export function* muestrario() {
  let g = conTarjeta(lienzo(W, H)); if (!g) return;
  const sello = lienzo(200, 200), gs = conTarjeta(sello); gs.fillStyle = '#b59bff'; gs.fillRect(0, 0, 200, 200);
  // un degradado opaco y uno que se transparenta son dos programas distintos, y también cambia con el número de paradas
  const tono = (i, n, opaco) => (opaco ? (i % 2 ? '#b59bff' : '#1d1539') : `rgba(181,155,255,${1 - i / (n - 1)})`), PARADAS = [0, .24, .36, .55, 1];
  const llena = (d, n, opaco) => { for (let i = 0; i < n; i++) d.addColorStop(n === 5 ? PARADAS[i] : i / (n - 1), tono(i, n, opaco)); return d; };
  const lin = (n, x, y, l = 60, opaco = false) => llena(g.createLinearGradient(x, y, x + (opaco ? 0 : l * .6), y + l), n, opaco);
  const rad = (n, x, y, r, r0 = 0, dx = 0, opaco = false) => llena(g.createRadialGradient(x - dx, y - dx, r0, x, y, r), n, opaco);
  const poli = (x, y, l, n, hueco = 1) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU, r = l * (i % 2 ? hueco : 1); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); };
  const girado = (x, y, f) => { g.save(); g.translate(x, y); g.rotate(.4); f(); g.restore(); };
  const circulo = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); }, elipse = (x, y, r) => { g.beginPath(); g.ellipse(x, y, r, r * .6, 0, 0, TAU); };
  const cuadro = (pinta, x = 80, y = 20, l = 80) => { g.fillStyle = pinta; g.fillRect(x, y, l, l); };

  /** Rectángulos, sin ningún trazado: con uno en la misma tanda, Chrome suaviza el lienzo entero y los programas ya son otros. */
  const rectos = () => {
    cuadro(rad(2, 120, 60, 40)); cuadro(lin(3, 10, 20), 10, 20, 60); cuadro(lin(5, 10, 20), 10, 20, 60); cuadro(rad(5, 120, 60, 40)); cuadro(lin(5, 10, 20, 60, true), 10, 20, 60); cuadro(rad(3, 120, 60, 180, 8, 37));
    g.globalCompositeOperation = 'lighter'; cuadro(rad(3, 420, 420, 40), 380, 380);
  };
  const rellenos = () => {
    cuadro(rad(2, 120, 60, 40)); cuadro(rad(3, 120, 60, 40)); cuadro(lin(2, 10, 20, 60, true), 10, 20, 60); cuadro(lin(3, 10, 20, 60, true), 10, 20, 60);
    for (const n of [2, 3]) { g.fillStyle = lin(n, 10, 20, 60, true); girado(40, 60, () => { g.beginPath(); g.roundRect(0, 0, 15, 6, 3); g.fill(); }); }
    g.fillStyle = lin(4, 560, 20); poli(580, 60, 20, 5); g.fill();
    cuadro(rad(5, 520, 60, 90, 2), 500, 40, 40.5); cuadro(rad(2, 120, 60, 40, 2)); cuadro(rad(2, 120, 60, 180, 8, 37)); cuadro(rad(3, 120, 60, 40, 2));
    const liso = 'rgba(181,155,255,.5)'; g.fillStyle = liso; poli(120, 120, 100, 8); g.fill(); poli(120, 120, 100, 9, .6); g.fill();
    for (const pinta of [liso, lin(2, 20, 20, 200), lin(3, 20, 20, 200)]) { cuadro(pinta, 0, 0, 300); g.beginPath(); g.moveTo(20, 20); for (let i = 1; i < 14; i++) g.lineTo(20 + i * 30, 20 + (i % 3) * 4); g.lineTo(420, 60); g.lineTo(20, 60); g.closePath(); g.fill(); }
  };
  const trazos = () => {
    for (const [cap, une] of [['butt', 'miter'], ['round', 'miter'], ['round', 'round']]) { g.lineCap = cap; g.lineJoin = une;
      for (const w of [1, 1.6, 6, 20]) { g.lineWidth = w; g.strokeStyle = 'rgba(181,155,255,.6)';
        g.beginPath(); g.moveTo(20.5, 140.5); g.lineTo(150, 170); g.stroke(); g.beginPath(); g.moveTo(20, 180); g.lineTo(80, 200); g.lineTo(140, 170); g.stroke();
        g.beginPath(); g.arc(200, 170, 40, .3, 2.6); g.stroke(); g.beginPath(); g.arc(200, 170, 150, .3, 1.2); g.stroke(); poli(290, 170, 30, 8, .5); g.stroke(); } }
    g.lineCap = 'butt'; g.lineJoin = 'miter'; g.lineWidth = 1.4; circulo(360, 170, 6); g.stroke(); circulo(360, 170, 26); g.stroke(); circulo(360, 170, 150); g.stroke(); elipse(440, 170, 26); g.stroke(); elipse(440, 170, 90); g.stroke();
    g.strokeRect(500.5, 140.5, 30, 20); g.lineWidth = 2; g.strokeRect(500, 140, 40, 24); g.strokeRect(503, 143, 60, 40); g.lineWidth = 1.4; g.setLineDash([4, 6]); elipse(440, 170, 60); g.stroke(); circulo(440, 170, 40); g.stroke(); g.setLineDash([]);
    g.beginPath(); for (let i = 0; i < 12; i++) { g.moveTo(520 + i * 8, 180); g.lineTo(530 + i * 8, 220); } g.stroke();
    girado(560, 170, () => { g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(0, 30, 20, 0); g.stroke(); elipse(0, 0, 24); g.stroke(); poli(0, 0, 20, 6); g.stroke(); g.strokeStyle = lin(2, 0, 0); g.lineCap = 'round'; g.lineWidth = 4; g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(0, 30, 20, 0); g.stroke(); });
    g.lineCap = 'butt'; g.lineWidth = 1.4; g.strokeStyle = rad(3, 100, 200, 90, 4); g.beginPath(); g.moveTo(20, 220); g.lineTo(300, 230); g.stroke(); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(20 + i * 50, 210 + (i % 2) * 30); g.stroke();
  };
  const sombras = () => {
    g.fillStyle = '#e9e2ff'; g.shadowColor = '#7fd6ff'; g.lineWidth = 4; g.strokeStyle = '#b59bff';
    const arco = r => { g.beginPath(); g.arc(520, 330, r, .3, 2.2); g.stroke(); }, aro = r => { circulo(420, 330, r); g.stroke(); };
    g.shadowBlur = 6; g.lineCap = 'butt'; arco(150); g.lineCap = 'round'; aro(60); g.shadowBlur = 30; g.lineCap = 'butt'; aro(150); g.lineCap = 'round'; arco(60); aro(60); g.shadowBlur = 10; g.fillRect(560, 330, 30, 12);
  };
  const recortados = () => {
    circulo(300, 240, 90); g.clip();
    g.fillStyle = 'rgba(181,155,255,.5)'; circulo(300, 240, 30); g.fill(); circulo(300, 240, 5); g.fill(); elipse(320, 240, 30); g.fill(); poli(300, 240, 30, 9, .5); g.fill(); poli(300, 240, 30, 4); g.fill(); poli(300, 240, 80, 9, .7); g.fill(); poli(300, 240, 80, 7); g.fill();
    for (const d of [lin(2, 200, 200), lin(3, 200, 200), rad(4, 300, 240, 160, 4, 17, true)]) { cuadro(d, 220, 160, 160); cuadro(d, 280.5, 220.5, 40); }
    g.fillStyle = lin(2, 200, 200, 60, true); poli(300, 240, 40, 5); g.fill(); poli(300, 240, 80, 9, .7); g.fill(); g.fillStyle = rad(3, 300, 240, 34, 6); circulo(300, 240, 34); g.fill();
    g.globalCompositeOperation = 'lighter'; cuadro(rad(3, 300, 240, 60), 220, 160, 160); g.globalCompositeOperation = 'source-over'; g.drawImage(sello, 220, 160); g.drawImage(sello, 220.4, 160, 96, 48);
    g.strokeStyle = 'rgba(127,214,255,.7)'; g.lineWidth = 6; g.beginPath(); g.moveTo(230, 200); g.lineTo(380, 260); g.stroke(); g.beginPath(); for (let i = 0; i < 8; i++) g.lineTo(230 + i * 20, 220 + (i % 2) * 40); g.stroke(); g.beginPath(); g.arc(300, 240, 50, .2, 2); g.stroke(); circulo(300, 240, 20); g.stroke(); elipse(300, 240, 20); g.stroke(); g.beginPath(); g.ellipse(300, 240, 18, 4.4, -.25, 0, TAU); g.stroke(); poli(300, 240, 20, 6); g.stroke();
    g.strokeStyle = rad(3, 300, 240, 90, 4); g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(230 + i * 30, 230 + (i % 2) * 30); g.stroke();
  };

  for (const tanda of [rectos, rellenos, trazos, sombras, recortados]) { g = conTarjeta(lienzo(W, H)); tanda(); yield; }
}

/** Un turno de verdad, sin los 4 ms de los relojes encadenados. */
const turno = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

/** Se repite si cambian Chrome o el muestrario (el número), y a la semana por si su caché se ha vaciado. */
const DE = `2 ${navigator.userAgent}`, SEMANA = 7 * 864e5, CLAVE = 'malkevnia.muestrario.lienzos';
async function unaVez() {
  try { const [dia, ...de] = (localStorage.getItem(CLAVE) || '').split(' '); if (Date.now() - dia < SEMANA && de.join(' ') === DE) return; } catch { /* sin memoria: se ensaya siempre */ }
  for (const _ of muestrario()) await turno();
  try { localStorage.setItem(CLAVE, `${Date.now()} ${DE}`); } catch { /* sin memoria */ }
}

globalThis.MALKEVNIA_MUESTRARIO ||= unaVez().catch(() => {});
