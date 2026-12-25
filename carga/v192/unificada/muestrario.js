// Muestrario: lo que Chrome tiene que preparar la primera vez que pinta algo, hecho cuando nadie lo nota.
//
// Para pintar con la tarjeta un lienzo 2D o un panel, Chrome compila un programa suyo por cada clase de dibujo: una línea fina, un círculo
// con degradado, un texto con sombra, un aviso que aparece poco a poco… Mientras lo hace no enseña fotogramas, aunque la página esté libre.
// Los guarda en su caché, así que solo pasa en la primera visita y al actualizarse Chrome o el controlador; pero caían todos en los primeros
// segundos a bordo, cuando salen los paneles y las recreativas se ponen en marcha: más de sesenta en ocho segundos.
//
// Aquí se pinta un muestrario con dibujos y paneles de esas mismas clases nada más abrirse la página, mientras se descarga lo demás: la
// tarjeta no tiene otra cosa que hacer. Más tarde no sirve, porque esperaría detrás de los sombreadores de la nave. Este fichero no importa
// nada, para llegar el primero. Como Chrome los guarda, se hace una vez y se apunta: en las demás visitas no cuesta nada.
//
// Lo que siga saliendo a la vista lo cuenta humo/a-bordo.cjs, con el dibujo y el módulo de donde viene. Si es de un lienzo que se pinta o se
// repinta a bordo, se añade aquí un dibujo como ese.

const TAU = Math.PI * 2, W = 640, H = 480;
const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
/** Un contexto de los que pinta la tarjeta. Hay que decirlo: mientras se carga, los de la nave los pinta el procesador (lienzos.js). */
const conTarjeta = c => c.getContext('2d', { willReadFrequently: false });

/** Las tandas del muestrario. Cada una va en su propio turno, para que entre medias pase lo que tenga prisa. */
export function* muestrario() {
  let g = conTarjeta(lienzo(W, H)); if (!g) return;
  const sello = lienzo(200, 200), gs = conTarjeta(sello), claro = lienzo(48, 48), gc = claro.getContext('2d', { willReadFrequently: true });
  gs.fillStyle = '#b59bff'; gs.fillRect(0, 0, 200, 200); gc.fillStyle = '#7fd6ff'; gc.fillRect(4, 4, 40, 40);
  // un degradado opaco y uno que se transparenta son dos programas distintos, y también cambia con el número de paradas
  const tono = (i, n, opaco) => (opaco ? (i % 2 ? '#b59bff' : '#1d1539') : `rgba(181,155,255,${1 - i / (n - 1)})`), PARADAS = [0, .24, .36, .55, 1];
  const llena = (d, n, opaco) => { for (let i = 0; i < n; i++) d.addColorStop(n === 5 ? PARADAS[i] : i / (n - 1), tono(i, n, opaco)); return d; };
  const lin = (n, x = 0, y = 0, l = 60, opaco = false) => llena(g.createLinearGradient(x, y, x + (opaco ? 0 : l * .6), y + l), n, opaco);
  const rad = (n, x, y, r, r0 = 0, dx = 0, opaco = false) => llena(g.createRadialGradient(x - dx, y - dx, r0, x, y, r), n, opaco);
  const poli = (x, y, l, n, hueco = 1) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU, r = l * (i % 2 ? hueco : 1); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); };
  const girado = (x, y, f) => { g.save(); g.translate(x, y); g.rotate(.4); f(); g.restore(); };
  const circulo = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); }, elipse = (x, y, r) => { g.beginPath(); g.ellipse(x, y, r, r * .6, 0, 0, TAU); };
  /** El contorno de una mesa o de una ventana: ni círculo ni polígono. */
  const boveda = (x, y, w, h) => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + 60); g.arc(x + 60, y + 60, 60, Math.PI, Math.PI * 1.5); g.arc(x + w - 60, y + 60, 60, Math.PI * 1.5, TAU); g.lineTo(x + w, y + h); g.closePath(); };

  /** Rectángulos e imágenes, sin ningún trazado: con uno en la misma tanda, Chrome suaviza el lienzo entero y los programas ya son otros. */
  const rectos = () => {
    for (const opaco of [false, true]) for (const n of [2, 3, 4, 5]) { g.fillStyle = lin(n, 10, 20, 60, opaco); g.fillRect(10, 20, 60, 60); g.fillStyle = rad(n, 120, 60, 40, 0, 0, opaco); g.fillRect(80, 20, 80, 80); }
    for (const n of [2, 3]) for (const [r, r0, dx] of [[40, 2, 0], [62, 8, 12], [180, 8, 37]]) { g.fillStyle = rad(n, 120, 60, r, r0, dx); g.fillRect(80, 20, 80, 80); }
    g.fillStyle = 'rgba(181,155,255,.5)'; g.fillRect(4, 4, 30, 12); g.fillRect(40.5, 4.5, 20, 2); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; g.strokeRect(13, 23, 51, 36); g.lineWidth = 1; g.strokeRect(13.5, 23.5, 51, 36);
    sellos(); g.font = '600 16px sans-serif'; g.fillStyle = '#e9e2ff'; g.fillText('Kv 90', 20, 330);
  };
  const sellos = () => { for (const suave of [false, true]) { g.imageSmoothingEnabled = suave; for (const alfa of [1, .5]) { g.globalAlpha = alfa; g.drawImage(sello, 20, 380); g.drawImage(sello, 20.5, 380.5, 60, 60); g.drawImage(sello, 10, 10, 50, 50, 100, 380, 70, 70); g.drawImage(claro, 200.4, 380.4, 40, 40); } } g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; g.drawImage(sello, 20, 380, 40, 40); g.fillStyle = rad(3, 420, 420, 40); g.fillRect(380, 380, 80, 80); g.globalCompositeOperation = 'source-over'; };
  const rellenos = () => {
    g.fillStyle = '#0b0716'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(181,155,255,.5)'; g.fillRect(4.5, 4.5, 30, 12); g.fillRect(40, 4, 2, 2);
    for (const opaco of [false, true]) {
      for (const n of [2, 3, 4, 5]) { g.fillStyle = lin(n, 10, 20, 60, opaco); g.fillRect(10, 20, 60, 60); g.fillStyle = rad(n, 120, 60, 40, 0, 0, opaco); g.fillRect(80, 20, 80, 80); }
      for (const n of [2, 3]) { g.fillStyle = lin(n, 10, 20, 60, opaco); poli(60, 60, 40, 5); g.fill(); poli(60, 60, 40, 9, .6); g.fill(); g.beginPath(); g.roundRect(20, 20, 30, 8, 4); g.fill(); girado(40, 60, () => { g.beginPath(); g.roundRect(0, 0, 15, 6, 3); g.fill(); }); }
    }
    g.fillStyle = rad(3, 200, 60, 40, 6); g.fillRect(160, 20, 80, 80); g.fillStyle = rad(4, 200, 60, 40, 4, 8); g.fillRect(160, 20, 80, 80);
    g.fillStyle = '#7fd6ff'; for (const [n, l, h] of [[3, 20, 1], [4, 8, 1], [8, 20, .4], [12, 60, .6]]) { poli(270, 60, l, n, h); g.fill(); }
    circulo(330, 50, 5); g.fill(); circulo(330, 50, 24); g.fill(); circulo(330, 50, 120); g.fill(); elipse(400, 50, 24); g.fill(); elipse(400, 50, 100); g.fill(); g.beginPath(); g.ellipse(400, 50, 12, 10, .4, 0, TAU); g.fill();
    girado(480, 60, () => { g.fillStyle = '#e9e2ff'; g.fillRect(-14.3, -6.2, 30, 12); poli(0, 0, 20, 8, .5); g.fill(); poli(0, 0, 18, 4); g.fill(); g.fillStyle = lin(2); poli(0, 0, 40, 4); g.fill(); g.fillStyle = lin(3); poli(0, 0, 30, 9, .7); g.fill(); });
    g.fillStyle = lin(2, 560, 20); poli(580, 60, 30, 9, .6); g.fill(); g.fillStyle = lin(4, 560, 20); poli(580, 60, 20, 5); g.fill();
    for (const [n, r0, dx] of [[3, 2, 0], [3, 2, 6], [4, 0, 0], [4, 2, 6], [5, 2, 0]]) for (const r of [26, 90]) { g.fillStyle = rad(n, 520, 60, r, r0, dx); circulo(520, 60, r); g.fill(); g.fillRect(500, 40, 40.5, 40.5); }
    for (const n of [2, 3]) for (const [r, r0, dx] of [[40, 2, 0], [62, 8, 12], [180, 8, 37]]) { g.fillStyle = rad(n, 120, 60, r, r0, dx); g.fillRect(80, 20, 80, 80); }
    for (const pinta of ['rgba(181,155,255,.5)', lin(2, 20, 20, 200), lin(3, 20, 20, 200)]) { g.fillStyle = pinta; poli(120, 120, 100, 8); g.fill(); poli(120, 120, 100, 9, .6); g.fill(); g.fillRect(0, 0, 300, 300); g.beginPath(); g.moveTo(20, 20); for (let i = 1; i < 14; i++) g.lineTo(20 + i * 30, 20 + (i % 3) * 4); g.lineTo(420, 60); g.lineTo(20, 60); g.closePath(); g.fill(); }
  };
  const trazos = () => {
    for (const [cap, une] of [['butt', 'miter'], ['round', 'miter'], ['round', 'round']]) { g.lineCap = cap; g.lineJoin = une;
      for (const w of [1, 1.6, 6, 20]) { g.lineWidth = w; g.strokeStyle = 'rgba(181,155,255,.6)';
        g.beginPath(); g.moveTo(20.5, 140.5); g.lineTo(150, 170); g.stroke(); g.beginPath(); g.moveTo(20, 180); g.lineTo(80, 200); g.lineTo(140, 170); g.stroke();
        g.beginPath(); g.arc(200, 170, 40, .3, 2.6); g.stroke(); g.beginPath(); g.arc(200, 170, 150, .3, 1.2); g.stroke(); poli(290, 170, 30, 8, .5); g.stroke(); } }
    g.lineCap = 'butt'; g.lineJoin = 'miter'; g.lineWidth = 1.4; circulo(360, 170, 6); g.stroke(); circulo(360, 170, 26); g.stroke(); circulo(360, 170, 150); g.stroke(); elipse(440, 170, 26); g.stroke(); elipse(440, 170, 90); g.stroke();
    g.strokeRect(500.5, 140.5, 30, 20); g.lineWidth = 2; g.strokeRect(500, 140, 40, 24); g.strokeRect(503, 143, 60, 40); g.lineWidth = 1.4; g.setLineDash([4, 6]); elipse(440, 170, 60); g.stroke(); circulo(440, 170, 40); g.stroke(); g.setLineDash([]);
    g.beginPath(); for (let i = 0; i < 12; i++) { g.moveTo(520 + i * 8, 180); g.lineTo(530 + i * 8, 220); } g.stroke();
    girado(560, 170, () => { g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(0, 30, 20, 0); g.stroke(); elipse(0, 0, 24); g.stroke(); poli(0, 0, 20, 6); g.stroke(); g.strokeStyle = lin(2); g.lineCap = 'round'; g.lineWidth = 4; g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(0, 30, 20, 0); g.stroke(); });
    g.lineCap = 'butt'; g.lineWidth = 1.4; g.strokeStyle = rad(3, 100, 200, 90, 4); g.beginPath(); g.moveTo(20, 220); g.lineTo(300, 230); g.stroke(); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(20 + i * 50, 210 + (i % 2) * 30); g.stroke();
  };
  const textos = () => {
    g.fillStyle = '#e9e2ff'; for (const px of [16, 24, 40, 80]) { g.font = `600 ${px}px sans-serif`; g.fillText('Kv 90', 20, 330); }
    g.shadowColor = '#7fd6ff'; for (const [px, b] of [[24, 6], [36, 10], [80, 14]]) { g.font = `600 ${px}px sans-serif`; g.shadowBlur = b; g.fillText('Kv 90', 220, 330); }
    g.lineWidth = 4; g.strokeStyle = '#b59bff'; for (const b of [6, 14, 30]) for (const [cap, r] of [['butt', 150], ['round', 60], ['round', 20]]) { g.shadowBlur = b; g.lineCap = cap; g.beginPath(); g.arc(520, 330, r, .3, 2.2); g.stroke(); circulo(420, 330, r); g.stroke(); }
    g.shadowBlur = 10; circulo(520, 330, 20); g.fill(); g.fillRect(560, 330, 30, 12); g.shadowBlur = 0; g.shadowColor = 'transparent';
  };
  const imagenes = () => {
    for (const suave of [false, true]) { g.imageSmoothingEnabled = suave; for (const modo of ['source-over', 'lighter']) for (const alfa of [1, .5]) { g.globalCompositeOperation = modo; g.globalAlpha = alfa;
      g.drawImage(sello, 20, 380); g.drawImage(sello, 20.5, 380.5, 60, 60); g.drawImage(sello, 10, 10, 50, 50, 100, 380, 70, 70); g.drawImage(claro, 200.4, 380.4, 40, 40); g.drawImage(claro, 8, 8, 20, 20, 250, 380, 40, 40); girado(330, 420, () => g.drawImage(claro, -20, -20, 40, 40)); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; g.fillStyle = rad(3, 420, 420, 40); g.fillRect(380, 380, 80, 80); g.fillStyle = 'rgba(127,214,255,.4)'; g.fillRect(380, 380, 30, 30);
    g.globalCompositeOperation = 'destination-out'; g.fillRect(480, 380, 30, 8); g.globalCompositeOperation = 'source-over';
    g.fillStyle = g.createPattern(claro, 'repeat'); g.fillRect(520, 380, 110, 90); g.clearRect(600, 460, 20, 10);
  };
  const recortados = poner => () => { g.save(); poner(); g.clip();
    g.fillStyle = 'rgba(181,155,255,.5)'; g.fillRect(0, 0, W, H); g.fillRect(180.5, 180.5, 2, 2); girado(300, 240, () => g.fillRect(-10, -4, 30, 8)); circulo(300, 240, 30); g.fill(); circulo(300, 240, 5); g.fill(); elipse(320, 240, 30); g.fill(); poli(300, 240, 30, 9, .5); g.fill(); poli(300, 240, 30, 4); g.fill(); poli(300, 240, 80, 9, .7); g.fill(); poli(300, 240, 80, 7); g.fill();
    for (const d of [lin(2, 200, 200), lin(3, 200, 200), rad(3, 300, 240, 60), rad(3, 300, 240, 40, 2), rad(3, 300, 240, 40, 2, 6), rad(4, 300, 240, 160, 4, 17, true)]) { g.fillStyle = d; g.fillRect(220, 160, 160, 160); g.fillRect(280.5, 220.5, 40, 40); } g.fillStyle = lin(2, 200, 200, 60, true); poli(300, 240, 40, 5); g.fill(); poli(300, 240, 80, 9, .7); g.fill(); g.fillStyle = rad(3, 300, 240, 34, 6); circulo(300, 240, 34); g.fill();
    g.globalCompositeOperation = 'lighter'; g.fillStyle = rad(3, 300, 240, 60); g.fillRect(220, 160, 160, 160); g.globalCompositeOperation = 'source-over'; for (const suave of [false, true]) { g.imageSmoothingEnabled = suave; g.drawImage(claro, 280, 220, 40, 40); g.drawImage(sello, 220, 160); g.drawImage(sello, 220.4, 160, 96, 48); }
    g.strokeStyle = 'rgba(127,214,255,.7)'; for (const w of [1, 2, 6]) { g.lineWidth = w; g.beginPath(); g.moveTo(230, 200); g.lineTo(380, 260); g.stroke(); g.beginPath(); for (let i = 0; i < 8; i++) g.lineTo(230 + i * 20, 220 + (i % 2) * 40); g.stroke(); g.beginPath(); g.arc(300, 240, 50, .2, 2); g.stroke(); circulo(300, 240, 20); g.stroke(); elipse(300, 240, 20); g.stroke(); g.beginPath(); g.ellipse(300, 240, 18, 4.4, -.25, 0, TAU); g.stroke(); poli(300, 240, 20, 6); g.stroke(); }
    g.strokeStyle = rad(3, 300, 240, 90, 4); g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(230 + i * 30, 230 + (i % 2) * 30); g.stroke(); g.restore(); };

  for (const tanda of [rectos, rellenos, trazos, textos, imagenes, recortados(() => circulo(300, 240, 90)), recortados(() => boveda(200, 140, 240, 280))]) { g = conTarjeta(lienzo(W, H)); tanda(); yield g; }
}

/* Los paneles que salen al embarcar: el nombre de la sala, el plano, la mira, el aviso de un logro, la misión en curso. Se parecen a los de
   verdad en lo que le importa a Chrome (cristal, esquinas, sombras, degradados, algo que entra y se funde), no en lo que dicen. */
const HOJA = `
.mk-mu{position:fixed;z-index:95;pointer-events:none;opacity:.01;font:600 12px "JetBrains Mono",monospace;color:#e9e2ff}
.mk-mu .mk-mu-p{position:relative;padding:10px 14px;background:rgba(18,12,36,.72);border:1px solid rgba(170,140,255,.28);border-radius:10px;margin:6px;width:260px}
.mk-mu-cristal{backdrop-filter:blur(6px);background:rgba(18,12,36,.72);border:1px solid rgba(170,140,255,.28);border-radius:10px;width:180px;height:52px}
.mk-mu .mk-mu-pildora{border-radius:999px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-color:#b59bff;animation:mk-mu-luz .4s linear infinite}
.mk-mu .mk-mu-mira{width:6px;height:6px;border-radius:50%;background:rgba(233,226,255,.75);box-shadow:0 0 8px #b59bff;margin:8px}
.mk-mu kbd{display:inline-block;border:1px solid #b59bff;border-radius:4px;padding:0 6px;color:#7fd6ff}
.mk-mu b{display:block;font:700 15px/1.25 Orbitron,sans-serif}.mk-mu p{margin:0;font:400 13px "Exo 2",sans-serif;opacity:.86}
.mk-mu svg{width:24px;height:24px;fill:none;stroke:#7fd6ff;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.mk-mu .mk-mu-aviso{border-radius:14px;overflow:hidden;background:linear-gradient(180deg,#231a3d,#120c22);box-shadow:0 12px 32px rgba(0,0,0,.45),0 0 26px rgba(181,155,255,.3);animation:mk-mu-entra .3s ease-out infinite alternate}
.mk-mu .mk-mu-aviso::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 0,rgba(255,255,255,.1) 48%,transparent 52%);animation:mk-mu-barrido .4s linear infinite}
.mk-mu .mk-mu-t{position:absolute;left:0;right:0;bottom:0;height:2px;background:#b59bff;opacity:.8;transform-origin:left;animation:mk-mu-tiempo .5s linear infinite}
.mk-mu .mk-mu-halo{transform-box:fill-box;transform-origin:center;animation:mk-mu-halo .4s linear infinite}
@keyframes mk-mu-entra{from{opacity:.2;transform:translateY(-14px) scale(.98)}to{opacity:.9;transform:none}}
@keyframes mk-mu-barrido{from{transform:translateY(-100%)}to{transform:translateY(100%)}}
@keyframes mk-mu-tiempo{to{transform:scaleX(0)}}
@keyframes mk-mu-luz{50%{box-shadow:0 0 0 3px #7fd6ff,0 0 24px #7fd6ff}}
@keyframes mk-mu-halo{to{opacity:0;transform:scale(2)}}`;
const ESTRELLA = '<svg viewBox="0 0 24 24"><path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/><circle cx="12" cy="12" r="9"/></svg>';
const PANELES = `<div class="mk-mu" style="left:16px;top:14px"><p elementtiming="mk-muestras">La Malkevnia</p>
<div class="mk-mu-p mk-mu-aviso">${ESTRELLA}<b>La Malkevnia</b><p>Rumbo fijado</p><kbd>L</kbd><i class="mk-mu-t"></i></div>
<div class="mk-mu-p mk-mu-pildora">${ESTRELLA}Rumbo fijado</div><div class="mk-mu-mira"></div>
<div class="mk-mu-p"><svg viewBox="0 0 200 60" style="width:200px;height:60px"><path d="M4 30L20 6h150l24 24-24 24H20z" fill="rgba(181,155,255,.14)"/><rect x="40" y="16" width="40" height="28" rx="3"/><circle class="mk-mu-halo" cx="100" cy="30" r="6"/><path class="mk-mu-halo" d="M4 26l-12 4 12 4z" fill="#ffc27a"/></svg><canvas width="200" height="60"></canvas></div></div>
<div class="mk-mu mk-mu-cristal" style="right:16px;top:14px"></div>`;

const espera = ms => new Promise(r => setTimeout(r, ms));
/** Enseña los paneles casi transparentes (al 1 %; con 0 no los dibuja) hasta que el navegador dice que han salido por pantalla. */
async function ensayarPaneles(tope = 1500) {
  if (document.hidden || !document.body) return false;   // dormida detrás de la web no se pinta nada: queda para la próxima
  const hoja = Object.assign(document.createElement('style'), { textContent: HOJA }), caja = Object.assign(document.createElement('div'), { innerHTML: PANELES, inert: true }); caja.setAttribute('aria-hidden', 'true');
  let visto = false; const o = window.PerformanceObserver?.supportedEntryTypes?.includes('element') ? new PerformanceObserver(l => { visto ||= l.getEntries().some(e => e.identifier === 'mk-muestras'); }) : null;
  o?.observe({ type: 'element', buffered: true }); document.head.append(hoja); document.body.append(caja);
  const g = conTarjeta(caja.querySelector('canvas')); if (g) { g.fillStyle = '#7fd6ff'; g.fillRect(8, 8, 40, 20); }
  for (const t = performance.now(); performance.now() - t < tope && !(visto && performance.now() - t > 400);) await espera(50);
  o?.disconnect(); caja.remove(); hoja.remove();
}

/** Un turno de verdad, sin los 4 ms de los relojes encadenados. */
const turno = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

async function ensayarLienzos() { for (const _ of muestrario()) await turno(); }

/** Se repite si cambian Chrome o el muestrario (el número), y a la semana por si su caché se ha vaciado. */
const DE = `1 ${navigator.userAgent}`, SEMANA = 7 * 864e5;
async function unaVez(que, ensayo) {
  const clave = `malkevnia.muestrario.${que}`;
  try { const [dia, ...de] = (localStorage.getItem(clave) || '').split(' '); if (Date.now() - dia < SEMANA && de.join(' ') === DE) return; } catch { /* sin memoria: se ensaya siempre */ }
  if (await ensayo() === false) return;
  try { localStorage.setItem(clave, `${Date.now()} ${DE}`); } catch { /* sin memoria */ }
}

globalThis.MALKEVNIA_MUESTRARIO ||= Promise.allSettled([unaVez('paneles', ensayarPaneles), unaVez('lienzos', ensayarLienzos)]);
